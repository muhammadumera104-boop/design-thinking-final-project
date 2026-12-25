// Marked HTML and escaping. Used by the templates (util.js) and by the translations (i18n.js).
export class Raw {
  constructor(s) { this.s = s; }
  toString() { return this.s; }
}
export const raw = (s) => new Raw(s == null ? '' : String(s));
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' };
export const esc = (s) => String(s).replace(/[&<>"'`]/g, (c) => ESC[c]);
export const hasRaw = (v) => v instanceof Raw || (Array.isArray(v) && v.some(hasRaw));
