// Doctor tools: prescriptions (continue / changed / stopped), report, readings, symptom notes, weekly chart, text summary.
import { t, iso, DIR, LANG_TAG, stored } from '../i18n.js';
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
const DECISION = { continue: { get label() { return t('doctor.continued'); }, icon: 'tick' }, changed: { get label() { return t('doctor.changed'); }, icon: 'edit' }, stopped: { get label() { return t('doctor.stopped'); }, icon: 'close' } };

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
    title: t('common.recordPrescriptions'),
    help: 'rx',
    nav: 'more',
    back: edit ? '#/more' : homeOf(),
    html: html`<section class="page">
      <h1>${t('doctor.prescriptions', { name: bdi(patient.name) })}</h1>
      ${edit ? html`<a class="btn btn-primary btn-wide" href="#/rx-new/${patient.id}">${icon('plus')}<span>${t('common.newPrescriptionCome')}</span></a>` : ''}
      ${list.length ? list.map((r) => html`<article class="card rx-card">
        <h2>${icon('rx')}<span>${fmtDate(r.date)}${r.doctorName ? ` — ${iso(r.doctorName)}` : ''}</span></h2>
        ${photos[r.id] ? html`<button type="button" class="photo-btn" data-photo="${r.id}" aria-label="${t('doctor.enlargePhotoPrescription')}"><img class="rx-photo" src="${photos[r.id]}" alt="${t('common.photoPrescription')}"></button>` : ''}
        ${r.decisions?.length ? html`<ul class="plain decisions">${r.decisions.map((d) => {
          const m = byId[d.medId];
          const pendingEdit = d.decision === 'changed' && edit && m && m.status === 'active' && !m.pending && !(m.confirmedAt > r.createdAt);
          return html`<li class="dec-${d.decision}">${icon(DECISION[d.decision].icon)} ${bdi(d.name)} — <strong>${DECISION[d.decision].label}</strong>
            ${pendingEdit ? html`<a class="btn btn-primary btn-sm" href="#/create/3?med=${m.id}&to=3">${icon('edit')}<span>${t('common.writeNewInstruction')}</span></a>` : ''}
            ${d.decision === 'changed' && m?.pending ? html`<a class="btn btn-secondary btn-sm" href="#/confirm/${patient.id}">${icon('tick')}<span>${t('common.notConfirmedYet')}</span></a>` : ''}</li>`;
        })}</ul>` : html`<p class="hint">${t('doctor.noDecisionAboutExistingMedicines')}</p>`}
        ${r.note ? html`<p>${icon('note')} ${r.note}</p>` : ''}
        <p class="hint">${r.by ? t('doctor.written', { by: personName(r.by) }) : ''}</p>
      </article>`) : empty(t('doctor.noPrescriptionRecordedYet'))}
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
    title: t('common.newPrescription'),
    help: 'rxNew',
    nav: 'more',
    back: `#/rx/${patient.id}`,
    html: html`<section class="page">
      <h1>${t('doctor.newPrescription', { name: bdi(patient.name) })}</h1>
      ${safety(t('doctor.lookPrescriptionChooseEachMedicine') + ' ' + SAFETY.photoNotRead)}
      <form id="rx" class="stack" novalidate>
        <div class="row wrap"><span id="rx-photo-prev" hidden></span>
          <button type="button" class="btn btn-secondary" data-act="photo">${icon('camera')}<span>${t('doctor.photoPrescriptionOptional')}</span></button></div>
        <label class="field"><span class="field-label">${t('common.doctorsName')}</span><input name="doctorName" dir="auto" maxlength="60"></label>
        <label class="field"><span class="field-label">${t('common.prescriptionDate')}</span><input type="date" name="date" value="${today()}" max="${today()}"></label>
        ${meds.length ? html`<fieldset class="stack"><legend class="field-label">${t('doctor.medicinesAlreadyCardWhatNew')} <span class="req">${t('doctor.neededEveryMedicine')}</span></legend>
          ${meds.map((m) => html`<div class="card rx-med" data-pm="7">
            <div class="med-row flat">${medPhoto(m, photos[m.id])}<div class="med-text"><div class="med-name">${bdi(model.medName(m))}</div><div class="med-dose">${doseSummary(m)}</div></div></div>
            <div class="seg" role="radiogroup" aria-label="${model.medName(m)}">
              ${Object.entries(DECISION).map(([k, d]) => html`<label class="seg-opt seg-${k}"><input type="radio" name="d-${m.id}" value="${k}"><span>${icon(d.icon)}${d.label}</span></label>`)}
            </div>
            <p class="err" role="alert" data-err="${m.id}" hidden>${t('doctor.chooseOneContinuedChangedStopped')}</p></div>`)}
        </fieldset>` : note(t('doctor.cardNoConfirmedMedicineYet'))}
        ${over.length ? note(html`${t('doctor.writtenCourseMedicinesOverIf', { name: over.map((m, i) => html`${i ? t('common.comma') + ' ' : ''}<a href="#/med/${m.id}">${bdi(model.medName(m))}</a>`) })}`) : ''}
        <label class="field"><span class="field-label">${t('common.noteOptional')}</span><textarea name="note" rows="2" dir="auto" maxlength="300"></textarea></label>
        <p class="err" data-form-err role="alert" hidden></p>
        <button type="submit" class="btn btn-primary btn-lg btn-wide">${icon('tick')}<span>${t('doctor.savePrescription')}</span></button>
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
        box.innerHTML = url ? String(html`<img class="thumb" src="${url}" alt="${t('common.photoPrescription')}">`) : '';
        root.querySelector('[data-act="photo"] span').textContent = url ? t('common.changePhotoPrescription') : t('doctor.photoPrescriptionOptional');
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
          err.textContent = t('doctor.notChosenYetContinuedChanged', { n: medCount(missing.length, true) });
          err.hidden = false;
          form.querySelector(`input[name="d-${missing[0].medId}"]`).focus({ preventScroll: true });
          form.querySelector(`[data-err="${missing[0].medId}"]`).closest('.rx-med').scrollIntoView({ block: 'center' });
          return;
        }
        const date = form.elements.namedItem('date').value;
        if (!isDate(date) || date > today()) {
          err.textContent = isDate(date) ? t('doctor.datePrescriptionCannotComingDay') : t('doctor.writeDatePrescription');
          err.hidden = false;
          form.elements.namedItem('date').focus();
          return;
        }
        const stop = decisions.filter((d) => d.decision === 'stopped');
        const change = decisions.filter((d) => d.decision === 'changed');
        const ok = await confirmSheet({
          title: t('doctor.right'),
          body: html`<ul class="plain">${decisions.map((d) => html`<li>${icon(DECISION[d.decision].icon)} ${bdi(d.name)} — ${DECISION[d.decision].label}</li>`)}</ul>
            ${stop.length ? note(t('doctor.stoppedMedicinesNotCardToday'), 'warn') : ''}
            ${change.length ? note(t('doctor.writeNewInstructionChangedMedicine')) : ''}`,
          ok: t('doctor.yesSave'),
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
          toast(t('doctor.prescriptionSaved'), { kind: 'ok' });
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
  if (r.kind === 'bp') return t('doctor.bloodPressure', { sys: r.sys, dia: r.dia, x: r.pulse ? ` ${t('doctor.pulse', { pulse: r.pulse })}` : '' });
  return t('doctor.sugarMgDl', { value: r.value, x: r.context ? ` · ${stored(r.context)}` : '' });
}
function reportHtml(patient, d) {
  const e = patient.emergency || {};
  const slotsOf = (m) => model.slotList(m).map((s) => `${bandTime(BAND[s.slot].label, s.time)}: ${doseText(s.dose)}${s.slot === 'asneeded' && s.dose.when ? ` (${iso(s.dose.when)})` : ''}`).join(t('common.comma') + ' ');
  return html`<div class="report">
    <header class="rep-head"><h2>${t('doctor.reportDoctor', { name: bdi(patient.name) })}</h2>
      <p>${t('doctor.made', { date: fmtDate(d.from), date2: fmtDate(d.to), date3: fmtDate(today()) })}</p>
      ${isDate(patient.nextAppointment) ? html`<p><strong>${t('doctor.nextVisitDoctor', { date: fmtDate(patient.nextAppointment, { weekday: true }) })}</strong></p>` : ''}
      <p class="hint">${t('doctor.reportMadeFamilysRecordsApp')}</p></header>
    ${e.allergies || e.conditions ? html`<section><h3>${t('doctor.toldFamily')}</h3><dl class="kv">${e.allergies ? html`<dt>${t('common.allergies')}</dt><dd>${e.allergies}</dd>` : ''}${e.conditions ? html`<dt>${t('doctor.illnesses')}</dt><dd>${e.conditions}</dd>` : ''}</dl></section>` : ''}
    <section><h3>${t('doctor.currentMedicines', { n: d.meds.length })}</h3>
      ${changeNote(d.meds)}
      ${d.meds.length ? html`<table class="table stack-table"><thead><tr><th>${t('common.medicine')}</th><th>${t('common.whenHowMuch')}</th><th>${t('common.food')}</th><th>${t('doctor.whenUntilWhen')}</th></tr></thead><tbody>
        ${d.meds.map((m) => html`<tr><td><strong>${bdi(model.medName(m))}</strong><br><span class="hint">${TYPE[m.type]?.label || ''}${m.details?.purpose ? ` · ${chosenText(m.details.purpose, m.details.purposeOther)}` : ''}${m.details?.doctorName ? ` · ${iso(m.details.doctorName)}` : ''}</span></td>
          <td data-l="${t('common.whenHowMuch')}">${slotsOf(m)}</td><td data-l="${t('common.food')}">${FOOD[m.food]?.label || ''}</td><td data-l="${t('doctor.whenUntilWhen')}">${t('doctor.from', { date: fmtDate(m.schedule.start), x: scheduleNote(m) ? ` · ${scheduleNote(m)}` : '' })}</td></tr>`)}
      </tbody></table>` : html`<p>${t('common.none')}</p>`}</section>
    <section><h3>${t('doctor.countRecordsNumbersOnly')}</h3>
      ${d.counts.length ? html`<table class="table stack-table counts"><thead><tr><th>${t('common.medicine')}</th><th>${t('doctor.plannedFar')}</th><th>${t('common.taken')}</th><th>${t('common.notNow')}</th><th>${t('common.notTaken')}</th><th>${t('doctor.notRecorded')}</th><th>${t('doctor.takenNeeded')}</th></tr></thead><tbody>
        ${d.counts.map((c) => { const only = c.med.schedule.mode === 'asneeded' && !(c.planned - c.pending); const n = (v) => (only ? '—' : v); return html`<tr class="${only ? 'only-asn' : ''}"><td><strong>${bdi(model.medName(c.med))}</strong></td><td data-l="${t('doctor.plannedFar')}">${n(c.planned - c.pending)}</td><td data-l="${t('common.taken')}">${n(c.taken)}</td><td data-l="${t('common.notNow')}">${n(c.notnow)}</td><td data-l="${t('common.notTaken')}">${n(c.missed)}</td><td data-l="${t('doctor.notRecorded')}">${n(c.unrecorded)}</td><td data-l="${t('doctor.takenNeeded')}" class="${c.asneeded || only ? '' : 'zero'}">${c.asneeded || only ? c.asneeded : '—'}</td></tr>`; })}
      </tbody></table>` : html`<p>${t('doctor.noRecords')}</p>`}</section>
    ${d.notes.length ? html`<section><h3>${t('doctor.notNowNotTakenReasons')}</h3><ul class="plain">${d.notes.map(({ r, i }) => html`<li>${fmtDate(r.date, { year: false })} · ${BAND[r.slot].label} · ${bdi(model.medName(i.med))} — ${r.status === 'notnow' ? t('common.notNow') : t('common.notTaken')}${r.reason ? ` (${REASONS[r.reason]}${r.reasonText ? ': ' + iso(r.reasonText) : ''})` : ''}${i.status === 'taken' ? t('doctor.takenLater') : ''}</li>`)}</ul></section>` : ''}
    ${d.asn.length ? html`<section><h3>${t('doctor.neededMedicine')}</h3><ul class="plain">${d.asn.map(({ r, i }) => html`<li>${fmtStamp(r.atDate, r.atTime)} · ${bdi(model.medName(i.med))} ${doseText(r)}</li>`)}</ul></section>` : ''}
    ${d.readings.length ? html`<section><h3>${t('doctor.numbersWrittenFamily')}</h3><ul class="plain">${d.readings.map((r) => html`<li>${fmtStamp(r.date, r.time)} · ${readingText(r)}</li>`)}</ul><p class="hint">${SAFETY.readings}</p></section>` : ''}
    ${d.symptoms.length ? html`<section><h3>${t('common.healthNotes')}</h3><ul class="plain">${d.symptoms.map((r) => html`<li>${fmtStamp(r.date, r.time)} · ${r.text}</li>`)}</ul></section>` : ''}
    ${d.over.length ? html`<section><h3>${t('common.medicinesWhoseWrittenCourseOver')}</h3><ul class="plain">${d.over.map((m) => html`<li>${t('doctor.to', { name: bdi(model.medName(m)), slotsOf: slotsOf(m), date: fmtDate(m.schedule.start), date2: fmtDate(model.endDate(m.schedule)) })}</li>`)}</ul></section>` : ''}
    ${d.stopped.length ? html`<section><h3>${t('doctor.medicinesStopped')}</h3><ul class="plain">${d.stopped.map((m) => html`<li>${t('doctor.stoppedSince', { name: bdi(model.medName(m)), date: fmtDate(m.stopDate), x: m.stopNote ? ` (${model.noteText(m.stopNote)})` : '' })}</li>`)}</ul></section>` : ''}
    ${d.changed.length || d.rx.length ? html`<section><h3>${t('doctor.changes')}</h3><ul class="plain">
      ${d.rx.map((r) => html`<li>${t('doctor.prescription', { date: fmtDate(r.date), x: r.doctorName ? ` (${iso(r.doctorName)})` : '', x2: (r.decisions || []).map((x) => `${iso(x.name)} ${DECISION[x.decision]?.label || ''}`).join(t('common.comma') + ' ') })}</li>`)}
      ${d.changed.map((m) => html`<li>${t('doctor.changed2', { name: bdi(model.medName(m)), date: fmtDate(m.validFrom) })}</li>`)}</ul></section>` : ''}
    <section class="keep"><h3>${t('doctor.questionsDoctor')}</h3><ol class="questions">${DOCTOR_QUESTIONS.map((q) => html`<li>${q}<span class="answer-line" aria-hidden="true"></span></li>`)}</ol></section>
  </div>`;
}

export async function report({ params, query }) {
  const patient = await model.getPatient(params.pid);
  if (!patient) return { redirect: homeOf() };
  const days = [7, 14, 30].includes(+query.get('days')) ? +query.get('days') : 30;
  const d = await reportData(patient, days);
  const body = reportHtml(patient, d);
  return {
    title: t('common.reportDoctor'),
    help: 'report',
    nav: 'more',
    back: canEdit() ? '#/more' : homeOf(),
    html: html`<section class="page">
      <h1>${t('common.reportDoctor')}</h1>
      <nav class="row wrap" aria-label="${t('common.howManyDays')}">${[7, 14, 30].map((n) => html`<a class="chip ${n === days ? 'on' : ''}" href="#/report/${patient.id}?days=${n}" ${n === days ? raw('aria-current="true"') : ''}>${t('doctor.day', { n })}</a>`)}</nav>
      <div class="row wrap"><button type="button" class="btn btn-primary" data-act="print">${icon('print')}<span>${t('common.print')}</span></button>
        ${canEdit() && !patient.nextAppointment ? html`<a class="btn btn-secondary" href="#/patient-info/${patient.id}">${icon('calendar')}<span>${t('doctor.writeDateNextVisit')}</span></a>` : ''}</div>
      <article class="card">${body}</article>
      ${safety(SAFETY.notDoctor)}
    </section>`,
    mount(root) {
      return on(root, 'click', '[data-act="print"]', () => printHtml(`<div class="print-doc" dir="${DIR}" lang="${LANG_TAG}">${String(body)}</div>`, t('doctor.reportDoctor', { name: patient.name })));
    },
  };
}

/** Message when a date or time is missing or still to come, otherwise ''. */
function whenProblem(date, time) {
  if (!isDate(date) || !isTime(time)) return t('doctor.writeDateTime');
  return `${date} ${time}` > `${today()} ${hm()}` ? t('doctor.futureTimeCannotRecordedCheck') : '';
}

// ---------------- readings (no labels, typo check only) ----------------
const RANGE = { sys: [50, 260], dia: [30, 160], pulse: [30, 220], value: [20, 700] };
export async function readings({ params }) {
  const patient = await model.getPatient(params.pid);
  if (!patient) return { redirect: homeOf() };
  const list = await model.listOf('readings', patient.id);
  const edit = canEdit();
  return {
    title: t('doctor.bloodPressureSugar'),
    help: 'readings',
    nav: 'more',
    back: edit ? '#/more' : homeOf(),
    html: html`<section class="page">
      <h1>${t('doctor.bloodPressureSugar2', { name: bdi(patient.name) })}</h1>
      ${safety(SAFETY.readings)}
      ${edit ? html`<form id="rd" class="card stack" novalidate>
        <fieldset class="seg" role="radiogroup"><legend class="sr-only">${t('doctor.whatWrite')}</legend>
          <label class="seg-opt"><input type="radio" name="kind" value="bp" checked><span>${icon('heart')}${t('doctor.bloodPressure2')}</span></label>
          <label class="seg-opt"><input type="radio" name="kind" value="sugar"><span>${icon('drop')}${t('doctor.sugarDiabetes')}</span></label></fieldset>
        <div class="row wrap" data-kind="bp">
          <label class="field narrow"><span class="field-label">${t('doctor.upperNumber')}</span><input name="sys" inputmode="numeric" dir="ltr" maxlength="3"></label>
          <label class="field narrow"><span class="field-label">${t('doctor.lowerNumber')}</span><input name="dia" inputmode="numeric" dir="ltr" maxlength="3"></label>
          <label class="field narrow"><span class="field-label">${t('doctor.pulseOptional')}</span><input name="pulse" inputmode="numeric" dir="ltr" maxlength="3"></label></div>
        <div class="row wrap" data-kind="sugar" hidden>
          <label class="field narrow"><span class="field-label">${t('doctor.sugarMgDl2')}</span><input name="value" inputmode="numeric" dir="ltr" maxlength="3"></label>
          <label class="field"><span class="field-label">${t('doctor.when')}</span><select name="context"><option value="">—</option><option value="ناشتے سے پہلے">${t('doctor.beforeBreakfast')}</option><option value="کھانے کے بعد">${t('sign.afterFood')}</option><option value="کسی بھی وقت">${t('doctor.anyTime')}</option></select></label></div>
        <div class="row wrap"><label class="field narrow"><span class="field-label">${t('doctor.date')}</span><input type="date" name="date" value="${today()}" max="${today()}"></label>
          <label class="field narrow"><span class="field-label">${t('common.time')}</span><input type="time" name="time" value="${hm()}"></label></div>
        <p class="err" role="alert" hidden></p>
        <button type="submit" class="btn btn-primary">${icon('plus')}<span>${t('common.save')}</span></button>
      </form>` : ''}
      ${list.length ? html`<ul class="list">${list.map((r) => html`<li class="list-row"><span class="lc-main"><strong>${readingText(r)}</strong><span class="lc-sub">${fmtWhen(r.date, r.time)}${r.by ? ` · ${iso(personName(r.by))}` : ''}</span></span>
        ${edit ? html`<button type="button" class="icon-btn" data-del="${r.id}" aria-label="${t('common.delete')}">${icon('trash')}</button>` : ''}</li>`)}</ul>` : empty(t('doctor.noNumbersWrittenYet'))}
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
          for (const k of need) { const v = num(k); if (!(v > 0)) { err.textContent = t('doctor.writeNumber'); err.hidden = false; form.elements.namedItem(k).focus(); return; } rec[k] = v; }
          if (kind === 'bp' && F('pulse')) { const v = num('pulse'); if (!(v > 0)) { err.textContent = t('doctor.writePulseNumberCorrectly'); err.hidden = false; return; } rec.pulse = v; }
          if (kind === 'sugar') rec.context = F('context');
          const whenBad = whenProblem(rec.date, rec.time);
          if (whenBad) { err.textContent = whenBad; err.hidden = false; return; }
          for (const k of ['sys', 'dia', 'pulse', 'value']) if (rec[k] != null && (rec[k] < RANGE[k][0] || rec[k] > RANGE[k][1])) odd.push(k);
          if (kind === 'bp' && rec.sys <= rec.dia) odd.push('order');
          if (odd.length && !(await confirmSheet({ title: t('doctor.checkNumberAgain'), text: t('doctor.writtenNumberExactlyRight', { readingText: readingText(rec) }), ok: t('doctor.yesRight'), cancel: t('common.noICorrect') }))) return;
          await model.addRecord('readings', rec);
          await keep.clear();
          toast(t('common.saved'), { kind: 'ok' });
          rerender();
        });
      }
      const off = on(root, 'click', '[data-del]', async (e, el) => {
        if (!(await confirmSheet({ title: t('doctor.deleteNumber'), ok: t('common.yesDelete'), danger: true }))) return;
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
    title: t('common.healthNotes'),
    help: 'symptoms',
    nav: 'more',
    back: edit ? '#/more' : homeOf(),
    html: html`<section class="page">
      <h1>${t('doctor.healthNotes', { name: bdi(patient.name) })}</h1>
      ${safety(SAFETY.symptoms + ' ' + SAFETY.emergency)}
      ${edit ? html`<form id="sy" class="card stack" novalidate>
        <label class="field"><span class="field-label">${t('doctor.whatFeltOwnWords')}</span><textarea name="text" rows="3" dir="auto" maxlength="500"></textarea></label>
        <div class="row wrap"><label class="field narrow"><span class="field-label">${t('doctor.date')}</span><input type="date" name="date" value="${today()}" max="${today()}"></label>
          <label class="field narrow"><span class="field-label">${t('common.time')}</span><input type="time" name="time" value="${hm()}"></label></div>
        <p class="err" role="alert" hidden></p>
        <button type="submit" class="btn btn-primary">${icon('plus')}<span>${t('common.saveNote')}</span></button>
      </form>` : ''}
      ${list.length ? html`<ul class="list">${list.map((r) => html`<li class="list-row"><span class="lc-main"><span>${r.text}</span><span class="lc-sub">${fmtWhen(r.date, r.time)}${r.by ? ` · ${iso(personName(r.by))}` : ''}</span></span>
        ${edit ? html`<button type="button" class="icon-btn" data-del="${r.id}" aria-label="${t('common.delete')}">${icon('trash')}</button>` : ''}</li>`)}</ul>` : empty(t('doctor.noNotesYet'))}
    </section>`,
    mount(root) {
      const form = root.querySelector('#sy');
      const keep = form && keepForm(form, `sy:${patient.id}`);
      form?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const F = (n) => form.elements.namedItem(n).value.trim();
        const er = form.querySelector('.err');
        const problem = F('text') ? whenProblem(F('date'), F('time')) : t('doctor.firstWriteWhatFelt');
        er.textContent = problem;
        er.hidden = !problem;
        if (problem) { form.elements.namedItem(F('text') ? 'date' : 'text').focus(); return; }
        await model.addRecord('symptoms', { patientId: patient.id, text: F('text'), date: F('date'), time: F('time') });
        await keep.clear();
        toast(t('common.noteSaved'), { kind: 'ok' });
        rerender();
      });
      const off = on(root, 'click', '[data-del]', async (e, el) => {
        if (!(await confirmSheet({ title: t('doctor.deleteNote'), ok: t('common.yesDelete'), danger: true }))) return;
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
    title: t('common.weeklyChart'),
    help: 'weekly',
    nav: 'more',
    back: canEdit() ? '#/more' : homeOf(),
    html: html`<section class="page">
      <h1>${t('doctor.weeklyChart', { name: bdi(patient.name) })}</h1>
      <div class="row wrap">
        <a class="chip ${blank ? '' : 'on'}" href="${link('', false)}" ${blank ? '' : raw('aria-current="true"')}>${t('doctor.recordPastDays')}</a>
        <a class="chip ${blank ? 'on' : ''}" href="${link('', true)}" ${blank ? raw('aria-current="true"') : ''}>${t('doctor.chartTickHand')}</a>
      </div>
      <nav class="day-nav" aria-label="${t('doctor.changeWeek')}">
        ${canPrev ? html`<a class="btn btn-ghost btn-sm" href="${link(blank && prev < cd ? '' : prev)}">${icon('back')}<span>${t('doctor.previousWeek')}</span></a>` : html`<span></span>`}
        <strong>${fmtDate(from, { year: false })} — ${fmtDate(end, { year: false })}</strong>
        ${canNext ? html`<a class="btn btn-ghost btn-sm" href="${link(!blank && addDays(next, 6) >= cd ? '' : next)}"><span>${t('doctor.nextWeek')}</span>${icon('next')}</a>` : html`<span></span>`}
      </nav>
      ${blank ? changeNote(meds, { links: canEdit() }) : ''}
      <div class="img-box"></div>
      ${imgButtons()}
      ${note(blank ? t('doctor.printPutWallTickBox') : t('doctor.chartShowsOnlyFamilysRecords'))}
    </section>`,
    mount(root) {
      return imageTools(root, async () => Promise.all((await drawWeekly({ patient, days, blank })).map(toBlob)), {
        title: t('doctor.weeklyChart', { name: patient.name }), file: `weekly-${from}.png`, zoom: true, wide: true,
        shareText: t('doctor.picturePatientsNameMedicineNames'),
        alt: t('doctor.to2', { x: blank ? t('doctor.chartTickHand') : t('common.weeklyChart'), date: fmtDate(from), date2: fmtDate(end) }),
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
  const build = (withName) => [t('doctor.dawaiCard', { x: withName ? iso(patient.name) + ' — ' : '', date: fmtDate(careDay()) }), '', medsText(meds, { withNames: true }) || t('common.noConfirmedMedicine'), '', SAFETY.cardMadeBy].join('\n');
  return {
    title: t('doctor.list'),
    help: 'summary',
    nav: 'more',
    back: '#/more',
    html: html`<section class="page">
      <h1>${t('common.listRelatives')}</h1>
      ${changeNote(meds, { links: true })}
      ${meds.length ? '' : noMeds(patient)}
      <div class="stack" ${meds.length ? '' : raw('hidden')}>
      <label class="check"><input type="checkbox" id="sum-name"><span>${t('doctor.alsoWritePatientsName')}</span></label>
      <pre class="summary-box" id="sum-text">${build(false)}</pre>
      <div class="row wrap">
        <button type="button" class="btn btn-primary" data-act="wa">${icon('chat')}<span>${t('common.whatsapp')}</span></button>
        <button type="button" class="btn btn-secondary" data-act="copy">${icon('copy')}<span>${t('common.copy')}</span></button>
        <button type="button" class="btn btn-secondary" data-act="print">${icon('print')}<span>${t('common.print')}</span></button>
      </div>
      ${note(t('doctor.readBeforeSendingAppSends'))}
      </div>
    </section>`,
    mount(root) {
      const cb = root.querySelector('#sum-name');
      const pre = root.querySelector('#sum-text');
      cb.addEventListener('change', () => { pre.textContent = build(cb.checked); });
      return on(root, 'click', '[data-act]', async (e, el) => {
        const text = build(cb.checked);
        if (el.dataset.act === 'copy') toast((await copyText(text)) ? t('common.copied') : t('common.couldNotCopy'));
        if (el.dataset.act === 'print') printHtml(`<div class="print-doc" dir="${DIR}" lang="${LANG_TAG}"><pre>${esc(text)}</pre></div>`, t('common.listMedicines'));
        if (el.dataset.act === 'wa') {
          if (!(await confirmSheet({ title: t('doctor.openWhatsapp'), text: t('doctor.listOpenWhatsappChooseYourself'), ok: t('common.open'), okIcon: 'chat' }))) return;
          openExternal(`https://wa.me/?text=${encodeURIComponent(text)}`);
        }
      });
    },
  };
}

