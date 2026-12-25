// Shared UI pieces: toast, sheets (dialogs), hold-to-confirm, form helpers, Project Mode labels.
import { t, DIR, LANG, LANGUAGES, setLanguage } from './i18n.js';
import { html, raw, esc, byId, qsa, dirOf } from './util.js';
import { icon } from './icons.js';
import { PRINCIPLES } from './strings.js';
import { MONTHS, fmtDate } from './time.js';

// ---------- Project Mode: data-pm="n" → badge with principle name ----------
export function decoratePM(root = document) {
  for (const el of qsa('[data-pm]', root)) {
    if (el.dataset.pmLabel) continue;
    const ns = el.dataset.pm.split(',').map((n) => n.trim()).filter((n) => PRINCIPLES[n]);
    el.dataset.pmLabel = ns.map((n) => `${n}: ${PRINCIPLES[n].ur}`).join(' · ');
  }
}

/** A name or note in Urdu letters on an English or Roman Urdu page needs the taller Nastaliq line. */
export function markUrdu() {
  if (DIR !== 'ltr') return;
  const look = (node) => {
    const walk = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    for (let t = node.nodeType === Node.TEXT_NODE ? node : walk.nextNode(); t; t = walk.nextNode()) {
      const el = t.parentElement;
      if (el && dirOf(t.data) === 'rtl' && !el.closest('[dir="rtl"]')) el.classList.add('has-urdu');
    }
  };
  new MutationObserver((list) => {
    for (const m of list) { if (m.type === 'characterData') look(m.target); else m.addedNodes.forEach(look); }
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
}

// ---------- live region ----------
export function announce(text) {
  const r = byId('sr-live');
  if (!r) return;
  r.textContent = '';
  setTimeout(() => { r.textContent = text; }, 50);
}

// ---------- toast ----------
let toastTimer = null;
export function toast(message, { kind = 'info', action = '', onAction = null, timeout = 4000 } = {}) {
  const region = byId('toast-region');
  clearTimeout(toastTimer);
  region.innerHTML = String(html`<div class="toast toast-${kind}" role="status" data-pm="2">
    ${kind === 'ok' ? icon('tick') : kind === 'error' ? icon('warning') : ''}
    <span class="toast-text">${message}</span>
    ${action ? html`<button type="button" class="toast-btn">${action}</button>` : ''}
  </div>`);
  const btn = region.querySelector('.toast-btn');
  if (btn) btn.onclick = () => { region.innerHTML = ''; onAction?.(); };
  toastTimer = setTimeout(() => { region.innerHTML = ''; }, timeout);
  decoratePM(region);
}

// ---------- dates that read the same on every phone ----------
/** Repeats a chosen date in Urdu words, because browsers show day and month in different orders. */
function dateHints(root) {
  for (const inp of qsa('input[type="date"]', root)) {
    let h = inp.nextElementSibling;
    if (!h?.classList.contains('date-hint')) { h = document.createElement('span'); h.className = 'hint date-hint'; inp.after(h); }
    h.textContent = fmtDate(inp.value, { weekday: true });
  }
}
const typedDir = (el) => { el.dir = el.value ? dirOf(el.value) : DIR; };
/** Call after new form fields appear: dates in words, and the right reading direction for what is typed. */
export function prepareFields(root = document) {
  dateHints(root);
  for (const el of qsa('[dir="auto"], [data-typed]', root)) { el.dataset.typed = ''; typedDir(el); }
}
/** Month and year as two lists. <input type="month"> is plain text in some browsers, so an expiry could be lost without a warning. */
export function monthField({ name, label, value = '', hint = '' }) {
  const [y, m] = /^\d{4}-\d{2}/.test(value || '') ? value.split('-') : ['', ''];
  const now = new Date().getFullYear();
  const years = Array.from({ length: 18 }, (_, i) => String(now - 5 + i));
  if (y && !years.includes(y)) years.unshift(y);
  return html`<fieldset class="field month-field" data-month-field><legend class="field-label">${label}</legend>
    <input type="hidden" name="${name}" value="${y ? `${y}-${m}` : ''}">
    <span class="month-row"><select data-part="m" aria-label="${t('ui.month')}"><option value="">${t('ui.month')}</option>${MONTHS.map((mn, i) => { const v = String(i + 1).padStart(2, '0'); return html`<option value="${v}" ${v === m ? raw('selected') : ''}>${v} — ${mn}</option>`; })}</select>
    <select data-part="y" aria-label="${t('ui.year')}"><option value="">${t('ui.year')}</option>${years.map((v) => html`<option value="${v}" ${v === y ? raw('selected') : ''}>${v}</option>`)}</select></span>
    ${hint ? html`<span class="hint">${hint}</span>` : ''}</fieldset>`;
}
/** Message when only a month or only a year was chosen, otherwise ''. */
export const monthProblem = (root) => (root.querySelector('[data-month-field][data-partial="1"]') ? t('ui.expiryChooseBothMonthYear') : '');
document.addEventListener('input', (e) => {
  if (e.target.type === 'date') dateHints(e.target.parentElement);
  if (e.target.dataset?.typed === '') typedDir(e.target);
  const f = e.target.closest?.('[data-month-field]');
  if (!f) return;
  const m = f.querySelector('[data-part="m"]').value, y = f.querySelector('[data-part="y"]').value;
  f.querySelector('input').value = m && y ? `${y}-${m}` : '';
  f.dataset.partial = !m !== !y ? '1' : '';
}, true);

// ---------- sheets (modal dialogs) with browser-back support ----------
const stack = [];
let popGuard = false;
let popWaiters = [];
window.addEventListener('popstate', () => {
  if (popGuard) {
    popGuard = false;
    const w = popWaiters; popWaiters = [];
    w.forEach((f) => f());
    return;
  }
  const top = stack[stack.length - 1];
  if (top && top.dismissible !== false) top.close(undefined, true);
  else if (top) history.pushState({ sheet: true }, '');
});
/** Resolves once our own history.back() has landed, so the next navigation or sheet cannot race it. */
function afterPop() {
  return new Promise((resolve) => {
    let done = false;
    const f = () => { if (!done) { done = true; resolve(); } };
    popWaiters.push(f);
    setTimeout(f, 500);
  });
}
export const sheetOpen = () => stack.length > 0;
/** Re-renders the current screen in place (keeps scroll position and any audio that is playing). */
export const rerender = () => window.dispatchEvent(new Event('app-refresh'));

/**
 * openSheet({ title, body, actions:[{label, value, kind, icon}], dismissible, onMount(root, close) })
 * Resolves with the chosen action value (undefined if dismissed).
 */
export function openSheet({ title = '', body = '', actions = [], dismissible = true, onMount = null, cls = '' }) {
  return new Promise((resolve) => {
    const root = byId('sheet-root');
    const wrap = document.createElement('div');
    wrap.className = 'sheet-wrap';
    const prevFocus = document.activeElement;
    wrap.innerHTML = String(html`<div class="sheet-backdrop"></div>
      <div class="sheet ${cls}" role="dialog" aria-modal="true" aria-labelledby="sheet-title-${stack.length}" tabindex="-1">
        <div class="sheet-head">
          <h2 id="sheet-title-${stack.length}" class="sheet-title">${title}</h2>
          ${dismissible ? html`<button type="button" class="icon-btn" data-close aria-label="${t('ui.close')}">${icon('close')}</button>` : ''}
        </div>
        <div class="sheet-body">${body}</div>
        ${actions.length ? html`<div class="sheet-actions">${actions.map((a, i) => html`<button type="button" class="btn ${a.kind ? 'btn-' + a.kind : i === 0 ? 'btn-primary' : 'btn-secondary'} ${a.cls || ''}" data-value="${i}">${a.icon ? icon(a.icon) : ''}<span>${a.label}</span></button>`)}</div>` : ''}
      </div>`);
    root.appendChild(wrap);
    document.body.classList.add('has-sheet');
    const entry = {
      dismissible,
      close: (value, fromPop = false) => {
        const idx = stack.indexOf(entry);
        if (idx === -1) return;
        stack.splice(idx, 1);
        wrap.remove();
        if (!stack.length) document.body.classList.remove('has-sheet');
        try { entry.cleanup?.(); } catch { /* ignore */ }
        if (prevFocus?.isConnected) prevFocus.focus?.({ preventScroll: true });
        if (fromPop) { resolve(value); return; }
        popGuard = true;
        afterPop().then(() => resolve(value));
        history.back();
      },
    };
    stack.push(entry);
    history.pushState({ sheet: true }, '');
    wrap.addEventListener('click', (e) => {
      if (e.target.closest('[data-close]') || (dismissible && e.target.classList.contains('sheet-backdrop'))) { entry.close(undefined); return; }
      const b = e.target.closest('[data-value]');
      if (b && b.closest('.sheet-actions')) entry.close(actions[+b.dataset.value].value);
    });
    wrap.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && dismissible) { e.preventDefault(); entry.close(undefined); }
      if (e.key === 'Tab') trapFocus(wrap.querySelector('.sheet'), e);
    });
    decoratePM(wrap);
    entry.cleanup = onMount?.(wrap.querySelector('.sheet'), (v) => entry.close(v));
    prepareFields(wrap);
    // Focus the dialog itself: its title is read out, no keyboard pops up, and Enter cannot confirm by accident.
    wrap.querySelector('.sheet').focus({ preventScroll: true });
  });
}
function trapFocus(container, e) {
  const f = qsa('button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])', container);
  if (!f.length) return;
  const first = f[0], last = f[f.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}
/** Removes open sheets without touching history: used when the page itself changes (a link inside a sheet, a new route). */
export function closeAllSheets() { while (stack.length) stack[stack.length - 1].close(undefined, true); }

/** The word that has to be typed before everything is deleted, in the chosen language. */
export const isDeleteWord = (v) => v.trim().toLowerCase() === t('common.delete').toLowerCase();

export async function confirmSheet({ title, text = '', body = '', ok = t('photo.yes'), cancel = t('common.no'), danger = false, okIcon = '' }) {
  const v = await openSheet({
    title,
    body: body || html`<p class="lead">${text}</p>`,
    actions: [
      { label: ok, value: true, kind: danger ? 'danger' : 'primary', icon: okIcon },
      { label: cancel, value: false, kind: 'secondary' },
    ],
  });
  return v === true;
}

// ---------- language of the screens ----------
/** The three languages side by side. Every name is written in its own script, so it is found without reading the current one. */
export const languageSeg = () => html`<div class="seg lang-seg" role="group" aria-label="${t('common.language')}">${LANGUAGES.map((l) => html`<button type="button" class="seg-btn" data-lang-set="${l.key}" lang="${l.tag}" dir="${l.dir}" aria-pressed="${String(l.key === LANG)}">${l.label}</button>`)}</div>`;
export async function chooseLanguage() {
  const key = await openSheet({
    title: t('ui.chooseLanguage'),
    body: html`<div class="stack">${LANGUAGES.map((l) => html`<button type="button" class="btn ${l.key === LANG ? 'btn-primary' : 'btn-secondary'} btn-xl btn-wide" data-pick="${l.key}" lang="${l.tag}" dir="${l.dir}" aria-pressed="${String(l.key === LANG)}">${l.key === LANG ? icon('tick') : ''}<span>${l.label}</span></button>`)}
      <p class="hint">${t('common.voiceStaysUrduEveryLanguage')}</p></div>`,
    onMount: (root, close) => on(root, 'click', '[data-pick]', (e, el) => close(el.dataset.pick)),
  });
  if (key) setLanguage(key);
}

/** Simple form sheet: fields = [{name,label,type,value,required,attrs}] → values object or null. */
export function formSheet({ title, intro = '', fields, ok = t('common.save'), okIcon = 'tick', danger = false, validate = null }) {
  return openSheet({
    title,
    body: html`<form class="stack" novalidate data-sheet-form>
      ${intro ? html`<p class="lead">${intro}</p>` : ''}
      ${fields.map((f) => fieldHtml(f))}
      <p class="err" data-form-err role="alert" hidden></p>
      <div class="row gap"><button type="submit" class="btn ${danger ? 'btn-danger' : 'btn-primary'} btn-wide">${icon(okIcon)}<span>${ok}</span></button></div>
    </form>`,
    onMount: (root, close) => {
      const form = root.querySelector('form');
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const values = Object.fromEntries(fields.map((f) => [f.name, f.type === 'checkbox' ? form.elements[f.name].checked : form.elements[f.name].value.trim()]));
        const missing = fields.find((f) => f.required && !values[f.name]);
        const err = missing ? t('ui.mustFilled', { x: missing.label.replace(/[؟?]\s*$/, '') }) : monthProblem(form) || validate?.(values);
        if (err) { const p = form.querySelector('[data-form-err]'); p.textContent = err; p.hidden = false; return; }
        close(values);
      });
    },
  });
}
export function fieldHtml(f) {
  const id = `f-${f.name}-${Math.random().toString(36).slice(2, 7)}`;
  const common = raw(`id="${id}" name="${esc(f.name)}" ${f.required ? 'required aria-required="true"' : ''} ${f.attrs || ''}`);
  if (f.type === 'textarea') return html`<label class="field" for="${id}"><span class="field-label">${f.label}</span><textarea ${common} rows="${f.rows || 3}">${f.value || ''}</textarea>${f.hint ? html`<span class="hint">${f.hint}</span>` : ''}</label>`;
  if (f.type === 'select') return html`<label class="field" for="${id}"><span class="field-label">${f.label}</span><select ${common}>${f.options.map((o) => html`<option value="${o.value}" ${o.value === f.value ? raw('selected') : ''}>${o.label}</option>`)}</select></label>`;
  if (f.type === 'month') return monthField(f);
  if (f.type === 'checkbox') return html`<label class="check"><input type="checkbox" ${common} ${f.value ? raw('checked') : ''}><span>${f.label}</span></label>`;
  return html`<label class="field" for="${id}"><span class="field-label">${f.label}</span><input type="${f.type || 'text'}" ${common} value="${f.value ?? ''}" ${/\bdir=/.test(f.attrs || '') ? '' : raw(`dir="${f.dir || 'auto'}"`)}>${f.hint ? html`<span class="hint">${f.hint}</span>` : ''}</label>`;
}

// ---------- hold-to-confirm (3 s), with keyboard support ----------
export function holdButton(btn, ms, onDone) {
  let t0 = 0, raf = 0;
  const ring = btn.querySelector('.hold-fill');
  const tick = () => {
    const p = Math.min(1, (performance.now() - t0) / ms);
    if (ring) ring.style.transform = `scaleX(${p})`;
    if (p >= 1) { end(true); onDone(); return; }
    raf = requestAnimationFrame(tick);
  };
  const start = (e) => {
    if (e.type === 'keydown' && !(e.key === ' ' || e.key === 'Enter')) return;
    if (e.type === 'keydown' && e.repeat) { e.preventDefault(); return; }
    e.preventDefault();
    if (t0) return;
    t0 = performance.now();
    btn.classList.add('holding');
    raf = requestAnimationFrame(tick);
  };
  const end = (keep) => {
    cancelAnimationFrame(raf);
    t0 = 0;
    btn.classList.remove('holding');
    if (ring && keep !== true) ring.style.transform = 'scaleX(0)';
  };
  const stopKey = (e) => { if (e.key === ' ' || e.key === 'Enter') end(); };
  btn.addEventListener('pointerdown', start);
  btn.addEventListener('pointerup', end);
  btn.addEventListener('pointerleave', end);
  btn.addEventListener('pointercancel', end);
  btn.addEventListener('keydown', start);
  btn.addEventListener('keyup', stopKey);
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
  return () => {
    btn.removeEventListener('pointerdown', start);
    btn.removeEventListener('pointerup', end);
    btn.removeEventListener('pointerleave', end);
    btn.removeEventListener('pointercancel', end);
    btn.removeEventListener('keydown', start);
    btn.removeEventListener('keyup', stopKey);
  };
}

// ---------- small render helpers ----------
export const empty = (text, extra = '') => html`<div class="empty">${icon('cards')}<p>${text}</p>${extra}</div>`;
export const note = (text, kind = 'info', ic = '') => html`<p class="note ${kind}">${ic ? icon(ic) : kind === 'warn' ? icon('warning') : kind === 'danger' ? icon('warning') : icon('help')}<span>${text}</span></p>`;
export const safety = (text) => html`<p class="note safety" data-pm="7">${icon('shield')}<span>${text}</span></p>`;
export function photoImg(url, alt = '', cls = 'thumb') {
  return url ? html`<img class="${cls}" src="${url}" alt="${alt}" loading="lazy" decoding="async">` : '';
}
export function on(root, type, selector, handler) {
  const fn = (e) => { const el = e.target.closest(selector); if (el && root.contains(el)) handler(e, el); };
  root.addEventListener(type, fn);
  return () => root.removeEventListener(type, fn);
}
export function busy(btn, isBusy) {
  if (!btn) return;
  btn.disabled = isBusy;
  btn.setAttribute('aria-busy', String(isBusy));
}
/** Downloads a Blob with a filename (fallback when Web Share is missing). */
export function download(blob, filename) {
  const a = document.createElement('a');
  const url = URL.createObjectURL(blob);
  a.href = url; a.download = filename; a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
/** Share files with the Web Share API, falling back to a download. Returns 'shared' | 'downloaded' | 'cancelled'. */
export async function shareFile(blob, filename, title, text = '') {
  // Several pages go into one share: phones allow only one share for one tap.
  const files = [blob].flat().map((b, i, all) => new File([b], all.length > 1 ? filename.replace(/(\.\w+)$/, `-${i + 1}$1`) : filename, { type: b.type }));
  if (navigator.canShare?.({ files })) {
    try { await navigator.share({ files, title, text }); return 'shared'; }
    catch (e) { if (e?.name === 'AbortError') return 'cancelled'; }
  }
  files.forEach((f) => download(f, f.name));
  return 'downloaded';
}
export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    const ta = document.createElement('textarea');
    ta.value = text; document.body.appendChild(ta); ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { /* ignore */ }
    ta.remove();
    return ok;
  }
}
/** Opens an external link (WhatsApp, Maps, phone) only after the user's tap. */
export function openExternal(url) {
  const a = document.createElement('a');
  a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer';
  document.body.appendChild(a); a.click(); a.remove();
}
