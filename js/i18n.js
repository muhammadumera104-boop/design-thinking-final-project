// Languages of the app: English (default), Urdu and Roman Urdu.
// Every word lives in js/lang/en.js, ur.js and ro.js under the same key. tools/check-lang.mjs compares them with the code.
import { Raw, esc, hasRaw } from './raw.js';

const KEY = 'dawai-lang';
export const LANGUAGES = [
  { key: 'en', label: 'English', dir: 'ltr', tag: 'en' },
  { key: 'ur', label: 'اردو', dir: 'rtl', tag: 'ur' },
  { key: 'ro', label: 'Roman Urdu', dir: 'ltr', tag: 'ur-Latn' },
];
const saved = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
export const languageChosen = () => LANGUAGES.some((l) => l.key === saved());
const chosen = LANGUAGES.find((l) => l.key === saved()) || LANGUAGES[0];
export const LANG = chosen.key;
export const DIR = chosen.dir;
export const LANG_TAG = chosen.tag;
/** Roman Urdu is a way of writing Urdu, so it is spoken by an Urdu voice, never by an English one. */
export const SPEECH = LANG === 'en' ? 'en' : 'ur';

const flat = (o, p = '', out = {}) => { for (const [k, v] of Object.entries(o)) { if (typeof v === 'string') out[p + k] = v; else flat(v, `${p}${k}.`, out); } return out; };
const dicts = {};
await Promise.all([...new Set([LANG, SPEECH])].map(async (l) => { dicts[l] = flat((await import(`./lang/${l}.js`)).default); }));
let now = LANG;

/** The page starts again in the new language, on the same screen. What was typed in a form is kept by the form itself. */
export function setLanguage(key) {
  if (key === LANG) { try { localStorage.setItem(KEY, key); } catch { /* storage is blocked */ } return; }
  try { localStorage.setItem(KEY, key); } catch { return; }
  document.documentElement.classList.add('is-leaving');
  setTimeout(() => location.reload(), 480); // a form saves what was typed 0.4 seconds after the last key
}

/** True while English wording rules apply (plural "s", AM/PM). */
export const isEnglish = () => now === 'en';
/** Runs fn with the words of the spoken language: for everything that is read out. */
export function spoken(fn) {
  const keep = now;
  now = SPEECH;
  try { return fn(); } finally { now = keep; }
}

const URDU = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;
/**
 * Urdu that a person typed keeps its own right-to-left order inside an English or Roman Urdu sentence (invisible marks around it).
 * Without them "گولی 500mg" comes out as "500 گولی mg". t() and html`` do this for every value by themselves.
 */
export const iso = (v) => (now !== 'ur' && typeof v === 'string' && URDU.test(v) && !v.includes('\u2067') ? `\u2067${v}\u2069` : v);

/** Keys that were asked for but do not exist. Shown in the console while developing, and read by the tests. */
export const missing = new Set();
const DEV = typeof location !== 'undefined' && ['localhost', '127.0.0.1'].includes(location.hostname);
function find(key) {
  const s = dicts[now]?.[key];
  if (s !== undefined) return s;
  if (!missing.has(key)) { missing.add(key); if (DEV) console.warn(`[i18n] no "${now}" text for "${key}"`); }
  return dicts[LANG]?.[key] ?? key.split('.').pop();
}
const isOne = (v) => String(v).replace(/[\u200E\s]/g, '') === '1';
const SLOT = /\{(\w+)(?:\|([^|}]*)\|([^}]*))?\}/g;
const show = (v) => (v == null || v === false || v === true ? '' : Array.isArray(v) ? v.map(show).join('') : v instanceof Raw ? v.s : esc(iso(v)));

/** t(key, { name }): the text in the chosen language. {n|day|days} picks the word by the number. */
export function t(key, vals) {
  const s = find(key);
  if (!vals) return s;
  // A value that is already markup makes the whole sentence markup; everything else in it is escaped.
  if (Object.values(vals).some(hasRaw)) return new Raw(esc(s).replace(SLOT, (_, n, one, many) => (one === undefined ? show(vals[n]) : isOne(vals[n]) ? one : many)));
  return s.replace(SLOT, (_, n, one, many) => (one === undefined ? String(iso(vals[n]) ?? '') : isOne(vals[n]) ? one : many));
}
/** The same for the few texts that carry their own <b> or <bdi> in the dictionary. Values are escaped. */
export const rich = (key, vals = {}) => new Raw(find(key).replace(SLOT, (_, n, one, many) => (one === undefined ? show(vals[n]) : isOne(vals[n]) ? one : many)));

/** Words the app itself saves in a record. They are stored in Urdu since version 1 and shown in the chosen language. */
const STORED = {
  'ناشتے سے پہلے': 'doctor.beforeBreakfast',
  'کھانے کے بعد': 'sign.afterFood',
  'کسی بھی وقت': 'doctor.anyTime',
  'بلڈ پریشر': 'purpose.bloodPressure',
  'شوگر': 'purpose.sugarDiabetes',
  'دل': 'purpose.heart',
  'کولیسٹرول': 'purpose.cholesterol',
  'درد': 'purpose.pain',
  'بخار': 'purpose.fever',
  'معدہ': 'purpose.stomach',
  'سانس': 'purpose.breathing',
  'تھائیرائیڈ': 'purpose.thyroid',
  'نیند': 'purpose.sleep',
  'وٹامن': 'purpose.vitamin',
  'جراثیم کش (اینٹی بائیوٹک)': 'purpose.antibiotic',
  'جلد': 'purpose.skin',
  'آنکھ': 'purpose.eye',
  'دیگر': 'purpose.other',
  'عام درجۂ حرارت پر': 'storage.roomTemperature',
  'فریج میں': 'storage.fridge',
  'دھوپ اور نمی سے دور': 'storage.awaySunDamp',
  'جنوری': 'month.january',
  'فروری': 'month.february',
  'مارچ': 'month.march',
  'اپریل': 'month.april',
  'مئی': 'month.may',
  'جون': 'month.june',
  'جولائی': 'month.july',
  'اگست': 'month.august',
  'ستمبر': 'month.september',
  'اکتوبر': 'month.october',
  'نومبر': 'month.november',
  'دسمبر': 'month.december',
  'اتوار': 'day.sunday',
  'پیر': 'day.monday',
  'منگل': 'day.tuesday',
  'بدھ': 'day.wednesday',
  'جمعرات': 'day.thursday',
  'جمعہ': 'day.friday',
  'ہفتہ': 'day.saturday',
  'DEMO-A نمونہ گولی': 'demo.demoSampleTablet',
  'DEMO-B نمونہ کیپسول': 'demo.demoBSampleCapsule',
  'DEMO-C نمونہ شربت': 'demo.demoCSampleSyrup',
  'DEMO-D نمونہ گولی': 'demo.demoDSampleTablet',
  'نمونہ: جب ضرورت ہو': 'demo.sampleWhenNeeded',
  'نمونہ مریض (DEMO)': 'demo.samplePatientDemo',
  'یہ صرف نمونہ ہے۔ نام اور مقدار فرضی ہیں، کسی اصلی دوا کی ہدایت نہیں۔': 'demo.onlySampleNamesAmountsMade',
  'ڈبی کا اندراج ہٹایا': 'record.boxRecordRemoved',
  'گنتی کے بعد درستی': 'record.correctedAfterCounting',
  'مددگار': 'account.helper',
  'مریض': 'common.patient',
  'ڈاکٹر': 'common.doctor',
  'فارماسسٹ': 'common.pharmacist',
  'ایڈمن': 'common.admin',
};
export const stored = (v) => (Object.hasOwn(STORED, v) ? t(STORED[v]) : v ?? '');

const slotCache = new WeakMap();
/** For html``: which values stand inside a tag or a text box, where no invisible marks may be added. */
export function plainSlots(strings) {
  let r = slotCache.get(strings);
  if (r) return r;
  let tag = false, box = false;
  r = strings.map((s) => {
    if (/[<>]/.test(s)) tag = s.lastIndexOf('<') > s.lastIndexOf('>');
    if (/<\/?textarea/.test(s)) box = s.lastIndexOf('<textarea') > s.lastIndexOf('</textarea');
    return tag || box;
  });
  slotCache.set(strings, r);
  return r;
}

if (typeof document !== 'undefined') {
  const root = document.documentElement;
  root.lang = LANG_TAG; root.dir = DIR; root.dataset.lang = LANG;
  const set = (sel, f) => { const el = document.querySelector(sel); if (el) f(el); };
  set('#skip-link', (el) => { el.textContent = t('app.skipToMain'); });
  set('#bottomnav', (el) => { el.setAttribute('aria-label', t('app.mainParts')); });
  set('.boot p', (el) => { el.textContent = t('app.opening'); });
  document.title = t('common.dawaiCard');
}
