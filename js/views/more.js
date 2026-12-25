// "اور سہولتیں": four groups — یاد دہانی، حفاظت، ڈاکٹر، پرنٹ اور گھر والے — plus app settings.
import { t, rich } from '../i18n.js';
import { html, bdi } from '../util.js';
import { icon } from '../icons.js';
import { listPatients } from '../model.js';
import { activePatientId, setActivePatient, isAdmin } from '../state.js';
import { note } from '../ui.js';
import { patientChooser } from './parts.js';

export default async function more({ query }) {
  const patients = await listPatients();
  let pid = query.get('p') || activePatientId();
  if (!patients.some((p) => p.id === pid)) pid = patients[0]?.id || null;
  if (pid && pid !== activePatientId()) await setActivePatient(pid);
  const patient = patients.find((p) => p.id === pid);
  const P = (path) => (pid ? `#/${path}/${pid}` : '');

  const groups = [
    { key: 'remind', title: t('common.reminders'), ic: 'bell', items: [
      ['#/reminders', 'bell', t('more.remindersCalendarAlarm'), false],
      [P('missed'), 'history', t('more.medicinesNotRecorded'), true],
      [P('learn'), 'help', t('more.cardClearThreeQuestions'), true],
      [P('ramadan'), 'lantern', t('more.ramadanLabels'), true],
    ] },
    { key: 'safe', title: t('more.safety'), ic: 'shield', items: [
      ['#/expiry', 'calendar', t('more.expiry'), false],
      [P('stock'), 'box', t('more.stockOrderingAgain'), true],
      ['#/scan', 'barcode', t('common.barcodeBox'), false],
      ['#/verify', 'shield', t('more.whereVerifyMedicine'), false],
      [P('emergency'), 'emergency', t('more.emergency1122'), true],
    ] },
    { key: 'doc', title: t('common.doctor'), ic: 'stethoscope', items: [
      [P('report'), 'stethoscope', t('common.reportDoctor'), true],
      [P('rx-new'), 'rx', t('common.newPrescriptionCome'), true],
      [P('rx'), 'history', t('common.recordPrescriptions'), true],
      [P('readings'), 'heart', t('more.bloodPressureSugarNumbers'), true],
      [P('symptoms'), 'note', t('common.healthNotes'), true],
      [P('weekly'), 'calendar', t('common.weeklyChart'), true],
    ] },
    { key: 'print', title: t('more.printFamily'), ic: 'family', items: [
      [pid ? `#/card/${pid}` : '', 'print', t('more.printCardWhatsapp'), true],
      [P('stickers'), 'tag', t('common.stickersBoxes'), true],
      [P('wallpaper'), 'wallpaper', t('common.pictureLockScreen'), true],
      [P('qr'), 'qr', t('common.qrCodeMedicines'), true],
      [P('summary'), 'chat', t('common.listRelatives'), true],
      [P('handover'), 'family', t('common.handOver'), true],
    ] },
  ];

  return {
    title: t('common.moreTools'),
    help: 'more',
    nav: 'more',
    html: html`<section class="page more">
      <h1>${t('common.moreTools')}</h1>
      ${patients.length > 1 ? html`<p class="field-label">${t('more.whichPatient')}</p>${patientChooser(patients, pid, (p) => `#/more?p=${p.id}`)}` : ''}
      ${patient ? html`<p class="sub">${rich('common.patient2', { name: bdi(patient.name) })}</p>` : note(t('more.toolsAboutPatientFirstMake'), 'warn')}
      ${groups.map((g) => html`<section class="more-group" aria-labelledby="mg-${g.key}" data-pm="4,5">
        <h2 id="mg-${g.key}" class="section-title">${icon(g.ic)}<span>${g.title}</span></h2>
        <div class="tile-grid">${g.items.map(([href, ic, label, needsPatient]) => (needsPatient && !pid)
          ? html`<span class="tile disabled" aria-disabled="true">${icon(ic)}<span>${label}</span></span>`
          : html`<a class="tile" href="${href}">${icon(ic)}<span>${label}</span></a>`)}</div>
      </section>`)}
      <section class="more-group" aria-labelledby="mg-app">
        <h2 id="mg-app" class="section-title">${icon('sliders')}<span>${t('more.app')}</span></h2>
        <div class="tile-grid">
          <a class="tile" href="#/settings">${icon('sliders')}<span>${t('more.settingsProjectMode')}</span></a>
          <a class="tile" href="#/backup">${icon('backup')}<span>${t('common.backup')}</span></a>
          <a class="tile" href="#/about">${icon('help')}<span>${t('common.aboutApp')}</span></a>
          ${isAdmin() ? html`<a class="tile" href="#/admin">${icon('lock')}<span>${t('common.admin')}</span></a>` : ''}
        </div>
      </section>
    </section>`,
  };
}
