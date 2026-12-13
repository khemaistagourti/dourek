import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { openDb } from './src/db.js';
import { getSecret } from './src/auth.js';
import { ownerRouter } from './src/routes-owner.js';
import { publicRouter } from './src/routes-public.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(here, 'public');

function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  );
  next();
}

// Cookies are SameSite=Lax; this also refuses cross-site writes that carry an Origin header.
function originCheck(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.headers.origin;
  if (origin) {
    try {
      if (new URL(origin).host !== req.headers.host) return res.status(403).json({ error: 'forbidden' });
    } catch {
      return res.status(403).json({ error: 'forbidden' });
    }
  }
  next();
}

export function createApp({ dataDir = process.env.DATA_DIR || path.join(here, 'data') } = {}) {
  const db = openDb(dataDir);
  const secret = getSecret(dataDir);
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(securityHeaders);
  app.use(express.json({ limit: '50kb' }));
  app.use(originCheck);

  app.get('/healthz', (req, res) => {
    db.prepare('SELECT 1').get();
    res.json({ ok: true });
  });

  app.use('/api/public', publicRouter({ db }));
  app.use('/api', ownerRouter({ db, secret }));
  app.use('/api', (req, res) => res.status(404).json({ error: 'not_found' }));

  // Privacy policy for the stores. The contact address comes from CONTACT_EMAIL; nothing is invented when it is not set.
  const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const privacyTemplate = fs.readFileSync(path.join(here, 'src', 'privacy.html'), 'utf8');
  app.get('/confidentialite', (req, res) => {
    const mail = (process.env.CONTACT_EMAIL || '').trim();
    const link = mail ? `<a href="mailto:${escapeHtml(mail)}">${escapeHtml(mail)}</a>` : null;
    res
      .type('html')
      .send(
        privacyTemplate
          .replace('{{CONTACT_FR}}', link || "l'adresse indiquée sur la fiche de l'application")
          .replace('{{CONTACT_AR}}', link || 'العنوان المذكور في صفحة التطبيق'),
      );
  });

  // Digital Asset Links: lets the Android app (Trusted Web Activity) open this site without a browser bar.
  // ANDROID_PACKAGE is the app id, ANDROID_SHA256 the signing certificate fingerprint(s), comma-separated.
  app.get('/.well-known/assetlinks.json', (req, res) => {
    const pkg = (process.env.ANDROID_PACKAGE || '').trim();
    const prints = (process.env.ANDROID_SHA256 || '').split(',').map((s) => s.trim()).filter(Boolean);
    if (!pkg || !prints.length) return res.status(404).json({ error: 'not_found' });
    res.json([{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: pkg, sha256_cert_fingerprints: prints } }]);
  });

  const page = (file) => (req, res) => res.sendFile(path.join(publicDir, file));
  app.get('/app', page('app.html'));
  app.get('/s/:slug', page('book.html'));
  app.get('/b/:token', page('book.html'));
  app.use(express.static(publicDir, { extensions: ['html'], maxAge: process.env.NODE_ENV === 'production' ? '1h' : 0 }));

  app.use((req, res) => res.status(404).sendFile(path.join(publicDir, '404.html')));
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'invalid' });
    console.error(err);
    res.status(500).json({ error: 'server_error' });
  });

  return { app, db };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { app } = createApp();
  const port = Number(process.env.PORT) || 3000;
  app.listen(port, () => console.log(`Dourek en ligne sur http://localhost:${port}`));
}
