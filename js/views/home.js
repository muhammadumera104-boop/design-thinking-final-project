import { tr } from '../i18n.js';
import { html, medCount, bdi } from '../util.js';
import { icon } from '../icons.js';
import { SAFETY } from '../strings.js';
import { listPatients, dayPlan, classify, focusOf, medsOf, changeState, stockInfo, DEMO_NOTE } from '../model.js';
import { recorderName, setActivePatient } from '../state.js';
import { personName } from '../accounts.js';
import { BAND, careDay, fmtDate } from '../time.js';
import { cardHtml, progress, faceOf } from './parts.js';
import { demoMeds, createDemo } from '../demo.js';
import { note, safety, on, toast } from '../ui.js';

export default async function home() {
  const patients = await listPatients();
  const today = careDay();
  const summaries = [];
  for (const p of patients) {
    const meds = await medsOf(p.id, { all: true });
    const items = classify(await dayPlan(p.id, today, meds));
    const f = focusOf(items);
    let low = 0;
    for (const m of meds) if (m.status === 'active') { const si = await stockInfo(m); if (si.low || si.out) low += 1; }
    summaries.push({ p, low, face: await faceOf(p), prog: progress(items), f, drafts: meds.filter((m) => m.status === 'draft' || m.pending).length, due: meds.filter((m) => changeState(m) === 'due').length });
  }
  const demoPreview = await cardHtml(demoMeds());
  const hasDemo = patients.some((p) => p.isDemo);

  return {
    title: tr('دوائی کارڈ'),
    help: 'home',
    nav: 'home',
    html: html`<section class="page home">
      <div class="hello">
        <h1>السلام علیکم${recorderName() ? html`، ${bdi(personName(recorderName()))}` : ''}</h1>
        <p class="sub">${fmtDate(today, { weekday: true })}</p>
      </div>

      ${summaries.length ? html`<section class="stack" aria-labelledby="h-today">
        <h2 id="h-today" class="section-title">${icon('clock')}<span>آج کی دوائیں</span></h2>
        ${summaries.map(({ p, low, face, prog, f, drafts, due }) => html`<article class="card patient-card" data-pm="1">
          <div class="pc-head">${face}<h3>${bdi(p.name)}${p.isDemo ? html`<span class="pill pill-demo">نمونہ</span>` : ''}</h3>
            <span class="count" aria-label="آج ${prog.total} میں سے ${prog.done} لی گئیں">${prog.total} میں سے ${prog.done}</span></div>
          <p class="pc-line">${f.now.length ? html`${icon('clock')} ابھی: ${medCount(f.now.length)} (${BAND[f.now[0].slot].label})` : f.next ? html`${icon('clock')} اگلی دوا: ${BAND[f.next.slot].label}` : !prog.total ? tr('آج کوئی مقررہ دوا نہیں') : prog.done === prog.total ? html`${icon('tick-circle')} آج کی سب مقررہ دوائیں لے لی گئیں` : tr('ابھی کوئی دوا نہیں')}</p>
          ${f.late.length ? html`<p class="pc-line warn-text">${icon('warning')} ${medCount(f.late.length, true)} کا اندراج نہیں ہوا</p>` : ''}
          ${drafts ? html`<p class="pc-line warn-text">${icon('warning')} ${medCount(drafts)} تصدیق کی منتظر</p>` : ''}
          ${low ? html`<p class="pc-line warn-text">${icon('box')} ${low === 1 ? tr('1 دوا ختم ہونے والی ہے یا ختم ہو چکی ہے') : tr`${medCount(low)} ختم ہونے والی ہیں یا ختم ہو چکی ہیں`}</p>` : ''}
          ${due ? html`<p class="pc-line warn-text">${icon('warning')} ${medCount(due, true)} کی نئی ہدایت لکھنا باقی ہے۔ کارڈ کھولیں۔</p>` : ''}
          <div class="row wrap">
            <a class="btn btn-primary" href="#/today/${p.id}" data-pm="3">${icon('list')}<span>آج کی دوائیں</span></a>
            <a class="btn btn-secondary" href="#/card/${p.id}">${icon('cards')}<span>کارڈ</span></a>
            ${drafts ? html`<a class="btn btn-secondary" href="#/confirm/${p.id}">${icon('tick')}<span>تصدیق کریں</span></a>` : ''}
            ${low ? html`<a class="btn btn-secondary" href="#/stock/${p.id}">${icon('box')}<span>اسٹاک</span></a>` : ''}
          </div>
        </article>`)}
      </section>` : ''}

      <article class="card explain" data-pm="5">
        <h2>${icon('warning')}<span>مسئلہ</span></h2>
        <p>گھر کے بزرگ اکثر کئی دوائیں ایک ساتھ لیتے ہیں۔ پرچی پر نام انگریزی میں ہوتے ہیں، ڈبیاں ملتی جلتی ہوتی ہیں، اور یاد رکھنا مشکل ہوتا ہے کہ کون سی دوا کب اور کتنی لینی ہے۔ جو پڑھ نہیں سکتے، ان کے لیے یہ اور بھی مشکل ہے۔</p>
        <h2>${icon('tick-circle')}<span>حل</span></h2>
        <p>دوائی کارڈ پر ہر دوا کی اپنی تصویر، صبح سے رات تک رنگوں والا وقت، کھانے سے پہلے یا بعد کا نشان، اور گھر والوں کی اپنی آواز ہوتی ہے۔ گھر والے پرچی دیکھ کر کارڈ بناتے ہیں۔ مریض دیکھ کر اور سن کر دوا لیتا ہے اور لے لی دبا دیتا ہے۔</p>
      </article>

      <section aria-labelledby="h-steps" data-pm="1,3">
        <h2 id="h-steps" class="section-title">${icon('list')}<span>تین آسان قدم</span></h2>
        <ol class="steps3">
          <li><span class="step-n">1</span>${icon('camera', { cls: 'step-ic' })}<span>دوا کی تصویر لیں</span></li>
          <li><span class="step-n">2</span><span class="step-ics">${icon('sunrise', { cls: 'step-ic' })}${icon('moon', { cls: 'step-ic' })}</span><span>پرچی دیکھ کر وقت اور مقدار لکھیں</span></li>
          <li><span class="step-n">3</span>${icon('hand', { cls: 'step-ic' })}<span>مریض کو کارڈ دیں</span></li>
        </ol>
      </section>

      <a class="btn btn-primary btn-xl btn-wide" href="#/create/1" data-pm="1,3">${icon('plus')}<span>کارڈ بنائیں</span></a>
      ${safety(SAFETY.notDoctor)}

      <section class="demo stack" aria-labelledby="h-demo">
        <h2 id="h-demo" class="section-title">${icon('cards')}<span>نمونہ کارڈ</span><span class="pill pill-demo">DEMO</span></h2>
        ${note(tr(DEMO_NOTE), 'warn')}
        <div class="demo-preview" inert>${demoPreview}</div>
        <button type="button" class="btn btn-secondary btn-wide" data-act="demo">${icon('play')}<span>${hasDemo ? tr('نمونہ کارڈ کھولیں') : tr('نمونہ کارڈ آزمائیں')}</span></button>
      </section>
    </section>`,
    mount(root) {
      return on(root, 'click', '[data-act="demo"]', async (e, el) => {
        el.disabled = true;
        try {
          const p = await createDemo();
          await setActivePatient(p.id);
          location.hash = `#/card/${p.id}`;
        } catch (err) { toast(tr('نمونہ نہیں بن سکا۔'), { kind: 'error' }); el.disabled = false; }
      });
    },
  };
}
