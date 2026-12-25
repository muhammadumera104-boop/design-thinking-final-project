// More features: every tool with its name and one line that says what it is for.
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

  // [route, icon, name, what it is for]; ":p" needs a patient
  const groups = [
    { key: 'remind', title: t('land.groupTake'), ic: 'bell', items: [
      ['today/:p', 'list', t('common.todaysMedicines'), 'today'],
      ['reminders', 'bell', t('more.remindersCalendarAlarm'), 'reminders'],
      ['missed/:p', 'history', t('more.medicinesNotRecorded'), 'missed'],
      ['handover/:p', 'family', t('common.handOver'), 'handover'],
      ['learn/:p', 'help', t('more.cardClearThreeQuestions'), 'learn'],
      ['ramadan/:p', 'lantern', t('more.ramadanLabels'), 'ramadan'],
    ] },
    { key: 'safe', title: t('more.safety'), ic: 'shield', items: [
      ['stock/:p', 'box', t('more.stockOrderingAgain'), 'stock'],
      ['expiry', 'calendar', t('more.expiry'), 'expiry'],
      ['emergency/:p', 'emergency', t('more.emergency1122'), 'emergency'],
      ['scan', 'barcode', t('common.barcodeBox'), 'scan'],
      ['verify', 'shield', t('more.whereVerifyMedicine'), 'verify'],
    ] },
    { key: 'doc', title: t('common.doctor'), ic: 'stethoscope', items: [
      ['report/:p', 'stethoscope', t('common.reportDoctor'), 'report'],
      ['rx-new/:p', 'rx', t('common.newPrescriptionCome'), 'rxnew'],
      ['rx/:p', 'history', t('common.recordPrescriptions'), 'rx'],
      ['readings/:p', 'heart', t('more.bloodPressureSugarNumbers'), 'readings'],
      ['symptoms/:p', 'note', t('common.healthNotes'), 'symptoms'],
      ['weekly/:p', 'calendar', t('common.weeklyChart'), 'weekly'],
    ] },
    { key: 'print', title: t('more.printFamily'), ic: 'print', items: [
      ['card/:p', 'print', t('more.printCardWhatsapp'), 'print'],
      ['summary/:p', 'chat', t('common.listRelatives'), 'summary'],
      ['stickers/:p', 'tag', t('common.stickersBoxes'), 'stickers'],
      ['wallpaper/:p', 'wallpaper', t('common.pictureLockScreen'), 'wallpaper'],
      ['qr/:p', 'qr', t('common.qrCodeMedicines'), 'qr'],
    ] },
    { key: 'app', title: t('more.app'), ic: 'sliders', items: [
      ['problems', 'tick-circle', t('problem.short'), 'problems'],
      ['backup', 'backup', t('common.backup'), 'backup'],
      ['settings', 'sliders', t('more.settingsProjectMode'), 'settings'],
      ['about', 'help', t('common.aboutApp'), 'about'],
      ...(isAdmin() ? [['admin', 'lock', t('common.admin'), 'admin']] : []),
    ] },
  ];
  const row = ([route, ic, label, f]) => {
    const inner = html`${icon(ic)}<span class="lc-main"><strong>${label}</strong><span class="lc-sub">${t(`feature.${f}`)}</span></span>`;
    return route.includes(':p') && !pid
      ? html`<li><span class="feat-row disabled" aria-disabled="true">${inner}</span></li>`
      : html`<li><a class="feat-row" href="#/${route.replace(':p', pid)}">${inner}<span class="chev" aria-hidden="true">${icon('next')}</span></a></li>`;
  };

  return {
    title: t('nav.more'),
    help: 'more',
    nav: 'more',
    html: html`<section class="page wide more">
      <div class="page-head"><h1>${t('nav.more')}</h1>
        ${patient ? html`<p class="sub">${rich('common.patient2', { name: bdi(patient.name) })}</p>` : ''}</div>
      ${patients.length > 1 ? patientChooser(patients, pid, (p) => `#/more?p=${p.id}`) : ''}
      ${patient ? '' : note(t('more.toolsAboutPatientFirstMake'), 'warn')}
      <div class="feat-cols">${groups.map((g) => html`<section class="more-group" aria-labelledby="mg-${g.key}" data-pm="4,5">
        <h2 id="mg-${g.key}" class="section-title">${icon(g.ic)}<span>${g.title}</span></h2>
        <ul class="feat-list">${g.items.map(row)}</ul></section>`)}</div>
    </section>`,
  };
}
