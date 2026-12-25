// Local calendar helpers. Calendar dates are always built from local Date getters,
// never from toISOString(), so midnight in Pakistan never shifts a record to another day.
import { t, stored, isEnglish } from './i18n.js';

export const BANDS = [
  { key: 'morning', get label() { return t('sign.morning'); }, icon: 'sunrise', start: '03:00', color: '#FFC93C', ink: '#14231C' },
  { key: 'noon', get label() { return t('sign.afternoon'); }, icon: 'sun', start: '12:00', color: '#FF8C2B', ink: '#14231C' },
  { key: 'evening', get label() { return t('sign.evening'); }, icon: 'sunset', start: '16:00', color: '#B02E74', ink: '#FFFFFF' },
  { key: 'night', get label() { return t('sign.night'); }, icon: 'moon', start: '20:00', color: '#1D2B64', ink: '#FFFFFF' },
];
export const ASNEEDED = { key: 'asneeded', get label() { return t('common.needed'); }, icon: 'asneeded', color: '#E7F3EE', ink: '#14231C' };
export const SLOT_KEYS = BANDS.map((b) => b.key);
export const BAND = Object.fromEntries([...BANDS, ASNEEDED].map((b) => [b.key, b]));

/** A dose "day" starts at 03:00: a night dose given at 00:30 still belongs to the previous day. */
export const DAY_START_HOUR = 3;

const pad = (n) => String(n).padStart(2, '0');
export const dateStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => dateStr(new Date());
export function careDay(d = new Date()) {
  const x = new Date(d.getTime());
  if (x.getHours() < DAY_START_HOUR) x.setDate(x.getDate() - 1);
  return dateStr(x);
}
export const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
export function parseDate(s) {
  const [y, m, d] = String(s).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}
export function addDays(s, n) {
  const d = parseDate(s);
  d.setDate(d.getDate() + n);
  return dateSstored(d);
}
/** b − a in whole days, immune to daylight-saving changes. */
export function diffDays(a, b) {
  const [y1, m1, d1] = a.split('-').map(Number);
  const [y2, m2, d2] = b.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}
export const weekday = (s) => parseDate(s).getDay();
export const hm = (d = new Date()) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const isTime = (t) => typeof t === 'string' && /^\d{2}:\d{2}$/.test(t);
export const minutesOf = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
/** Minutes since the start of the care day (03:00). */
export function careMinutes(t) {
  let m = minutesOf(t) - DAY_START_HOUR * 60;
  if (m < 0) m += 1440;
  return m;
}
/** Real Date for a care day + HH:MM (times before 03:00 fall on the next calendar date). */
export function dateTimeOf(day, t) {
  const d = parseDate(day);
  const [h, m] = t.split(':').map(Number);
  d.setHours(h, m, 0, 0);
  if (h < DAY_START_HOUR) d.setDate(d.getDate() + 1);
  return d;
}
export const tzName = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { return ''; } };

const MONTH_NAMES = ['جنوری', 'فروری', 'مارچ', 'اپریل', 'مئی', 'جون', 'جولائی', 'اگست', 'ستمبر', 'اکتوبر', 'نومبر', 'دسمبر'];
export const MONTHS = MONTH_NAMES.map((m) => stored(m));
const DAY_NAMES = ['اتوار', 'پیر', 'منگل', 'بدھ', 'جمعرات', 'جمعہ', 'ہفتہ'];
export const WEEKDAYS = DAY_NAMES.map((d) => stored(d));
/** Mon, Tue, … for places with little room. Urdu names are short already. */
export const WEEKDAYS_SHORT = isEnglish() ? WEEKDAYS.map((d) => d.slice(0, 3)) : WEEKDAYS;

export function fmtDate(s, { weekday: wd = false, year = true } = {}) {
  if (!isDate(s)) return '';
  const d = parseDate(s);
  return `${wd ? stored(DAY_NAMES[d.getDay()]) + t('common.comma') + ' ' : ''}${d.getDate()} ${stored(MONTH_NAMES[d.getMonth()])}${year ? ' ' + d.getFullYear() : ''}`;
}
export function fmtMonth(s) {
  // 'YYYY-MM' or 'YYYY-MM-DD'
  const [y, m] = String(s).split('-').map(Number);
  if (!y || !m) return '';
  return `${MONTHS[m - 1]} ${y}`;
}
/** Display only: which part of the day a clock time falls in. */
export function dayPart(hm) {
  const h = +hm.split(':')[0];
  if (h >= 3 && h < 12) return t('sign.morning');
  if (h >= 12 && h < 16) return t('sign.afternoon');
  if (h >= 16 && h < 19) return t('sign.evening');
  return t('sign.night');
}
export function fmtTime(hm) {
  if (!isTime(hm)) return '';
  const [h, m] = hm.split(':').map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}:${pad(m)}`;
}
const amPm = (hm) => `${fmtTime(hm)} ${+hm.split(':')[0] < 12 ? 'AM' : 'PM'}`;
export const fmtClock = (hm) => (!isTime(hm) ? '' : isEnglish() ? amPm(hm) : `${dayPart(hm)} ${fmtTime(hm)}`);
/** "صبح 8:00"; when the exact time lies in another part of the day both are shown: "صبح · رات 9:00". */
export const bandTime = (label, hm) => (!isTime(hm) ? label : isEnglish() ? `${label} ${amPm(hm)}` : dayPart(hm) === label ? `${label} ${fmtTime(hm)}` : `${label} · ${fmtClock(hm)}`);
/** Only ever read out: "8 بج کر 5 منٹ" or "8:05 AM". */
export function spokenTime(hm) {
  if (!isTime(hm)) return '';
  if (isEnglish()) return `at ${+hm.slice(3) ? amPm(hm) : amPm(hm).replace(':00', '')}`;
  const [h, m] = hm.split(':').map(Number);
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m ? `${h12} بج کر ${m} منٹ` : `${h12} بجے`;
}
/** The date as version 1 wrote it into records, whatever language is chosen. */
export const urduDate = (s) => { const d = parseDate(s); return `${d.getDate()} ${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`; };
export function relDay(s, base = today()) {
  const n = diffDays(s, base);
  if (n === 0) return t('common.today');
  if (n === 1) return t('time.yesterday');
  if (n === 2) return t('time.2DaysAgo');
  return fmtDate(s, { year: false });
}
/** Heading for a care day: "آج · جمعہ، 25 دسمبر 2026"; days further back show only the date. */
export function dayTitle(day, cd = careDay()) {
  const full = fmtDate(day, { weekday: true });
  if (day > cd) return t('time.comingDay', { full });
  return day >= addDays(cd, -2) ? `${relDay(day, cd)} · ${full}` : full;
}
/** "25 دسمبر، صبح 8:05": for paper, where "today" would be wrong by tomorrow. */
export const fmtStamp = (date, time) => (date ? t('time.text', { date: fmtDate(date, { year: false }), time: fmtClock(time) }) : '');
/** "آج صبح 8:05" for a record. */
export function fmtWhen(atDate, atTime) {
  if (!atDate) return '';
  return `${relDay(atDate)} ${fmtClock(atTime)}`;
}

/** Expiry 'YYYY-MM' (end of month) or 'YYYY-MM-DD'. Never says "safe". */
export function expiryInfo(expiry, refDay = today()) {
  if (!expiry) return null;
  let last = expiry;
  if (/^\d{4}-\d{2}$/.test(expiry)) {
    const [y, m] = expiry.split('-').map(Number);
    last = dateStr(new Date(y, m, 0));
  }
  if (!isDate(last)) return null;
  const days = diffDays(refDay, last);
  return { last, days, expired: days < 0, soon: days >= 0 && days <= 30, label: /^\d{4}-\d{2}$/.test(expiry) ? fmtMonth(expiry) : fmtDate(expiry) };
}
