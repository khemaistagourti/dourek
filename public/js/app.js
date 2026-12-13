import { t, tIn, lang, setLang, applyLang } from './i18n.js';
import {
  api, ApiError, errMsg, h, icon, fmtTime, parseTime, fmtDate, addDays, nowIn, weekdayOfDate, weekdayName,
  fmtPrice, fmtDuration, comma, fmtPhone, waLink, bookingMessage, toast, sheet, langButton, brand, debounce,
} from './common.js';
import qrcode from './vendor/qrcode.mjs';

// Lets the installed app show an offline page instead of a browser error.
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});

const root = document.getElementById('root');

const S = {
  me: null,
  tab: 'agenda',
  date: null,
  authMode: new URLSearchParams(location.search).has('signup') ? 'signup' : 'login',
  salonTab: 'services',
  remindDay: 'tomorrow',
  clientQuery: '',
};
let mainEl = null;
let badgeEl = null;
let paintToken = 0;

const today = () => nowIn(S.me.salon.tz).date;
const pageUrl = () => `${location.origin}/s/${S.me.salon.slug}`;

// ---------- boot ----------
applyLang();
boot();

async function boot() {
  try {
    S.me = await api('GET', '/api/me');
    S.date = today();
  } catch (e) {
    if (!(e instanceof ApiError && e.status === 401)) {
      root.replaceChildren(errorBlock(e, boot));
      return;
    }
  }
  render();
}

function render() {
  document.title = S.me ? `${S.me.salon.name} | Dourek` : 'Dourek';
  if (!S.me) {
    root.replaceChildren(authView());
    return;
  }
  mainEl = h('main', { class: 'main', id: 'main' });
  root.replaceChildren(h('div', { class: 'shell' }, topbar(), tabbar(), mainEl));
  paintMain();
  refreshBadge();
}

function errorBlock(e, retry) {
  return h('div', { class: 'empty' }, h('h3', {}, errMsg(e)), h('button', { class: 'btn', type: 'button', onclick: retry }, t('common.retry')));
}

function onApiError(e, retry) {
  if (e instanceof ApiError && e.status === 401) {
    S.me = null;
    render();
    toast(t('err.unauthorized'), true);
    return;
  }
  if (retry) mainEl.replaceChildren(errorBlock(e, retry));
  else toast(errMsg(e), true);
}

/** Run an action, show its error as a toast, and tell the caller whether it worked. */
async function attempt(fn) {
  try {
    return { ok: true, value: await fn() };
  } catch (e) {
    onApiError(e);
    return { ok: false, error: e };
  }
}

async function reloadMe() {
  S.me = await api('GET', '/api/me');
}

// ---------- shell ----------
function topbar() {
  return h(
    'header',
    { class: 'topbar' },
    h('span', { class: 'door', 'aria-hidden': 'true' }),
    h('div', { class: 'salon-name' }, S.me.salon.name),
    langButton(render),
    h('button', { class: 'iconbtn', type: 'button', 'aria-label': t('nav.logout'), title: t('nav.logout'), onclick: logout }, icon('logout', 'flip')),
  );
}

async function logout() {
  await api('POST', '/api/auth/logout').catch(() => {});
  S.me = null;
  render();
}

const TABS = [
  ['agenda', 'nav.agenda', 'calendar'],
  ['reminders', 'nav.reminders', 'bell'],
  ['clients', 'nav.clients', 'users'],
  ['salon', 'nav.salon', 'scissors'],
  ['share', 'nav.share', 'share'],
];

function tabbar() {
  badgeEl = h('span', { class: 'badge', hidden: true });
  return h(
    'nav',
    { class: 'tabbar', 'aria-label': 'Navigation' },
    TABS.map(([id, label, ic]) =>
      h('button', { type: 'button', 'aria-current': S.tab === id ? 'page' : null, onclick: () => go(id) }, icon(ic), h('span', {}, t(label)), id === 'reminders' ? badgeEl : null),
    ),
  );
}

function go(tab) {
  if (S.tab === tab) return;
  S.tab = tab;
  document.querySelectorAll('.tabbar button').forEach((b, i) => (TABS[i][0] === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
  paintMain();
  window.scrollTo(0, 0);
}

async function refreshBadge() {
  try {
    const d = addDays(today(), 1);
    const { bookings } = await api('GET', `/api/bookings?from=${d}&to=${d}`);
    const n = bookings.filter((b) => b.status === 'confirmed' && !b.reminded_at).length;
    if (badgeEl) {
      badgeEl.textContent = String(n);
      badgeEl.hidden = n === 0;
    }
  } catch { /* the badge is a nicety */ }
}

const VIEWS = { agenda: agendaView, reminders: remindersView, clients: clientsView, salon: salonView, share: shareView };

async function paintMain() {
  const token = ++paintToken;
  mainEl.replaceChildren(h('div', { class: 'spinner', role: 'status', 'aria-label': t('common.loading') }));
  try {
    const node = await VIEWS[S.tab]();
    if (token === paintToken) mainEl.replaceChildren(node);
  } catch (e) {
    if (token === paintToken) onApiError(e, paintMain);
  }
}

// ---------- auth ----------
function authView() {
  const signup = S.authMode === 'signup';
  const err = h('div', { class: 'form-error', role: 'alert', hidden: true });
  const f = {};
  const field = (id, label, input, hint) =>
    h('div', { class: 'field' }, h('label', { for: id }, label), input, hint ? h('span', { class: 'hint' }, hint) : null);
  const input = (id, props) => (f[id] = h('input', { class: 'input', id, name: id, ...props }));

  const kindChoices = h(
    'div',
    { class: 'choice', role: 'radiogroup' },
    ['barber', 'women', 'beauty'].map((k, i) =>
      h('label', {}, h('input', { type: 'radio', name: 'kind', value: k, checked: i === 0 }), h('span', {}, t(`auth.kind.${k}`))),
    ),
  );
  const countrySel = h('select', { class: 'select', id: 'country', name: 'country' }, ['TN', 'DZ', 'MA'].map((c) => h('option', { value: c }, t(`country.${c}`))));

  const form = h(
    'form',
    { novalidate: true, onsubmit: submit },
    err,
    signup ? field('salon_name', t('auth.salon'), input('salon_name', { autocomplete: 'organization', required: true, maxlength: 80 })) : null,
    signup ? h('div', { class: 'field' }, h('span', { class: 'lab' }, t('auth.kind')), kindChoices) : null,
    signup ? h('div', { class: 'row2' }, field('country', t('auth.country'), countrySel), field('city', t('auth.city'), input('city', { autocomplete: 'address-level2', maxlength: 60 }))) : null,
    signup ? field('phone', t('auth.phone'), input('phone', { type: 'tel', inputmode: 'tel', autocomplete: 'tel', placeholder: '20 123 456', dir: 'ltr' })) : null,
    field('email', t('auth.email'), input('email', { type: 'email', autocomplete: 'email', inputmode: 'email', required: true, dir: 'ltr' })),
    field('password', t('auth.password'), input('password', { type: 'password', autocomplete: signup ? 'new-password' : 'current-password', required: true, minlength: 8 }), signup ? t('auth.password.hint') : null),
    h('button', { class: 'btn block big', type: 'submit' }, signup ? t('auth.signup.btn') : t('auth.login.btn')),
  );

  async function submit(e) {
    e.preventDefault();
    err.hidden = true;
    const btn = form.querySelector('button[type=submit]');
    btn.disabled = true;
    const body = { email: f.email.value, password: f.password.value };
    if (signup) {
      Object.assign(body, {
        salon_name: f.salon_name.value,
        phone: f.phone.value,
        city: f.city.value,
        country: countrySel.value,
        kind: form.querySelector('input[name=kind]:checked').value,
        lang: lang(),
      });
    }
    try {
      S.me = await api('POST', signup ? '/api/auth/signup' : '/api/auth/login', body);
      S.date = today();
      S.tab = 'agenda';
      history.replaceState(null, '', '/app');
      render();
      if (signup) toast(t('srv.hint'));
    } catch (e2) {
      err.textContent = errMsg(e2);
      err.hidden = false;
      btn.disabled = false;
    }
  }

  const other = h(
    'p',
    { class: 'switchrow' },
    signup ? t('auth.to.login') : t('auth.to.signup'),
    ' ',
    h('button', { class: 'linkbtn', type: 'button', onclick: () => { S.authMode = signup ? 'login' : 'signup'; render(); } }, signup ? t('auth.to.login.link') : t('auth.to.signup.link')),
  );

  return h(
    'div',
    { class: 'authwrap' },
    h(
      'div',
      { class: 'authcard' },
      h('div', { class: 'top' }, brand('/'), langButton(render)),
      h('h1', {}, signup ? t('auth.signup.title') : t('auth.login.title')),
      h('p', { class: 'lead' }, signup ? t('auth.signup.lead') : t('auth.login.lead')),
      h('div', { class: 'panel' }, form),
      other,
    ),
  );
}

// ---------- shared small pieces ----------
function statusChip(b) {
  if (b.status === 'confirmed') return null;
  return h('span', { class: `chip ${b.status}` }, b.status === 'done' ? icon('check') : null, t(`status.${b.status}`));
}

function seg(options, current, onPick) {
  const el = h(
    'div',
    { class: 'seg', role: 'group' },
    options.map(([id, label]) => h('button', { type: 'button', 'aria-pressed': String(current === id), onclick: () => onPick(id) }, label)),
  );
  // a long row scrolls sideways: keep the chosen option in view after each repaint
  requestAnimationFrame(() => el.querySelector('[aria-pressed=true]')?.scrollIntoView({ inline: 'center', block: 'nearest' }));
  return el;
}

function askConfirm(message, label, danger = true) {
  return new Promise((resolve) => {
    let answered = false;
    sheet(
      message,
      (close) =>
        h(
          'div',
          { class: 'sheet-actions' },
          h('button', { class: `btn ${danger ? 'danger' : ''}`, type: 'button', onclick: () => { answered = true; close(); resolve(true); } }, label),
          h('button', { class: 'btn quiet', type: 'button', onclick: close }, t('common.close')),
        ),
      { onClose: () => !answered && resolve(false) },
    );
  });
}

function waButton(label, href, onclick, quiet = false) {
  return h('a', { class: `btn ${quiet ? 'quiet' : 'wa'} block`, href, target: '_blank', rel: 'noopener', onclick }, icon('whatsapp'), label);
}

// ---------- agenda ----------
async function agendaView() {
  const d = S.date;
  const { bookings, blocks } = await api('GET', `/api/bookings?from=${d}&to=${d}`);
  const hoursToday = S.me.hours.find((x) => x.weekday === weekdayOfDate(d));
  const closed = !hoursToday || hoursToday.open == null;
  const live = bookings.filter((b) => b.status !== 'cancelled').length;
  const t0 = today();
  const rel = d === t0 ? t('common.today') : d === addDays(t0, 1) ? t('common.tomorrow') : '';
  const count = live === 0 ? t('agenda.count.zero') : live === 1 ? t('agenda.count.one') : t('agenda.count', { n: live });

  const go1 = (n) => { S.date = addDays(S.date, n); paintMain(); };
  const dateInput = h('input', { type: 'date', value: d, 'aria-label': t('agenda.pick'), onchange: (e) => { if (e.target.value) { S.date = e.target.value; paintMain(); } } });

  const multiStaff = S.me.staff.length > 1;
  const rows = [
    ...bookings.map((b) => ({ start: b.start_min, node: bookingRow(b) })),
    ...blocks.map((b) => ({ start: b.start_min, node: blockRow(b) })),
  ].sort((a, b) => a.start - b.start);

  function bookingRow(b) {
    return h(
      'button',
      { class: `appt ${b.status}`, type: 'button', onclick: () => openBooking(b) },
      h('div', {}, h('div', { class: 'time num' }, fmtTime(b.start_min)), h('div', { class: 'dur num' }, fmtDuration(b.end_min - b.start_min))),
      h('div', {}, h('div', { class: 'who' }, b.client_name), h('div', { class: 'what' }, b.service_name), multiStaff ? h('div', { class: 'what' }, b.staff_name) : null),
      h('div', {}, statusChip(b), !statusChip(b) && b.reminded_at ? h('span', { class: 'chip done', title: t('bk.reminded') }, icon('check'), t('bk.reminded')) : null),
    );
  }
  function blockRow(b) {
    const who = b.staff_id ? S.me.staff.find((s) => s.id === b.staff_id)?.name || '' : t('agenda.whole');
    return h(
      'div',
      { class: 'appt block' },
      h('div', {}, h('div', { class: 'time num' }, fmtTime(b.start_min)), h('div', { class: 'dur num' }, fmtTime(b.end_min))),
      h('div', {}, h('div', { class: 'who' }, b.reason || t('agenda.blocked')), h('div', { class: 'what' }, who)),
      h('button', { class: 'iconbtn', type: 'button', 'aria-label': t('blk.remove'), title: t('blk.remove'), onclick: async () => { const r = await attempt(() => api('DELETE', `/api/blocks/${b.id}`)); if (r.ok) { toast(t('blk.removed')); paintMain(); } } }, icon('x')),
    );
  }

  const root2 = h('div', {});
  root2.append(
    h(
      'div',
      { class: 'daynav' },
      h('button', { class: 'iconbtn', type: 'button', 'aria-label': t('agenda.prev'), onclick: () => go1(-1) }, icon('chevron', 'flip-always')),
      h('div', { class: 'when' }, h('strong', {}, fmtDate(d)), h('span', {}, [rel, rel ? comma() : '', count].join(''))),
      h('button', { class: 'iconbtn', type: 'button', 'aria-label': t('agenda.next'), onclick: () => go1(1) }, icon('chevron', 'flip')),
    ),
    h(
      'div',
      { class: 'dayact' },
      h('label', { class: 'btn quiet small datepick' }, icon('calendar'), fmtDate(d, { day: 'numeric', month: 'short' }), dateInput),
      h('button', { class: 'btn quiet small', type: 'button', onclick: () => blockSheet() }, icon('ban'), t('agenda.block')),
      closed ? h('span', { class: 'chip warn' }, t('agenda.closed')) : null,
    ),
  );
  if (rows.length) {
    root2.append(h('div', { class: 'list' }, rows.map((r) => r.node)));
  } else {
    root2.append(
      h(
        'div',
        { class: 'empty' },
        h('h3', {}, t('agenda.empty.title')),
        d >= t0 && !closed ? h('p', {}, t('agenda.empty.text')) : null,
        d >= t0 && !closed ? h('button', { class: 'btn quiet', type: 'button', onclick: () => go('share') }, icon('share'), t('agenda.empty.cta')) : null,
      ),
    );
  }
  root2.append(h('button', { class: 'btn fab', type: 'button', onclick: () => newBookingSheet() }, icon('plus'), t('agenda.add')));
  return root2;
}

function openBooking(b) {
  const { salon } = S.me;
  sheet(b.client_name, (close) => {
    const noteBox = h('textarea', { class: 'textarea', maxlength: 300, 'aria-label': t('bk.notes') }, b.notes || '');
    noteBox.value = b.notes || '';
    noteBox.addEventListener('change', async () => {
      const r = await attempt(() => api('PATCH', `/api/bookings/${b.id}`, { notes: noteBox.value }));
      if (r.ok) toast(t('common.saved'));
    });
    const warn = h('div', {});
    api('GET', '/api/clients').then(({ clients }) => {
      const c = clients.find((x) => x.phone === b.client_phone);
      if (c && c.no_shows > 0) warn.append(h('span', { class: 'chip no_show' }, t('bk.noshows', { n: c.no_shows })));
    }).catch(() => {});

    const setStatus = async (status) => {
      const r = await attempt(() => api('PATCH', `/api/bookings/${b.id}`, { status }));
      if (r.ok) { close(); toast(t('bk.updated')); paintMain(); refreshBadge(); }
    };
    const onRemind = () => api('PATCH', `/api/bookings/${b.id}`, { reminded: true }).then(() => { refreshBadge(); paintMain(); }).catch(() => {});

    const active = b.status === 'confirmed';
    return h(
      'div',
      {},
      h('div', { class: 'stack' },
        h('div', { class: 'stat-line' }, statusChip(b) || h('span', { class: 'chip' }, t('status.confirmed')), warn),
        h('p', {}, h('strong', {}, `${fmtDate(b.date)}${comma()}`), h('span', { class: 'num' }, `${fmtTime(b.start_min)} – ${fmtTime(b.end_min)}`)),
        h('p', {}, h('strong', {}, b.service_name), b.service_price != null ? `, ${fmtPrice(b.service_price)}` : ''),
        S.me.staff.length > 1 ? h('p', { class: 'muted' }, `${t('bk.with')} ${b.staff_name}`) : null,
        h('p', { class: 'muted small' }, t(`bk.source.${b.source}`)),
        h('a', { class: 'btn quiet block', href: `tel:${b.client_phone}` }, icon('phone'), h('span', { class: 'ltr num' }, fmtPhone(b.client_phone))),
        active ? waButton(t('bk.wa.confirm'), waLink(b.client_phone, bookingMessage('confirm', salon, b)), null, true) : null,
        active ? waButton(t('bk.wa.remind'), waLink(b.client_phone, bookingMessage('remind', salon, b)), onRemind) : null,
        h('div', { class: 'field' }, h('label', {}, t('bk.notes')), noteBox),
      ),
      h(
        'div',
        { class: 'sheet-actions' },
        active ? h('button', { class: 'btn quiet', type: 'button', onclick: () => setStatus('done') }, icon('check'), t('bk.mark.done')) : null,
        active ? h('button', { class: 'btn quiet', type: 'button', onclick: () => setStatus('no_show') }, t('bk.mark.noshow')) : null,
        active ? h('button', { class: 'btn danger', type: 'button', onclick: async () => { if (await askConfirm(t('bk.cancel.confirm'), t('bk.mark.cancel'))) setStatus('cancelled'); } }, t('bk.mark.cancel')) : null,
        !active ? h('button', { class: 'btn quiet', type: 'button', onclick: () => setStatus('confirmed') }, t('bk.mark.reopen')) : null,
      ),
    );
  }, { focus: false });
}

// ---------- new booking ----------
function newBookingSheet() {
  const { services, staff, salon } = S.me;
  const st = { service: services[0].id, staff: 'any', date: S.date < today() ? today() : S.date, time: null, slots: null };

  sheet(t('new.title'), (close) => {
    const err = h('div', { class: 'form-error', role: 'alert', hidden: true });
    const slotsBox = h('div', { class: 'field' });
    const svcSel = h('select', { class: 'select', id: 'nb-service', onchange: (e) => { st.service = Number(e.target.value); loadSlots(); } }, services.map((s) => h('option', { value: s.id }, `${s.name} (${fmtDuration(s.duration)})`)));
    const staffSel = h('select', { class: 'select', id: 'nb-staff', onchange: (e) => { st.staff = e.target.value; loadSlots(); } }, [h('option', { value: 'any' }, t('new.any')), ...staff.map((s) => h('option', { value: s.id }, s.name))]);
    const dateIn = h('input', { class: 'input', id: 'nb-date', type: 'date', min: today(), value: st.date, onchange: (e) => { if (e.target.value) { st.date = e.target.value; loadSlots(); } } });
    const nameIn = h('input', { class: 'input', id: 'nb-name', maxlength: 80, autocomplete: 'off' });
    const phoneIn = h('input', { class: 'input', id: 'nb-phone', type: 'tel', inputmode: 'tel', placeholder: '20 123 456', dir: 'ltr', autocomplete: 'off' });
    const submit = h('button', { class: 'btn block big', type: 'submit' }, t('new.submit'));

    async function loadSlots() {
      st.time = null;
      slotsBox.replaceChildren(h('label', {}, t('new.time')), h('div', { class: 'spinner', style: 'margin:12px auto' }));
      try {
        const { slots } = await api('GET', `/api/slots?service=${st.service}&staff=${st.staff}&date=${st.date}`);
        st.slots = slots;
        paintSlots();
      } catch (e) {
        slotsBox.replaceChildren(h('div', { class: 'form-error' }, errMsg(e)));
      }
    }
    function paintSlots() {
      slotsBox.replaceChildren(
        h('span', { class: 'lab' }, t('new.time')),
        st.slots.length
          ? h('div', { class: 'slots' }, st.slots.map((m) => h('button', { type: 'button', 'aria-pressed': String(st.time === m), onclick: () => { st.time = m; paintSlots(); } }, fmtTime(m))))
          : h('p', { class: 'muted' }, t('new.noslots')),
      );
    }

    const form = h(
      'form',
      { novalidate: true, onsubmit: async (e) => {
        e.preventDefault();
        err.hidden = true;
        if (st.time == null) { err.textContent = t('new.noslots'); err.hidden = false; return; }
        submit.disabled = true;
        try {
          const { booking } = await api('POST', '/api/bookings', { service_id: st.service, staff_id: st.staff, date: st.date, time: st.time, name: nameIn.value, phone: phoneIn.value });
          S.date = st.date;
          paintMain();
          refreshBadge();
          body.replaceChildren(
            h('div', { class: 'stack' },
              h('div', { class: 'empty' }, h('span', { class: 'chip done' }, icon('check'), t('new.done')),
                h('h3', {}, `${booking.client_name}, ${fmtTime(booking.start_min)}`), h('p', {}, `${fmtDate(booking.date)}, ${booking.service_name}`)),
              waButton(t('new.send'), waLink(booking.client_phone, bookingMessage('confirm', salon, booking))),
              h('button', { class: 'btn quiet block', type: 'button', onclick: close }, t('common.close')),
            ),
          );
        } catch (e2) {
          err.textContent = errMsg(e2);
          err.hidden = false;
          submit.disabled = false;
          if (e2 instanceof ApiError && e2.code === 'slot_taken') loadSlots();
        }
      } },
      err,
      h('div', { class: 'field' }, h('label', { for: 'nb-service' }, t('new.service')), svcSel),
      staff.length > 1 ? h('div', { class: 'field' }, h('label', { for: 'nb-staff' }, t('new.staff')), staffSel) : null,
      h('div', { class: 'field' }, h('label', { for: 'nb-date' }, t('new.date')), dateIn),
      slotsBox,
      h('div', { class: 'field' }, h('label', { for: 'nb-name' }, t('new.name')), nameIn),
      h('div', { class: 'field' }, h('label', { for: 'nb-phone' }, t('new.phone')), phoneIn),
      submit,
    );
    const body = h('div', {}, form);
    loadSlots();
    return body;
  });
}

// ---------- block time ----------
function blockSheet() {
  const { staff } = S.me;
  sheet(t('blk.title'), (close) => {
    const err = h('div', { class: 'form-error', role: 'alert', hidden: true });
    const dateIn = h('input', { class: 'input', id: 'bl-date', type: 'date', min: today(), value: S.date < today() ? today() : S.date });
    const from = h('input', { class: 'input', id: 'bl-from', type: 'time', value: '12:00', dir: 'ltr' });
    const to = h('input', { class: 'input', id: 'bl-to', type: 'time', value: '14:00', dir: 'ltr' });
    const who = h('select', { class: 'select', id: 'bl-who' }, [h('option', { value: '' }, t('agenda.whole')), ...staff.map((s) => h('option', { value: s.id }, s.name))]);
    const reason = h('input', { class: 'input', id: 'bl-reason', maxlength: 80 });
    return h(
      'form',
      { novalidate: true, onsubmit: async (e) => {
        e.preventDefault();
        err.hidden = true;
        const r = await attempt(() => api('POST', '/api/blocks', { date: dateIn.value, start: parseTime(from.value), end: parseTime(to.value), staff_id: who.value ? Number(who.value) : null, reason: reason.value }));
        if (r.ok) { close(); toast(t('blk.added')); S.date = dateIn.value; paintMain(); }
      } },
      err,
      h('div', { class: 'field' }, h('label', { for: 'bl-date' }, t('blk.date')), dateIn),
      h('div', { class: 'row2' }, h('div', { class: 'field' }, h('label', { for: 'bl-from' }, t('blk.from')), from), h('div', { class: 'field' }, h('label', { for: 'bl-to' }, t('blk.to')), to)),
      staff.length > 1 ? h('div', { class: 'field' }, h('label', { for: 'bl-who' }, t('blk.who')), who) : null,
      h('div', { class: 'field' }, h('label', { for: 'bl-reason' }, t('blk.reason')), reason),
      h('button', { class: 'btn block big', type: 'submit' }, t('blk.submit')),
    );
  });
}

// ---------- reminders ----------
async function remindersView() {
  const t0 = today();
  const d = S.remindDay === 'today' ? t0 : addDays(t0, 1);
  const { bookings } = await api('GET', `/api/bookings?from=${d}&to=${d}`);
  const list = bookings.filter((b) => b.status === 'confirmed');
  const { salon } = S.me;

  const rows = h('div', { class: 'list' });
  const summary = h('p', { class: 'muted' });
  function updateSummary() {
    const left = list.filter((b) => !b.reminded_at).length;
    summary.textContent = list.length ? (left ? t('rem.todo', { n: left }) : t('rem.alldone')) : '';
    badgeEl && refreshBadge();
  }
  function row(b) {
    const el = h('div', { class: 'appt' });
    const draw = () => {
      el.replaceChildren(
        h('div', {}, h('div', { class: 'time num' }, fmtTime(b.start_min)), h('div', { class: 'dur num' }, fmtDuration(b.end_min - b.start_min))),
        h('div', {}, h('div', { class: 'who' }, b.client_name), h('div', { class: 'what' }, b.service_name), b.reminded_at ? h('span', { class: 'chip done' }, icon('check'), t('bk.reminded')) : null),
        h('a', {
          class: `btn small ${b.reminded_at ? 'quiet' : 'wa'}`, href: waLink(b.client_phone, bookingMessage('remind', salon, b)), target: '_blank', rel: 'noopener',
          onclick: () => {
            api('PATCH', `/api/bookings/${b.id}`, { reminded: true }).then(() => { b.reminded_at = new Date().toISOString(); draw(); updateSummary(); }).catch(() => {});
          },
        }, icon('whatsapp'), b.reminded_at ? t('rem.resend') : t('rem.send')),
      );
    };
    draw();
    return el;
  }
  list.forEach((b) => rows.append(row(b)));
  updateSummary();

  return h(
    'div',
    {},
    h('div', { class: 'page-head' }, h('h1', { class: 'section-title' }, t('rem.title')), h('p', { class: 'muted' }, t('rem.lead'))),
    h('div', { class: 'section' }, seg([['today', t('common.today')], ['tomorrow', t('common.tomorrow')]], S.remindDay, (id) => { S.remindDay = id; paintMain(); })),
    h('div', { class: 'section', style: 'padding-top:0' }, h('strong', {}, fmtDate(d)), ' ', summary),
    list.length ? rows : h('div', { class: 'empty' }, h('h3', {}, S.remindDay === 'today' ? t('rem.empty.today') : t('rem.empty.tomorrow'))),
  );
}

// ---------- clients ----------
async function clientsView() {
  const { clients } = await api('GET', '/api/clients');
  if (!clients.length) {
    return h('div', { class: 'empty' }, h('h3', {}, t('cli.empty.title')), h('p', {}, t('cli.empty.text')));
  }
  const listBox = h('div', {});
  const paint = () => {
    const q = S.clientQuery.trim().toLowerCase();
    const shown = clients.filter((c) => !q || c.name.toLowerCase().includes(q) || c.phone.includes(q.replace(/\s/g, '')));
    listBox.replaceChildren(
      shown.length
        ? h('div', { class: 'list' }, shown.map((c) =>
            h('div', { class: 'item' },
              h('div', { class: 'grow' }, h('div', { class: 'title' }, c.name), h('div', { class: 'sub' }, h('span', { class: 'ltr num' }, fmtPhone(c.phone))),
                h('div', { class: 'stat-line' }, h('span', { class: 'chip' }, t('cli.visits', { n: c.total })), c.no_shows > 0 ? h('span', { class: 'chip no_show' }, t('cli.noshow', { n: c.no_shows })) : null)),
              h('a', { class: 'iconbtn', href: waLink(c.phone), target: '_blank', rel: 'noopener', 'aria-label': `${t('common.whatsapp')} ${c.name}` }, icon('whatsapp')),
            )))
        : h('div', { class: 'empty' }, h('p', {}, t('cli.none'))),
    );
  };
  const search = h('input', { class: 'input', type: 'search', placeholder: t('cli.search'), value: S.clientQuery, 'aria-label': t('cli.search'), oninput: debounce((e) => { S.clientQuery = e.target.value; paint(); }, 120) });
  paint();
  return h('div', {}, h('div', { class: 'page-head' }, h('h1', { class: 'section-title' }, t('cli.title'))), h('div', { class: 'section', style: 'padding-top:0' }, search), listBox);
}

// ---------- salon settings ----------
async function salonView() {
  const tabs = [['services', t('sal.services')], ['team', t('sal.team')], ['hours', t('sal.hours')], ['info', t('sal.info')], ['msgs', t('sal.msgs')]];
  const body = { services: servicesPane, team: teamPane, hours: hoursPane, info: infoPane, msgs: msgsPane }[S.salonTab]();
  return h('div', {}, h('div', { class: 'section' }, seg(tabs, S.salonTab, (id) => { S.salonTab = id; paintMain(); })), body);
}

function servicesPane() {
  const { services } = S.me;
  return h(
    'div',
    {},
    services.some((s) => s.price == null) ? h('p', { class: 'muted small', style: 'padding:0 16px 12px' }, t('srv.hint')) : null,
    h('div', { class: 'list' }, services.map((s) =>
      h('button', { class: 'item', type: 'button', onclick: () => serviceSheet(s) },
        h('div', { class: 'grow' }, h('div', { class: 'title' }, s.name), h('div', { class: 'sub num' }, fmtDuration(s.duration))),
        s.price != null ? h('span', { class: 'num' }, fmtPrice(s.price)) : h('span', { class: 'chip warn' }, t('srv.noprice')),
        icon('chevron', 'flip'),
      ))),
    h('div', { class: 'section' }, h('button', { class: 'btn quiet block', type: 'button', onclick: () => serviceSheet(null) }, icon('plus'), t('srv.add'))),
  );
}

function serviceSheet(svc) {
  sheet(svc ? t('srv.edit') : t('srv.add'), (close) => {
    const err = h('div', { class: 'form-error', role: 'alert', hidden: true });
    const name = h('input', { class: 'input', id: 'sv-name', maxlength: 80, value: svc ? svc.name : '' });
    const dur = h('input', { class: 'input', id: 'sv-dur', type: 'number', min: 5, max: 480, step: 5, inputmode: 'numeric', value: svc ? svc.duration : 30 });
    const price = h('input', { class: 'input', id: 'sv-price', type: 'number', min: 0, step: '0.5', inputmode: 'decimal', value: svc && svc.price != null ? svc.price : '' });
    return h(
      'form',
      { novalidate: true, onsubmit: async (e) => {
        e.preventDefault();
        err.hidden = true;
        const payload = { name: name.value, duration: Number(dur.value), price: price.value === '' ? null : Number(price.value) };
        try {
          await api(svc ? 'PUT' : 'POST', svc ? `/api/services/${svc.id}` : '/api/services', payload);
          await reloadMe();
          close();
          toast(t('common.saved'));
          paintMain();
        } catch (e2) { err.textContent = errMsg(e2); err.hidden = false; }
      } },
      err,
      h('div', { class: 'field' }, h('label', { for: 'sv-name' }, t('srv.name')), name),
      h('div', { class: 'row2' },
        h('div', { class: 'field' }, h('label', { for: 'sv-dur' }, `${t('srv.duration')} (${t('common.min')})`), dur),
        h('div', { class: 'field' }, h('label', { for: 'sv-price' }, t('srv.price')), price)),
      h('div', { class: 'sheet-actions' },
        h('button', { class: 'btn block big', type: 'submit' }, t('common.save')),
        svc ? h('button', { class: 'btn danger', type: 'button', onclick: async () => {
          if (!(await askConfirm(t('srv.delete.confirm'), t('common.delete')))) return;
          const r = await attempt(() => api('DELETE', `/api/services/${svc.id}`));
          if (r.ok) { await reloadMe(); close(); paintMain(); }
        } }, t('common.delete')) : null),
    );
  });
}

function teamPane() {
  const { staff } = S.me;
  return h(
    'div',
    {},
    h('p', { class: 'muted small', style: 'padding:0 16px 12px' }, t('stf.hint')),
    h('div', { class: 'list' }, staff.map((s) => h('button', { class: 'item', type: 'button', onclick: () => staffSheet(s) }, h('div', { class: 'grow title' }, s.name), icon('chevron', 'flip')))),
    h('div', { class: 'section' }, h('button', { class: 'btn quiet block', type: 'button', onclick: () => staffSheet(null) }, icon('plus'), t('stf.add'))),
  );
}

function staffSheet(member) {
  sheet(member ? t('stf.edit') : t('stf.add'), (close) => {
    const err = h('div', { class: 'form-error', role: 'alert', hidden: true });
    const name = h('input', { class: 'input', id: 'st-name', maxlength: 60, value: member ? member.name : '' });
    return h(
      'form',
      { novalidate: true, onsubmit: async (e) => {
        e.preventDefault();
        err.hidden = true;
        try {
          await api(member ? 'PUT' : 'POST', member ? `/api/staff/${member.id}` : '/api/staff', { name: name.value });
          await reloadMe();
          close();
          toast(t('common.saved'));
          paintMain();
        } catch (e2) { err.textContent = errMsg(e2); err.hidden = false; }
      } },
      err,
      h('div', { class: 'field' }, h('label', { for: 'st-name' }, t('stf.name')), name),
      h('div', { class: 'sheet-actions' },
        h('button', { class: 'btn block big', type: 'submit' }, t('common.save')),
        member ? h('button', { class: 'btn danger', type: 'button', onclick: async () => {
          if (!(await askConfirm(t('stf.delete.confirm'), t('common.delete')))) return;
          const r = await attempt(() => api('DELETE', `/api/staff/${member.id}`));
          if (r.ok) { await reloadMe(); close(); paintMain(); }
        } }, t('common.delete')) : null),
    );
  });
}

const toTime = (min) => (min == null ? '' : fmtTime(min));

function hoursPane() {
  const draft = S.me.hours.map((x) => ({ ...x }));
  const err = h('div', { class: 'form-error', role: 'alert', hidden: true });
  const order = [1, 2, 3, 4, 5, 6, 0];
  const list = h('div', { class: 'list' });

  function drawRow(day) {
    const open = day.open != null;
    const hasBreak = day.break_start != null;
    const timeInput = (key, label) => h('input', { class: 'input', type: 'time', 'aria-label': label, value: toTime(day[key]), dir: 'ltr', onchange: (e) => { day[key] = parseTime(e.target.value); } });
    const sw = h('input', { class: 'switch', type: 'checkbox', role: 'switch', checked: open, 'aria-label': weekdayName(day.weekday), onchange: (e) => {
      if (e.target.checked) { day.open = 540; day.close = 1140; } else { day.open = day.close = day.break_start = day.break_end = null; }
      row.replaceWith((row = drawRow(day)));
    } });
    let row = h('div', { class: 'hrow' },
      h('div', { class: 'hrow-top' }, h('span', { class: 'day' }, weekdayName(day.weekday)), h('span', { class: 'muted small' }, open ? t('hrs.open') : t('hrs.closed')), sw),
      open ? h('div', { class: 'times' }, timeInput('open', t('hrs.open')), h('span', {}, '–'), timeInput('close', t('hrs.closed'))) : null,
      open && hasBreak ? h('div', { class: 'times' }, h('span', { class: 'muted small' }, t('hrs.break')), timeInput('break_start', t('hrs.break')), h('span', {}, '–'), timeInput('break_end', t('hrs.break')),
        h('button', { class: 'linkbtn', type: 'button', onclick: () => { day.break_start = day.break_end = null; row.replaceWith((row = drawRow(day))); } }, t('hrs.break.remove'))) : null,
      open && !hasBreak ? h('button', { class: 'linkbtn', type: 'button', onclick: () => { day.break_start = 780; day.break_end = 840; row.replaceWith((row = drawRow(day))); } }, t('hrs.break.add')) : null,
    );
    return row;
  }
  order.forEach((wd) => list.append(drawRow(draft.find((x) => x.weekday === wd))));

  return h(
    'div',
    {},
    h('div', { class: 'section', style: 'padding-bottom:0' }, err),
    list,
    h('div', { class: 'section' }, h('button', { class: 'btn block big', type: 'button', onclick: async () => {
      err.hidden = true;
      try {
        await api('PUT', '/api/hours', { hours: draft });
        await reloadMe();
        toast(t('common.saved'));
      } catch (e) { err.textContent = errMsg(e); err.hidden = false; window.scrollTo(0, 0); }
    } }, t('hrs.save'))),
  );
}

function infoPane() {
  const s = S.me.salon;
  const err = h('div', { class: 'form-error', role: 'alert', hidden: true });
  const f = {};
  const text = (id, label, value, props = {}) => {
    f[id] = h('input', { class: 'input', id: `in-${id}`, value: value ?? '', ...props });
    return h('div', { class: 'field' }, h('label', { for: `in-${id}` }, label), f[id]);
  };
  const select = (id, label, value, options) => {
    f[id] = h('select', { class: 'select', id: `in-${id}` }, options.map(([v, l]) => h('option', { value: v, selected: String(v) === String(value) }, l)));
    return h('div', { class: 'field' }, h('label', { for: `in-${id}` }, label), f[id]);
  };
  const slug = h('div', { class: 'field' },
    h('label', { for: 'in-slug' }, t('inf.slug')),
    h('div', { class: 'input-group' }, h('span', { class: 'pre' }, `${location.host}/s/`), (f.slug = h('input', { class: 'input', id: 'in-slug', value: s.slug, dir: 'ltr', maxlength: 30, autocapitalize: 'none', spellcheck: 'false' }))));

  return h(
    'form',
    { class: 'section', novalidate: true, onsubmit: async (e) => {
      e.preventDefault();
      err.hidden = true;
      try {
        await api('PUT', '/api/salon', {
          name: f.name.value, phone: f.phone.value, city: f.city.value, address: f.address.value, slug: f.slug.value.trim().toLowerCase(),
          lang: f.lang.value, min_notice: Number(f.min_notice.value), max_days: Number(f.max_days.value), slot_step: Number(f.slot_step.value),
        });
        await reloadMe();
        toast(t('common.saved'));
        paintMain();
        document.querySelector('.salon-name').textContent = S.me.salon.name;
      } catch (e2) { err.textContent = errMsg(e2); err.hidden = false; window.scrollTo(0, 0); }
    } },
    err,
    text('name', t('inf.name'), s.name, { maxlength: 80 }),
    text('phone', t('inf.phone'), s.phone, { type: 'tel', inputmode: 'tel', dir: 'ltr' }),
    h('div', { class: 'row2' }, text('city', t('inf.city'), s.city, { maxlength: 60 }), text('address', t('inf.address'), s.address, { maxlength: 160 })),
    slug,
    select('lang', t('inf.lang'), s.lang, [['fr', 'Français'], ['ar', 'العربية']]),
    select('min_notice', t('inf.notice'), s.min_notice, [0, 30, 60, 120, 240, 1440].map((v) => [v, t(`inf.notice.${v}`)])),
    select('max_days', t('inf.horizon'), s.max_days, [14, 30, 60, 90].map((v) => [v, t('inf.days', { n: v })])),
    select('slot_step', t('inf.step'), s.slot_step, [10, 15, 20, 30, 60].map((v) => [v, t('inf.minutes', { n: v })])),
    h('button', { class: 'btn block big', type: 'submit' }, t('common.save')),
    h('hr', { class: 'sep' }),
    h('button', { class: 'btn danger block', type: 'button', onclick: deleteAccountSheet }, t('inf.delete')),
  );
}

function deleteAccountSheet() {
  sheet(t('inf.delete.title'), (close) => {
    const err = h('div', { class: 'form-error', role: 'alert', hidden: true });
    const pass = h('input', { class: 'input', id: 'del-pass', type: 'password', autocomplete: 'current-password', dir: 'ltr' });
    const go = h('button', { class: 'btn danger', type: 'button' }, t('inf.delete.confirm'));
    go.onclick = async () => {
      err.hidden = true;
      go.disabled = true;
      try {
        await api('DELETE', '/api/account', { password: pass.value });
        close();
        S.me = null;
        render();
      } catch (e) {
        err.textContent = errMsg(e);
        err.hidden = false;
        go.disabled = false;
      }
    };
    return h('div', {},
      h('div', { class: 'stack' },
        h('p', {}, t('inf.delete.text')),
        err,
        h('div', { class: 'field' }, h('label', { for: 'del-pass' }, t('auth.password')), pass)),
      h('div', { class: 'sheet-actions' }, go, h('button', { class: 'btn quiet', type: 'button', onclick: close }, t('common.close'))));
  });
}

function msgsPane() {
  const s = S.me.salon;
  const err = h('div', { class: 'form-error', role: 'alert', hidden: true });
  const mk = (id, label, value, defKey) => {
    const ta = h('textarea', { class: 'textarea', id, maxlength: 500, placeholder: tIn(s.lang, defKey), dir: s.lang === 'ar' ? 'rtl' : 'ltr' });
    ta.value = value || '';
    return { ta, node: h('div', { class: 'field' }, h('label', { for: id }, label), ta, h('button', { class: 'linkbtn', type: 'button', onclick: () => { ta.value = ''; } }, t('msg.reset'))) };
  };
  const a = mk('msg-confirm', t('msg.confirm'), s.wa_confirm, 'wa.confirm.default');
  const b = mk('msg-remind', t('msg.remind'), s.wa_remind, 'wa.remind.default');
  return h(
    'form',
    { class: 'section', novalidate: true, onsubmit: async (e) => {
      e.preventDefault();
      err.hidden = true;
      try {
        await api('PUT', '/api/salon', { wa_confirm: a.ta.value, wa_remind: b.ta.value });
        await reloadMe();
        toast(t('common.saved'));
      } catch (e2) { err.textContent = errMsg(e2); err.hidden = false; }
    } },
    err,
    h('p', { class: 'muted small', style: 'margin-bottom:16px' }, t('msg.vars')),
    a.node,
    b.node,
    h('button', { class: 'btn block big', type: 'submit' }, t('common.save')),
  );
}

// ---------- share ----------
function qrSvg(url) {
  const q = qrcode(0, 'M');
  q.addData(url);
  q.make();
  const tpl = document.createElement('template');
  tpl.innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true, title: 'QR' });
  return tpl.content.firstChild;
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = h('textarea', { style: 'position:fixed;opacity:0' }, text);
    document.body.append(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
  toast(t('common.copied'));
}

function shareView() {
  const url = pageUrl();
  const salon = S.me.salon;
  const waText = tIn(salon.lang, 'shr.wa.text', { salon: salon.name, url });
  function printPoster() {
    const poster = h('div', { id: 'poster' },
      h('h1', {}, salon.name),
      h('h2', {}, tIn('fr', 'poster.title'), h('span', { class: 'ar', lang: 'ar', dir: 'rtl' }, tIn('ar', 'poster.title'))),
      h('div', { class: 'qr' }, qrSvg(url)),
      h('p', {}, tIn('fr', 'poster.sub'), h('span', { class: 'ar', lang: 'ar', dir: 'rtl' }, tIn('ar', 'poster.sub'))),
      h('p', { class: 'url' }, url.replace(/^https?:\/\//, '')),
      brand('/'),
    );
    document.body.append(poster);
    document.body.classList.add('printing');
    const done = () => { document.body.classList.remove('printing'); poster.remove(); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    window.print();
  }
  return h(
    'div',
    {},
    h('div', { class: 'page-head' }, h('h1', { class: 'section-title' }, t('shr.title')), h('p', { class: 'muted' }, t('shr.lead'))),
    h('div', { class: 'linkcard' },
      h('div', { class: 'url', id: 'page-url' }, url.replace(/^https?:\/\//, '')),
      h('div', { class: 'stack' },
        h('button', { class: 'btn block', type: 'button', onclick: () => copyText(url) }, icon('copy'), t('shr.copy')),
        waButton(t('shr.wa'), waLink('', waText), null),
        h('a', { class: 'btn quiet block', href: url, target: '_blank', rel: 'noopener' }, icon('link'), t('shr.open')))),
    h('div', { class: 'section' },
      h('h2', { class: 'section-title' }, t('shr.qr.title')),
      h('p', { class: 'muted', style: 'margin-bottom:16px' }, t('shr.qr.text')),
      h('div', { class: 'qrbox' }, qrSvg(url)),
      h('div', { class: 'stack', style: 'margin-top:16px' }, h('button', { class: 'btn quiet block', type: 'button', onclick: printPoster }, icon('printer'), t('shr.print')))),
  );
}
