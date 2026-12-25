// Small helpers shared by every module. No dependencies.

// ---------- Safe HTML templating ----------
// html`` escapes every interpolated value unless it is wrapped in raw().
export class Raw {
  constructor(s) { this.s = s; }
  toString() { return this.s; }
}
export const raw = (s) => new Raw(s == null ? '' : String(s));
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' };
export const esc = (s) => String(s).replace(/[&<>"'`]/g, (c) => ESC[c]);
function fmt(v) {
  if (v == null || v === false || v === true) return '';
  if (v instanceof Raw) return v.s;
  if (Array.isArray(v)) return v.map(fmt).join('');
  return esc(v);
}
export function html(strings, ...vals) {
  let out = strings[0];
  for (let i = 0; i < vals.length; i++) out += fmt(vals[i]) + strings[i + 1];
  return new Raw(out);
}
export const attr = (name, value) => (value == null || value === false ? '' : raw(` ${name}="${esc(value === true ? '' : value)}"`));

// ---------- Ids, timing ----------
export function uid() {
  if (globalThis.crypto?.randomUUID) {
    try { return crypto.randomUUID(); } catch { /* insecure origin */ }
  }
  const b = new Uint8Array(16);
  (globalThis.crypto || { getRandomValues: (a) => a.map(() => Math.floor(Math.random() * 256)) }).getRandomValues(b);
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export function debounce(fn, ms = 300) {
  let t = null;
  const d = (...a) => { clearTimeout(t); t = setTimeout(() => { t = null; fn(...a); }, ms); };
  d.flush = (...a) => { if (t === null) return undefined; clearTimeout(t); t = null; return fn(...a); };
  d.cancel = () => { clearTimeout(t); t = null; };
  return d;
}
export const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
export const round2 = (n) => Math.round(n * 100) / 100;
export const byId = (id) => document.getElementById(id);
export const qs = (sel, el = document) => el.querySelector(sel);
export const qsa = (sel, el = document) => [...el.querySelectorAll(sel)];

// ---------- Errors ----------
export class AppError extends Error {
  constructor(code, message, extra) { super(message || code); this.code = code; this.extra = extra; }
}

// ---------- Digits and amounts ----------
const DIGITS = {
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
  '٫': '.', '٬': ',', '،': ',',
};
export const normDigits = (s) => String(s ?? '').replace(/[\u200E\u200F\u061C\u202A-\u202E\u2066-\u2069]/g, '').replace(/[۰-۹٠-٩٫٬،]/g, (c) => DIGITS[c]);
const VULGAR = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 };
const WORDS = { 'آدھی': 0.5, 'آدھا': 0.5, 'ڈیڑھ': 1.5, 'ڈھائی': 2.5, 'پاؤ': 0.25, 'چوتھائی': 0.25, 'پون': 0.75, 'ایک': 1, 'دو': 2, 'تین': 3, 'چار': 4, 'پانچ': 5 };

/** Parses what the helper typed. Returns a number, null for empty, NaN for not understood. Never guesses. */
export function parseAmount(input) {
  const s = normDigits(input).trim().replace(/\s+/g, ' ');
  if (!s) return null;
  if (WORDS[s] != null) return WORDS[s];
  let m;
  if ((m = s.match(/^(\d+)?\s*([½¼¾⅓⅔⅛])$/))) return (m[1] ? +m[1] : 0) + VULGAR[m[2]];
  if ((m = s.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)$/))) return +m[3] ? +m[1] + +m[2] / +m[3] : NaN;
  if ((m = s.match(/^(\d+)\s*\/\s*(\d+)$/))) return +m[2] ? +m[1] / +m[2] : NaN;
  const dec = s.replace(',', '.');
  if (/^(\d+(\.\d+)?|\.\d+)$/.test(dec)) return parseFloat(dec);
  return NaN;
}
export const validAmount = (n) => typeof n === 'number' && isFinite(n) && n > 0 && n <= 1000;

/** 0.5 → "½", 1.5 → "1½", 2 → "2", 7.5 → "7½", 0.3 → "0.3". Plain text, for left-to-right input boxes. */
export function amountInput(n) {
  if (n == null || !isFinite(n)) return '';
  const whole = Math.floor(n + 1e-9);
  const frac = Math.round((n - whole) * 1000) / 1000;
  const F = { 0.5: '½', 0.25: '¼', 0.75: '¾' };
  if (frac === 0) return String(whole);
  if (F[frac]) return (whole || '') + F[frac];
  return String(round2(n));
}
const URDU = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;
/** Reading direction of a typed name. One Urdu letter is enough for right-to-left. */
export const dirOf = (s) => (URDU.test(String(s ?? '')) ? 'rtl' : 'ltr');
/** A typed name inside Urdu text. With the browser's own guess "Panadol گولی 500mg" can come out as "mg گولی 500". */
export const bdi = (s) => html`<bdi dir="${dirOf(s)}">${s ?? ''}</bdi>`;
/** Keeps phone numbers and values like "B+" in their own order inside right-to-left plain text (images, messages). */
export const ltr = (s) => (s ? `\u200E${s}\u200E` : '');
/** The same amount for Urdu sentences. Without the invisible left-to-right marks a browser shows "7½" as "½7". */
export function fmtAmount(n) {
  const s = amountInput(n);
  return /\d[½¼¾]/.test(s) ? `\u200E${s}\u200E` : s;
}

/** Urdu words for an amount, used for speech and the "یعنی" preview. */
const MASC = new Set(['capsule', 'ml', 'puff', 'piece']);
export function amountWords(n, unit = '') {
  if (n === 0.5 && MASC.has(unit)) return 'آدھا';
  const map = { 0.25: 'چوتھائی', 0.5: 'آدھی', 0.75: 'پون', 1: 'ایک', 1.5: 'ڈیڑھ', 2: 'دو', 2.5: 'ڈھائی', 3: 'تین', 4: 'چار', 5: 'پانچ', 6: 'چھ', 7: 'سات', 8: 'آٹھ', 9: 'نو', 10: 'دس', 12: 'بارہ', 15: 'پندرہ', 20: 'بیس' };
  if (map[n] != null) return map[n];
  const whole = Math.floor(n), frac = round2(n - whole);
  const w = (x) => map[x] ?? String(x);
  if (frac === 0.5 && whole >= 3) return 'ساڑھے ' + w(whole);
  if (frac === 0.25 && whole >= 1) return 'سوا ' + w(whole);
  if (frac === 0.75 && whole >= 1) return 'پونے ' + w(whole + 1);
  return fmtAmount(n);
}

// ---------- Medicine vocabulary ----------
export const TYPES = [
  { key: 'tablet', label: 'گولی', icon: 'tablet', unit: 'tablet' },
  { key: 'capsule', label: 'کیپسول', icon: 'capsule', unit: 'capsule' },
  { key: 'syrup', label: 'شربت', icon: 'syrup', unit: 'ml' },
  { key: 'drops', label: 'قطرے', icon: 'drops', unit: 'drops' },
  { key: 'inhaler', label: 'انہیلر', icon: 'inhaler', unit: 'puff' },
  { key: 'ointment', label: 'مرہم', icon: 'ointment', unit: 'manual' },
  { key: 'injection', label: 'انجیکشن', icon: 'injection', unit: 'manual' },
];
export const TYPE = Object.fromEntries(TYPES.map((t) => [t.key, t]));
export const UNITS = {
  tablet: { one: 'گولی', many: 'گولیاں' },
  capsule: { one: 'کیپسول', many: 'کیپسول' },
  ml: { one: 'ملی لیٹر', many: 'ملی لیٹر' },
  drops: { one: 'قطرہ', many: 'قطرے' },
  puff: { one: 'پف', many: 'پف' },
  piece: { one: 'عدد', many: 'عدد' },
};
/** Units the helper can pick for a dose of each type. 'manual' = written instruction. */
export const DOSE_UNITS = {
  tablet: ['tablet'], capsule: ['capsule'], syrup: ['ml'], drops: ['drops'], inhaler: ['puff'], ointment: ['manual'], injection: ['manual'],
};
export const countableUnit = (u) => !!UNITS[u];
export const unitWord = (unit, n) => (UNITS[unit] ? (n >= 2 ? UNITS[unit].many : UNITS[unit].one) : '');
/** "کتنی گولیاں", "کتنے کیپسول": the question word follows the unit's gender. */
export const howMany = (unit) => `${unit === 'tablet' ? 'کتنی' : 'کتنے'} ${unitWord(unit, 2) || 'عدد'}`;
/** "1 دوا", "3 دوائیں"; before کا/کی/کو pass true for "3 دواؤں". */
export const medCount = (n, oblique = false) => `${n} ${n === 1 ? 'دوا' : oblique ? 'دواؤں' : 'دوائیں'}`;
export const FOOD = {
  before: { label: 'کھانے سے پہلے', icon: 'food-before', speak: 'کھانے سے پہلے لیں' },
  after: { label: 'کھانے کے بعد', icon: 'food-after', speak: 'کھانے کے بعد لیں' },
  none: { label: 'کوئی خاص شرط نہیں', icon: 'food-none', speak: 'لیں' },
};
export const PURPOSES = ['بلڈ پریشر', 'شوگر', 'دل', 'کولیسٹرول', 'درد', 'بخار', 'معدہ', 'سانس', 'تھائیرائیڈ', 'نیند', 'وٹامن', 'جراثیم کش (اینٹی بائیوٹک)', 'جلد', 'آنکھ', 'دیگر'];
export const STORAGE = ['عام درجۂ حرارت پر', 'فریج میں', 'دھوپ اور نمی سے دور', 'دیگر'];
export const LANGS = { ur: 'اردو', pa: 'پنجابی', ps: 'پشتو', sd: 'سندھی', bal: 'بلوچی', skr: 'سرائیکی' };
export const REASONS = {
  forgot: 'بھول گئے',
  refused: 'مریض نے منع کیا',
  unwell: 'طبیعت خراب تھی',
  out: 'دوا ختم تھی',
  other: 'کوئی اور وجہ',
};

/** "½ گولی" / "5 ملی لیٹر" / helper's manual text. */
/** A dose that cannot be read (damaged data) is said openly. An empty space on a card would look like "nothing to note". */
const NO_DOSE = 'مقدار درج نہیں';
const readable = (d) => countableUnit(d.unit) && validAmount(d.amount);
const written = (d) => d.text || (d.on || d.unit ? NO_DOSE : '');
export function doseText(d) {
  if (!d) return '';
  return readable(d) ? `${fmtAmount(d.amount)} ${unitWord(d.unit, d.amount)}` : written(d);
}
export function doseWords(d) {
  if (!d) return '';
  return readable(d) ? `${amountWords(d.amount, d.unit)} ${unitWord(d.unit, d.amount)}` : written(d);
}

// ---------- Names and duplicates ----------
export function normName(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[\u200b-\u200f\u064b-\u065f\u0670]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, '');
}
const STRENGTH = /^(\d.*|mg|mcg|g|gm|ml|iu|ملی|گرام|لیٹر|ایم|جی)$/;
/** The words of a name without its strength: "Abc 500 mg" → ["abc"]. */
function nameWords(s) {
  const all = String(s || '').toLowerCase().replace(/[\u200b-\u200f\u064b-\u065f\u0670]/g, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const core = all.filter((w) => !STRENGTH.test(w));
  return core.length ? core : all;
}
/** Same medicine in another strength, or one name being the beginning of the other. Only used to ask the helper. */
export function alikeNames(a, b) {
  const x = nameWords(a), y = nameWords(b);
  if (!x.length || !y.length) return false;
  const [short, long] = x.length <= y.length ? [x, y] : [y, x];
  return short.every((w, i) => w === long[i]);
}
export const isLatin = (s) => /[A-Za-z]/.test(s || '') && !/[\u0600-\u06ff]/.test(s || '');
export const initial = (s) => (String(s || '').trim()[0] || '؟');

// ---------- Base64 ----------
export function bytesToB64(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = '';
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(s);
}
export function b64ToBytes(b64) {
  const s = atob(b64);
  const u8 = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u8[i] = s.charCodeAt(i);
  return u8;
}
export async function blobToB64(blob) { return bytesToB64(new Uint8Array(await blob.arrayBuffer())); }
export function b64ToBlob(b64, type) { return new Blob([b64ToBytes(b64)], { type: type || 'application/octet-stream' }); }

export function formatBytes(n) {
  if (!isFinite(n)) return '';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
