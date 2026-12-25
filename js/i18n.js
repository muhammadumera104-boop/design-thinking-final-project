// Language of the screens: Urdu (the original text in the code), English and Roman Urdu.
// A translation is looked up by the Urdu text itself; anything without a translation stays in Urdu, so nothing is ever blank.
// The voice stays Urdu in every language (see inUrdu): recordings and clips are Urdu, and no other voice stands in for it.

const KEY = 'dawai-lang';
export const LANGUAGES = [
  { key: 'ur', label: 'اردو', dir: 'rtl', tag: 'ur' },
  { key: 'en', label: 'English', dir: 'ltr', tag: 'en' },
  { key: 'ro', label: 'Roman Urdu', dir: 'ltr', tag: 'ur-Latn' },
];

let chosen = LANGUAGES[0];
try { chosen = LANGUAGES.find((l) => l.key === localStorage.getItem(KEY)) || chosen; } catch { /* storage is blocked: Urdu */ }
let dict = null;
if (chosen.key !== 'ur') {
  // Loaded before any screen text is read, because every module that shows text waits for this one.
  try { dict = (await import(`./lang/${chosen.key}.js`)).default; } catch { chosen = LANGUAGES[0]; }
}
export const LANG = chosen.key;
export const DIR = chosen.dir;
export const LANG_TAG = chosen.tag;

/** The page starts again in the new language, on the same screen. What was typed in a form is kept by the form itself. */
export function setLanguage(key) {
  if (key === LANG) return;
  try { localStorage.setItem(KEY, key); } catch { return; }
  setTimeout(() => location.reload(), 500); // a form saves what was typed 0.4 seconds after the last key
}

/** True while English wording rules apply (plural "s", AM/PM). Never true for spoken text. */
export const isEnglish = () => !!dict && LANG === 'en';

/** Runs fn with the original Urdu wording: for everything that is spoken. */
export function inUrdu(fn) {
  const keep = dict;
  dict = null;
  try { return fn(); } finally { dict = keep; }
}

const TYPED_UR = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;
/**
 * Urdu that a person typed keeps its own right-to-left order inside an English or Roman Urdu sentence (invisible marks around it).
 * Without them "گولی 500mg" comes out as "500 گولی mg". An Urdu page reads that way already, so nothing is added there.
 * tr`` and html`` do this for every value by themselves; call it where a typed text is joined to other words with +.
 */
export const iso = (v) => (dict && typeof v === 'string' && TYPED_UR.test(v) && !v.includes('\u2067') ? `\u2067${v}\u2069` : v);

/** Urdu texts that were shown without a translation. Only read by the tests. */
export const untranslated = new Set();

const UR = /[\u0600-\u06FF]/;
// ${value} number n of a template, while the template is being translated
const mark = (n) => `\uE000${n}\uE001`;
const MARK = /\uE000(\d+)(?:\|([^|\uE001]*)\|([^\uE001]*))?\uE001/;
const TAG = /<\/?[a-zA-Z](?:"[^"]*"|'[^']*'|[^'">])*>/g;
const INLINE = /^<\/?(?:bdi|strong|b|em|i|u|small|code)(?=[\s>/])/i;
const INNER = /\uE000(\d+)\uE001|<(\/?)[a-zA-Z](?:"[^"]*"|'[^']*'|[^'">])*>/g;
const escText = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** "${icon} دوا <b>${n}</b>" → key "{0} دوا <1>{1}</1>" with the numbers and tags behind it. */
function keyOf(body) {
  const ids = [], tags = [], open = [];
  const key = body.replace(INNER, (m, id, slash) => {
    if (id !== undefined) { ids.push(id); return `{${ids.length - 1}}`; }
    if (slash) { const n = open.pop() ?? 0; tags[n] = { ...tags[n], close: m }; return `</${n}>`; }
    tags[tags.length || 1] = { open: m };
    open.push(tags.length - 1);
    return `<${tags.length - 1}>`;
  }).replace(/\s+/g, ' ');
  return { key, ids, tags };
}
const wrapped = (body) => {
  const m = body.match(/^(<([a-zA-Z]+)(?:"[^"]*"|'[^']*'|[^'">])*>)([\s\S]*)(<\/\2>)$/);
  if (!m || !INLINE.test(m[1])) return null;
  let depth = 0;
  for (const t of m[3].match(TAG) || []) { depth += t.startsWith('</') ? -1 : 1; if (depth < 0) return null; }
  return m;
};
function translate(raw, look, plain) {
  const lead = raw.match(/^\s*/)[0];
  if (lead.length === raw.length) return raw;
  const tail = raw.match(/\s*$/)[0];
  const body = raw.slice(lead.length, raw.length - tail.length);
  if (!UR.test(body)) return raw;
  const w = plain ? null : wrapped(body);
  if (w) return lead + w[1] + translate(w[3], look, plain) + w[4] + tail;
  const { key, ids, tags } = keyOf(body);
  const v = look(key, ids);
  if (v !== undefined) {
    return lead + (plain ? v : escText(v))
      .replace(/\{(\d+)\|([^|}]*)\|([^}]*)\}/g, (_, n, one, many) => `\uE000${ids[n]}|${one}|${many}\uE001`)
      .replace(/\{(\d+)\}/g, (_, n) => mark(ids[n]))
      .replace(/&lt;(\/?)(\d+)&gt;/g, (_, slash, n) => (slash ? tags[n]?.close : tags[n]?.open) ?? '') + tail;
  }
  // An icon or a number at the edge does not belong to the sentence.
  const e = body.match(/^((?:\uE000\d+\uE001\s*)*)([\s\S]*?)((?:\s*\uE000\d+\uE001)*)$/);
  if (e[1] || e[3]) return lead + e[1] + translate(e[2], look, plain) + e[3] + tail;
  if (!plain && tags.length) return lead + body.split(/(<\/?[a-zA-Z](?:"[^"]*"|'[^']*'|[^'">])*>)/).map((p, i) => (i % 2 ? p : translate(p, look, plain))).join('') + tail;
  untranslated.add(key);
  return raw;
}

/** Translates every text and every spoken attribute of a template. Exported for the tool that lists all texts. */
export function translateMarkup(strings, look) {
  const src = strings.reduce((a, s, i) => a + mark(i - 1) + s);
  let out = '', group = '', at = 0;
  const flush = () => { out += translate(group, look, false); group = ''; };
  const text = (s) => { group += s; };
  for (const m of src.matchAll(TAG)) {
    text(src.slice(at, m.index));
    at = m.index + m[0].length;
    const tag = m[0].replace(/ (aria-label|title|placeholder|alt|data-l)="([^"]*)"/g, (all, name, v) => (UR.test(v) ? ` ${name}="${translate(v, look, false)}"` : all));
    if (INLINE.test(tag)) group += tag;
    else { flush(); out += tag; }
  }
  text(src.slice(at));
  flush();
  return out;
}
/** Translates one plain sentence with values in it. */
export const translateText = (strings, look) => translate(strings.reduce((a, s, i) => a + mark(i - 1) + s), look, true);

/** asIs: the value stands inside a tag or a text box, where nothing may be added to it. */
function pieces(s) {
  const out = [];
  let m, tag = false, box = false;
  while ((m = s.match(MARK))) {
    const before = s.slice(0, m.index);
    if (before) out.push(before);
    if (/[<>]/.test(before)) tag = before.lastIndexOf('<') > before.lastIndexOf('>');
    if (/<\/?textarea/.test(before)) box = before.lastIndexOf('<textarea') > before.lastIndexOf('</textarea');
    out.push(m[2] === undefined ? { i: +m[1], asIs: tag || box } : { i: +m[1], one: m[2], many: m[3] });
    s = s.slice(m.index + m[0].length);
  }
  if (s) out.push(s);
  return out;
}
const isOne = (v) => String(v).replace(/[\u200E\s]/g, '') === '1';
const find = (key) => dict[key];
const markupCache = new WeakMap(), textCache = new WeakMap();

/** Used by html``: the translated pieces of a template, or null when the screen is in Urdu. */
export function markupPieces(strings) {
  if (!dict) return null;
  let p = markupCache.get(strings);
  if (!p) { p = pieces(translateMarkup(strings, find)); markupCache.set(strings, p); }
  return p;
}
export const fill = (parts, vals, show) => parts.reduce((a, p) => a + (typeof p === 'string' ? p : p.one === undefined ? show(vals[p.i], p.asIs) : isOne(vals[p.i]) ? p.one : p.many), '');

/**
 * tr('متن') or tr`${n} دوائیں`: the text in the chosen language.
 * tr('گولی', 'one'): the same Urdu word can need two translations; the second one is kept under 'گولی@one'.
 */
export function tr(s, ...vals) {
  if (typeof s === 'string') return dict ? dict[`${s}@${vals[0]}`] ?? translate(s, find, true) : s;
  if (!dict) return s.reduce((a, x, i) => a + vals[i - 1] + x);
  let p = textCache.get(s);
  if (!p) { p = pieces(translateText(s, find)); textCache.set(s, p); }
  return fill(p, vals, (v) => String(iso(v)));
}

/** Text of index.html that is on the screen before the app starts. */
function applyToPage() {
  const root = document.documentElement;
  root.lang = LANG_TAG;
  root.dir = DIR;
  root.dataset.lang = LANG;
  if (!dict) return;
  const set = (sel, f) => { const el = document.querySelector(sel); if (el) f(el); };
  set('#skip-link', (el) => { el.textContent = tr('سیدھا اصل حصے پر جائیں'); });
  set('#bottomnav', (el) => { el.setAttribute('aria-label', tr('اہم حصے')); });
  set('.boot p', (el) => { el.textContent = tr('دوائی کارڈ کھل رہا ہے…'); });
  document.title = tr('دوائی کارڈ');
}
if (typeof document !== 'undefined') applyToPage();
