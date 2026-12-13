import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server.js';
import { addDays, nowInTz, weekdayOf } from '../src/booking.js';
import { normalizePhone } from '../src/phone.js';

let server;
let base;

before(() => {
  const { app } = createApp({ dataDir: ':memory:' });
  server = app.listen(0);
  base = `http://localhost:${server.address().port}`;
});
after(() => server.close());

/** Small client that keeps its own cookie, like a browser tab. */
function client() {
  let cookie = '';
  return async (method, url, body, headers = {}) => {
    const res = await fetch(base + url, {
      method,
      headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}), ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* not json */ }
    return { status: res.status, json };
  };
}

const signupBody = (over = {}) => ({
  email: 'amel@example.com', password: 'motdepasse1', salon_name: 'Salon Amel', phone: '20 123 456', city: 'Tunis', kind: 'women', lang: 'fr', ...over,
});

/** First day from the day after tomorrow on that is not a Sunday (default closing day). */
function openDay(tz = 'Africa/Tunis', skip = 2) {
  let d = addDays(nowInTz(tz).date, skip);
  while (weekdayOf(d) === 0) d = addDays(d, 1);
  return d;
}

test('phone numbers are normalised to E.164', () => {
  assert.equal(normalizePhone('20 123 456'), '+21620123456');
  assert.equal(normalizePhone('٢٠١٢٣٤٥٦'), '+21620123456');
  assert.equal(normalizePhone('+216 20 123 456'), '+21620123456');
  assert.equal(normalizePhone('0021620123456'), '+21620123456');
  assert.equal(normalizePhone('0661234567', 'DZ'), '+213661234567');
  assert.equal(normalizePhone('12345'), null);
  assert.equal(normalizePhone('abc'), null);
  assert.equal(normalizePhone('10 123 456'), null); // Tunisian numbers never start with 1
});

test('owner endpoints refuse anonymous callers and foreign origins', async () => {
  const c = client();
  assert.equal((await c('GET', '/api/me')).status, 401);
  assert.equal((await c('GET', '/api/bookings?from=2026-01-01')).status, 401);
  const r = await c('POST', '/api/auth/login', { email: 'x@y.zz', password: 'whatever1' }, { origin: 'https://evil.example' });
  assert.equal(r.status, 403);
});

test('signup validates input, creates a salon with starter data, and logs in', async () => {
  const c = client();
  assert.equal((await c('POST', '/api/auth/signup', signupBody({ email: 'nope' }))).json.error, 'email_invalid');
  assert.equal((await c('POST', '/api/auth/signup', signupBody({ password: 'short' }))).json.error, 'password_short');
  assert.equal((await c('POST', '/api/auth/signup', signupBody({ phone: '123' }))).json.error, 'phone_invalid');
  assert.equal((await c('POST', '/api/auth/signup', signupBody({ salon_name: '  ' }))).json.error, 'name_required');

  const ok = await c('POST', '/api/auth/signup', signupBody());
  assert.equal(ok.status, 201);
  assert.equal(ok.json.salon.slug, 'salon-amel');
  assert.equal(ok.json.salon.phone, '+21620123456');
  assert.equal(ok.json.services.length, 5);
  assert.equal(ok.json.staff.length, 1);
  assert.equal(ok.json.hours.find((h) => h.weekday === 0).open, null, 'Sunday closed by default');
  assert.equal(ok.json.hours.find((h) => h.weekday === 2).open, 540);
  assert.equal(ok.json.salon.pass_hash, undefined);

  assert.equal((await c('GET', '/api/me')).status, 200);
  assert.equal((await c('POST', '/api/auth/signup', signupBody())).json.error, 'email_taken');

  const other = client();
  assert.equal((await other('POST', '/api/auth/login', { email: 'amel@example.com', password: 'mauvais' })).status, 401);
  assert.equal((await other('POST', '/api/auth/login', { email: 'amel@example.com', password: 'motdepasse1' })).status, 200);
  await other('POST', '/api/auth/logout');
});

test('Arabic salon names still get a usable address', async () => {
  const c = client();
  const r = await c('POST', '/api/auth/signup', signupBody({ email: 'ar@example.com', salon_name: 'صالون ليلى', lang: 'ar', kind: 'barber' }));
  assert.equal(r.status, 201);
  assert.match(r.json.salon.slug, /^salon-\d{4}$/);
  assert.equal(r.json.staff[0].name, 'أنا');
});

test('full booking flow: slots, booking, double-booking, overlap, cancel', async () => {
  const owner = client();
  await owner('POST', '/api/auth/signup', signupBody({ email: 'flow@example.com', salon_name: 'Flow Salon', kind: 'barber' }));
  const pub = client();
  const salon = (await pub('GET', '/api/public/salon/flow-salon')).json;
  assert.equal(salon.salon.name, 'Flow Salon');
  assert.equal(salon.salon.email, undefined);
  const coupe = salon.services.find((s) => s.name === 'Coupe homme'); // 30 min
  const combo = salon.services.find((s) => s.name === 'Coupe + barbe'); // 45 min
  const date = openDay();

  const slots = (await pub('GET', `/api/public/salon/flow-salon/slots?service=${coupe.id}&staff=any&date=${date}`)).json.slots;
  assert.equal(slots[0], 540, 'first slot is opening time');
  assert.equal(slots.at(-1), 19 * 60 - 30, 'last slot ends exactly at closing time');

  const book = (service, time, over = {}) =>
    pub('POST', '/api/public/salon/flow-salon/book', { service_id: service.id, staff_id: 'any', date, time, name: 'Karim', phone: '98 765 432', ...over });

  const first = await book(combo, 600); // 10:00-10:45
  assert.equal(first.status, 201);
  assert.ok(first.json.token.length >= 12);

  assert.equal((await book(coupe, 600, { phone: '55 111 222' })).json.error, 'slot_taken');
  assert.equal((await book(coupe, 630, { phone: '55 111 222' })).json.error, 'slot_taken', '10:30 overlaps the 45 min booking');
  const after = (await pub('GET', `/api/public/salon/flow-salon/slots?service=${coupe.id}&staff=any&date=${date}`)).json.slots;
  for (const t of [585, 600, 615, 630]) assert.ok(!after.includes(t), `${t} overlaps the 10:00-10:45 booking`);
  for (const t of [540, 555, 570]) assert.ok(after.includes(t), `${t} ends by 10:00 so it stays free`);
  assert.ok(after.includes(645), '10:45 is free again');

  const ticket = (await pub('GET', `/api/public/booking/${first.json.token}`)).json;
  assert.equal(ticket.booking.service_name, 'Coupe + barbe');
  assert.equal(ticket.booking.client_phone, undefined, 'phone is not echoed to the public page');
  assert.equal(ticket.booking.can_cancel, true);

  const cancel = await pub('POST', `/api/public/booking/${first.json.token}/cancel`);
  assert.equal(cancel.status, 200);
  const freed = (await pub('GET', `/api/public/salon/flow-salon/slots?service=${coupe.id}&staff=any&date=${date}`)).json.slots;
  assert.ok(freed.includes(600), 'cancelled slot is bookable again');
  assert.equal((await pub('GET', '/api/public/booking/nope')).status, 404);
});

test('opening hours, breaks, blocks and the booking horizon are respected', async () => {
  const owner = client();
  await owner('POST', '/api/auth/signup', signupBody({ email: 'hours@example.com', salon_name: 'Hours Salon', kind: 'barber' }));
  const pub = client();
  const { services } = (await pub('GET', '/api/public/salon/hours-salon')).json;
  const svc = services[0]; // 30 min
  const date = openDay();
  const wd = weekdayOf(date);

  const hours = (await owner('GET', '/api/me')).json.hours.map((h) => (h.weekday === wd ? { ...h, open: 600, close: 1020, break_start: 780, break_end: 840 } : h));
  assert.equal((await owner('PUT', '/api/hours', { hours })).status, 200);
  let slots = (await pub('GET', `/api/public/salon/hours-salon/slots?service=${svc.id}&staff=any&date=${date}`)).json.slots;
  assert.equal(slots[0], 600);
  assert.ok(!slots.includes(780) && !slots.includes(810), 'lunch break has no slots');
  assert.ok(slots.includes(840) && slots.includes(750), 'slots resume after the break and may end exactly when it starts');
  assert.ok(!slots.includes(765), 'a slot that would run into the break is not offered');
  assert.equal(slots.at(-1), 1020 - 30);

  assert.equal((await owner('PUT', '/api/hours', { hours: hours.map((h) => (h.weekday === wd ? { ...h, open: 900, close: 600 } : h)) })).json.error, 'hours_invalid');

  assert.equal((await owner('POST', '/api/blocks', { date, start: 600, end: 660, reason: 'Dentiste' })).status, 201);
  slots = (await pub('GET', `/api/public/salon/hours-salon/slots?service=${svc.id}&staff=any&date=${date}`)).json.slots;
  assert.ok(!slots.includes(600) && !slots.includes(645) && slots.includes(660));

  const sunday = (() => { let d = addDays(nowInTz('Africa/Tunis').date, 1); while (weekdayOf(d) !== 0) d = addDays(d, 1); return d; })();
  assert.deepEqual((await pub('GET', `/api/public/salon/hours-salon/slots?service=${svc.id}&staff=any&date=${sunday}`)).json.slots, []);
  const far = addDays(nowInTz('Africa/Tunis').date, 200);
  assert.deepEqual((await pub('GET', `/api/public/salon/hours-salon/slots?service=${svc.id}&staff=any&date=${far}`)).json.slots, []);
  const yesterday = addDays(nowInTz('Africa/Tunis').date, -1);
  assert.deepEqual((await pub('GET', `/api/public/salon/hours-salon/slots?service=${svc.id}&staff=any&date=${yesterday}`)).json.slots, []);
  assert.equal((await pub('GET', `/api/public/salon/hours-salon/slots?service=${svc.id}&staff=any&date=2026-02-31`)).json.error, 'date_invalid');

  const days = (await pub('GET', `/api/public/salon/hours-salon/days?service=${svc.id}&staff=any`)).json.days;
  assert.equal(days.length, 31);
  assert.equal(days.find((d) => d.date === sunday).free, 0);
  assert.ok(days.find((d) => d.date === date).free > 0);
});

test('two staff members share the load; a third booking at the same time is refused', async () => {
  const owner = client();
  await owner('POST', '/api/auth/signup', signupBody({ email: 'team@example.com', salon_name: 'Team Salon', kind: 'barber' }));
  const added = await owner('POST', '/api/staff', { name: 'Sami' });
  assert.equal(added.status, 201);
  const pub = client();
  const info = (await pub('GET', '/api/public/salon/team-salon')).json;
  assert.equal(info.staff.length, 2);
  const svc = info.services[0];
  const date = openDay();
  const book = (staff, phone) => pub('POST', '/api/public/salon/team-salon/book', { service_id: svc.id, staff_id: staff, date, time: 720, name: 'Client', phone });

  const a = await book('any', '21 000 001');
  const b = await book('any', '21 000 002');
  assert.equal(a.status, 201);
  assert.equal(b.status, 201);
  assert.equal((await book('any', '21 000 003')).json.error, 'slot_taken');

  const day = (await owner('GET', `/api/bookings?from=${date}&to=${date}`)).json.bookings;
  assert.equal(day.length, 2);
  assert.notEqual(day[0].staff_id, day[1].staff_id, 'the two bookings went to different people');

  // Asking for a specific person who is busy fails; the other one still works after cancellation of nothing.
  assert.equal((await book(String(day[0].staff_id), '21 000 004')).json.error, 'slot_taken');
});

test('a phone number cannot hold more than three upcoming bookings (spam guard)', async () => {
  const owner = client();
  await owner('POST', '/api/auth/signup', signupBody({ email: 'spam@example.com', salon_name: 'Spam Salon', kind: 'barber' }));
  const pub = client();
  const svc = (await pub('GET', '/api/public/salon/spam-salon')).json.services[0];
  const date = openDay();
  const times = [540, 600, 660, 720];
  const results = [];
  for (const time of times) {
    results.push((await pub('POST', '/api/public/salon/spam-salon/book', { service_id: svc.id, staff_id: 'any', date, time, name: 'Same', phone: '22 333 444' })).json.error || 'ok');
  }
  assert.deepEqual(results, ['ok', 'ok', 'ok', 'too_many_bookings']);
});

test('owner manages bookings, clients and cannot touch another salon', async () => {
  const a = client();
  const b = client();
  await a('POST', '/api/auth/signup', signupBody({ email: 'a@example.com', salon_name: 'Salon A', kind: 'women' }));
  await b('POST', '/api/auth/signup', signupBody({ email: 'b@example.com', salon_name: 'Salon B', kind: 'women' }));
  const svcA = (await a('GET', '/api/me')).json.services[0];
  const date = openDay();

  const created = await a('POST', '/api/bookings', { service_id: svcA.id, staff_id: 'any', date, time: 540, name: 'Walk In', phone: '97 111 222' });
  assert.equal(created.status, 201);
  const id = created.json.booking.id;
  assert.equal(created.json.booking.source, 'owner');

  assert.equal((await b('PATCH', `/api/bookings/${id}`, { status: 'done' })).status, 404, 'salon B cannot edit salon A bookings');
  assert.equal((await b('GET', `/api/bookings?from=${date}&to=${date}`)).json.bookings.length, 0);

  assert.equal((await a('PATCH', `/api/bookings/${id}`, { status: 'no_show' })).json.booking.status, 'no_show');
  assert.equal((await a('PATCH', `/api/bookings/${id}`, { reminded: true })).json.booking.reminded_at !== null, true);
  assert.equal((await a('PATCH', `/api/bookings/${id}`, { status: 'weird' })).status, 400);

  const clients = (await a('GET', '/api/clients')).json.clients;
  assert.equal(clients.length, 1);
  assert.equal(clients[0].no_shows, 1);
  assert.equal(clients[0].phone, '+21697111222');

  // Reopening a cancelled booking onto a slot someone else took is refused.
  await a('PATCH', `/api/bookings/${id}`, { status: 'cancelled' });
  const second = await a('POST', '/api/bookings', { service_id: svcA.id, staff_id: 'any', date, time: 540, name: 'Other', phone: '97 111 333' });
  assert.equal(second.status, 201);
  assert.equal((await a('PATCH', `/api/bookings/${id}`, { status: 'confirmed' })).json.error, 'slot_taken');

  // Services and staff: soft delete, but never the last one.
  const me = (await a('GET', '/api/me')).json;
  for (const s of me.services.slice(1)) assert.equal((await a('DELETE', `/api/services/${s.id}`)).status, 200);
  assert.equal((await a('DELETE', `/api/services/${me.services[0].id}`)).json.error, 'last_service');
  assert.equal((await a('DELETE', `/api/staff/${me.staff[0].id}`)).json.error, 'last_staff');
  const oldBooking = (await a('GET', `/api/bookings?from=${date}&to=${date}`)).json.bookings.find((x) => x.id === id);
  assert.ok(oldBooking.service_name, 'history keeps the service name after the service changes');
});

test('salon settings: slug, language and validation', async () => {
  const a = client();
  await a('POST', '/api/auth/signup', signupBody({ email: 's1@example.com', salon_name: 'Settings One', kind: 'beauty' }));
  const b = client();
  await b('POST', '/api/auth/signup', signupBody({ email: 's2@example.com', salon_name: 'Settings Two', kind: 'beauty' }));

  assert.equal((await a('PUT', '/api/salon', { slug: 'settings-two' })).json.error, 'slug_taken');
  assert.equal((await a('PUT', '/api/salon', { slug: 'Bad Slug!' })).json.error, 'slug_invalid');
  const ok = await a('PUT', '/api/salon', { slug: 'chez-leila', address: '12 rue de Marseille', lang: 'ar', min_notice: 120, slot_step: 30 });
  assert.equal(ok.json.salon.slug, 'chez-leila');
  assert.equal(ok.json.salon.slot_step, 30);
  assert.equal((await a('PUT', '/api/salon', { slot_step: 7 })).status, 400);
  assert.equal((await fetch(`${base}/api/public/salon/chez-leila`)).status, 200);
  assert.equal((await fetch(`${base}/api/public/salon/settings-one`)).status, 404, 'old address stops working');
});

test('deleting the account removes the salon, its bookings and the login', async () => {
  const c = client();
  const ok = await c('POST', '/api/auth/signup', signupBody({ email: 'gone@example.com', salon_name: 'Salon Parti' }));
  assert.equal(ok.status, 201);
  const slug = ok.json.salon.slug;
  const svc = ok.json.services[0];
  const day = openDay();
  const booked = await c('POST', '/api/bookings', { service_id: svc.id, staff_id: 'any', date: day, time: 600, name: 'Client Test', phone: '98 765 432' });
  assert.equal(booked.status, 201);

  assert.equal((await c('DELETE', '/api/account', { password: 'mauvaismotdepasse' })).json.error, 'password_wrong');
  assert.equal((await c('GET', '/api/me')).status, 200); // still there after a wrong password

  assert.equal((await c('DELETE', '/api/account', { password: 'motdepasse1' })).status, 200);
  assert.equal((await c('GET', '/api/me')).status, 401);
  assert.equal((await client()('GET', `/api/public/salon/${slug}`)).status, 404);
  assert.equal((await client()('POST', '/api/auth/login', { email: 'gone@example.com', password: 'motdepasse1' })).status, 401);
  // the freed email can be used again
  assert.equal((await client()('POST', '/api/auth/signup', signupBody({ email: 'gone@example.com', salon_name: 'Salon Parti' }))).status, 201);
});
