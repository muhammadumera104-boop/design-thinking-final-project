import { tr } from '../i18n.js';
import { html } from '../util.js';
import { icon } from '../icons.js';
import { SAFETY } from '../strings.js';
import { verifyLogin, ACCOUNTS, ROLE_INFO, ROLE_ORDER } from '../accounts.js';
import { setSession, setSetting } from '../state.js';
import { note, on, languageSeg } from '../ui.js';

export default async function login() {
  const roles = ROLE_ORDER.filter((r) => r !== 'admin');
  return {
    title: tr('لاگ اِن'),
    help: 'login',
    nav: false,
    html: html`<section class="page login">
      <div class="brand" data-pm="1">
        ${icon('logo', { cls: 'brand-logo' })}
        <h1>دوائی کارڈ</h1>
        <p class="lead">دوا کا تصویری اور آواز والا کارڈ، گھر والوں اور بزرگوں کے لیے</p>
      </div>
      ${languageSeg()}
      <form class="card stack" id="login-form" novalidate>
        <label class="field" for="lg-email"><span class="field-label">ای میل</span>
          <input id="lg-email" type="email" name="email" autocomplete="username" dir="ltr" inputmode="email" required aria-required="true"></label>
        <div class="field"><label class="field-label" for="lg-pass">پاس ورڈ</label>
          <span class="pw"><input id="lg-pass" type="password" name="password" autocomplete="current-password" dir="ltr" required aria-required="true">
          <button type="button" class="icon-btn" data-toggle-pw aria-label="پاس ورڈ دکھائیں" aria-pressed="false">${icon('eye')}</button></span></div>
        <p class="err" id="lg-err" role="alert" hidden></p>
        <button class="btn btn-primary btn-lg btn-wide" type="submit" data-pm="3">${icon('lock')}<span>لاگ اِن کریں</span></button>
      </form>
      ${note(SAFETY.loginNote)}
      <details class="card demo-accounts">
        <summary>${icon('family')}<span>ڈیمو اکاؤنٹس (ٹیسٹ کے لیے)</span></summary>
        <p class="hint">ہر کردار کے پانچ اکاؤنٹ ہیں۔ سب کا پاس ورڈ: <bdi dir="ltr">12345678</bdi>۔ ای میل پر دبانے سے وہ اوپر لکھ دی جائے گی۔</p>
        ${roles.map((r) => html`<div class="acc-group">
          <h3>${icon(ROLE_INFO[r].icon)}<span>${ROLE_INFO[r].label}</span></h3>
          <p class="hint">${ROLE_INFO[r].note}</p>
          <div class="row wrap">${ACCOUNTS.filter((a) => a.role === r).map((a) => html`<button type="button" class="chip" data-fill="${a.email}" dir="ltr">${a.email}</button>`)}</div>
        </div>`)}
      </details>
      <p class="center"><a href="#/about" class="link">${icon('help')}<span>یہ ایپ کیا ہے؟</span></a></p>
    </section>`,
    mount(root) {
      const form = root.querySelector('#login-form');
      const err = root.querySelector('#lg-err');
      const offs = [
        on(root, 'click', '[data-fill]', (e, el) => { form.email.value = el.dataset.fill; form.password.focus(); }),
        on(root, 'click', '[data-toggle-pw]', (e, el) => {
          const show = form.password.type === 'password';
          form.password.type = show ? 'text' : 'password';
          el.setAttribute('aria-pressed', String(show));
          el.setAttribute('aria-label', show ? tr('پاس ورڈ چھپائیں') : tr('پاس ورڈ دکھائیں'));
        }),
      ];
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        err.hidden = true;
        const email = form.email.value.trim().toLowerCase();
        const pass = form.password.value;
        if (!email || !pass) { err.textContent = tr('ای میل اور پاس ورڈ دونوں لکھیں۔'); err.hidden = false; return; }
        const btn = form.querySelector('[type=submit]');
        btn.disabled = true;
        const acc = await verifyLogin(email, pass);
        btn.disabled = false;
        if (!acc) { err.textContent = tr('ای میل یا پاس ورڈ درست نہیں۔ دوبارہ دیکھ کر لکھیں۔'); err.hidden = false; form.password.select(); return; }
        await setSession({ email: acc.email, role: acc.role, at: Date.now() });
        if (acc.role !== 'patient') await setSetting('patientMode', { active: false });
        location.hash = { patient: '#/patient', doctor: '#/doctor', pharmacist: '#/pharmacist' }[acc.role] || '#/home';
      });
      return () => offs.forEach((f) => f());
    },
  };
}
