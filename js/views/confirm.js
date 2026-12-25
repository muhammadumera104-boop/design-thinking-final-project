// Per-medicine confirmation. A medicine reaches the card only after "ٹھیک ہے".
import { t, iso, DIR } from '../i18n.js';
import { html, TYPE, FOOD, doseText, LANGS, fmtAmount, unitWord, medCount, bdi, chosenText } from '../util.js';
import { icon } from '../icons.js';
import { BANDS, ASNEEDED, fmtDate, fmtMonth, WEEKDAYS, fmtClock, bandTime } from '../time.js';
import * as model from '../model.js';
import { confirmSheet, toast, note, safety, on } from '../ui.js';
import { firstGap } from '../medcheck.js';
import { errorText } from '../strings.js';
import { playBlobId, stopAll } from '../audio.js';
import { startReminders } from '../reminders.js';
import { startPatientMode } from './actions.js';
import { labelPill, showRxPhoto } from './parts.js';

const ARROW = DIR === 'rtl' ? '←' : '→'; // before → now, in reading direction

function slotsHtml(v) {
  const s = v.schedule;
  if (s.mode === 'asneeded') {
    return html`<div class="cf-slot" style="--band:${ASNEEDED.color};--band-ink:${ASNEEDED.ink}">${icon('asneeded')}<span class="cf-band">${ASNEEDED.label}</span><strong class="cf-dose">${doseText(s.asneeded)}</strong>
      ${s.asneeded.when ? html`<span class="cf-when">${t('common.when', { when: s.asneeded.when })}</span>` : ''}</div>`;
  }
  return BANDS.filter((b) => s.slots[b.key].on).map((b) => html`<div class="cf-slot" style="--band:${b.color};--band-ink:${b.ink}">
    ${icon(b.icon)}<span class="cf-band">${bandTime(b.label, s.slots[b.key].time)}</span><strong class="cf-dose">${doseText(s.slots[b.key])}</strong></div>`);
}
function durationText(s) {
  const parts = [t('common.starts', { date: fmtDate(s.start) })];
  if (s.durKind === 'days') parts.push(t('confirm.dayLastDay', { days: s.days, date: fmtDate(model.endDate(s)) }));
  else if (s.durKind === 'end') parts.push(t('common.lastDay', { date: fmtDate(s.end) }));
  else parts.push(t('common.ongoingLongDoctorSays'));
  if (s.mode === 'scheduled') parts.push(s.freq === 'weekdays' ? t('confirm.only', { x: s.weekdays.slice().sort().map((d) => WEEKDAYS[d]).join(t('common.comma') + ' ') }) : t('common.everyDay'));
  return parts.join(' · ');
}
async function photosHtml(v) {
  const out = [];
  for (const k of ['box', 'blister', 'pill']) {
    const id = v.photos?.[k];
    if (id) out.push(html`<img class="cf-photo" src="${await model.blobUrl(id)}" alt="${t('common.photoMedicine')}">`);
  }
  return out.length ? html`<div class="cf-photos">${out}</div>` : html`<div class="cf-photos"><span class="med-photo med-photo-icon big" aria-hidden="true">${icon(TYPE[v.type]?.icon || 'tablet')}</span></div>`;
}
function diffList(m) {
  const a = m, b = { ...m, ...m.pending };
  const out = [];
  if (m.status === 'stopped') out.push(t('confirm.stoppedMedicineComesBackCard'));
  if (a.name !== b.name) out.push(t('confirm.name', { name: model.medName(a), name2: model.medName(b) }));
  if (a.type !== b.type) out.push(t('confirm.type', { x: TYPE[a.type]?.label, x2: TYPE[b.type]?.label }));
  if (a.food !== b.food) out.push(t('confirm.food', { x: FOOD[a.food]?.label, x2: FOOD[b.food]?.label }));
  const sa = a.schedule, sb = b.schedule;
  if (sa.mode !== sb.mode) out.push(t('confirm.fixedTimeNeededChanged'));
  for (const bd of BANDS) {
    const x = sa.slots[bd.key], y = sb.slots[bd.key];
    const tx = x.on ? doseText(x) + (x.time ? ` ${fmtClock(x.time)}` : '') : t('confirm.none');
    const ty = y.on ? doseText(y) + (y.time ? ` ${fmtClock(y.time)}` : '') : t('confirm.none');
    if (sb.mode === 'scheduled' && tx !== ty) out.push(`${bd.label}: ${tx} ${ARROW} ${ty}`);
  }
  if (sb.mode === 'asneeded' && doseText(sa.asneeded) !== doseText(sb.asneeded)) out.push(t('confirm.needed', { dose: doseText(sa.asneeded) || t('confirm.none'), dose2: doseText(sb.asneeded) }));
  if (sb.mode === 'asneeded' && (sa.asneeded.when || '') !== (sb.asneeded.when || '')) out.push(t('confirm.when', { x: sa.asneeded.when || t('confirm.notWritten'), x2: sb.asneeded.when || t('confirm.notWritten') }));
  if (durationText(sa) !== durationText(sb)) out.push(t('confirm.course', { durationText: durationText(sb) }));
  if (JSON.stringify(a.photos) !== JSON.stringify(b.photos)) out.push(t('confirm.photoChanged'));
  if ((a.audio?.blobId || '') !== (b.audio?.blobId || '')) out.push(t('confirm.voiceChanged'));
  const da = a.details || {}, db = b.details || {};
  const said = { purpose: [t('common.what'), (d) => chosenText(d.purpose, d.purposeOther)], doctorName: [t('common.doctor'), (d) => iso(d.doctorName)], prescriptionDate: [t('common.prescriptionDate'), (d) => (d.prescriptionDate ? fmtDate(d.prescriptionDate) : '')], storage: [t('common.howStore'), (d) => chosenText(d.storage, d.storageOther)], instructions: [t('common.instruction'), (d) => d.instructions], warnings: [t('common.precautions'), (d) => d.warnings] };
  for (const [label, get] of Object.values(said)) if ((get(da) || '') !== (get(db) || '')) out.push(`${label}: ${get(da) || t('confirm.none')} ${ARROW} ${get(db) || t('confirm.none')}`);
  if ((da.prescriptionPhotoId || '') !== (db.prescriptionPhotoId || '')) out.push(t('confirm.prescriptionPhotoChanged'));
  return out;
}

/** "Cancel this change" and "remove this medicine", shared by both versions of the screen. */
async function removeStep(act, m, v) {
  if (act === 'discard') {
    if (!(await confirmSheet({ title: t('confirm.cancelChange'), text: m.status === 'stopped' ? t('confirm.medicineStayStopped') : t('confirm.oldInstructionStayCard'), ok: t('confirm.yesCancel'), danger: true }))) return;
    await model.discardPending(m.id);
    dispatchEvent(new HashChangeEvent('hashchange'));
  }
  if (act === 'delete') {
    if (!(await confirmSheet({ title: t('common.removeMedicine2'), text: t('confirm.notAddedCard', { name: model.medName(v) }), ok: t('common.yesRemove'), danger: true }))) return;
    await model.deleteDraftMed(m.id);
    dispatchEvent(new HashChangeEvent('hashchange'));
  }
}

export default async function confirm({ params, query }) {
  const patient = await model.getPatient(params.pid);
  if (!patient) return { redirect: '#/cards' };
  const meds = await model.medsOf(patient.id, { all: true });
  const gapOf = (m) => firstGap({ ...m, ...(m.pending || {}) });
  // Finished medicines first: an unfinished one must not hold up the rest.
  const queue = meds.filter((m) => m.status === 'draft' || m.pending).sort((a, b) => !!gapOf(a) - !!gapOf(b));
  const back = `#/card/${patient.id}`;

  if (!queue.length) {
    const done = query.get('done') === '1';
    return {
      title: done ? t('confirm.cardReady') : t('common.confirm2'),
      help: 'confirm',
      nav: 'create',
      back,
      html: html`<section class="page confirm-done">
        <div class="success" role="status" data-pm="2">${icon('tick-circle', { cls: 'success-ic' })}<h1>${done ? t('confirm.cardReady') : t('confirm.allMedicinesConfirmed')}</h1>
          <p class="lead">${t('confirm.dawaiCardNowReadyUse', { name: bdi(patient.name) })}</p></div>
        <div class="stack">
          <a class="btn btn-primary btn-lg btn-wide" href="#/card/${patient.id}">${icon('cards')}<span>${t('common.seeCard')}</span></a>
          <button type="button" class="btn btn-secondary btn-lg btn-wide" data-act="give">${icon('hand')}<span>${t('common.givePatient')}</span></button>
          <a class="btn btn-ghost btn-wide" href="#/create/2?pid=${patient.id}">${icon('plus')}<span>${t('common.anotherMedicine')}</span></a>
        </div>
      </section>`,
      mount: (root) => on(root, 'click', '[data-act="give"]', () => startPatientMode(patient)),
    };
  }

  const m = queue[0];
  const isEdit = !!m.pending && m.status !== 'draft';
  const v = isEdit ? { ...m, ...m.pending } : m;
  const diffs = isEdit ? diffList(m) : [];
  const total = queue.length;
  const gap = gapOf(m);
  if (gap) {
    return {
      title: t('confirm.unfinishedMedicine'),
      help: 'confirm',
      nav: 'create',
      back,
      html: html`<section class="page confirm">
        <p class="step-count">${t('confirm.waitingConfirmation', { medCount: medCount(total) })}</p>
        <h1>${t('confirm.medicineStillUnfinished')}</h1>
        <article class="card cf-card" data-pm="7">
          ${await photosHtml(v)}
          <h2 class="cf-name">${bdi(model.medName(v))}</h2>
        </article>
        ${note(t('confirm.untilCompleteNotAppearCard', { x: m.status === 'active' ? t('confirm.oldInstructionStays') : '', message: gap.message }), 'warn')}
        <a class="btn btn-primary btn-xl btn-wide" href="#/create/${gap.step}?med=${m.id}&to=${gap.step}">${icon('edit')}<span>${t('confirm.complete')}</span></a>
        <div class="row center">
          ${isEdit ? html`<button type="button" class="btn btn-ghost danger" data-act="discard">${icon('undo')}<span>${t('confirm.cancelChange2')}</span></button>`
            : html`<button type="button" class="btn btn-ghost danger" data-act="delete">${icon('trash')}<span>${t('common.removeMedicine')}</span></button>`}
        </div>
      </section>`,
      mount: (root) => on(root, 'click', '[data-act]', (e, el) => removeStep(el.dataset.act, m, v)),
    };
  }
  const d = v.details || {};
  const pack = !isEdit && d.firstPackage;
  const rxUrl = d.prescriptionPhotoId ? await model.blobUrl(d.prescriptionPhotoId) : '';
  return {
    title: t('common.confirm'),
    help: 'confirm',
    nav: 'create',
    back,
    html: html`<section class="page confirm">
      <p class="step-count">${t('confirm.waitingConfirmation', { medCount: medCount(total) })}</p>
      <h1>${t('confirm.exactlyDoctorsPrescription')}</h1>
      ${safety(t('confirm.holdPrescriptionHandCompareEverything'))}
      ${rxUrl ? html`<button type="button" class="btn btn-secondary btn-wide" data-act="rx">${icon('rx')}<span>${t('common.seePhotoPrescription')}</span></button>` : ''}
      ${model.courseOver(v) ? note(t('common.writtenLastDayPassedMedicine'), 'warn') : ''}
      <article class="card cf-card" data-pm="7,1">
        ${await photosHtml(v)}
        <h2 class="cf-name">${bdi(model.medName(v))}${model.instructionChanged(m) ? labelPill('changed') : ''}</h2>
        <p class="cf-type">${icon(TYPE[v.type]?.icon || 'tablet')}<span>${TYPE[v.type]?.label || ''}</span></p>
        <div class="cf-slots">${slotsHtml(v)}</div>
        <p class="cf-food">${icon(FOOD[v.food]?.icon || 'food-none')}<span>${FOOD[v.food]?.label || ''}</span></p>
        <p class="cf-dur">${icon('calendar')}<span>${durationText(v.schedule)}</span></p>
        ${v.audio?.blobId ? html`<button type="button" class="btn btn-secondary" data-act="play">${icon('speaker')}<span>${t('confirm.listenRecordedVoice', { x: LANGS[v.audio.lang] || '' })}</span></button>` : html`<p class="hint">${icon('mic')} ${t('confirm.noVoiceRecorded')}</p>`}
        ${d.purpose || d.doctorName || d.prescriptionDate || d.storage || d.instructions || d.warnings || pack ? html`<dl class="kv">
          ${d.purpose ? html`<dt>${t('common.what')}</dt><dd>${chosenText(d.purpose, d.purposeOther)}</dd>` : ''}
          ${d.doctorName ? html`<dt>${t('common.doctor')}</dt><dd>${d.doctorName}</dd>` : ''}
          ${d.prescriptionDate ? html`<dt>${t('common.prescriptionDate')}</dt><dd>${fmtDate(d.prescriptionDate)}</dd>` : ''}
          ${d.storage ? html`<dt>${t('common.howStore')}</dt><dd>${chosenText(d.storage, d.storageOther)}</dd>` : ''}
          ${d.instructions ? html`<dt>${t('common.instruction')}</dt><dd>${d.instructions}</dd>` : ''}
          ${d.warnings ? html`<dt>${t('common.precautions')}</dt><dd>${d.warnings}</dd>` : ''}
          ${pack?.qty ? html`<dt>${t('common.box')}</dt><dd>${fmtAmount(pack.qty)} ${unitWord(model.PKG_UNIT[v.type] || 'piece', pack.qty)}</dd>` : ''}
          ${pack?.expiry ? html`<dt>${t('common.expiry')}</dt><dd>${fmtMonth(pack.expiry)}</dd>` : ''}
          ${pack?.batch ? html`<dt>${t('common.batch2')}</dt><dd>${bdi(pack.batch)}</dd>` : ''}</dl>` : ''}
      </article>
      ${isEdit ? html`<div class="card warn-card"><h2>${icon('history')}<span>${t('confirm.whatChangedBeforeNow')}</span></h2>
        ${diffs.length ? html`<ul class="plain">${diffs.map((x) => html`<li>${x}</li>`)}</ul>` : html`<p>${t('confirm.noDifference')}</p>`}</div>` : ''}
      <div class="confirm-actions" data-pm="3,7">
        <button type="button" class="btn btn-primary btn-xl" data-act="ok">${icon('tick')}<span>${t('common.ok')}</span></button>
        <a class="btn btn-secondary btn-xl" href="#/create/review?med=${m.id}">${icon('edit')}<span>${t('common.change')}</span></a>
      </div>
      <div class="row center">
        ${isEdit ? html`<button type="button" class="btn btn-ghost danger" data-act="discard">${icon('undo')}<span>${t('confirm.cancelChange2')}</span></button>`
          : html`<button type="button" class="btn btn-ghost danger" data-act="delete">${icon('trash')}<span>${t('common.removeMedicine')}</span></button>`}
      </div>
    </section>`,
    mount(root) {
      return on(root, 'click', '[data-act]', async (e, el) => {
        const act = el.dataset.act;
        try {
          if (act === 'rx') showRxPhoto(rxUrl);
          if (act === 'play') { stopAll(); await playBlobId(v.audio.blobId); }
          if (act === 'ok') {
            el.disabled = true;
            await model.confirmMed(m.id);
            const pkg = m.status === 'draft' ? m.details?.firstPackage : null;
            if (pkg) {
              await model.addPackage(m.id, { qty: pkg.qty, unit: model.PKG_UNIT[m.type] || 'piece', expiry: pkg.expiry, batch: pkg.batch });
              const fresh = await model.getMed(m.id);
              fresh.details.firstPackage = null;
              await model.saveMed(fresh);
            }
            model.persistStorage();
            startReminders();
            toast(t('confirm.confirmed', { name: model.medName(v) }), { kind: 'ok' });
            if (total === 1) location.hash = `#/confirm/${patient.id}?done=1`;
            else dispatchEvent(new HashChangeEvent('hashchange'));
          }
          await removeStep(act, m, v);
        } catch (er) { el.disabled = false; toast(errorText(er), { kind: 'error' }); }
      });
    },
  };
}

