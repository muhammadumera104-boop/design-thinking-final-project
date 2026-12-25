import { t, stored } from '../i18n.js';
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
    title: t('common.dawaiCard'),
    help: 'home',
    nav: 'home',
    html: html`<section class="page home">
      <div class="hello">
        <h1>${t('home.assalamOAlaikum', { x: recorderName() ? html`${t('home.text', { x: bdi(personName(recorderName())) })}` : '' })}</h1>
        <p class="sub">${fmtDate(today, { weekday: true })}</p>
      </div>

      ${summaries.length ? html`<section class="stack" aria-labelledby="h-today">
        <h2 id="h-today" class="section-title">${icon('clock')}<span>${t('common.todaysMedicines')}</span></h2>
        ${summaries.map(({ p, low, face, prog, f, drafts, due }) => html`<article class="card patient-card" data-pm="1">
          <div class="pc-head">${face}<h3>${bdi(p.name)}${p.isDemo ? html`<span class="pill pill-demo">${t('common.sample')}</span>` : ''}</h3>
            <span class="count" aria-label="${t('home.todayTaken', { total: prog.total, done: prog.done })}">${t('common.of', { total: prog.total, done: prog.done })}</span></div>
          <p class="pc-line">${f.now.length ? html`${icon('clock')} ${t('home.now', { medCount: medCount(f.now.length), x: BAND[f.now[0].slot].label })}` : f.next ? html`${icon('clock')} ${t('home.nextMedicine')} ${BAND[f.next.slot].label}` : !prog.total ? t('home.noScheduledMedicineToday') : prog.done === prog.total ? html`${icon('tick-circle')} ${t('home.allTodaysScheduledMedicinesTaken')}` : t('common.noMedicineRightNow')}</p>
          ${f.late.length ? html`<p class="pc-line warn-text">${icon('warning')} ${medCount(f.late.length, true)} ${t('home.notRecorded')}</p>` : ''}
          ${drafts ? html`<p class="pc-line warn-text">${icon('warning')} ${medCount(drafts)} ${t('home.waitingConfirmation')}</p>` : ''}
          ${low ? html`<p class="pc-line warn-text">${icon('box')} ${low === 1 ? t('home.1MedicineRunningOutRun') : t('home.runningOutRunOut', { medCount: medCount(low) })}</p>` : ''}
          ${due ? html`<p class="pc-line warn-text">${icon('warning')} ${medCount(due, true)} ${t('home.newInstructionStillWrittenOpen')}</p>` : ''}
          <div class="row wrap">
            <a class="btn btn-primary" href="#/today/${p.id}" data-pm="3">${icon('list')}<span>${t('common.todaysMedicines')}</span></a>
            <a class="btn btn-secondary" href="#/card/${p.id}">${icon('cards')}<span>${t('home.card')}</span></a>
            ${drafts ? html`<a class="btn btn-secondary" href="#/confirm/${p.id}">${icon('tick')}<span>${t('common.confirm')}</span></a>` : ''}
            ${low ? html`<a class="btn btn-secondary" href="#/stock/${p.id}">${icon('box')}<span>${t('common.stock')}</span></a>` : ''}
          </div>
        </article>`)}
      </section>` : ''}

      <article class="card explain" data-pm="5">
        <h2>${icon('warning')}<span>${t('common.problem')}</span></h2>
        <p>${t('home.eldersHomeOftenTakeSeveral')}</p>
        <h2>${icon('tick-circle')}<span>${t('home.solution')}</span></h2>
        <p>${t('home.dawaiCardEveryMedicineOwn')}</p>
      </article>

      <section aria-labelledby="h-steps" data-pm="1,3">
        <h2 id="h-steps" class="section-title">${icon('list')}<span>${t('home.threeEasySteps')}</span></h2>
        <ol class="steps3">
          <li><span class="step-n">1</span>${icon('camera', { cls: 'step-ic' })}<span>${t('home.takePhotoMedicine')}</span></li>
          <li><span class="step-n">2</span><span class="step-ics">${icon('sunrise', { cls: 'step-ic' })}${icon('moon', { cls: 'step-ic' })}</span><span>${t('home.lookPrescriptionWriteTimeAmount')}</span></li>
          <li><span class="step-n">3</span>${icon('hand', { cls: 'step-ic' })}<span>${t('home.giveCardPatient')}</span></li>
        </ol>
      </section>

      <a class="btn btn-primary btn-xl btn-wide" href="#/create/1" data-pm="1,3">${icon('plus')}<span>${t('common.makeCard')}</span></a>
      ${safety(SAFETY.notDoctor)}

      <section class="demo stack" aria-labelledby="h-demo">
        <h2 id="h-demo" class="section-title">${icon('cards')}<span>${t('home.sampleCard')}</span><span class="pill pill-demo">DEMO</span></h2>
        ${note(stored(DEMO_NOTE), 'warn')}
        <div class="demo-preview" inert>${demoPreview}</div>
        <button type="button" class="btn btn-secondary btn-wide" data-act="demo">${icon('play')}<span>${hasDemo ? t('home.openSampleCard') : t('home.trySampleCard')}</span></button>
      </section>
    </section>`,
    mount(root) {
      return on(root, 'click', '[data-act="demo"]', async (e, el) => {
        el.disabled = true;
        try {
          const p = await createDemo();
          await setActivePatient(p.id);
          location.hash = `#/card/${p.id}`;
        } catch (err) { toast(t('home.sampleCouldNotMade'), { kind: 'error' }); el.disabled = false; }
      });
    },
  };
}
