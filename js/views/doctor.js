// Doctor tools: prescriptions (continue / changed / stopped), report, readings, symptom notes, weekly chart, text summary.
import { tr, iso, DIR, LANG_TAG } from '../i18n.js';
import { personName } from '../accounts.js';
import { html, raw, esc, TYPE, FOOD, doseText, REASONS, parseAmount, medCount, bdi, chosenText } from '../util.js';
import { icon } from '../icons.js';
import { BAND, careDay, addDays, fmtDate, fmtWhen, fmtStamp, today, hm, isDate, isTime, bandTime } from '../time.js';
import * as model from '../model.js';
import { SAFETY, DOCTOR_QUESTIONS, errorText } from '../strings.js';
import { canEdit, role } from '../state.js';
import { toast, note, safety, on, confirmSheet, copyText, openExternal, rerender, empty } from '../ui.js';
import { pickPhoto, compressImage } from '../media.js';
import { drawWeekly, toBlob, printHtml } from '../canvas.js';
import { imageTools, imgButtons } from './imagetools.js';
import { cardReady } from './actions.js';
import { medsText, scheduleNote, doseSummary } from '../carddata.js';
import { photoMap, medPhoto, changeNote, showRxPhoto, noMeds } from './parts.js';
import { startReminders } from '../reminders.js';
import { keepForm } from '../keepform.js';

const homeOf = () => ({ doctor: '#/doctor', pharmacist: '#/pharmacist' }[role()] || '#/more');
const DECISION = { continue: { get label() { return tr('جاری'); }, icon: 'tick' }, changed: { get label() { return tr('بدلی'); }, icon: 'edit' }, stopped: { get label() { return tr('بند'); }, icon: 'close' } };

// ---------------- prescriptions list ----------------
export async function rxList({ params }) {
  const patient = await model.getPatient(params.pid);
  if (!patient) return { redirect: homeOf() };
  const list = await model.listOf('prescriptions', patient.id);
  const meds = await model.medsOf(patient.id, { all: true });
  const byId = Object.fromEntries(meds.map((m) => [m.id, m]));
  const photos = {};
  for (const r of list) if (r.photoId) photos[r.id] = await model.blobUrl(r.photoId);
  const edit = canEdit();
  return {
    title: tr('پرچیوں کا ریکارڈ'),
    help: 'rx',
    nav: 'more',
    back: edit ? '#/more' : homeOf(),
    html: html`<section class="page">
      <h1>پرچیاں — ${bdi(patient.name)}</h1>
      ${edit ? html`<a class="btn btn-primary btn-wide" href="#/rx-new/${patient.id}">${icon('plus')}<span>نئی پرچی آئی ہے</span></a>` : ''}
      ${list.length ? list.map((r) => html`<article class="card rx-card">
        <h2>${icon('rx')}<span>${fmtDate(r.date)}${r.doctorName ? ` — ${iso(r.doctorName)}` : ''}</span></h2>
        ${photos[r.id] ? html`<button type="button" class="photo-btn" data-photo="${r.id}" aria-label="پرچی کی تصویر بڑی کریں"><img class="rx-photo" src="${photos[r.id]}" alt="پرچی کی تصویر"></button>` : ''}
        ${r.decisions?.length ? html`<ul class="plain decisions">${r.decisions.map((d) => {
          const m = byId[d.medId];
          const pendingEdit = d.decision === 'changed' && edit && m && m.status === 'active' && !m.pending && !(m.confirmedAt > r.createdAt);
          return html`<li class="dec-${d.decision}">${icon(DECISION[d.decision].icon)} ${bdi(d.name)} — <strong>${DECISION[d.decision].label}</strong>
            ${pendingEdit ? html`<a class="btn btn-primary btn-sm" href="#/create/3?med=${m.id}&to=3">${icon('edit')}<span>نئی ہدایت لکھیں</span></a>` : ''}
            ${d.decision === 'changed' && m?.pending ? html`<a class="btn btn-secondary btn-sm" href="#/confirm/${patient.id}">${icon('tick')}<span>تصدیق باقی</span></a>` : ''}</li>`;
        })}</ul>` : html`<p class="hint">اس پرچی پر پہلے سے موجود دواؤں کا فیصلہ درج نہیں۔</p>`}
        ${r.note ? html`<p>${icon('note')} ${r.note}</p>` : ''}
        <p class="hint">${r.by ? tr`درج کیا: ${personName(r.by)}` : ''}</p>
      </article>`) : empty(tr('ابھی کسی پرچی کا ریکارڈ نہیں۔'))}
    </section>`,
    mount(root) {
      return on(root, 'click', '[data-photo]', (e, el) => {
        showRxPhoto(photos[el.dataset.photo]);
      });
    },
  };
}

// ---------------- new prescription ----------------
export async function rxNew({ params }) {
  const patient = await model.getPatient(params.pid);
  if (!patient) return { redirect: '#/more' };
  const all = await model.medsOf(patient.id);
  const meds = all.filter((m) => !model.courseOver(m)), over = all.filter((m) => model.courseOver(m));
  const photos = await photoMap(meds);
  let photoId = null;
  return {
    title: tr('نئی پرچی'),
    help: 'rxNew',
    nav: 'more',
    back: `#/rx/${patient.id}`,
    html: html`<section class="page">
      <h1>نئی پرچی — ${bdi(patient.name)}</h1>
      ${safety(tr('پرچی دیکھ کر ہر دوا کے لیے خود چنیں۔ ') + SAFETY.photoNotRead)}
      <form id="rx" class="stack" novalidate>
        <div class="row wrap"><span id="rx-photo-prev" hidden></span>
          <button type="button" class="btn btn-secondary" data-act="photo">${icon('camera')}<span>پرچی کی تصویر (اختیاری)</span></button></div>
        <label class="field"><span class="field-label">ڈاکٹر کا نام</span><input name="doctorName" dir="auto" maxlength="60"></label>
        <label class="field"><span class="field-label">پرچی کی تاریخ</span><input type="date" name="date" value="${today()}" max="${today()}"></label>
        ${meds.length ? html`<fieldset class="stack"><legend class="field-label">پہلے سے موجود دوائیں — نئی پرچی میں ان کا کیا ہوا؟ <span class="req">(ہر دوا کے لیے ضروری)</span></legend>
          ${meds.map((m) => html`<div class="card rx-med" data-pm="6">
            <div class="med-row flat">${medPhoto(m, photos[m.id])}<div class="med-text"><div class="med-name">${bdi(model.medName(m))}</div><div class="med-dose">${doseSummary(m)}</div></div></div>
            <div class="seg" role="radiogroup" aria-label="${model.medName(m)}">
              ${Object.entries(DECISION).map(([k, d]) => html`<label class="seg-opt seg-${k}"><input type="radio" name="d-${m.id}" value="${k}"><span>${icon(d.icon)}${d.label}</span></label>`)}
            </div>
            <p class="err" role="alert" data-err="${m.id}" hidden>یہاں ایک چنیں: جاری، بدلی یا بند۔</p></div>`)}
        </fieldset>` : note(tr('اس کارڈ پر ابھی کوئی تصدیق شدہ دوا نہیں۔ پرچی محفوظ کرنے کے بعد نئی دوائیں شامل کریں۔'))}
        ${over.length ? note(html`ان دواؤں کی لکھی ہوئی مدت پوری ہو چکی ہے۔ نئی پرچی میں ہوں تو ان کے صفحے پر نئی ہدایت لکھیں: ${over.map((m, i) => html`${i ? tr('، ') : ''}<a href="#/med/${m.id}">${bdi(model.medName(m))}</a>`)}`) : ''}
        <label class="field"><span class="field-label">نوٹ (اختیاری)</span><textarea name="note" rows="2" dir="auto" maxlength="300"></textarea></label>
        <p class="err" data-form-err role="alert" hidden></p>
        <button type="submit" class="btn btn-primary btn-lg btn-wide">${icon('tick')}<span>پرچی محفوظ کریں</span></button>
      </form>
    </section>`,
    mount(root) {
      const form = root.querySelector('#rx');
      const err = form.querySelector('[data-form-err]');
      const showPhoto = async (id) => {
        photoId = id;
        const box = root.querySelector('#rx-photo-prev');
        const url = id ? await model.blobUrl(id) : '';
        box.hidden = !url;
        box.innerHTML = url ? String(html`<img class="thumb" src="${url}" alt="پرچی کی تصویر">`) : '';
        root.querySelector('[data-act="photo"] span').textContent = url ? tr('پرچی کی تصویر بدلیں') : tr('پرچی کی تصویر (اختیاری)');
      };
      const keep = keepForm(form, `rx:${patient.id}`, {
        extra: () => photoId,
        onExtra: (id) => { if (!id && photoId) model.deleteBlob(photoId); showPhoto(id); },
      });
      const offClick = on(root, 'click', '[data-act="photo"]', async () => {
        const file = await pickPhoto({ camera: true });
        if (!file) return;
        try {
          const id = await model.saveBlob(await compressImage(file, 1400, 0.85), 'rx');
          if (photoId) await model.deleteBlob(photoId);
          await showPhoto(id);
          keep.touch();
        } catch (er) { toast(errorText(er), { kind: 'error' }); }
      });
      form.addEventListener('change', () => {
        for (const p of form.querySelectorAll('[data-err]')) if (form.querySelector(`input[name="d-${p.dataset.err}"]:checked`)) p.hidden = true;
      });
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        err.hidden = true;
        const decisions = meds.map((m) => ({ medId: m.id, name: model.medName(m), decision: form.querySelector(`input[name="d-${m.id}"]:checked`)?.value || '' }));
        const missing = decisions.filter((d) => !d.decision);
        if (missing.length) {
          for (const p of form.querySelectorAll('[data-err]')) p.hidden = !missing.some((d) => d.medId === p.dataset.err);
          err.textContent = tr`${medCount(missing.length, true)} کے لیے ابھی نہیں چنا گیا: جاری، بدلی یا بند۔`;
          err.hidden = false;
          form.querySelector(`input[name="d-${missing[0].medId}"]`).focus({ preventScroll: true });
          form.querySelector(`[data-err="${missing[0].medId}"]`).closest('.rx-med').scrollIntoView({ block: 'center' });
          return;
        }
        const date = form.elements.namedItem('date').value;
        if (!isDate(date) || date > today()) {
          err.textContent = isDate(date) ? tr('پرچی کی تاریخ آنے والے دن کی نہیں ہو سکتی۔') : tr('پرچی کی تاریخ لکھیں۔');
          err.hidden = false;
          form.elements.namedItem('date').focus();
          return;
        }
        const stop = decisions.filter((d) => d.decision === 'stopped');
        const change = decisions.filter((d) => d.decision === 'changed');
        const ok = await confirmSheet({
          title: tr('یہ درست ہے؟'),
          body: html`<ul class="plain">${decisions.map((d) => html`<li>${icon(DECISION[d.decision].icon)} ${bdi(d.name)} — ${DECISION[d.decision].label}</li>`)}</ul>
            ${stop.length ? note(tr`بند والی دوائیں آج سے کارڈ پر نہیں ہوں گی۔ پرانا ریکارڈ محفوظ رہے گا۔`, 'warn') : ''}
            ${change.length ? note(tr('بدلی ہوئی دوا کی نئی ہدایت آپ اگلے صفحے پر لکھیں گے، اور تصدیق کے بعد ہی کارڈ بدلے گا۔')) : ''}`,
          ok: tr('ہاں، محفوظ کریں'),
          okIcon: 'tick',
        });
        if (!ok) return;
        try {
          await model.savePrescription({
            patientId: patient.id, date, doctorName: form.elements.namedItem('doctorName').value.trim(), photoId,
            note: form.elements.namedItem('note').value.trim(), decisions,
          }, model.rxStopNote(date));
          photoId = null;
          await keep.clear();
          startReminders();
          toast(tr('پرچی محفوظ ہو گئی۔'), { kind: 'ok' });
          location.hash = change.length ? `#/create/3?med=${change[0].medId}&to=3` : `#/rx/${patient.id}`;
        } catch (er) { toast(errorText(er), { kind: 'error' }); }
      });
      return () => { offClick(); keep.stop(); };
    },
  };
}

// ---------------- doctor report ----------------
async function reportData(patient, days) {
  const to = careDay(), from = addDays(to, -(days - 1));
  const { meds, days: plan } = await model.rangePlans(patient.id, from, to);
  const counts = model.countsOf(plan);
  const notes = [];
  const asn = [];
  for (const d of plan) for (const i of d.items) {
    for (const r of i.records) if (r.status !== 'taken') notes.push({ r, i });
    if (i.slot === 'asneeded') for (const r of i.taken) asn.push({ r, i });
  }
  const inRange = (x) => x.date >= from && x.date <= addDays(to, 1);
  const readings = (await model.listOf('readings', patient.id)).filter(inRange);
  const symptoms = (await model.listOf('symptoms', patient.id)).filter(inRange);
  const rx = (await model.listOf('prescriptions', patient.id)).filter(inRange);
  const stopped = meds.filter((m) => m.status === 'stopped').sort((a, b) => (a.stopDate < b.stopDate ? 1 : -1));
  const changed = meds.filter((m) => m.status === 'active' && m.history?.some((h) => h.validTo >= from));
  const active = meds.filter((m) => m.status === 'active');
  return { from, to, meds: active.filter((m) => !model.courseOver(m)), over: active.filter((m) => model.courseOver(m)), counts, notes, asn, readings, symptoms, rx, stopped, changed };
}
function readingText(r) {
  if (r.kind === 'bp') return tr`بلڈ پریشر ${r.sys}/${r.dia}${r.pulse ? tr` · نبض ${r.pulse}` : ''}`;
  return tr`شوگر ${r.value} mg/dL${r.context ? ` · ${tr(r.context)}` : ''}`;
}
function reportHtml(patient, d) {
  const e = patient.emergency || {};
  const slotsOf = (m) => model.slotList(m).map((s) => `${bandTime(BAND[s.slot].label, s.time)}: ${doseText(s.dose)}${s.slot === 'asneeded' && s.dose.when ? ` (${iso(s.dose.when)})` : ''}`).join(tr('، '));
  return html`<div class="report">
    <header class="rep-head"><h2>ڈاکٹر کے لیے رپورٹ — ${bdi(patient.name)}</h2>
      <p>${fmtDate(d.from)} سے ${fmtDate(d.to)} تک · بنی: ${fmtDate(today())}</p>
      ${isDate(patient.nextAppointment) ? html`<p><strong>ڈاکٹر سے اگلی ملاقات: ${fmtDate(patient.nextAppointment, { weekday: true })}</strong></p>` : ''}
      <p class="hint">یہ رپورٹ گھر والوں کے اندراج سے بنی ہے۔ ایپ کوئی نتیجہ نہیں نکالتی۔</p></header>
    ${e.allergies || e.conditions ? html`<section><h3>گھر والوں کے مطابق</h3><dl class="kv">${e.allergies ? html`<dt>الرجی</dt><dd>${e.allergies}</dd>` : ''}${e.conditions ? html`<dt>بیماریاں</dt><dd>${e.conditions}</dd>` : ''}</dl></section>` : ''}
    <section><h3>موجودہ دوائیں (${d.meds.length})</h3>
      ${changeNote(d.meds)}
      ${d.meds.length ? html`<table class="table stack-table"><thead><tr><th>دوا</th><th>کب اور کتنی</th><th>کھانا</th><th>کب سے، کب تک</th></tr></thead><tbody>
        ${d.meds.map((m) => html`<tr><td><strong>${bdi(model.medName(m))}</strong><br><span class="hint">${TYPE[m.type]?.label || ''}${m.details?.purpose ? ` · ${chosenText(m.details.purpose, m.details.purposeOther)}` : ''}${m.details?.doctorName ? ` · ${iso(m.details.doctorName)}` : ''}</span></td>
          <td data-l="کب اور کتنی">${slotsOf(m)}</td><td data-l="کھانا">${FOOD[m.food]?.label || ''}</td><td data-l="کب سے، کب تک">${fmtDate(m.schedule.start)} سے${scheduleNote(m) ? ` · ${scheduleNote(m)}` : ''}</td></tr>`)}
      </tbody></table>` : html`<p>کوئی نہیں</p>`}</section>
    <section><h3>اندراج کی گنتی (صرف تعداد)</h3>
      ${d.counts.length ? html`<table class="table stack-table counts"><thead><tr><th>دوا</th><th>اب تک مقررہ</th><th>لے لی</th><th>ابھی نہیں</th><th>نہیں لی</th><th>اندراج نہیں</th><th>ضرورت کے وقت لی</th></tr></thead><tbody>
        ${d.counts.map((c) => { const only = c.med.schedule.mode === 'asneeded' && !(c.planned - c.pending); const n = (v) => (only ? '—' : v); return html`<tr class="${only ? 'only-asn' : ''}"><td><strong>${bdi(model.medName(c.med))}</strong></td><td data-l="اب تک مقررہ">${n(c.planned - c.pending)}</td><td data-l="لے لی">${n(c.taken)}</td><td data-l="ابھی نہیں">${n(c.notnow)}</td><td data-l="نہیں لی">${n(c.missed)}</td><td data-l="اندراج نہیں">${n(c.unrecorded)}</td><td data-l="ضرورت کے وقت لی" class="${c.asneeded || only ? '' : 'zero'}">${c.asneeded || only ? c.asneeded : '—'}</td></tr>`; })}
      </tbody></table>` : html`<p>کوئی اندراج نہیں</p>`}</section>
    ${d.notes.length ? html`<section><h3>ابھی نہیں / نہیں لی — وجوہات</h3><ul class="plain">${d.notes.map(({ r, i }) => html`<li>${fmtDate(r.date, { year: false })} · ${BAND[r.slot].label} · ${bdi(model.medName(i.med))} — ${r.status === 'notnow' ? tr('ابھی نہیں') : tr('نہیں لی')}${r.reason ? ` (${REASONS[r.reason]}${r.reasonText ? ': ' + iso(r.reasonText) : ''})` : ''}${i.status === 'taken' ? tr('، بعد میں لے لی') : ''}</li>`)}</ul></section>` : ''}
    ${d.asn.length ? html`<section><h3>ضرورت کے وقت والی دوا</h3><ul class="plain">${d.asn.map(({ r, i }) => html`<li>${fmtStamp(r.atDate, r.atTime)} · ${bdi(model.medName(i.med))} ${doseText(r)}</li>`)}</ul></section>` : ''}
    ${d.readings.length ? html`<section><h3>نمبر (گھر والوں نے لکھے)</h3><ul class="plain">${d.readings.map((r) => html`<li>${fmtStamp(r.date, r.time)} · ${readingText(r)}</li>`)}</ul><p class="hint">${SAFETY.readings}</p></section>` : ''}
    ${d.symptoms.length ? html`<section><h3>طبیعت کے نوٹ</h3><ul class="plain">${d.symptoms.map((r) => html`<li>${fmtStamp(r.date, r.time)} · ${r.text}</li>`)}</ul></section>` : ''}
    ${d.over.length ? html`<section><h3>جن کی لکھی ہوئی مدت پوری ہو گئی</h3><ul class="plain">${d.over.map((m) => html`<li>${bdi(model.medName(m))} — ${slotsOf(m)} · ${fmtDate(m.schedule.start)} سے ${fmtDate(model.endDate(m.schedule))} تک</li>`)}</ul></section>` : ''}
    ${d.stopped.length ? html`<section><h3>بند ہو چکی دوائیں</h3><ul class="plain">${d.stopped.map((m) => html`<li>${bdi(model.medName(m))} — ${fmtDate(m.stopDate)} سے بند${m.stopNote ? ` (${model.noteText(m.stopNote)})` : ''}</li>`)}</ul></section>` : ''}
    ${d.changed.length || d.rx.length ? html`<section><h3>تبدیلیاں</h3><ul class="plain">
      ${d.rx.map((r) => html`<li>پرچی ${fmtDate(r.date)}${r.doctorName ? ` (${iso(r.doctorName)})` : ''}: ${(r.decisions || []).map((x) => `${iso(x.name)} ${DECISION[x.decision]?.label || ''}`).join(tr('، '))}</li>`)}
      ${d.changed.map((m) => html`<li>بدلی: ${bdi(model.medName(m))} (${fmtDate(m.validFrom)} سے)</li>`)}</ul></section>` : ''}
    <section class="keep"><h3>ڈاکٹر سے سوال</h3><ol class="questions">${DOCTOR_QUESTIONS.map((q) => html`<li>${q}<span class="answer-line" aria-hidden="true"></span></li>`)}</ol></section>
  </div>`;
}

export async function report({ params, query }) {
  const patient = await model.getPatient(params.pid);
  if (!patient) return { redirect: homeOf() };
  const days = [7, 14, 30].includes(+query.get('days')) ? +query.get('days') : 30;
  const d = await reportData(patient, days);
  const body = reportHtml(patient, d);
  return {
    title: tr('ڈاکٹر کے لیے رپورٹ'),
    help: 'report',
    nav: 'more',
    back: canEdit() ? '#/more' : homeOf(),
    html: html`<section class="page">
      <h1>ڈاکٹر کے لیے رپورٹ</h1>
      <nav class="row wrap" aria-label="کتنے دن">${[7, 14, 30].map((n) => html`<a class="chip ${n === days ? 'on' : ''}" href="#/report/${patient.id}?days=${n}" ${n === days ? raw('aria-current="true"') : ''}>${n} دن</a>`)}</nav>
      <div class="row wrap"><button type="button" class="btn btn-primary" data-act="print">${icon('print')}<span>پرنٹ</span></button>
        ${canEdit() && !patient.nextAppointment ? html`<a class="btn btn-secondary" href="#/patient-info/${patient.id}">${icon('calendar')}<span>اگلی ملاقات کی تاریخ لکھیں</span></a>` : ''}</div>
      <article class="card">${body}</article>
      ${safety(SAFETY.notDoctor)}
    </section>`,
    mount(root) {
      return on(root, 'click', '[data-act="print"]', () => printHtml(`<div class="print-doc" dir="${DIR}" lang="${LANG_TAG}">${String(body)}</div>`, tr`ڈاکٹر کے لیے رپورٹ — ${patient.name}`));
    },
  };
}

/** Message when a date or time is missing or still to come, otherwise ''. */
function whenProblem(date, time) {
  if (!isDate(date) || !isTime(time)) return tr('تاریخ اور وقت لکھیں۔');
  return `${date} ${time}` > `${today()} ${hm()}` ? tr('آنے والے وقت کا اندراج نہیں ہو سکتا۔ تاریخ اور وقت دیکھ لیں۔') : '';
}

// ---------------- readings (no labels, typo check only) ----------------
const RANGE = { sys: [50, 260], dia: [30, 160], pulse: [30, 220], value: [20, 700] };
export async function readings({ params }) {
  const patient = await model.getPatient(params.pid);
  if (!patient) return { redirect: homeOf() };
  const list = await model.listOf('readings', patient.id);
  const edit = canEdit();
  return {
    title: tr('بلڈ پریشر اور شوگر'),
    help: 'readings',
    nav: 'more',
    back: edit ? '#/more' : homeOf(),
    html: html`<section class="page">
      <h1>بلڈ پریشر اور شوگر — ${bdi(patient.name)}</h1>
      ${safety(SAFETY.readings)}
      ${edit ? html`<form id="rd" class="card stack" novalidate>
        <fieldset class="seg" role="radiogroup"><legend class="sr-only">کیا لکھنا ہے</legend>
          <label class="seg-opt"><input type="radio" name="kind" value="bp" checked><span>${icon('heart')}بلڈ پریشر</span></label>
          <label class="seg-opt"><input type="radio" name="kind" value="sugar"><span>${icon('drop')}شوگر</span></label></fieldset>
        <div class="row wrap" data-kind="bp">
          <label class="field narrow"><span class="field-label">اوپر والا</span><input name="sys" inputmode="numeric" dir="ltr" maxlength="3"></label>
          <label class="field narrow"><span class="field-label">نیچے والا</span><input name="dia" inputmode="numeric" dir="ltr" maxlength="3"></label>
          <label class="field narrow"><span class="field-label">نبض (اختیاری)</span><input name="pulse" inputmode="numeric" dir="ltr" maxlength="3"></label></div>
        <div class="row wrap" data-kind="sugar" hidden>
          <label class="field narrow"><span class="field-label">شوگر (mg/dL)</span><input name="value" inputmode="numeric" dir="ltr" maxlength="3"></label>
          <label class="field"><span class="field-label">کب؟</span><select name="context"><option value="">—</option><option value="ناشتے سے پہلے">ناشتے سے پہلے</option><option value="کھانے کے بعد">کھانے کے بعد</option><option value="کسی بھی وقت">کسی بھی وقت</option></select></label></div>
        <div class="row wrap"><label class="field narrow"><span class="field-label">تاریخ</span><input type="date" name="date" value="${today()}" max="${today()}"></label>
          <label class="field narrow"><span class="field-label">وقت</span><input type="time" name="time" value="${hm()}"></label></div>
        <p class="err" role="alert" hidden></p>
        <button type="submit" class="btn btn-primary">${icon('plus')}<span>محفوظ کریں</span></button>
      </form>` : ''}
      ${list.length ? html`<ul class="list">${list.map((r) => html`<li class="list-row"><span class="lc-main"><strong>${readingText(r)}</strong><span class="lc-sub">${fmtWhen(r.date, r.time)}${r.by ? ` · ${iso(personName(r.by))}` : ''}</span></span>
        ${edit ? html`<button type="button" class="icon-btn" data-del="${r.id}" aria-label="مٹائیں">${icon('trash')}</button>` : ''}</li>`)}</ul>` : empty(tr('ابھی کوئی نمبر نہیں لکھا۔'))}
    </section>`,
    mount(root) {
      const form = root.querySelector('#rd');
      const keep = form && keepForm(form, `rd:${patient.id}`);
      if (form) {
        const kindOf = () => form.querySelector('input[name="kind"]:checked').value;
        form.addEventListener('change', () => { for (const el of form.querySelectorAll('[data-kind]')) el.hidden = el.dataset.kind !== kindOf(); });
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const err = form.querySelector('.err');
          err.hidden = true;
          const F = (n) => form.elements.namedItem(n).value.trim();
          const num = (n) => { const v = parseAmount(F(n)); return v === null ? null : v; };
          const kind = kindOf();
          const rec = { patientId: patient.id, kind, date: F('date'), time: F('time') };
          const odd = [];
          const need = kind === 'bp' ? ['sys', 'dia'] : ['value'];
          for (const k of need) { const v = num(k); if (!(v > 0)) { err.textContent = tr('نمبر لکھیں۔'); err.hidden = false; form.elements.namedItem(k).focus(); return; } rec[k] = v; }
          if (kind === 'bp' && F('pulse')) { const v = num('pulse'); if (!(v > 0)) { err.textContent = tr('نبض کا نمبر درست لکھیں۔'); err.hidden = false; return; } rec.pulse = v; }
          if (kind === 'sugar') rec.context = F('context');
          const whenBad = whenProblem(rec.date, rec.time);
          if (whenBad) { err.textContent = whenBad; err.hidden = false; return; }
          for (const k of ['sys', 'dia', 'pulse', 'value']) if (rec[k] != null && (rec[k] < RANGE[k][0] || rec[k] > RANGE[k][1])) odd.push(k);
          if (kind === 'bp' && rec.sys <= rec.dia) odd.push('order');
          if (odd.length && !(await confirmSheet({ title: tr('نمبر دوبارہ دیکھ لیں'), text: tr`${readingText(rec)} — کیا آپ نے نمبر بالکل درست لکھا ہے؟`, ok: tr('ہاں، درست ہے'), cancel: tr('نہیں، ٹھیک کرتا ہوں') }))) return;
          await model.addRecord('readings', rec);
          await keep.clear();
          toast(tr('محفوظ ہو گیا۔'), { kind: 'ok' });
          rerender();
        });
      }
      const off = on(root, 'click', '[data-del]', async (e, el) => {
        if (!(await confirmSheet({ title: tr('یہ نمبر مٹائیں؟'), ok: tr('ہاں، مٹائیں'), danger: true }))) return;
        await model.delRecord('readings', el.dataset.del);
        rerender();
      });
      return () => { off(); keep?.stop(); };
    },
  };
}

// ---------------- symptom notes ----------------
export async function symptoms({ params }) {
  const patient = await model.getPatient(params.pid);
  if (!patient) return { redirect: homeOf() };
  const list = await model.listOf('symptoms', patient.id);
  const edit = canEdit();
  return {
    title: tr('طبیعت کے نوٹ'),
    help: 'symptoms',
    nav: 'more',
    back: edit ? '#/more' : homeOf(),
    html: html`<section class="page">
      <h1>طبیعت کے نوٹ — ${bdi(patient.name)}</h1>
      ${safety(SAFETY.symptoms + ' ' + SAFETY.emergency)}
      ${edit ? html`<form id="sy" class="card stack" novalidate>
        <label class="field"><span class="field-label">کیا محسوس ہوا؟ (اپنے الفاظ میں)</span><textarea name="text" rows="3" dir="auto" maxlength="500"></textarea></label>
        <div class="row wrap"><label class="field narrow"><span class="field-label">تاریخ</span><input type="date" name="date" value="${today()}" max="${today()}"></label>
          <label class="field narrow"><span class="field-label">وقت</span><input type="time" name="time" value="${hm()}"></label></div>
        <p class="err" role="alert" hidden></p>
        <button type="submit" class="btn btn-primary">${icon('plus')}<span>نوٹ محفوظ کریں</span></button>
      </form>` : ''}
      ${list.length ? html`<ul class="list">${list.map((r) => html`<li class="list-row"><span class="lc-main"><span>${r.text}</span><span class="lc-sub">${fmtWhen(r.date, r.time)}${r.by ? ` · ${iso(personName(r.by))}` : ''}</span></span>
        ${edit ? html`<button type="button" class="icon-btn" data-del="${r.id}" aria-label="مٹائیں">${icon('trash')}</button>` : ''}</li>`)}</ul>` : empty(tr('ابھی کوئی نوٹ نہیں۔'))}
    </section>`,
    mount(root) {
      const form = root.querySelector('#sy');
      const keep = form && keepForm(form, `sy:${patient.id}`);
      form?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const F = (n) => form.elements.namedItem(n).value.trim();
        const er = form.querySelector('.err');
        const problem = F('text') ? whenProblem(F('date'), F('time')) : tr('پہلے لکھیں کیا محسوس ہوا۔');
        er.textContent = problem;
        er.hidden = !problem;
        if (problem) { form.elements.namedItem(F('text') ? 'date' : 'text').focus(); return; }
        await model.addRecord('symptoms', { patientId: patient.id, text: F('text'), date: F('date'), time: F('time') });
        await keep.clear();
        toast(tr('نوٹ محفوظ ہو گیا۔'), { kind: 'ok' });
        rerender();
      });
      const off = on(root, 'click', '[data-del]', async (e, el) => {
        if (!(await confirmSheet({ title: tr('یہ نوٹ مٹائیں؟'), ok: tr('ہاں، مٹائیں'), danger: true }))) return;
        await model.delRecord('symptoms', el.dataset.del);
        rerender();
      });
      return () => { off(); keep?.stop(); };
    },
  };
}

// ---------------- weekly chart ----------------
export async function weekly({ params, query }) {
  const patient = await model.getPatient(params.pid);
  if (!patient) return { redirect: homeOf() };
  const cd = careDay();
  const blank = query.get('blank') === '1';
  // Records look back over seven days; the chart for ticking by hand starts today and looks ahead.
  const asked = query.get('from');
  const from = blank ? (isDate(asked) && asked > cd ? asked : cd) : (isDate(asked) && asked <= addDays(cd, -6) ? asked : addDays(cd, -6));
  const end = addDays(from, 6);
  const { meds, days } = await model.rangePlans(patient.id, from, end);
  if (blank) for (const d of days) d.items = d.items.filter((i) => !i.extra);
  const link = (f, b = blank) => `#/weekly/${patient.id}?${new URLSearchParams({ ...(f ? { from: f } : {}), ...(b ? { blank: '1' } : {}) })}`;
  const canPrev = !blank || from > cd, canNext = blank || end < cd;
  const prev = addDays(from, -7), next = addDays(from, 7);
  return {
    title: tr('ہفتہ وار چارٹ'),
    help: 'weekly',
    nav: 'more',
    back: canEdit() ? '#/more' : homeOf(),
    html: html`<section class="page">
      <h1>ہفتہ وار چارٹ — ${bdi(patient.name)}</h1>
      <div class="row wrap">
        <a class="chip ${blank ? '' : 'on'}" href="${link('', false)}" ${blank ? '' : raw('aria-current="true"')}>پچھلے دنوں کا اندراج</a>
        <a class="chip ${blank ? 'on' : ''}" href="${link('', true)}" ${blank ? raw('aria-current="true"') : ''}>ہاتھ سے نشان لگانے کا چارٹ</a>
      </div>
      <nav class="day-nav" aria-label="ہفتہ بدلیں">
        ${canPrev ? html`<a class="btn btn-ghost btn-sm" href="${link(blank && prev < cd ? '' : prev)}">${icon('back')}<span>پچھلا ہفتہ</span></a>` : html`<span></span>`}
        <strong>${fmtDate(from, { year: false })} — ${fmtDate(end, { year: false })}</strong>
        ${canNext ? html`<a class="btn btn-ghost btn-sm" href="${link(!blank && addDays(next, 6) >= cd ? '' : next)}"><span>اگلا ہفتہ</span>${icon('next')}</a>` : html`<span></span>`}
      </nav>
      ${blank ? changeNote(meds, { links: canEdit() }) : ''}
      <div class="img-box"></div>
      ${imgButtons()}
      ${note(blank ? tr('پرنٹ کر کے دیوار پر لگائیں۔ دوا دینے کے فوراً بعد خانے میں نشان لگائیں۔ کاغذ کا نشان ایپ میں خود درج نہیں ہوتا۔') : tr('چارٹ صرف گھر والوں کے اندراج دکھاتا ہے۔ سوالیہ نشان کا مطلب ہے کہ اندراج نہیں ہوا۔'))}
    </section>`,
    mount(root) {
      return imageTools(root, async () => Promise.all((await drawWeekly({ patient, days, blank })).map(toBlob)), {
        title: tr`ہفتہ وار چارٹ — ${patient.name}`, file: `weekly-${from}.png`, zoom: true, wide: true,
        shareText: tr('اس تصویر میں مریض کا نام اور دواؤں کے نام ہیں۔ صرف بھروسے والے شخص کو بھیجیں۔'),
        alt: tr`${blank ? tr('ہاتھ سے نشان لگانے کا چارٹ') : tr('ہفتہ وار چارٹ')}: ${fmtDate(from)} سے ${fmtDate(end)} تک`,
        guard: blank ? () => cardReady(patient) : null,
      }).cleanup;
    },
  };
}

// ---------------- text summary for relatives ----------------
export async function summary({ params }) {
  const patient = await model.getPatient(params.pid);
  if (!patient) return { redirect: '#/more' };
  const meds = await model.currentMeds(patient.id);
  const build = (withName) => [tr`دوائی کارڈ — ${withName ? iso(patient.name) + ' — ' : ''}${fmtDate(careDay())}`, '', medsText(meds, { withNames: true }) || tr('کوئی تصدیق شدہ دوا نہیں۔'), '', SAFETY.cardMadeBy].join('\n');
  return {
    title: tr('فہرست'),
    help: 'summary',
    nav: 'more',
    back: '#/more',
    html: html`<section class="page">
      <h1>رشتہ داروں کے لیے فہرست</h1>
      ${changeNote(meds, { links: true })}
      ${meds.length ? '' : noMeds(patient)}
      <div class="stack" ${meds.length ? '' : raw('hidden')}>
      <label class="check"><input type="checkbox" id="sum-name"><span>مریض کا نام بھی لکھیں</span></label>
      <pre class="summary-box" id="sum-text">${build(false)}</pre>
      <div class="row wrap">
        <button type="button" class="btn btn-primary" data-act="wa">${icon('chat')}<span>واٹس ایپ</span></button>
        <button type="button" class="btn btn-secondary" data-act="copy">${icon('copy')}<span>کاپی کریں</span></button>
        <button type="button" class="btn btn-secondary" data-act="print">${icon('print')}<span>پرنٹ</span></button>
      </div>
      ${note(tr('بھیجنے سے پہلے پڑھ لیں۔ ایپ خود کچھ نہیں بھیجتی۔'))}
      </div>
    </section>`,
    mount(root) {
      const cb = root.querySelector('#sum-name');
      const pre = root.querySelector('#sum-text');
      cb.addEventListener('change', () => { pre.textContent = build(cb.checked); });
      return on(root, 'click', '[data-act]', async (e, el) => {
        const text = build(cb.checked);
        if (el.dataset.act === 'copy') toast((await copyText(text)) ? tr('کاپی ہو گیا۔') : tr('کاپی نہیں ہو سکا۔'));
        if (el.dataset.act === 'print') printHtml(`<div class="print-doc" dir="${DIR}" lang="${LANG_TAG}"><pre>${esc(text)}</pre></div>`, tr('دواؤں کی فہرست'));
        if (el.dataset.act === 'wa') {
          if (!(await confirmSheet({ title: tr('واٹس ایپ کھولیں؟'), text: tr('یہ فہرست واٹس ایپ میں کھلے گی۔ کس کو بھیجنی ہے، آپ وہاں خود چنیں گے۔'), ok: tr('کھولیں'), okIcon: 'chat' }))) return;
          openExternal(`https://wa.me/?text=${encodeURIComponent(text)}`);
        }
      });
    },
  };
}

