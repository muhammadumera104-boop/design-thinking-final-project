// Two steps: "Who are you?", then the login of that role. Each role has its own door and its own home.
import { t } from '../i18n.js';
import { html } from '../util.js';
import { icon } from '../icons.js';
import { person } from '../art.js';
import { SAFETY } from '../strings.js';
import { verifyLogin, ACCOUNTS, ROLE_INFO, ROLE_ORDER, personName } from '../accounts.js';
import { setSession, setSetting } from '../state.js';
import { on, languageSeg } from '../ui.js';

const DOORS = ROLE_ORDER.filter((r) => r !== 'admin');
const POINTS = {
  helper: ['plus', 'clock', 'print'],
  patient: ['photo', 'speaker', 'tick'],
  doctor: ['note', 'heart', 'eye'],
  pharmacist: ['box', 'barcode', 'eye'],
  admin: ['grid', 'family', 'mic'],
};
// Printed on the login page on purpose: these are sample accounts, and the login is not security.
const SAMPLE_PASSWORD = '12345678';
let carried = '';

/** The four doors into the app. The first page and the login page show the same ones. */
export const roleDoors = () => html`<ul class="doors" data-pm="1,3,5">${DOORS.map((r) => html`<li><a class="door" href="#/login/${r}">${person(r)}<span class="door-text"><strong>${t(`who.${r}`)}</strong><span>${t(`who.${r}Sub`)}</span></span><span class="chev">${icon('next')}</span></a></li>`)}</ul>`;

export default async function login({ params = {} } = {}) {
  const role = params.role;
  if (!role) return {
    title: t('common.login'),
    help: 'login',
    nav: false,
    html: html`<section class="page wide choose">
      <div class="choose-head"><h1>${t('who.title')}</h1><p class="lead sub">${t('who.lead')}</p></div>
      ${roleDoors()}
      <p class="choose-foot"><a class="link" href="#/login/admin">${icon('shield')}<span>${t('who.admin')}</span></a></p>
      <div class="hero-lang">${languageSeg()}</div>
    </section>`,
  };
  if (!ROLE_ORDER.includes(role)) return { redirect: '#/login' };
  const samples = role === 'admin' ? [] : ACCOUNTS.filter((a) => a.role === role);
  return {
    title: t(`who.${role}Login`),
    help: 'login',
    nav: false,
    back: '#/login',
    html: html`<section class="page wide signin">
      <aside class="signin-side">
        <div class="signin-who">${person(role)}<h1>${t(`who.${role}Login`)}</h1></div>
        <div class="signin-after"><h2>${t('who.after')}</h2>
          <ul>${POINTS[role].map((ic, i) => html`<li>${icon(ic)}<span>${t(`who.${role}${i + 1}`)}</span></li>`)}</ul></div>
      </aside>
      <div class="signin-main">
        <form class="card stack" id="login-form" novalidate>
          ${samples.length ? html`<fieldset class="samples"><legend>${t('who.sample')}</legend><p class="hint">${t('who.sampleHint')}</p>
            <div class="row wrap">${samples.map((a) => html`<button type="button" class="chip" data-fill="${a.email}" aria-pressed="false">${personName(a.name)}</button>`)}</div></fieldset>` : ''}
          <label class="field" for="lg-email"><span class="field-label">${t('login.email')}</span>
            <input id="lg-email" type="email" name="email" autocomplete="username" dir="ltr" inputmode="email" value="${carried}" required aria-required="true"></label>
          <div class="field"><label class="field-label" for="lg-pass">${t('login.password')}</label>
            <span class="pw"><input id="lg-pass" type="password" name="password" autocomplete="current-password" dir="ltr" required aria-required="true">
            <button type="button" class="icon-btn" data-toggle-pw aria-label="${t('login.showPassword')}" aria-pressed="false">${icon('eye')}</button></span></div>
          <div class="err" id="lg-err" role="alert" hidden></div>
          <button class="btn btn-primary btn-lg btn-wide" type="submit" data-pm="3">${icon('lock')}<span>${t('login.log')}</span></button>
          <p class="hint center">${SAFETY.loginNote}</p>
        </form>
        <p class="center"><a class="link" href="#/login">${icon('family')}<span>${t('who.other')}</span></a></p>
      </div>
    </section>`,
    mount(root) {
      const form = root.querySelector('#login-form');
      const err = root.querySelector('#lg-err');
      carried = '';
      const mark = () => root.querySelectorAll('[data-fill]').forEach((b) => { const me = b.dataset.fill === form.email.value.trim().toLowerCase(); b.classList.toggle('on', me); b.setAttribute('aria-pressed', String(me)); });
      const fail = (content) => { err.innerHTML = String(html`${content}`); err.hidden = false; };
      const offs = [
        on(root, 'click', '[data-fill]', (e, el) => { form.email.value = el.dataset.fill; form.password.value = SAMPLE_PASSWORD; err.hidden = true; mark(); form.querySelector('[type=submit]').focus(); }),
        on(root, 'input', '#lg-email', mark),
        on(root, 'click', '[data-right-door]', () => { carried = form.email.value.trim().toLowerCase(); }),
        on(root, 'click', '[data-toggle-pw]', (e, el) => {
          const show = form.password.type === 'password';
          form.password.type = show ? 'text' : 'password';
          el.setAttribute('aria-pressed', String(show));
          el.setAttribute('aria-label', show ? t('login.hidePassword') : t('login.showPassword'));
        }),
      ];
      mark();
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        err.hidden = true;
        const email = form.email.value.trim().toLowerCase();
        const pass = form.password.value;
        if (!email || !pass) { fail(t('login.writeBothEmailPassword')); return; }
        const btn = form.querySelector('[type=submit]');
        btn.disabled = true;
        const acc = await verifyLogin(email, pass);
        btn.disabled = false;
        if (!acc) { fail(t('login.emailPasswordNotRightCheck')); form.password.select(); return; }
        // An account opens only through the door of its own role.
        if (acc.role !== role) {
          fail(html`<p>${t('who.wrongDoor', { role: ROLE_INFO[acc.role].short })}</p><a class="btn btn-secondary" data-right-door href="#/login/${acc.role}">${icon(ROLE_INFO[acc.role].icon)}<span>${t(`who.${acc.role}Login`)}</span></a>`);
          return;
        }
        await setSession({ email: acc.email, role: acc.role, at: Date.now() });
        if (acc.role !== 'patient') await setSetting('patientMode', { active: false });
        // Someone who pressed "Create" or opened a saved link before logging in goes on to exactly that.
        let next = '';
        try { next = sessionStorage.getItem('dawai-next') || ''; sessionStorage.removeItem('dawai-next'); } catch { /* storage is blocked */ }
        location.hash = /^#\/\w/.test(next) && next !== '#/patient' && ['helper', 'admin'].includes(acc.role) ? next : ROLE_INFO[acc.role].home;
      });
      return () => offs.forEach((f) => f());
    },
  };
}
