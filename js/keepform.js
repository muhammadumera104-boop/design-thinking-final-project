// Keeps what was typed in a page form if the person leaves before saving (a phone call, the back button, a closed browser).
import { t } from './i18n.js';
import { html, debounce } from './util.js';
import { icon } from './icons.js';
import { getDraft, saveDraft, clearDraft } from './model.js';
import { prepareFields } from './ui.js';

const MAX_AGE = 7 * 24 * 3600 * 1000;
const isBox = (el) => el.type === 'radio' || el.type === 'checkbox';
const fieldsOf = (form) => [...form.elements].filter((el) => el.name && !['file', 'password', 'hidden', 'submit', 'button', 'fieldset'].includes(el.type));

/**
 * keepForm(form, key, { extra, onExtra }) → { touch, clear, stop }
 * extra() returns one more value to keep (such as a photo id); onExtra(value) puts it back, or gets null when the person clears the form.
 * Call clear() once the form is really saved, and stop() when the screen goes away.
 */
export function keepForm(form, key, { extra = () => null, onExtra = () => {} } = {}) {
  const id = `form:${key}`;
  let live = true;
  let dirty = false;
  const save = () => {
    if (!live || !dirty) return;
    saveDraft(id, { at: Date.now(), extra: extra(), fields: fieldsOf(form).map((el) => ({ n: el.name, v: el.value, c: isBox(el) ? el.checked : null })) }).catch(() => {});
  };
  const later = debounce(save, 400);
  const touch = () => { dirty = true; later(); };
  form.addEventListener('input', touch);

  const restore = async () => {
    const d = await getDraft(id).catch(() => null);
    if (!d || !live || dirty) return;
    if (Date.now() - d.at > MAX_AGE) { clearDraft(id).catch(() => {}); return; }
    let n = 0;
    for (const f of d.fields || []) {
      const el = fieldsOf(form).find((x) => x.name === f.n && (!isBox(x) || x.value === f.v));
      if (!el) continue;
      if (isBox(el)) { if (el.checked !== f.c) { el.checked = f.c; n += 1; } } else if (el.value !== f.v) { el.value = f.v; n += 1; }
    }
    if (d.extra) { onExtra(d.extra); n += 1; }
    if (!n) { clearDraft(id).catch(() => {}); return; }
    dirty = true;
    form.dispatchEvent(new Event('change', { bubbles: true }));
    prepareFields(form);
    if (Date.now() - d.at < 5000) return; // the same screen was only redrawn
    form.insertAdjacentHTML('afterbegin', String(html`<div class="note kept" role="status">${icon('undo')}<span>${t('common.whatTypedEarlierBackNot')}</span>
      <button type="button" class="btn btn-ghost btn-sm" data-keep-clear>${icon('close')}<span>${t('common.clear')}</span></button></div>`));
    form.querySelector('[data-keep-clear]').addEventListener('click', () => {
      later.cancel();
      dirty = false;
      clearDraft(id).catch(() => {});
      form.reset();
      onExtra(null);
      form.dispatchEvent(new Event('change', { bubbles: true }));
      prepareFields(form);
      form.querySelector('.kept')?.remove();
    });
  };
  restore();

  return {
    touch,
    clear: () => { live = false; later.cancel(); return clearDraft(id); },
    stop: () => { later.cancel(); save(); live = false; },
  };
}
