import { t, lang, setLang, applyLang } from './i18n.js';
import { fmtDate, addDays, weekdayOfDate } from './common.js';

function paint() {
  applyLang();
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  const btn = document.getElementById('lang');
  btn.textContent = t('lang.other');
  btn.lang = lang() === 'ar' ? 'fr' : 'ar';

  // The sample ticket always shows the next Saturday, so it never looks stale.
  let d = new Date().toISOString().slice(0, 10);
  while (weekdayOfDate(d) !== 6) d = addDays(d, 1);
  document.getElementById('tk-date').textContent = fmtDate(d, { weekday: 'long', day: 'numeric', month: 'long' });
}

document.getElementById('lang').addEventListener('click', () => {
  setLang(lang() === 'ar' ? 'fr' : 'ar');
  paint();
});
paint();
