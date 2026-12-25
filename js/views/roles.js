// Read-only home screens for the doctor and pharmacist roles. They see this phone's data; nothing can be changed here.
import { t } from '../i18n.js';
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
const footer = () => html`<nav class="tile-grid small" aria-label="${t('roles.other')}">
  ${tile('#/verify', 'shield', t('roles.sourcesVerifyingMedicine'))}
  ${tile('#/settings', 'sliders', t('common.settings'))}
  ${tile('#/about', 'help', t('common.aboutApp'))}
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
    title: t('common.doctor'),
    help: 'doctor',
    nav: false,
    html: html`<section class="page">
      <h1>${t('roles.doctorsPage')}</h1>
      ${who()}
      ${note(t('roles.informationSavedPhoneWrittenFamily'))}
      ${list.length ? list.map(({ p, meds }) => html`<article class="card">
        <h2>${icon('user')}<span>${bdi(p.name)}</span></h2>
        <p class="hint">${t('roles.last14DaysPlannedDoses', { planned: counts[p.id].planned, taken: counts[p.id].taken })}</p>
        <nav class="tile-grid" aria-label="${p.name}">
          ${tile(`#/report/${p.id}`, 'note', t('roles.report'))}
          ${tile(`#/weekly/${p.id}`, 'calendar', t('common.weeklyChart'))}
          ${tile(`#/missed/${p.id}`, 'history', t('roles.missedMedicines'))}
          ${tile(`#/rx/${p.id}`, 'rx', t('common.prescriptions'))}
          ${tile(`#/readings/${p.id}`, 'heart', t('roles.bloodPressureSugar'))}
          ${tile(`#/symptoms/${p.id}`, 'note', t('common.healthNotes'))}
          ${tile(`#/stopped/${p.id}`, 'pause', t('common.stoppedMedicines'))}
          ${tile(`#/emergency/${p.id}`, 'emergency', t('common.emergencyInformation'))}
        </nav>
        ${meds.length ? html`<h3>${t('roles.currentMedicines')}</h3><ul class="list">${meds.map((m) => html`<li><a class="list-row" href="#/med/${m.id}">${medPhoto(m, photos[m.id], 'lc-photo')}<span class="lc-main"><strong>${bdi(model.medName(m))}</strong><span class="lc-sub">${doseSummary(m)}</span></span>${icon('next')}</a></li>`)}</ul>` : html`<p class="hint">${t('common.noConfirmedMedicine')}</p>`}
      </article>`) : noCards(t('roles.noPatientPhoneYet'))}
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
    if (exp) return html`<span class="danger-text">${icon('warning')} ${t('roles.oneBoxExpired')}</span>`;
    if (!si.tracked) return html`<span class="hint">${t('roles.stockNotRecorded')}</span>`;
    if (si.out || si.low) return html`<span class="${si.out ? 'danger-text' : 'warn-text'}">${icon('warning')} ${stockPhrase(si)}</span>`;
    return html`<span>${stockPhrase(si) || t('roles.stockRecorded')}</span>`;
  };
  return {
    title: t('common.pharmacist'),
    help: 'pharmacist',
    nav: false,
    html: html`<section class="page">
      <h1>${t('roles.pharmacistsPage')}</h1>
      ${who()}
      ${note(t('roles.informationSavedPhoneNothingChanged'))}
      <nav class="tile-grid" aria-label="${t('common.pharmacist')}">
        ${tile('#/expiry', 'calendar', t('common.expiry'), expiredCount ? html`<span class="badge danger">${expiredCount}</span>` : '')}
        ${tile('#/scan', 'barcode', t('roles.readBarcode'))}
        ${tile('#/verify', 'shield', t('roles.sourcesVerifying'))}
      </nav>
      ${list.length ? list.map(({ p, meds }) => html`<article class="card">
        <h2>${icon('user')}<span>${bdi(p.name)}</span></h2>
        <a class="btn btn-secondary" href="#/stock/${p.id}">${icon('box')}<span>${t('roles.stockDetails')}</span></a>
        ${meds.length ? html`<ul class="list">${meds.map((m) => html`<li><a class="list-row" href="#/med/${m.id}">${medPhoto(m, photos[m.id], 'lc-photo')}<span class="lc-main"><strong>${bdi(model.medName(m))}</strong><span class="lc-sub">${status(m)}</span></span>${icon('next')}</a></li>`)}</ul>` : html`<p class="hint">${t('common.noConfirmedMedicine')}</p>`}
      </article>`) : noCards(t('roles.noPatientPhoneYet'))}
      ${safety(SAFETY.barcodeNotProof + ' ' + SAFETY.noInteraction)}
      ${footer()}
    </section>`,
  };
}
