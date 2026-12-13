import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const COOKIE = 'dk';
const SESSION_DAYS = 30;

/** Secret used to sign session cookies: env var, else a random one persisted in the data dir. */
export function getSecret(dataDir) {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16) return process.env.SESSION_SECRET;
  if (dataDir === ':memory:') return crypto.randomBytes(32).toString('hex');
  const file = path.join(dataDir, 'session.secret');
  try {
    return fs.readFileSync(file, 'utf8').trim();
  } catch {
    const s = crypto.randomBytes(32).toString('hex');
    fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(file, s, { mode: 0o600 });
    return s;
  }
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 64);
  return `scrypt$${salt.toString('base64url')}$${hash.toString('base64url')}`;
}

export function verifyPassword(password, stored) {
  const [kind, saltB64, hashB64] = String(stored).split('$');
  if (kind !== 'scrypt' || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, 'base64url');
  const actual = crypto.scryptSync(password, Buffer.from(saltB64, 'base64url'), expected.length);
  return crypto.timingSafeEqual(actual, expected);
}

const hmac = (secret, data) => crypto.createHmac('sha256', secret).update(data).digest('base64url');

export function makeSession(secret, userId) {
  const payload = Buffer.from(JSON.stringify({ u: userId, e: Date.now() + SESSION_DAYS * 864e5 })).toString('base64url');
  return `${payload}.${hmac(secret, payload)}`;
}

export function readSession(secret, token) {
  if (!token || typeof token !== 'string') return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const good = hmac(secret, payload);
  const a = Buffer.from(sig);
  const b = Buffer.from(good);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return data.e > Date.now() ? data.u : null;
  } catch {
    return null;
  }
}

function parseCookies(header) {
  const out = {};
  for (const part of String(header || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

export function setSessionCookie(res, secret, userId, secure) {
  const value = makeSession(secret, userId);
  res.setHeader('Set-Cookie', `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${secure ? '; Secure' : ''}`);
}

export function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

/** Express middleware: loads req.user and req.salon or answers 401. */
export function requireAuth(db, secret) {
  return (req, res, next) => {
    const uid = readSession(secret, parseCookies(req.headers.cookie)[COOKIE]);
    if (!uid) return res.status(401).json({ error: 'unauthorized' });
    const user = db.prepare('SELECT id, email FROM users WHERE id = ?').get(uid);
    const salon = user && db.prepare('SELECT * FROM salons WHERE user_id = ?').get(uid);
    if (!user || !salon) return res.status(401).json({ error: 'unauthorized' });
    req.user = user;
    req.salon = salon;
    next();
  };
}

/** Tiny in-memory fixed-window rate limiter. */
export function rateLimit({ windowMs, max, name }) {
  const hits = new Map();
  setInterval(() => {
    const now = Date.now();
    for (const [k, v] of hits) if (v.reset <= now) hits.delete(k);
  }, windowMs).unref();
  return (req, res, next) => {
    const key = `${name}:${req.ip}`;
    const now = Date.now();
    let e = hits.get(key);
    if (!e || e.reset <= now) e = { n: 0, reset: now + windowMs };
    e.n += 1;
    hits.set(key, e);
    if (e.n > max) return res.status(429).json({ error: 'rate_limited' });
    next();
  };
}
