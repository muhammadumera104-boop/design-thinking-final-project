// "اور سہولتیں": four groups — یاد دہانی، حفاظت، ڈاکٹر، پرنٹ اور گھر والے — plus app settings.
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
    { key: 'remind', title: 'یاد دہانی', ic: 'bell', items: [
      ['#/reminders', 'bell', 'یاد دہانی اور کیلنڈر الارم', false],
      [P('missed'), 'history', 'جن دواؤں کا اندراج نہیں ہوا', true],
      [P('learn'), 'help', 'کارڈ سمجھ آیا؟ تین سوال', true],
      [P('ramadan'), 'lantern', 'رمضان کے لیبل', true],
    ] },
    { key: 'safe', title: 'حفاظت', ic: 'shield', items: [
      ['#/expiry', 'calendar', 'میعاد (ایکسپائری)', false],
      [P('stock'), 'box', 'اسٹاک اور دوبارہ منگوانا', true],
      ['#/scan', 'barcode', 'ڈبی کا بارکوڈ', false],
      ['#/verify', 'shield', 'دوا کی تصدیق کہاں کریں', false],
      [P('emergency'), 'emergency', 'ایمرجنسی اور 1122', true],
    ] },
    { key: 'doc', title: 'ڈاکٹر', ic: 'stethoscope', items: [
      [P('report'), 'stethoscope', 'ڈاکٹر کے لیے رپورٹ', true],
      [P('rx-new'), 'rx', 'نئی پرچی آئی ہے', true],
      [P('rx'), 'history', 'پرچیوں کا ریکارڈ', true],
      [P('readings'), 'heart', 'بلڈ پریشر اور شوگر کے نمبر', true],
      [P('symptoms'), 'note', 'طبیعت کے نوٹ', true],
      [P('weekly'), 'calendar', 'ہفتہ وار چارٹ', true],
    ] },
    { key: 'print', title: 'پرنٹ اور گھر والے', ic: 'family', items: [
      [pid ? `#/card/${pid}` : '', 'print', 'کارڈ پرنٹ یا واٹس ایپ', true],
      [P('stickers'), 'tag', 'ڈبیوں کے اسٹیکر', true],
      [P('wallpaper'), 'wallpaper', 'لاک سکرین کی تصویر', true],
      [P('qr'), 'qr', 'دواؤں کا کیو آر کوڈ', true],
      [P('summary'), 'chat', 'رشتہ داروں کے لیے فہرست', true],
      [P('handover'), 'family', 'ذمہ داری سونپیں', true],
    ] },
  ];

  return {
    title: 'اور سہولتیں',
    help: 'more',
    nav: 'more',
    html: html`<section class="page more">
      <h1>اور سہولتیں</h1>
      ${patients.length > 1 ? html`<p class="field-label">کس مریض کے لیے؟</p>${patientChooser(patients, pid, (p) => `#/more?p=${p.id}`)}` : ''}
      ${patient ? html`<p class="sub">مریض: <strong>${bdi(patient.name)}</strong></p>` : note('مریض سے متعلق سہولتوں کے لیے پہلے کارڈ بنائیں۔', 'warn')}
      ${groups.map((g) => html`<section class="more-group" aria-labelledby="mg-${g.key}" data-pm="4,5">
        <h2 id="mg-${g.key}" class="section-title">${icon(g.ic)}<span>${g.title}</span></h2>
        <div class="tile-grid">${g.items.map(([href, ic, label, needsPatient]) => (needsPatient && !pid)
          ? html`<span class="tile disabled" aria-disabled="true">${icon(ic)}<span>${label}</span></span>`
          : html`<a class="tile" href="${href}">${icon(ic)}<span>${label}</span></a>`)}</div>
      </section>`)}
      <section class="more-group" aria-labelledby="mg-app">
        <h2 id="mg-app" class="section-title">${icon('sliders')}<span>ایپ</span></h2>
        <div class="tile-grid">
          <a class="tile" href="#/settings">${icon('sliders')}<span>سیٹنگ اور پروجیکٹ موڈ</span></a>
          <a class="tile" href="#/backup">${icon('backup')}<span>بیک اپ</span></a>
          <a class="tile" href="#/about">${icon('help')}<span>ایپ کے بارے میں</span></a>
          ${isAdmin() ? html`<a class="tile" href="#/admin">${icon('lock')}<span>ایڈمن</span></a>` : ''}
        </div>
      </section>
    </section>`,
  };
}
