// The doctor's and the pharmacist's own homes. They see this phone's data; nothing can be changed here.
import { t } from '../i18n.js';
import { html, bdi } from '../util.js';
import { icon } from '../icons.js';
import { careDay, addDays, expiryInfo } from '../time.js';
import * as model from '../model.js';
import { SAFETY } from '../strings.js';
import { activePatientId, setActivePatient } from '../state.js';
import { note, safety } from '../ui.js';
import { photoMap, medPhoto, stockPhrase, roleHead, statItem, nextStep, emptyRole, patientChooser } from './parts.js';
import { doseSummary } from '../carddata.js';

/** The patient being looked at: from the link, else the last one, else the first. */
async function pickPatient(query) {
  const patients = await model.listPatients();
  const want = query.get('p') || activePatientId();
  const p = patients.find((x) => x.id === want) || patients[0] || null;
  if (p && p.id !== activePatientId()) await setActivePatient(p.id);
  return { patients, p };
}
const row = (href, ic, label, sub) => html`<li><a class="feat-row" href="${href}">${icon(ic)}<span class="lc-main"><strong>${label}</strong><span class="lc-sub">${sub}</span></span><span class="chev" aria-hidden="true">${icon('next')}</span></a></li>`;
const patientTitle = (p) => html`<h2 class="role-patient">${icon('user')}<span>${bdi(p.name)}</span>${p.isDemo ? html`<span class="pill pill-demo">${t('common.sample')}</span>` : ''}<span class="pill pill-view">${icon('eye')}${t('role.viewOnly')}</span></h2>`;
const medList = (meds, photos, sub) => (meds.length
  ? html`<ul class="list">${meds.map((m) => html`<li><a class="list-row" href="#/med/${m.id}">${medPhoto(m, photos[m.id], 'lc-photo')}<span class="lc-main"><strong>${bdi(model.medName(m))}</strong><span class="lc-sub">${sub(m)}</span></span>${icon('next')}</a></li>`)}</ul>`
  : html`<p class="hint">${t('common.noConfirmedMedicine')}</p>`);

export async function doctorHome({ query }) {
  const { patients, p } = await pickPatient(query);
  const base = { title: t('common.doctor'), help: 'doctor', nav: 'home' };
  if (!p) return { ...base, html: html`<section class="page wide role-home">${roleHead()}${emptyRole()}</section>` };
  const meds = (await model.medsOf(p.id)).filter((m) => !model.courseOver(m));
  const photos = await photoMap(meds);
  const { days } = await model.rangePlans(p.id, addDays(careDay(), -13), careDay());
  const c = model.countsOf(days).reduce((a, x) => ({ planned: a.planned + x.planned, taken: a.taken + x.taken }), { planned: 0, taken: 0 });
  return {
    ...base,
    html: html`<section class="page wide role-home">
      ${roleHead()}
      ${patientChooser(patients, p.id, (x) => `#/doctor?p=${x.id}`)}
      ${patientTitle(p)}
      ${nextStep('note', t('role.docTitle'), t('role.docText'), html`<a class="btn btn-lg btn-light" href="#/report/${p.id}">${icon('note')}<span>${t('role.docButton')}</span></a>`, t('role.startHere'))}
      <div><dl class="stats three">${statItem(t('roles.currentMedicines'), meds.length)}${statItem(t('role.planned'), c.planned)}${statItem(t('role.recorded'), c.taken)}</dl>
        <p class="hint">${t('role.countOnly')}</p></div>
      <div class="home-grid">
        <section aria-labelledby="d-med"><h2 id="d-med" class="section-title">${icon('tablet')}<span>${t('roles.currentMedicines')}</span></h2>${medList(meds, photos, doseSummary)}</section>
        <section aria-labelledby="d-more"><h2 id="d-more" class="section-title">${icon('list')}<span>${t('role.lookCloser')}</span></h2>
          <ul class="feat-list">
            ${row(`#/readings/${p.id}`, 'heart', t('roles.bloodPressureSugar'), t('role.bpText'))}
            ${row(`#/weekly/${p.id}`, 'calendar', t('common.weeklyChart'), t('feature.weekly'))}
            ${row(`#/missed/${p.id}`, 'history', t('roles.missedMedicines'), t('role.missedText'))}
            ${row(`#/symptoms/${p.id}`, 'edit', t('common.healthNotes'), t('role.symText'))}
            ${row(`#/rx/${p.id}`, 'rx', t('common.prescriptions'), t('role.rxText'))}
            ${row(`#/stopped/${p.id}`, 'pause', t('common.stoppedMedicines'), t('role.stoppedText'))}
            ${row(`#/emergency/${p.id}`, 'emergency', t('common.emergencyInformation'), t('feature.emergency'))}
          </ul></section>
      </div>
      ${note(t('roles.informationSavedPhoneWrittenFamily'))}
      ${safety(SAFETY.notDoctor)}
    </section>`,
  };
}

export async function pharmacistHome({ query }) {
  const { patients, p } = await pickPatient(query);
  const base = { title: t('common.pharmacist'), help: 'pharmacist', nav: 'home' };
  if (!p) return { ...base, html: html`<section class="page wide role-home">${roleHead()}${emptyRole()}</section>` };
  const meds = await model.medsOf(p.id);
  const photos = await photoMap(meds);
  const info = {};
  for (const m of meds) info[m.id] = await model.stockInfo(m);
  const expired = (m) => (m.packages || []).filter((k) => expiryInfo(k.expiry)?.expired).length;
  const low = (m) => info[m.id].tracked && (info[m.id].low || info[m.id].out);
  const boxes = meds.reduce((n, m) => n + expired(m), 0), lows = meds.filter(low).length;
  const status = (m) => {
    const si = info[m.id];
    if (expired(m)) return html`<span class="danger-text">${icon('warning')} ${t('roles.oneBoxExpired')}</span>`;
    if (!si.tracked) return html`<span class="hint">${t('roles.stockNotRecorded')}</span>`;
    if (low(m)) return html`<span class="${si.out ? 'danger-text' : 'warn-text'}">${icon('warning')} ${stockPhrase(si)}</span>`;
    return html`<span>${stockPhrase(si) || t('roles.stockRecorded')}</span>`;
  };
  // What needs a look stands first.
  const sorted = [...meds].sort((a, b) => (expired(b) ? 2 : low(b) ? 1 : 0) - (expired(a) ? 2 : low(a) ? 1 : 0));
  const step = boxes ? ['warning', t('role.phExpired', { n: boxes }), t('role.phExpiredText'), '#/expiry', 'calendar', t('role.phExpiredButton')]
    : lows ? ['box', t('role.phLow', { n: lows }), '', `#/stock/${p.id}`, 'box', t('roles.stockDetails')]
      : ['tick-circle', t('role.phOk'), t('role.phOkText'), `#/stock/${p.id}`, 'box', t('roles.stockDetails')];
  return {
    ...base,
    html: html`<section class="page wide role-home">
      ${roleHead()}
      ${patientChooser(patients, p.id, (x) => `#/pharmacist?p=${x.id}`)}
      ${patientTitle(p)}
      ${nextStep(step[0], step[1], step[2], html`<a class="btn btn-lg btn-light" href="${step[3]}">${icon(step[4])}<span>${step[5]}</span></a>`)}
      <dl class="stats three">${statItem(t('roles.currentMedicines'), meds.length)}${statItem(t('role.boxesExpired'), boxes, '#/expiry', true)}${statItem(t('dash.low'), lows, `#/stock/${p.id}`, true)}</dl>
      <div class="home-grid">
        <section aria-labelledby="p-med"><h2 id="p-med" class="section-title">${icon('tablet')}<span>${t('role.phList')}</span></h2>${medList(sorted, photos, status)}</section>
        <section aria-labelledby="p-more"><h2 id="p-more" class="section-title">${icon('list')}<span>${t('role.lookCloser')}</span></h2>
          <ul class="feat-list">
            ${row(`#/stock/${p.id}`, 'box', t('roles.stockDetails'), t('feature.stock'))}
            ${row('#/expiry', 'calendar', t('common.expiry'), t('feature.expiry'))}
            ${row('#/scan', 'barcode', t('roles.readBarcode'), t('feature.scan'))}
            ${row('#/verify', 'shield', t('roles.sourcesVerifying'), t('feature.verify'))}
          </ul></section>
      </div>
      ${note(t('roles.informationSavedPhoneNothingChanged'))}
      ${safety(SAFETY.barcodeNotProof + ' ' + SAFETY.noInteraction)}
    </section>`,
  };
}
