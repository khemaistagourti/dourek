// Phone normalisation for the Maghreb (+ France). Everything is stored as E.164 (+216XXXXXXXX).

export const COUNTRIES = {
  TN: { dial: '216', local: /^[2-579]\d{7}$/, dropZero: false, tz: 'Africa/Tunis' },
  DZ: { dial: '213', local: /^[567]\d{8}$/, dropZero: true, tz: 'Africa/Algiers' },
  MA: { dial: '212', local: /^[5-7]\d{8}$/, dropZero: true, tz: 'Africa/Casablanca' },
  FR: { dial: '33', local: /^[1-9]\d{8}$/, dropZero: true, tz: 'Europe/Paris' },
};

const ARABIC_INDIC = '٠١٢٣٤٥٦٧٨٩';
const EXT_ARABIC_INDIC = '۰۱۲۳۴۵۶۷۸۹';

function latinDigits(s) {
  return String(s).replace(/[٠-٩۰-۹]/g, (c) => {
    const i = ARABIC_INDIC.indexOf(c);
    return String(i >= 0 ? i : EXT_ARABIC_INDIC.indexOf(c));
  });
}

/** Returns "+216XXXXXXXX" or null when the number is not usable. */
export function normalizePhone(input, country = 'TN') {
  if (input == null) return null;
  let s = latinDigits(input).trim().replace(/[\s().-]/g, '');
  if (!s) return null;
  let international = null;
  if (s.startsWith('+')) international = s.slice(1);
  else if (s.startsWith('00')) international = s.slice(2);
  if (international !== null) {
    if (!/^\d{8,15}$/.test(international) || international.startsWith('0')) return null;
    // If it is one of our countries, validate the local part too.
    for (const c of Object.values(COUNTRIES)) {
      if (international.startsWith(c.dial)) {
        const rest = international.slice(c.dial.length);
        if (c.local.test(rest)) return '+' + international;
        if (international.startsWith('216') || international.startsWith('213') || international.startsWith('212')) return null;
      }
    }
    return '+' + international;
  }
  if (!/^\d+$/.test(s)) return null;
  const c = COUNTRIES[country] || COUNTRIES.TN;
  if (c.dropZero && s.startsWith('0')) s = s.slice(1);
  if (!c.local.test(s)) return null;
  return '+' + c.dial + s;
}

export const waDigits = (e164) => String(e164 || '').replace(/\D/g, '');
