import express from 'express';
import { normalizePhone } from './phone.js';
import { rateLimit } from './auth.js';
import { BookingError, activeService, addDays, createBooking, getBooking, isDate, nowInTz, resolveStaffIds, slotsForDate, startsInFuture } from './booking.js';

const bad = (res, code, status = 400) => res.status(status).json({ error: code });
const clean = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

/** Only what a client needs to see. Never the owner's e-mail or internal ids. */
const publicSalon = (s) => ({ slug: s.slug, name: s.name, phone: s.phone, city: s.city, address: s.address, lang: s.lang, country: s.country, max_days: s.max_days });

export function publicRouter({ db }) {
  const r = express.Router();
  const bookLimit = rateLimit({ windowMs: 60 * 60 * 1000, max: 20, name: 'book' });
  const readLimit = rateLimit({ windowMs: 60 * 1000, max: 120, name: 'read' });
  r.use(readLimit);

  const loadSalon = (req, res, next) => {
    const salon = db.prepare('SELECT * FROM salons WHERE slug = ?').get(String(req.params.slug).toLowerCase());
    if (!salon) return bad(res, 'salon_not_found', 404);
    req.salon = salon;
    next();
  };

  r.get('/salon/:slug', loadSalon, (req, res) => {
    const s = req.salon;
    const services = db.prepare('SELECT id, name, duration, price FROM services WHERE salon_id = ? AND active = 1 ORDER BY id').all(s.id);
    const staff = db.prepare('SELECT id, name FROM staff WHERE salon_id = ? AND active = 1 ORDER BY id').all(s.id);
    const hours = db.prepare('SELECT weekday, open, close FROM hours WHERE salon_id = ? ORDER BY weekday').all(s.id);
    const now = nowInTz(s.tz);
    res.json({ salon: publicSalon(s), services, staff, hours, today: now.date });
  });

  // Which days in the booking window still have at least one free slot.
  r.get('/salon/:slug/days', loadSalon, (req, res) => {
    const service = activeService(db, req.salon, req.query.service);
    if (!service) return bad(res, 'service_not_found', 404);
    const staffIds = resolveStaffIds(db, req.salon, req.query.staff);
    if (!staffIds.length) return bad(res, 'staff_not_found', 404);
    const today = nowInTz(req.salon.tz).date;
    const days = [];
    for (let i = 0; i <= req.salon.max_days; i++) {
      const date = addDays(today, i);
      const n = slotsForDate(db, req.salon, { date, duration: service.duration, staffIds }).length;
      days.push({ date, free: n });
    }
    res.json({ days });
  });

  r.get('/salon/:slug/slots', loadSalon, (req, res) => {
    const service = activeService(db, req.salon, req.query.service);
    if (!service) return bad(res, 'service_not_found', 404);
    if (!isDate(req.query.date)) return bad(res, 'date_invalid');
    const staffIds = resolveStaffIds(db, req.salon, req.query.staff);
    if (!staffIds.length) return bad(res, 'staff_not_found', 404);
    const slots = slotsForDate(db, req.salon, { date: req.query.date, duration: service.duration, staffIds });
    res.json({ slots: slots.map((s) => s.t) });
  });

  r.post('/salon/:slug/book', bookLimit, loadSalon, (req, res) => {
    const b = req.body || {};
    const name = clean(b.name, 80);
    if (!name) return bad(res, 'name_required');
    const phone = normalizePhone(b.phone, req.salon.country);
    if (!phone) return bad(res, 'phone_invalid');
    try {
      const booking = createBooking(db, req.salon, {
        service_id: b.service_id,
        staff_id: b.staff_id,
        date: b.date,
        time: b.time,
        name,
        phone,
        notes: clean(b.notes, 300),
      });
      res.status(201).json({ token: booking.token });
    } catch (e) {
      if (e instanceof BookingError) return bad(res, e.code, e.status);
      throw e;
    }
  });

  const loadBooking = (req, res, next) => {
    const row = db.prepare('SELECT id, salon_id FROM bookings WHERE token = ?').get(String(req.params.token));
    if (!row) return bad(res, 'booking_not_found', 404);
    req.booking = getBooking(db, row.id);
    req.salon = db.prepare('SELECT * FROM salons WHERE id = ?').get(row.salon_id);
    next();
  };

  r.get('/booking/:token', loadBooking, (req, res) => {
    const { client_phone, id, reminded_at, source, service_id, staff_id, ...b } = req.booking;
    res.json({ booking: { ...b, can_cancel: b.status === 'confirmed' && startsInFuture(req.salon, req.booking) }, salon: publicSalon(req.salon) });
  });

  r.post('/booking/:token/cancel', loadBooking, (req, res) => {
    if (req.booking.status === 'cancelled') return res.json({ ok: true });
    if (req.booking.status !== 'confirmed' || !startsInFuture(req.salon, req.booking)) return bad(res, 'too_late', 409);
    db.prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ?").run(req.booking.id);
    res.json({ ok: true });
  });

  return r;
}
