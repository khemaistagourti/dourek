import express from 'express';
import crypto from 'node:crypto';
import { tx, nowIso } from './db.js';
import { COUNTRIES, normalizePhone } from './phone.js';
import { hashPassword, verifyPassword, setSessionCookie, clearSessionCookie, requireAuth, rateLimit } from './auth.js';
import { BookingError, createBooking, getBooking, isDate, nowInTz, slotsForDate, resolveStaffIds, activeService, addDays } from './booking.js';
import { STARTER_SERVICES, DEFAULT_STAFF_NAME, DEFAULT_HOURS } from './seed.js';

const bad = (res, code, status = 400) => res.status(status).json({ error: code });
const clean = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const intIn = (v, min, max) => (Number.isInteger(v) && v >= min && v <= max ? v : null);

function slugify(s) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30);
}

function uniqueSlug(db, name) {
  // Names written only in Arabic have no Latin letters to build an address from.
  const base = slugify(name) || 'salon';
  const taken = (s) => !!db.prepare('SELECT 1 FROM salons WHERE slug = ?').get(s);
  const generic = base === 'salon' || base.length < 3;
  let slug = generic ? `${base}-${crypto.randomInt(1000, 9999)}` : base;
  while (taken(slug)) slug = `${base.slice(0, 24)}-${crypto.randomInt(1000, 9999)}`;
  return slug;
}

export function salonPayload(db, salon) {
  const services = db.prepare('SELECT id, name, duration, price FROM services WHERE salon_id = ? AND active = 1 ORDER BY id').all(salon.id);
  const staff = db.prepare('SELECT id, name FROM staff WHERE salon_id = ? AND active = 1 ORDER BY id').all(salon.id);
  const hours = db.prepare('SELECT weekday, open, close, break_start, break_end FROM hours WHERE salon_id = ? ORDER BY weekday').all(salon.id);
  const now = nowInTz(salon.tz);
  const { id, user_id, created_at, ...pub } = salon;
  return { salon: pub, services, staff, hours, today: now.date, now_min: now.minutes };
}

function validateHours(list) {
  if (!Array.isArray(list) || list.length !== 7) return null;
  const out = [];
  for (let i = 0; i < 7; i++) {
    const h = list.find((x) => x && x.weekday === i);
    if (!h) return null;
    if (h.open == null && h.close == null) {
      out.push({ weekday: i, open: null, close: null, break_start: null, break_end: null });
      continue;
    }
    const open = intIn(h.open, 0, 1439);
    const close = intIn(h.close, 1, 1440);
    if (open == null || close == null || open >= close) return null;
    let bs = null;
    let be = null;
    if (h.break_start != null || h.break_end != null) {
      bs = intIn(h.break_start, 0, 1439);
      be = intIn(h.break_end, 1, 1440);
      if (bs == null || be == null || bs >= be || bs < open || be > close) return null;
    }
    out.push({ weekday: i, open, close, break_start: bs, break_end: be });
  }
  return out;
}

export function ownerRouter({ db, secret }) {
  const r = express.Router();
  const secure = process.env.NODE_ENV === 'production';
  const authLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, name: 'auth' });

  // ---------- auth ----------
  r.post('/auth/signup', authLimit, (req, res) => {
    const b = req.body || {};
    const email = clean(b.email, 120).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad(res, 'email_invalid');
    const password = String(b.password ?? '');
    if (password.length < 8 || password.length > 200) return bad(res, 'password_short');
    const name = clean(b.salon_name, 80);
    if (!name) return bad(res, 'name_required');
    const country = COUNTRIES[b.country] ? b.country : 'TN';
    const phone = normalizePhone(b.phone, country);
    if (!phone) return bad(res, 'phone_invalid');
    const lang = b.lang === 'ar' ? 'ar' : 'fr';
    const kind = STARTER_SERVICES[b.kind] ? b.kind : 'barber';
    if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) return bad(res, 'email_taken', 409);

    const userId = tx(db, () => {
      const u = db.prepare('INSERT INTO users (email, pass_hash, created_at) VALUES (?, ?, ?)').run(email, hashPassword(password), nowIso());
      const uid = Number(u.lastInsertRowid);
      const s = db
        .prepare('INSERT INTO salons (user_id, slug, name, phone, city, country, tz, lang, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .run(uid, uniqueSlug(db, name), name, phone, clean(b.city, 60) || null, country, COUNTRIES[country].tz, lang, nowIso());
      const sid = Number(s.lastInsertRowid);
      db.prepare('INSERT INTO staff (salon_id, name) VALUES (?, ?)').run(sid, DEFAULT_STAFF_NAME[lang]);
      for (const [n, d] of STARTER_SERVICES[kind][lang]) db.prepare('INSERT INTO services (salon_id, name, duration) VALUES (?, ?, ?)').run(sid, n, d);
      for (const h of DEFAULT_HOURS) {
        db.prepare('INSERT INTO hours (salon_id, weekday, open, close, break_start, break_end) VALUES (?, ?, ?, ?, ?, ?)').run(sid, h.weekday, h.open, h.close, h.break_start, h.break_end);
      }
      return uid;
    });
    setSessionCookie(res, secret, userId, secure);
    const salon = db.prepare('SELECT * FROM salons WHERE user_id = ?').get(userId);
    res.status(201).json({ user: { email }, ...salonPayload(db, salon) });
  });

  r.post('/auth/login', authLimit, (req, res) => {
    const email = clean(req.body?.email, 120).toLowerCase();
    const password = String(req.body?.password ?? '');
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    // Same work and same answer whether the email exists or not.
    const ok = verifyPassword(password, user ? user.pass_hash : 'scrypt$AAAAAAAAAAAAAAAAAAAAAA$' + 'A'.repeat(86));
    if (!user || !ok) return bad(res, 'login_failed', 401);
    setSessionCookie(res, secret, user.id, secure);
    const salon = db.prepare('SELECT * FROM salons WHERE user_id = ?').get(user.id);
    res.json({ user: { email: user.email }, ...salonPayload(db, salon) });
  });

  r.post('/auth/logout', (req, res) => {
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  // ---------- everything below needs a session ----------
  r.use(requireAuth(db, secret));

  r.get('/me', (req, res) => res.json({ user: { email: req.user.email }, ...salonPayload(db, req.salon) }));

  r.put('/salon', (req, res) => {
    const b = req.body || {};
    const s = req.salon;
    const next = { ...s };
    if (b.name !== undefined) {
      next.name = clean(b.name, 80);
      if (!next.name) return bad(res, 'name_required');
    }
    if (b.phone !== undefined) {
      next.phone = normalizePhone(b.phone, s.country);
      if (!next.phone) return bad(res, 'phone_invalid');
    }
    if (b.city !== undefined) next.city = clean(b.city, 60) || null;
    if (b.address !== undefined) next.address = clean(b.address, 160) || null;
    if (b.lang !== undefined) next.lang = b.lang === 'ar' ? 'ar' : 'fr';
    if (b.slug !== undefined && b.slug !== s.slug) {
      const slug = String(b.slug).toLowerCase();
      if (!/^[a-z0-9][a-z0-9-]{2,29}$/.test(slug)) return bad(res, 'slug_invalid');
      if (db.prepare('SELECT 1 FROM salons WHERE slug = ? AND id != ?').get(slug, s.id)) return bad(res, 'slug_taken', 409);
      next.slug = slug;
    }
    if (b.slot_step !== undefined) {
      if (![10, 15, 20, 30, 60].includes(b.slot_step)) return bad(res, 'invalid');
      next.slot_step = b.slot_step;
    }
    if (b.min_notice !== undefined) {
      const v = intIn(b.min_notice, 0, 2880);
      if (v == null) return bad(res, 'invalid');
      next.min_notice = v;
    }
    if (b.max_days !== undefined) {
      const v = intIn(b.max_days, 7, 90);
      if (v == null) return bad(res, 'invalid');
      next.max_days = v;
    }
    if (b.wa_confirm !== undefined) next.wa_confirm = clean(b.wa_confirm, 500) || null;
    if (b.wa_remind !== undefined) next.wa_remind = clean(b.wa_remind, 500) || null;
    db.prepare(
      'UPDATE salons SET name=?, phone=?, city=?, address=?, lang=?, slug=?, slot_step=?, min_notice=?, max_days=?, wa_confirm=?, wa_remind=? WHERE id=?',
    ).run(next.name, next.phone, next.city, next.address, next.lang, next.slug, next.slot_step, next.min_notice, next.max_days, next.wa_confirm, next.wa_remind, s.id);
    res.json(salonPayload(db, db.prepare('SELECT * FROM salons WHERE id = ?').get(s.id)));
  });

  // ---------- services ----------
  const readService = (b) => {
    const name = clean(b.name, 80);
    const duration = intIn(b.duration, 5, 480);
    let price = null;
    if (b.price !== null && b.price !== undefined && b.price !== '') {
      price = Number(b.price);
      if (!Number.isFinite(price) || price < 0 || price > 100000) return null;
      price = Math.round(price * 1000) / 1000;
    }
    return name && duration && duration % 5 === 0 ? { name, duration, price } : null;
  };

  r.post('/services', (req, res) => {
    const v = readService(req.body || {});
    if (!v) return bad(res, 'service_invalid');
    const info = db.prepare('INSERT INTO services (salon_id, name, duration, price) VALUES (?, ?, ?, ?)').run(req.salon.id, v.name, v.duration, v.price);
    res.status(201).json({ id: Number(info.lastInsertRowid), ...v });
  });

  r.put('/services/:id', (req, res) => {
    const v = readService(req.body || {});
    if (!v) return bad(res, 'service_invalid');
    const info = db.prepare('UPDATE services SET name=?, duration=?, price=? WHERE id=? AND salon_id=? AND active=1').run(v.name, v.duration, v.price, Number(req.params.id), req.salon.id);
    if (!info.changes) return bad(res, 'not_found', 404);
    res.json({ id: Number(req.params.id), ...v });
  });

  r.delete('/services/:id', (req, res) => {
    const left = db.prepare('SELECT COUNT(*) AS n FROM services WHERE salon_id = ? AND active = 1').get(req.salon.id).n;
    if (left <= 1) return bad(res, 'last_service');
    const info = db.prepare('UPDATE services SET active = 0 WHERE id = ? AND salon_id = ?').run(Number(req.params.id), req.salon.id);
    if (!info.changes) return bad(res, 'not_found', 404);
    res.json({ ok: true });
  });

  // ---------- staff ----------
  r.post('/staff', (req, res) => {
    const name = clean(req.body?.name, 60);
    if (!name) return bad(res, 'name_required');
    const info = db.prepare('INSERT INTO staff (salon_id, name) VALUES (?, ?)').run(req.salon.id, name);
    res.status(201).json({ id: Number(info.lastInsertRowid), name });
  });

  r.put('/staff/:id', (req, res) => {
    const name = clean(req.body?.name, 60);
    if (!name) return bad(res, 'name_required');
    const info = db.prepare('UPDATE staff SET name = ? WHERE id = ? AND salon_id = ? AND active = 1').run(name, Number(req.params.id), req.salon.id);
    if (!info.changes) return bad(res, 'not_found', 404);
    res.json({ id: Number(req.params.id), name });
  });

  r.delete('/staff/:id', (req, res) => {
    const left = db.prepare('SELECT COUNT(*) AS n FROM staff WHERE salon_id = ? AND active = 1').get(req.salon.id).n;
    if (left <= 1) return bad(res, 'last_staff');
    const info = db.prepare('UPDATE staff SET active = 0 WHERE id = ? AND salon_id = ?').run(Number(req.params.id), req.salon.id);
    if (!info.changes) return bad(res, 'not_found', 404);
    res.json({ ok: true });
  });

  // ---------- opening hours ----------
  r.put('/hours', (req, res) => {
    const hours = validateHours(req.body?.hours);
    if (!hours) return bad(res, 'hours_invalid');
    tx(db, () => {
      for (const h of hours) {
        db.prepare('UPDATE hours SET open=?, close=?, break_start=?, break_end=? WHERE salon_id=? AND weekday=?').run(h.open, h.close, h.break_start, h.break_end, req.salon.id, h.weekday);
      }
    });
    res.json({ hours });
  });

  // ---------- bookings ----------
  r.get('/bookings', (req, res) => {
    const from = req.query.from;
    const to = req.query.to || from;
    if (!isDate(from) || !isDate(to) || to < from || addDays(from, 62) < to) return bad(res, 'date_invalid');
    const bookings = db
      .prepare(
        `SELECT b.id, b.token, b.date, b.start_min, b.end_min, b.status, b.source, b.notes, b.reminded_at,
                b.client_name, b.client_phone, b.service_id, b.service_name, b.service_price, b.staff_id, s.name AS staff_name
         FROM bookings b JOIN staff s ON s.id = b.staff_id
         WHERE b.salon_id = ? AND b.date BETWEEN ? AND ? ORDER BY b.date, b.start_min, b.id`,
      )
      .all(req.salon.id, from, to);
    const blocks = db.prepare('SELECT id, staff_id, date, start_min, end_min, reason FROM blocks WHERE salon_id = ? AND date BETWEEN ? AND ? ORDER BY date, start_min').all(req.salon.id, from, to);
    res.json({ bookings, blocks });
  });

  r.get('/slots', (req, res) => {
    const service = activeService(db, req.salon, req.query.service);
    if (!service || !isDate(req.query.date)) return bad(res, 'invalid');
    const staffIds = resolveStaffIds(db, req.salon, req.query.staff);
    const slots = slotsForDate(db, req.salon, { date: req.query.date, duration: service.duration, staffIds, owner: true });
    res.json({ slots: slots.map((s) => s.t) });
  });

  r.post('/bookings', (req, res) => {
    const b = req.body || {};
    const name = clean(b.name, 80);
    if (!name) return bad(res, 'name_required');
    const phone = normalizePhone(b.phone, req.salon.country);
    if (!phone) return bad(res, 'phone_invalid');
    try {
      const booking = createBooking(db, req.salon, { service_id: b.service_id, staff_id: b.staff_id, date: b.date, time: b.time, name, phone, notes: clean(b.notes, 300) }, { owner: true });
      res.status(201).json({ booking });
    } catch (e) {
      if (e instanceof BookingError) return bad(res, e.code, e.status);
      throw e;
    }
  });

  r.patch('/bookings/:id', (req, res) => {
    const row = db.prepare('SELECT id FROM bookings WHERE id = ? AND salon_id = ?').get(Number(req.params.id), req.salon.id);
    if (!row) return bad(res, 'not_found', 404);
    const b = req.body || {};
    if (b.status !== undefined) {
      if (!['confirmed', 'done', 'no_show', 'cancelled'].includes(b.status)) return bad(res, 'invalid');
      if (b.status === 'confirmed') {
        // Re-opening a cancelled booking must not collide with another one.
        const cur = getBooking(db, row.id);
        if (cur.status === 'cancelled') {
          const clash = db
            .prepare("SELECT 1 FROM bookings WHERE staff_id = ? AND date = ? AND status != 'cancelled' AND id != ? AND start_min < ? AND end_min > ?")
            .get(cur.staff_id, cur.date, cur.id, cur.end_min, cur.start_min);
          if (clash) return bad(res, 'slot_taken', 409);
        }
      }
      db.prepare('UPDATE bookings SET status = ? WHERE id = ?').run(b.status, row.id);
    }
    if (b.notes !== undefined) db.prepare('UPDATE bookings SET notes = ? WHERE id = ?').run(clean(b.notes, 300) || null, row.id);
    if (b.reminded === true) db.prepare('UPDATE bookings SET reminded_at = ? WHERE id = ?').run(nowIso(), row.id);
    res.json({ booking: getBooking(db, row.id) });
  });

  // ---------- blocks (closures, breaks, days off) ----------
  r.post('/blocks', (req, res) => {
    const b = req.body || {};
    const start = intIn(b.start, 0, 1439);
    const end = intIn(b.end, 1, 1440);
    if (!isDate(b.date) || start == null || end == null || end <= start) return bad(res, 'invalid');
    let staffId = null;
    if (b.staff_id) {
      const st = db.prepare('SELECT id FROM staff WHERE id = ? AND salon_id = ? AND active = 1').get(Number(b.staff_id), req.salon.id);
      if (!st) return bad(res, 'staff_not_found', 404);
      staffId = st.id;
    }
    const info = db.prepare('INSERT INTO blocks (salon_id, staff_id, date, start_min, end_min, reason) VALUES (?, ?, ?, ?, ?, ?)').run(req.salon.id, staffId, b.date, start, end, clean(b.reason, 80) || null);
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  });

  r.delete('/blocks/:id', (req, res) => {
    const info = db.prepare('DELETE FROM blocks WHERE id = ? AND salon_id = ?').run(Number(req.params.id), req.salon.id);
    if (!info.changes) return bad(res, 'not_found', 404);
    res.json({ ok: true });
  });

  // ---------- clients ----------
  // Account deletion (app stores require it): removes the salon, every booking and the login itself.
  r.delete('/account', authLimit, (req, res) => {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    if (!verifyPassword(String(req.body?.password ?? ''), user.pass_hash)) return bad(res, 'password_wrong', 403);
    tx(db, () => {
      for (const table of ['bookings', 'blocks', 'hours', 'services', 'staff']) {
        db.prepare(`DELETE FROM ${table} WHERE salon_id = ?`).run(req.salon.id);
      }
      db.prepare('DELETE FROM salons WHERE id = ?').run(req.salon.id);
      db.prepare('DELETE FROM users WHERE id = ?').run(user.id);
    });
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  r.get('/clients', (req, res) => {
    const clients = db
      .prepare(
        `SELECT b.client_phone AS phone,
                (SELECT client_name FROM bookings x WHERE x.salon_id = b.salon_id AND x.client_phone = b.client_phone ORDER BY x.id DESC LIMIT 1) AS name,
                COUNT(*) AS total,
                SUM(b.status = 'done') AS done,
                SUM(b.status = 'no_show') AS no_shows,
                SUM(b.status = 'cancelled') AS cancelled,
                MAX(b.date) AS last_date
         FROM bookings b WHERE b.salon_id = ? GROUP BY b.client_phone ORDER BY MAX(b.id) DESC LIMIT 500`,
      )
      .all(req.salon.id);
    res.json({ clients });
  });

  return r;
}
