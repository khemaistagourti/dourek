import crypto from 'node:crypto';
import { tx, nowIso } from './db.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isDate(s) {
  if (typeof s !== 'string' || !DATE_RE.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function weekdayOf(date) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sunday
}

export function addDays(date, n) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** Current local date + minutes since midnight in the salon's time zone. */
export function nowInTz(tz, at = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(at)
      .map((p) => [p.type, p.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}

export const hhmm = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

const overlaps = (aStart, aEnd, bStart, bEnd) => aStart < bEnd && aEnd > bStart;

export class BookingError extends Error {
  constructor(code, status = 400) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

/**
 * Free start times for one day.
 * Returns [{ t: minutes, staff: [staffId, ...] }] sorted by t.
 * `owner: true` ignores the minimum notice, the booking horizon and the "already past" rule,
 * so the owner can log a walk-in or book far ahead.
 */
export function slotsForDate(db, salon, { date, duration, staffIds, owner = false }) {
  const now = nowInTz(salon.tz);
  if (date < now.date) return [];
  if (!owner && date > addDays(now.date, salon.max_days)) return [];

  const hours = db.prepare('SELECT * FROM hours WHERE salon_id = ? AND weekday = ?').get(salon.id, weekdayOf(date));
  if (!hours || hours.open == null || hours.close == null) return [];

  const busyRows = db
    .prepare("SELECT staff_id, start_min AS s, end_min AS e FROM bookings WHERE salon_id = ? AND date = ? AND status != 'cancelled'")
    .all(salon.id, date);
  const blockRows = db.prepare('SELECT staff_id, start_min AS s, end_min AS e FROM blocks WHERE salon_id = ? AND date = ?').all(salon.id, date);

  const minStart = owner || date > now.date ? 0 : now.minutes + salon.min_notice;
  const byTime = new Map();

  for (const sid of staffIds) {
    const busy = [
      ...busyRows.filter((b) => b.staff_id === sid),
      ...blockRows.filter((b) => b.staff_id === sid || b.staff_id === null),
    ].map((b) => ({ s: b.s, e: b.e }));
    if (hours.break_start != null && hours.break_end != null) busy.push({ s: hours.break_start, e: hours.break_end });

    for (let t = hours.open; t + duration <= hours.close; t += salon.slot_step) {
      if (t < minStart) continue;
      if (busy.some((b) => overlaps(t, t + duration, b.s, b.e))) continue;
      if (!byTime.has(t)) byTime.set(t, []);
      byTime.get(t).push(sid);
    }
  }
  return [...byTime.entries()].sort((a, b) => a[0] - b[0]).map(([t, staff]) => ({ t, staff }));
}

export function resolveStaffIds(db, salon, staffParam) {
  if (staffParam == null || staffParam === 'any' || staffParam === '') {
    return db.prepare('SELECT id FROM staff WHERE salon_id = ? AND active = 1 ORDER BY id').all(salon.id).map((r) => r.id);
  }
  const row = db.prepare('SELECT id FROM staff WHERE id = ? AND salon_id = ? AND active = 1').get(Number(staffParam), salon.id);
  return row ? [row.id] : [];
}

export function activeService(db, salon, id) {
  return db.prepare('SELECT * FROM services WHERE id = ? AND salon_id = ? AND active = 1').get(Number(id), salon.id);
}

/**
 * Create a booking atomically. Throws BookingError with a stable code the UI translates.
 * input: { service_id, staff_id ('any' | id), date, time (minutes), name, phone (E.164), notes }
 */
export function createBooking(db, salon, input, { owner = false } = {}) {
  const service = activeService(db, salon, input.service_id);
  if (!service) throw new BookingError('service_not_found', 404);
  if (!isDate(input.date)) throw new BookingError('date_invalid');
  if (!Number.isInteger(input.time) || input.time < 0 || input.time >= 1440) throw new BookingError('time_invalid');

  const staffIds = resolveStaffIds(db, salon, input.staff_id);
  if (!staffIds.length) throw new BookingError('staff_not_found', 404);

  return tx(db, () => {
    if (!owner) {
      const upcoming = db
        .prepare("SELECT COUNT(*) AS n FROM bookings WHERE salon_id = ? AND client_phone = ? AND status = 'confirmed' AND date >= ?")
        .get(salon.id, input.phone, nowInTz(salon.tz).date).n;
      if (upcoming >= 3) throw new BookingError('too_many_bookings', 429);
    }

    const slots = slotsForDate(db, salon, { date: input.date, duration: service.duration, staffIds, owner });
    const slot = slots.find((s) => s.t === input.time);
    if (!slot) throw new BookingError('slot_taken', 409);

    // "Any staff": give the booking to whoever has the lightest day, ties to the lowest id.
    let staffId = slot.staff[0];
    if (slot.staff.length > 1) {
      const load = db.prepare("SELECT staff_id, COUNT(*) AS n FROM bookings WHERE salon_id = ? AND date = ? AND status != 'cancelled' GROUP BY staff_id").all(salon.id, input.date);
      const count = (id) => load.find((l) => l.staff_id === id)?.n || 0;
      staffId = [...slot.staff].sort((a, b) => count(a) - count(b) || a - b)[0];
    }

    const token = crypto.randomBytes(12).toString('base64url');
    const info = db
      .prepare(
        `INSERT INTO bookings (salon_id, staff_id, service_id, service_name, service_price, date, start_min, end_min,
           client_name, client_phone, notes, status, source, token, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', ?, ?, ?)`,
      )
      .run(salon.id, staffId, service.id, service.name, service.price, input.date, input.time, input.time + service.duration,
        input.name, input.phone, input.notes || null, owner ? 'owner' : 'online', token, nowIso());
    return getBooking(db, Number(info.lastInsertRowid));
  });
}

export function getBooking(db, id) {
  return db
    .prepare(
      `SELECT b.id, b.token, b.date, b.start_min, b.end_min, b.status, b.source, b.notes, b.reminded_at,
              b.client_name, b.client_phone, b.service_id, b.service_name, b.service_price, b.staff_id,
              s.name AS staff_name
       FROM bookings b JOIN staff s ON s.id = b.staff_id WHERE b.id = ?`,
    )
    .get(id);
}

export function startsInFuture(salon, booking) {
  const now = nowInTz(salon.tz);
  return booking.date > now.date || (booking.date === now.date && booking.start_min > now.minutes);
}
