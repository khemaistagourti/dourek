import { t, tIn, lang, isRtl, setLang } from './i18n.js';

// ---------- API ----------
export class ApiError extends Error {
  constructor(code, status) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

export async function api(method, url, body) {
  let res;
  try {
    res = await fetch(url, {
      method,
      credentials: 'same-origin',
      headers: body !== undefined ? { 'content-type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('network', 0);
  }
  let data = null;
  try { data = await res.json(); } catch { /* empty body */ }
  if (!res.ok) throw new ApiError((data && data.error) || 'server_error', res.status);
  return data;
}

export const errMsg = (e) => {
  const code = e instanceof ApiError ? e.code : 'server_error';
  const key = `err.${code}`;
  const text = t(key);
  return text === key ? t('err.server_error') : text;
};

// ---------- DOM ----------
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'selected' || k === 'hidden') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  const add = (kid) => {
    if (kid == null || kid === false) return;
    if (Array.isArray(kid)) kid.forEach(add);
    else el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  };
  kids.forEach(add);
  return el;
}

const ICONS = {
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  bell: '<path d="M6 17v-6a6 6 0 0 1 12 0v6l2 2H4z"/><path d="M10 21h4"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.5 3-6 6.5-6s6.500 2.500 6.500 6"/><path d="M16 5a3.500 3.500 0 0 1 0 7M18 14c2.500.5 3.500 3 3.500 6"/>',
  scissors: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.500 7.500 20 18M8.500 16.500 20 6"/>',
  share: '<circle cx="6" cy="12" r="2.500"/><circle cx="18" cy="6" r="2.500"/><circle cx="18" cy="18" r="2.500"/><path d="m8.200 10.800 7.600-3.600M8.200 13.200l7.600 3.600"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  whatsapp: '<path d="M4 20l1.300-4A8 8 0 1 1 8 18.700z"/><path d="M9.500 9c.4 2 2.300 4 4.800 5l1.300-1.300-1.800-1-.9.800c-.8-.4-1.600-1.200-2-2l.8-.9-1-1.800z"/>',
  phone: '<path d="M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2.500"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  printer: '<path d="M7 9V4h10v5M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2"/><rect x="7" y="14" width="10" height="7" rx="1"/>',
  logout: '<path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 8l4 4-4 4M19 12H9"/>',
  pin: '<path d="M12 21s7-6.200 7-11.500A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  ban: '<circle cx="12" cy="12" r="9"/><path d="m5.500 5.500 13 13"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1"/>',
};

export function icon(name, cls = '') {
  const tpl = document.createElement('template');
  tpl.innerHTML = `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ''}</svg>`;
  return tpl.content.firstChild;
}

// ---------- formatting ----------
const locale = () => (lang() === 'ar' ? 'ar-TN-u-nu-latn' : 'fr-FR');

export const fmtTime = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

export function parseTime(str) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(str || '');
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

const utc = (date) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};

export function fmtDate(date, opts = { weekday: 'long', day: 'numeric', month: 'long' }, l) {
  const loc = (l || lang()) === 'ar' ? 'ar-TN-u-nu-latn' : 'fr-FR';
  return new Intl.DateTimeFormat(loc, { ...opts, timeZone: 'UTC' }).format(utc(date));
}

/** Today's date (YYYY-MM-DD) and minutes since midnight in the salon's time zone. */
export function nowIn(tz) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date())
      .map((x) => [x.type, x.value]),
  );
  return { date: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) };
}

export const weekdayOfDate = (date) => utc(date).getUTCDay();

export const weekdayName = (weekday, style = 'long') => fmtDate(addDays('2024-01-07', weekday), { weekday: style });

export function addDays(date, n) {
  const d = utc(date);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export const fmtPrice = (p) => (p == null ? '' : `${Number(p).toLocaleString('fr-FR', { maximumFractionDigits: 3 }).replace(/\s/g, ' ')} ${t('common.dt')}`);
/** ", " in French, the Arabic comma in Arabic. */
export const comma = () => (lang() === 'ar' ? '، ' : ', ');
export const fmtDuration = (min) => `${min} ${t('common.min')}`;

export function fmtPhone(e164) {
  const m = /^\+216(\d{2})(\d{3})(\d{3})$/.exec(e164 || '');
  return m ? `+216 ${m[1]} ${m[2]} ${m[3]}` : e164 || '';
}

// ---------- WhatsApp ----------
export const waLink = (e164, text) => `https://wa.me/${String(e164).replace(/\D/g, '')}${text ? `?text=${encodeURIComponent(text)}` : ''}`;

export function fillTemplate(tpl, vars) {
  return tpl.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m));
}

/** Build the confirmation or reminder text in the salon's language. */
export function bookingMessage(kind, salon, booking) {
  const l = salon.lang || 'fr';
  const tpl = (kind === 'confirm' ? salon.wa_confirm : salon.wa_remind) || tIn(l, kind === 'confirm' ? 'wa.confirm.default' : 'wa.remind.default');
  return fillTemplate(tpl, {
    client: booking.client_name,
    salon: salon.name,
    service: booking.service_name,
    date: fmtDate(booking.date, { weekday: 'long', day: 'numeric', month: 'long' }, l),
    time: fmtTime(booking.start_min),
    link: `${location.origin}/b/${booking.token}`,
  });
}

// ---------- UI pieces ----------
let toastHost;
export function toast(message, bad = false) {
  if (!toastHost) {
    toastHost = h('div', { class: 'toast-host', role: 'status', 'aria-live': 'polite' });
    document.body.append(toastHost);
  }
  const el = h('div', { class: `toast${bad ? ' bad' : ''}` }, message);
  toastHost.append(el);
  setTimeout(() => el.remove(), 3200);
}

/** Bottom sheet. build(close) returns the body node. Returns close(). */
export function sheet(title, build, { onClose, focus = true } = {}) {
  const previous = document.activeElement;
  const body = h('div', { class: 'sheet-body' });
  const closeBtn = h('button', { class: 'iconbtn', type: 'button', 'aria-label': t('common.close'), onclick: () => close() }, icon('x'));
  const box = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, h('div', { class: 'sheet-head' }, h('h2', {}, title), closeBtn), body);
  const back = h('div', { class: 'backdrop', onclick: (e) => e.target === back && close() }, box);
  function onKey(e) {
    if (e.key === 'Escape') close();
  }
  function close() {
    document.removeEventListener('keydown', onKey);
    back.remove();
    document.body.style.overflow = '';
    if (previous && previous.focus) previous.focus();
    if (onClose) onClose();
  }
  document.addEventListener('keydown', onKey);
  document.body.style.overflow = 'hidden';
  body.append(build(close));
  document.body.append(back);
  // forms start on their first field; read-only sheets start on the close button so no keyboard pops up
  ((focus && body.querySelector('input, select, textarea, button')) || closeBtn).focus({ preventScroll: true });
  return close;
}

export function langButton(onChange) {
  return h('button', { class: 'langbtn', type: 'button', lang: lang() === 'ar' ? 'fr' : 'ar', onclick: () => { setLang(lang() === 'ar' ? 'fr' : 'ar'); onChange(); } }, t('lang.other'));
}

export function brand(href = '/') {
  return h('a', { class: 'brand', href }, h('span', { class: 'door', 'aria-hidden': 'true' }), 'Dourek', h('span', { class: 'brand-ar', lang: 'ar' }, 'دورك'));
}

export function debounce(fn, ms = 200) {
  let id;
  return (...a) => {
    clearTimeout(id);
    id = setTimeout(() => fn(...a), ms);
  };
}

export { isRtl };
