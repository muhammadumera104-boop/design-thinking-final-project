// Dawai Card — entry point: boot, routing, top bar, bottom navigation, service worker.
import { t, setLanguage } from './js/i18n.js';
import { openDB } from './js/db.js';
import { loadSettings, setting, setSetting, getSession, role, isHelper, patientMode } from './js/state.js';
import { html, byId } from './js/util.js';
import { icon } from './js/icons.js';
import { SCREEN, ICON_GUIDE, ERRORS, APP_NAME, errorText } from './js/strings.js';
import { toast, on, decoratePM, prepareFields, closeAllSheets, openSheet, sheetOpen, chooseLanguage, markUrdu } from './js/ui.js';
import { speakText, stopAll } from './js/audio.js';
import { careDay, tzName } from './js/time.js';
import { startReminders } from './js/reminders.js';
import { gcBlobs } from './js/maintenance.js';

const H = ['helper', 'admin'];
const ALL = ['helper', 'admin', 'patient', 'doctor', 'pharmacist'];
const DOC = [...H, 'doctor'];
const PHA = [...H, 'pharmacist'];
const VIEW = [...H, 'doctor', 'pharmacist'];

// [pattern, module, export, roles | 'public']
const ROUTES = [
  ['login', 'login', 'default', 'public'],
  ['about', 'settings', 'about', 'public'],
  ['home', 'home', 'default', H],
  ['create/:step', 'wizard', 'default', H],
  ['confirm/:pid', 'confirm', 'default', H],
  ['cards', 'cards', 'cardsList', H],
  ['card/:pid', 'cards', 'cardView', H],
  ['med/:id', 'cards', 'medView', VIEW],
  ['stopped/:pid', 'cards', 'stoppedView', VIEW],
  ['patient-info/:pid', 'cards', 'patientInfo', H],
  ['today/:pid', 'today', 'todayView', H],
  ['handover/:pid', 'today', 'handoverView', H],
  ['patient', 'patient', 'default', ALL],
  ['more', 'more', 'default', H],
  ['reminders', 'care', 'reminders', H],
  ['missed/:pid', 'care', 'missed', DOC],
  ['learn/:pid', 'care', 'learn', H],
  ['ramadan/:pid', 'care', 'ramadan', H],
  ['expiry', 'safety', 'expiry', PHA],
  ['stock/:pid', 'safety', 'stock', PHA],
  ['scan', 'safety', 'scan', PHA],
  ['verify', 'safety', 'verify', VIEW],
  ['rx/:pid', 'doctor', 'rxList', DOC],
  ['rx-new/:pid', 'doctor', 'rxNew', H],
  ['report/:pid', 'doctor', 'report', DOC],
  ['readings/:pid', 'doctor', 'readings', DOC],
  ['symptoms/:pid', 'doctor', 'symptoms', DOC],
  ['weekly/:pid', 'doctor', 'weekly', DOC],
  ['summary/:pid', 'doctor', 'summary', H],
  ['stickers/:pid', 'family', 'stickers', H],
  ['wallpaper/:pid', 'family', 'wallpaper', H],
  ['emergency/:pid', 'family', 'emergency', ALL],
  ['qr/:pid', 'family', 'qr', H],
  ['backup', 'settings', 'backup', H],
  ['settings', 'settings', 'settings', ALL],
  ['admin', 'settings', 'admin', ['admin']],
  ['audio-studio', 'settings', 'audioStudio', ['admin']],
  ['doctor', 'roles', 'doctorHome', ['doctor', 'admin']],
  ['pharmacist', 'roles', 'pharmacistHome', ['pharmacist', 'admin']],
];

export function homeFor(r) {
  return { patient: '#/patient', doctor: '#/doctor', pharmacist: '#/pharmacist' }[r] || '#/home';
}
export function go(hash, { replace = false } = {}) {
  if (replace) location.replace(hash);
  else location.hash = hash;
}

function match(path) {
  const parts = path.split('/').filter(Boolean);
  for (const [pattern, mod, exp, roles] of ROUTES) {
    const pp = pattern.split('/');
    if (pp.length !== parts.length) continue;
    const params = {};
    let ok = true;
    for (let i = 0; i < pp.length; i++) {
      if (pp[i].startsWith(':')) params[pp[i].slice(1)] = decodeURIComponent(parts[i]);
      else if (pp[i] !== parts[i]) { ok = false; break; }
    }
    if (ok) return { pattern, mod, exp, roles, params };
  }
  return null;
}

let cleanup = null;
let current = null;
let lastPath = '';
let renderSeq = 0;
let refreshTimer = null;

async function route({ keepScroll = false } = {}) {
  const seq = ++renderSeq;
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, qs] = raw.split('?');
  const query = new URLSearchParams(qs || '');
  const session = getSession();
  const pm = patientMode();

  if (pm.active && session && !(path === 'patient' || path.startsWith('emergency/'))) { go('#/patient', { replace: true }); return; }
  const m = match(path);
  if (!session && !(m && m.roles === 'public')) { if (path !== 'login') go('#/login', { replace: true }); return; }
  if (!path) { go(homeFor(role()), { replace: true }); return; }
  if (session && path === 'login') { go(homeFor(role()), { replace: true }); return; }
  if (!m) { render({ title: t('app.pageNotFound'), help: 'notFound', html: html`<section class="page"><div class="empty">${icon('help')}<p>${t('app.pageNotFound2')}</p><a class="btn btn-primary" href="${homeFor(role())}">${icon('home')}<span>${t('app.goFirstPage')}</span></a></div></section>` }, path); return; }
  if (m.roles !== 'public' && !m.roles.includes(role())) { toast(t('app.pageNotRole'), { kind: 'error' }); go(homeFor(role()), { replace: true }); return; }

  closeAllSheets();
  let view;
  try {
    const mod = await import(`./js/views/${m.mod}.js`);
    view = await mod[m.exp]({ params: m.params, query, path });
  } catch (e) {
    console.error(e);
    view = { title: t('common.problem'), html: html`<section class="page"><div class="empty">${icon('warning')}<p>${errorText(e)}</p><button class="btn btn-primary" type="button" data-reload>${icon('refresh')}<span>${t('app.tryAgain')}</span></button></div></section>`, mount: (root) => { root.querySelector('[data-reload]').onclick = () => route(); } };
  }
  if (seq !== renderSeq) return;
  if (view?.redirect) { go(view.redirect, { replace: true }); return; }
  render(view, path, keepScroll);
}

function render(view, path, keepScroll = false) {
  const y = window.scrollY;
  try { cleanup?.(); } catch { /* ignore */ }
  cleanup = null;
  if (!keepScroll) stopAll();
  clearInterval(refreshTimer);
  const prev = current?.path;
  current = { view, path };
  if (prev && prev !== path) lastPath = prev;
  document.title = view.title && view.title !== APP_NAME ? t('app.dawaiCard', { title: view.title }) : t('common.dawaiCard');
  const chrome = view.chrome ?? 'full';
  document.body.classList.toggle('patient-mode', chrome === 'none');
  const top = byId('topbar');
  if (chrome === 'none') { top.hidden = true; top.innerHTML = ''; } else {
    top.hidden = false;
    top.innerHTML = String(html`
      <div class="topbar-in">
        ${view.back ? html`<button type="button" class="icon-btn" data-back aria-label="${t('common.back')}">${icon('back')}</button>` : html`<a class="icon-btn brand-btn" href="${homeFor(role())}" aria-label="${t('app.firstPage')}">${icon('logo')}</a>`}
        <span class="topbar-title" title="${view.title || ''}">${view.title || t('common.dawaiCard')}</span>
        <div class="top-tools" data-pm="7">
          <button type="button" class="lang-btn" data-lang aria-label="${t('app.changeLanguage')}">${icon('globe')}<span>${t('common.language')}</span></button>
          ${view.help ? html`<button type="button" class="help-btn" data-help aria-label="${t('app.whatPageListen')}">${icon('speaker')}<span>${t('app.page')}</span></button>` : ''}
        </div>
      </div>`);
    top.querySelector('[data-back]')?.addEventListener('click', () => {
      // Return to the overview the person came from; otherwise to the usual parent screen.
      const target = String(view.back).replace(/^#\/?/, '');
      const hub = /^(home|cards|card\/[^/]+|more|doctor|pharmacist|admin)$/;
      if (lastPath && (lastPath === target || hub.test(lastPath)) && history.length > 1) history.back();
      else go(view.back);
    });
    top.querySelector('[data-help]')?.addEventListener('click', () => showHelp(view.help));
    top.querySelector('[data-lang]').addEventListener('click', chooseLanguage);
  }
  const nav = byId('bottomnav');
  const showNav = chrome === 'full' && view.nav !== false && isHelper() && !patientMode().active;
  nav.hidden = !showNav;
  document.body.classList.toggle('has-nav', showNav);
  if (showNav) {
    const active = view.nav || '';
    const item = (key, href, label, ic, big = false) => html`<a href="${href}" class="nav-item ${big ? 'nav-big' : ''} ${active === key ? 'active' : ''}" ${active === key ? html`aria-current="page"` : ''}>${icon(ic)}<span>${label}</span></a>`;
    nav.innerHTML = String(html`<div class="nav-in" data-pm="4,1">${item('cards', '#/cards', t('common.myCards'), 'cards')}${item('create', '#/create/1', t('common.makeCard'), 'plus', true)}${item('more', '#/more', t('common.moreTools'), 'grid')}</div>`);
    navSize.disconnect();
    navSize.observe(nav.firstElementChild);
  }
  const main = byId('main');
  main.innerHTML = String(view.html || '');
  decoratePM(document);
  prepareFields(main);
  try { cleanup = view.mount?.(main) || null; } catch (e) { console.error(e); }
  if (keepScroll) window.scrollTo(0, y);
  else {
    window.scrollTo(0, 0);
    const h1 = main.querySelector('h1');
    if (h1) { h1.setAttribute('tabindex', '-1'); h1.focus({ preventScroll: true }); }
  }
  rendered = true;
  offerUpdate();
  if (view.refresh) {
    refreshTimer = setInterval(() => {
      if (document.hidden || sheetOpen() || ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      route({ keepScroll: true });
    }, view.refresh * 1000);
  }
}

// The bar grows with the text size, so anything that sits above it uses its real height.
const navSize = new ResizeObserver(([e]) => document.documentElement.style.setProperty('--nav-h', `${Math.ceil(e.target.offsetHeight) + 1}px`));

/** The speaker in the top bar is the same on every screen: it shows what the page is for and reads it out at once. */
async function showHelp(key) {
  const k = SCREEN[key] ? key : 'home';
  await openSheet({
    title: t('app.whatPage'),
    body: html`<div class="stack">
      <p class="lead">${SCREEN[k]}</p>
      <button type="button" class="btn btn-primary btn-wide" data-say="page">${icon('speaker')}<span>${t('app.listenAgain')}</span></button>
      <p class="note info" data-novoice role="status" hidden>${icon('speaker')}<span>${t('app.phoneNoUrduVoicePlease')}</span></p>
      <details><summary>${icon('eye')}<span>${t('app.whatSignsMean')}</span></summary>
        <ul class="list sign-list">${ICON_GUIDE.map((g, i) => html`<li><button type="button" class="list-row sign" data-say="${i}">${icon(g.icon)}<span class="lc-main"><strong>${g.label}</strong><span class="lc-sub">${g.text}</span></span>${icon('speaker')}</button></li>`)}</ul></details>
    </div>`,
    actions: [{ label: t('common.ok'), value: 'ok', kind: 'secondary' }],
    onMount: (root) => {
      const say = async (id) => {
        const g = ICON_GUIDE[id];
        stopAll();
        const r = await speakText(g ? `sign-${g.icon}` : `help-${k}`);
        const nv = root.querySelector('[data-novoice]');
        if (nv) nv.hidden = r !== 'none';
      };
      on(root, 'click', '[data-say]', (e, el) => say(el.dataset.say));
      say('page');
      return stopAll;
    },
  });
}

export function refresh() { return route({ keepScroll: true }); }

function applyPrefs() {
  const large = setting('textSize', 'normal') === 'large';
  document.documentElement.classList.toggle('text-lg', large);
  document.body.classList.toggle('text-lg', large);
  document.body.classList.toggle('pm-on', !!setting('projectMode', false));
}
export { applyPrefs };

let lastDay = careDay();
function checkClock() {
  const d = careDay();
  if (d !== lastDay) { lastDay = d; if (!sheetOpen()) route({ keepScroll: true }); }
  const tz = tzName();
  const known = setting('lastTz', '');
  if (tz && known && tz !== known) toast(t('app.phonesTimeZoneChangedTimes'), { timeout: 8000 });
  if (tz && tz !== known) setSetting('lastTz', tz);
}

let updateReady = null, rendered = false, offeredAt = 0;
/** A new version is offered only on overview screens: never over a form, a check or the patient's buttons. */
function offerUpdate() {
  const calm = /^#\/(home|cards|more|settings|about|doctor|pharmacist)$/.test(location.hash);
  const region = byId('toast-region');
  if (!calm && region.querySelector('[data-update]')) region.innerHTML = '';
  // Another message (often one with "undo") must not be replaced, and the offer is not repeated on every screen.
  if (!updateReady || !rendered || !calm || patientMode().active || sheetOpen() || region.firstElementChild || Date.now() - offeredAt < 600000) return;
  offeredAt = Date.now();
  const w = updateReady;
  toast(t('app.newVersionAppReady'), { action: t('app.refresh'), onAction: () => w.postMessage('skipWaiting'), timeout: 20000 });
  region.firstElementChild.dataset.update = '1';
}
function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  if (!(location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname))) return;
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then((reg) => {
    const ready = (w) => { if (w && navigator.serviceWorker.controller) { updateReady = w; offerUpdate(); } };
    ready(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const nw = reg.installing;
      nw?.addEventListener('statechange', () => { if (nw.state === 'installed') ready(nw); });
    });
  }).catch(() => { /* offline support unavailable */ });
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (typeof e.data?.go === 'string' && e.data.go.startsWith('#/')) go(e.data.go);
  });
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloaded) return;
    reloaded = true;
    location.reload();
  });
}

async function boot() {
  markUrdu();
  byId('skip-link')?.addEventListener('click', (e) => { e.preventDefault(); byId('main').focus(); });
  try {
    await openDB();
    await loadSettings();
  } catch (e) {
    byId('main').innerHTML = String(html`<section class="page"><div class="empty">${icon('warning')}<p>${ERRORS[e.code] || ERRORS.nodb}</p></div></section>`);
    return;
  }
  applyPrefs();
  registerSW();
  window.addEventListener('hashchange', () => route());
  window.addEventListener('app-refresh', () => route({ keepScroll: true }));
  window.addEventListener('app-prefs', applyPrefs);
  window.addEventListener('db-versionchange', () => toast(t('app.appOpenAnotherTabNew'), { timeout: 15000 }));
  window.addEventListener('unhandledrejection', (e) => {
    const code = e.reason?.code;
    if (code) { toast(errorText(e.reason), { kind: 'error', timeout: 7000 }); e.preventDefault(); }
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkClock(); });
  on(document, 'click', '[data-lang-set]', (e, el) => {
    for (const b of el.parentElement.children) b.setAttribute('aria-pressed', String(b === el));
    setLanguage(el.dataset.langSet);
  });
  // A message about a missing or wrong answer goes away as soon as something is corrected.
  const corrected = (e) => {
    const box = e.target.closest?.('form, .sheet');
    if (!box) return;
    e.target.removeAttribute('aria-invalid');
    for (const m of box.querySelectorAll('.err[role="alert"]:not([hidden], [data-err])')) m.hidden = true;
  };
  document.addEventListener('input', corrected);
  document.addEventListener('change', corrected);
  setInterval(checkClock, 60000);
  checkClock();
  await route();
  startReminders();
  setTimeout(() => gcBlobs().catch(() => {}), 8000);
}

boot();
