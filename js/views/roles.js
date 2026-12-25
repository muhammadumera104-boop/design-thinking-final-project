// Read-only home screens for the doctor and pharmacist roles. They see this phone's data; nothing can be changed here.
import { tr } from '../i18n.js';
import { html, bdi } from '../util.js';
import { icon } from '../icons.js';
import { careDay, addDays, expiryInfo } from '../time.js';
import * as model from '../model.js';
import { SAFETY } from '../strings.js';
import { getSession } from '../state.js';
import { ROLE_INFO } from '../accounts.js';
import { note, safety } from '../ui.js';
import { photoMap, medPhoto, stockPhrase, noCards } from './parts.js';
import { doseSummary } from '../carddata.js';

const tile = (href, ic, label, extra = '') => html`<a class="tile" href="${href}">${icon(ic)}<span>${label}</span>${extra}</a>`;

async function patientsWithMeds() {
  const out = [];
  for (const p of await model.listPatients()) out.push({ p, meds: await model.medsOf(p.id) });
  return out;
}
const who = () => html`<p class="hint">${icon(ROLE_INFO[getSession()?.role]?.icon || 'user')} <bdi dir="ltr">${getSession()?.email || ''}</bdi> — ${ROLE_INFO[getSession()?.role]?.label || ''}</p>`;
const footer = () => html`<nav class="tile-grid small" aria-label="دیگر">
  ${tile('#/verify', 'shield', tr('دوا کی تصدیق کے ذرائع'))}
  ${tile('#/settings', 'sliders', tr('سیٹنگ'))}
  ${tile('#/about', 'help', tr('ایپ کے بارے میں'))}
</nav>`;

export async function doctorHome() {
  const list = await patientsWithMeds();
  for (const x of list) x.meds = x.meds.filter((m) => !model.courseOver(m));
  const all = list.flatMap((x) => x.meds);
  const photos = await photoMap(all);
  const from = addDays(careDay(), -13);
  const counts = {};
  for (const { p } of list) {
    const { days } = await model.rangePlans(p.id, from, careDay());
    const c = model.countsOf(days);
    counts[p.id] = c.reduce((a, x) => ({ planned: a.planned + x.planned, taken: a.taken + x.taken }), { planned: 0, taken: 0 });
  }
  return {
    title: tr('ڈاکٹر'),
    help: 'doctor',
    nav: false,
    html: html`<section class="page">
      <h1>ڈاکٹر کا صفحہ</h1>
      ${who()}
      ${note(tr('یہ اسی فون میں محفوظ معلومات ہیں جو گھر والوں نے لکھی ہیں۔ یہاں سے کچھ بدلا نہیں جا سکتا۔ دوا بدلنی ہو تو نئی پرچی لکھیں، گھر والے اسے کارڈ پر درج کریں گے۔'))}
      ${list.length ? list.map(({ p, meds }) => html`<article class="card">
        <h2>${icon('user')}<span>${bdi(p.name)}</span></h2>
        <p class="hint">پچھلے 14 دن: ${counts[p.id].planned} مقررہ خوراکوں میں سے ${counts[p.id].taken} کا "لے لی" اندراج (صرف گنتی، کوئی نتیجہ نہیں)۔</p>
        <nav class="tile-grid" aria-label="${p.name}">
          ${tile(`#/report/${p.id}`, 'note', tr('رپورٹ'))}
          ${tile(`#/weekly/${p.id}`, 'calendar', tr('ہفتہ وار چارٹ'))}
          ${tile(`#/missed/${p.id}`, 'history', tr('چھوٹی ہوئی دوائیں'))}
          ${tile(`#/rx/${p.id}`, 'rx', tr('پرچیاں'))}
          ${tile(`#/readings/${p.id}`, 'heart', tr('بلڈ پریشر / شوگر'))}
          ${tile(`#/symptoms/${p.id}`, 'note', tr('طبیعت کے نوٹ'))}
          ${tile(`#/stopped/${p.id}`, 'pause', tr('بند دوائیں'))}
          ${tile(`#/emergency/${p.id}`, 'emergency', tr('ایمرجنسی معلومات'))}
        </nav>
        ${meds.length ? html`<h3>موجودہ دوائیں</h3><ul class="list">${meds.map((m) => html`<li><a class="list-row" href="#/med/${m.id}">${medPhoto(m, photos[m.id], 'lc-photo')}<span class="lc-main"><strong>${bdi(model.medName(m))}</strong><span class="lc-sub">${doseSummary(m)}</span></span>${icon('next')}</a></li>`)}</ul>` : html`<p class="hint">کوئی تصدیق شدہ دوا نہیں۔</p>`}
      </article>`) : noCards(tr('اس فون میں ابھی کوئی مریض نہیں۔'))}
      ${safety(SAFETY.notDoctor)}
      ${footer()}
    </section>`,
  };
}

export async function pharmacistHome() {
  const list = await patientsWithMeds();
  const all = list.flatMap((x) => x.meds);
  const photos = await photoMap(all);
  const info = {};
  for (const m of all) info[m.id] = await model.stockInfo(m);
  const expiredCount = all.reduce((n, m) => n + (m.packages || []).filter((p) => expiryInfo(p.expiry)?.expired).length, 0);
  const status = (m) => {
    const si = info[m.id];
    const exp = (m.packages || []).some((p) => expiryInfo(p.expiry)?.expired);
    if (exp) return html`<span class="danger-text">${icon('warning')} ایک ڈبی کی میعاد ختم ہو چکی ہے</span>`;
    if (!si.tracked) return html`<span class="hint">اسٹاک درج نہیں</span>`;
    if (si.out || si.low) return html`<span class="${si.out ? 'danger-text' : 'warn-text'}">${icon('warning')} ${stockPhrase(si)}</span>`;
    return html`<span>${stockPhrase(si) || tr('اسٹاک درج ہے')}</span>`;
  };
  return {
    title: tr('فارماسسٹ'),
    help: 'pharmacist',
    nav: false,
    html: html`<section class="page">
      <h1>فارماسسٹ کا صفحہ</h1>
      ${who()}
      ${note(tr('یہ اسی فون میں محفوظ معلومات ہیں۔ یہاں سے کچھ بدلا نہیں جا سکتا۔'))}
      <nav class="tile-grid" aria-label="فارماسسٹ">
        ${tile('#/expiry', 'calendar', tr('میعاد'), expiredCount ? html`<span class="badge danger">${expiredCount}</span>` : '')}
        ${tile('#/scan', 'barcode', tr('بارکوڈ پڑھیں'))}
        ${tile('#/verify', 'shield', tr('تصدیق کے ذرائع'))}
      </nav>
      ${list.length ? list.map(({ p, meds }) => html`<article class="card">
        <h2>${icon('user')}<span>${bdi(p.name)}</span></h2>
        <a class="btn btn-secondary" href="#/stock/${p.id}">${icon('box')}<span>اسٹاک کی تفصیل</span></a>
        ${meds.length ? html`<ul class="list">${meds.map((m) => html`<li><a class="list-row" href="#/med/${m.id}">${medPhoto(m, photos[m.id], 'lc-photo')}<span class="lc-main"><strong>${bdi(model.medName(m))}</strong><span class="lc-sub">${status(m)}</span></span>${icon('next')}</a></li>`)}</ul>` : html`<p class="hint">کوئی تصدیق شدہ دوا نہیں۔</p>`}
      </article>`) : noCards(tr('اس فون میں ابھی کوئی مریض نہیں۔'))}
      ${safety(SAFETY.barcodeNotProof + ' ' + SAFETY.noInteraction)}
      ${footer()}
    </section>`,
  };
}
