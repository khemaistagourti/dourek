import { t, tIn, lang, setLang, applyLang, hasSavedLang } from './i18n.js';
import { api, ApiError, errMsg, h, icon, fmtTime, fmtDate, fmtPrice, fmtDuration, comma, waLink, sheet, langButton, toast } from './common.js';

const root = document.getElementById('root');
const [, kind, key] = location.pathname.split('/');
applyLang();

if (kind === 's') bookingPage(key);
else ticketPage(key);

const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const reveal = (el) => el.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });

function fail(e) {
  document.title = 'Dourek';
  root.replaceChildren(h('div', { class: 'empty', style: 'padding-top:80px' }, h('h3', {}, errMsg(e)), h('a', { class: 'btn quiet', href: '/' }, 'Dourek')));
}

function useSalonLang(salon) {
  if (!hasSavedLang()) setLang(salon.lang, false);
}

function identity(salon, rerender) {
  const where = [salon.address, salon.city].filter(Boolean).join(comma());
  return h(
    'header',
    { class: 'bp-head' },
    h(
      'div',
      { class: 'bp-head-in' },
      h('div', { class: 'bp-id' }, h('span', { class: 'door', 'aria-hidden': 'true' }), h('div', { class: 'grow' }, h('h1', {}, salon.name), where ? h('p', {}, where) : null), langButton(rerender)),
      salon.phone
        ? h('div', { class: 'bp-contact' },
            h('a', { class: 'btn quiet small', href: `tel:${salon.phone}` }, icon('phone'), t('common.call')),
            h('a', { class: 'btn quiet small', href: waLink(salon.phone), target: '_blank', rel: 'noopener' }, icon('whatsapp'), t('common.whatsapp')))
        : null,
    ),
  );
}

// ======================= booking page =======================
async function bookingPage(slug) {
  let info;
  try {
    info = await api('GET', `/api/public/salon/${encodeURIComponent(slug)}`);
  } catch (e) {
    return fail(e);
  }
  useSalonLang(info.salon);
  const P = { service: info.services.length === 1 ? info.services[0] : null, staff: 'any', days: null, date: null, slots: null, time: null };
  const q = (path, params) => `/api/public/salon/${encodeURIComponent(slug)}/${path}?${new URLSearchParams(params)}`;
  const base = () => ({ service: P.service.id, staff: P.staff });
  let token = 0; // ignore answers that arrive after the customer already changed their mind

  const secService = h('section', { class: 'bk-sec' });
  const secStaff = h('section', { class: 'bk-sec', hidden: true });
  const secDate = h('section', { class: 'bk-sec', hidden: true });
  const secTime = h('section', { class: 'bk-sec', hidden: true });
  const secForm = h('section', { class: 'bk-sec', hidden: true });
  const form = { name: null, phone: null, notes: null };

  function paintService() {
    secService.replaceChildren(
      h('h2', {}, t('bp.service')),
      h('div', { class: 'choice', role: 'radiogroup', 'aria-label': t('bp.service') },
        info.services.map((s) =>
          h('label', {},
            h('input', { type: 'radio', name: 'service', value: s.id, checked: P.service && P.service.id === s.id, onchange: () => pickService(s) }),
            h('div', { class: 'opt grow' }, h('div', { class: 'grow' }, h('div', { class: 't' }, s.name), h('div', { class: 's num' }, fmtDuration(s.duration))), s.price != null ? h('span', { class: 'p' }, fmtPrice(s.price)) : null)))),
    );
  }

  function paintStaff() {
    secStaff.hidden = !P.service || info.staff.length < 2;
    if (secStaff.hidden) return;
    const options = [['any', t('bp.any')], ...info.staff.map((s) => [String(s.id), s.name])];
    secStaff.replaceChildren(
      h('h2', {}, t('bp.staff')),
      h('div', { class: 'pills', role: 'group' }, options.map(([id, label]) => h('button', { class: 'pill', type: 'button', 'aria-pressed': String(P.staff === id), onclick: () => pickStaff(id) }, label))),
    );
  }

  async function loadDays() {
    const mine = ++token;
    P.days = null;
    P.date = null;
    P.time = null;
    secDate.hidden = false;
    secTime.hidden = true;
    secForm.hidden = true;
    secDate.replaceChildren(h('h2', {}, t('bp.date')), h('div', { class: 'spinner', role: 'status', 'aria-label': t('common.loading') }));
    try {
      const { days } = await api('GET', q('days', base()));
      if (mine !== token) return;
      P.days = days.filter((d) => d.free > 0);
      paintDays();
    } catch (e) {
      if (mine === token) secDate.replaceChildren(h('h2', {}, t('bp.date')), h('div', { class: 'form-error' }, errMsg(e)));
    }
  }

  function paintDays() {
    if (!P.days.length) {
      secDate.replaceChildren(h('h2', {}, t('bp.date')), h('p', { class: 'muted' }, t('bp.noday')));
      return;
    }
    secDate.replaceChildren(
      h('h2', {}, t('bp.date')),
      h('div', { class: 'days', role: 'group', 'aria-label': t('bp.date') },
        P.days.map((d) =>
          h('button', { class: 'day', type: 'button', 'aria-pressed': String(P.date === d.date), 'aria-label': fmtDate(d.date), onclick: () => pickDate(d.date) },
            h('span', { class: 'wd' }, fmtDate(d.date, { weekday: 'short' })),
            h('span', { class: 'dn num' }, fmtDate(d.date, { day: 'numeric' })),
            h('span', { class: 'mo' }, fmtDate(d.date, { month: 'short' }))))),
    );
  }

  async function loadSlots() {
    const mine = ++token;
    P.time = null;
    secTime.hidden = false;
    secForm.hidden = true;
    secTime.replaceChildren(h('h2', {}, t('bp.time')), h('div', { class: 'spinner', role: 'status', 'aria-label': t('common.loading') }));
    try {
      const { slots } = await api('GET', q('slots', { ...base(), date: P.date }));
      if (mine !== token) return;
      P.slots = slots;
      paintSlots();
    } catch (e) {
      if (mine === token) secTime.replaceChildren(h('h2', {}, t('bp.time')), h('div', { class: 'form-error' }, errMsg(e)));
    }
  }

  function paintSlots() {
    secTime.replaceChildren(
      h('h2', {}, t('bp.time')),
      P.slots.length
        ? h('div', { class: 'slots', role: 'group', 'aria-label': t('bp.time') }, P.slots.map((m) => h('button', { type: 'button', 'aria-pressed': String(P.time === m), onclick: () => pickTime(m) }, fmtTime(m))))
        : h('p', { class: 'muted' }, t('bp.noslot')),
    );
  }

  const recap = h('div', { class: 'recap' });
  const err = h('div', { class: 'form-error', role: 'alert', hidden: true });
  const submit = h('button', { class: 'btn block big', type: 'submit' });

  function buildForm() {
    submit.textContent = t('bp.submit');
    form.name = h('input', { class: 'input', id: 'bp-name', maxlength: 80, autocomplete: 'name', required: true });
    form.phone = h('input', { class: 'input', id: 'bp-phone', type: 'tel', inputmode: 'tel', autocomplete: 'tel', placeholder: '20 123 456', dir: 'ltr', required: true });
    form.notes = h('input', { class: 'input', id: 'bp-notes', maxlength: 300 });
    secForm.replaceChildren(
      h('h2', {}, t('bp.you')),
      recap,
      h('form', { novalidate: true, onsubmit: send },
        err,
        h('div', { class: 'field' }, h('label', { for: 'bp-name' }, t('bp.name')), form.name),
        h('div', { class: 'field' }, h('label', { for: 'bp-phone' }, t('bp.phone')), form.phone, h('span', { class: 'hint' }, t('bp.phone.hint'))),
        h('div', { class: 'field' }, h('label', { for: 'bp-notes' }, t('bp.notes')), form.notes),
        submit),
    );
  }

  function paintRecap() {
    recap.replaceChildren(h('strong', {}, P.service.name), h('span', {}, `${fmtDate(P.date)}${comma()}`, h('strong', { class: 'num' }, fmtTime(P.time))));
  }

  async function send(e) {
    e.preventDefault();
    err.hidden = true;
    submit.disabled = true;
    try {
      const { token: tk } = await api('POST', `/api/public/salon/${encodeURIComponent(slug)}/book`, {
        service_id: P.service.id, staff_id: P.staff, date: P.date, time: P.time, name: form.name.value, phone: form.phone.value, notes: form.notes.value,
      });
      location.href = `/b/${tk}`;
    } catch (e2) {
      err.textContent = errMsg(e2);
      err.hidden = false;
      submit.disabled = false;
      if (e2 instanceof ApiError && e2.code === 'slot_taken') {
        await loadSlots();
        reveal(secTime);
      } else {
        err.scrollIntoView({ block: 'center' });
      }
    }
  }

  function pickService(s) {
    P.service = s;
    paintStaff();
    loadDays().then(() => reveal(info.staff.length > 1 ? secStaff : secDate));
  }
  function pickStaff(id) {
    P.staff = id;
    paintStaff();
    loadDays();
  }
  function pickDate(date) {
    P.date = date;
    paintDays();
    loadSlots().then(() => reveal(secTime));
  }
  function pickTime(m) {
    P.time = m;
    paintSlots();
    if (!form.name) buildForm();
    paintRecap();
    secForm.hidden = false;
    reveal(secForm);
  }

  function draw() {
    document.title = `${info.salon.name} | Dourek`;
    root.replaceChildren(identity(info.salon, () => { form.name = null; draw(); }), h('main', { class: 'bk' }, secService, secStaff, secDate, secTime, secForm));
    paintService();
    paintStaff();
    if (P.service && P.days) paintDays();
    if (P.date && P.slots) { secTime.hidden = false; paintSlots(); }
    if (P.service && !P.days) loadDays();
  }
  draw();
}

// ======================= ticket page =======================
function icsEscape(s) {
  return String(s).replace(/[\\;,]/g, (m) => `\\${m}`).replace(/\n/g, '\\n');
}

function buildIcs(b, salon, token) {
  const d = b.date.replaceAll('-', '');
  const hm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}${String(m % 60).padStart(2, '0')}00`;
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Dourek//FR', 'BEGIN:VEVENT',
    `UID:${token}@dourek`, `DTSTAMP:${stamp}`, `DTSTART:${d}T${hm(b.start_min)}`, `DTEND:${d}T${hm(b.end_min)}`,
    `SUMMARY:${icsEscape(`${b.service_name}, ${salon.name}`)}`,
    `LOCATION:${icsEscape([salon.address, salon.city].filter(Boolean).join(', '))}`,
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
}

async function ticketPage(token) {
  let data;
  try {
    data = await api('GET', `/api/public/booking/${encodeURIComponent(token)}`);
  } catch (e) {
    return fail(e);
  }
  useSalonLang(data.salon);
  draw();

  function draw() {
    const { booking: b, salon } = data;
    document.title = `${t('tk.title')} | ${salon.name}`;
    const cancelled = b.status === 'cancelled';
    const where = [salon.address, salon.city].filter(Boolean).join(comma());
    const heading = cancelled ? t('tk.cancelled') : b.status === 'confirmed' ? (b.can_cancel ? t('tk.booked') : t('tk.past')) : t(`status.${b.status}`);

    const rows = [
      [t('tk.service'), b.service_name],
      b.service_price != null ? [t('tk.price'), h('span', { class: 'price' }, fmtPrice(b.service_price))] : null,
      [t('tk.with'), b.staff_name],
      [t('tk.where'), [salon.name, where].filter(Boolean).join(comma())],
    ].filter(Boolean);

    const ics = new Blob([buildIcs(b, salon, token)], { type: 'text/calendar;charset=utf-8' });
    const waText = tIn(lang(), 'tk.wa.text', { date: fmtDate(b.date), time: fmtTime(b.start_min), service: b.service_name });
    const mapUrl = where ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${salon.name} ${where}`)}` : null;

    root.replaceChildren(
      h('main', { class: 'tk' },
        h('div', { class: 'tk-who' }, h('span', { class: 'door', 'aria-hidden': 'true' }), h('strong', {}, salon.name), langButton(draw)),
        h('h1', {}, heading),
        h('div', { class: `ticket${cancelled ? ' off' : ''}` },
          h('div', { class: 'ticket-top' },
            h('div', { class: 'ticket-label' }, t('tk.title')),
            h('div', { class: 'ticket-time num' }, fmtTime(b.start_min)),
            h('div', { class: 'ticket-date' }, fmtDate(b.date))),
          h('div', { class: 'ticket-perf' }, h('i')),
          h('div', { class: 'ticket-bottom' }, h('dl', {}, rows.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))))),
        cancelled
          ? h('div', { class: 'tk-actions' }, h('p', { class: 'tk-keep' }, t('tk.cancelled.text')), h('a', { class: 'btn block big', href: `/s/${salon.slug}` }, t('tk.again')))
          : h('div', { class: 'tk-actions' },
              h('a', { class: 'btn block', href: URL.createObjectURL(ics), download: 'dourek-rendez-vous.ics' }, icon('calendar'), t('tk.ics')),
              mapUrl ? h('a', { class: 'btn quiet block', href: mapUrl, target: '_blank', rel: 'noopener' }, icon('pin'), t('tk.map')) : null,
              salon.phone ? h('a', { class: 'btn quiet block', href: waLink(salon.phone, waText), target: '_blank', rel: 'noopener' }, icon('whatsapp'), t('tk.wa')) : null,
              b.can_cancel ? h('button', { class: 'btn danger block', type: 'button', onclick: askCancel }, t('tk.cancel')) : null),
        !cancelled ? h('p', { class: 'tk-keep' }, t('tk.keep')) : null,
      ),
    );
  }

  function askCancel() {
    sheet(t('tk.cancel.confirm'), (close) =>
      h('div', { class: 'sheet-actions' },
        h('button', { class: 'btn danger', type: 'button', onclick: async () => {
          try {
            await api('POST', `/api/public/booking/${encodeURIComponent(token)}/cancel`);
            data = await api('GET', `/api/public/booking/${encodeURIComponent(token)}`);
            close();
            draw();
          } catch (e) {
            close();
            toast(errMsg(e), true);
          }
        } }, t('tk.cancel')),
        h('button', { class: 'btn quiet', type: 'button', onclick: close }, t('common.close'))));
  }
}
