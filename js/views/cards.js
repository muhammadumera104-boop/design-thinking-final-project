import { t, iso } from '../i18n.js';
import { html, raw, TYPE, FOOD, doseText, LANGS, unitWord, fmtAmount, medCount, bdi, chosenText } from '../util.js';
import { icon } from '../icons.js';
import { BANDS, BAND, ASNEEDED, careDay, fmtDate, expiryInfo, bandTime } from '../time.js';
import * as model from '../model.js';
import { SAFETY, DOCTOR_QUESTIONS, errorText } from '../strings.js';
import { canEdit, setActivePatient, role } from '../state.js';
import { confirmSheet, formSheet, toast, note, safety, on, empty, rerender, isDeleteWord } from '../ui.js';
import { stopAll, speakItems } from '../audio.js';
import { cardHtml, cardStatus, progress, labelPill, recordText, medPhoto, photoUrlOf, faceOf, stockPhrase, changeNote, extrasNote, lastUse, lastUseText, showRxPhoto, noCards } from './parts.js';
import { startPatientMode, printCard, shareCard, listenCard } from './actions.js';
import { pickPhoto, compressImage } from '../media.js';
import { scheduleNote, daysNote } from '../carddata.js';
import { startReminders } from '../reminders.js';
import { keepForm } from '../keepform.js';

// ---------- list of cards ----------
export async function cardsList() {
  const patients = await model.listPatients();
  const rows = [];
  for (const p of patients) {
    const meds = await model.medsOf(p.id, { all: true });
    const items = model.classify(await model.dayPlan(p.id, careDay(), meds));
    rows.push({ p, face: await faceOf(p), active: meds.filter((m) => m.status === 'active' && !model.courseOver(m)).length, waiting: meds.filter((m) => m.status === 'draft' || m.pending || model.changeState(m)).length, prog: progress(items) });
  }
  return {
    title: t('common.myCards'),
    help: 'cards',
    nav: 'cards',
    html: html`<section class="page">
      <h1>${t('common.myCards')}</h1>
      ${rows.length ? html`<ul class="list cards-list">${rows.map(({ p, face, active, waiting, prog }) => html`<li>
        <a class="list-card" href="#/card/${p.id}" data-pm="3">
          ${face || html`<span class="lc-ic">${icon('user')}</span>`}
          <span class="lc-main"><strong>${bdi(p.name)}${p.relation && !p.isDemo ? ` (${iso(p.relation)})` : ''}${p.isDemo ? html`<span class="pill pill-demo">${t('common.sample')}</span>` : ''}</strong>
            <span class="lc-sub">${t('cards.todayTaken', { medCount: medCount(active), total: prog.total, done: prog.done, x: waiting ? html` · <span class="warn-text">${t('cards.waitingInstructionConfirmation', { waiting: medCount(waiting, true) })}</span>` : '' })}</span></span>
          <span class="chev" aria-hidden="true">${icon('next')}</span>
        </a></li>`)}</ul>
        <a class="btn btn-secondary btn-wide" href="#/create/1?new=1">${icon('plus')}<span>${t('cards.cardNewPatient')}</span></a>` : noCards()}
    </section>`,
  };
}

// ---------- one patient's card ----------
export async function cardView({ params }) {
  const patient = await model.getPatient(params.pid);
  if (!patient) return { redirect: '#/cards' };
  await setActivePatient(patient.id);
  const meds = await model.medsOf(patient.id, { all: true });
  const active = meds.filter((m) => m.status === 'active');
  const waiting = model.waitingMeds(meds);
  const now = active.filter((m) => !model.courseOver(m)), over = active.filter((m) => model.courseOver(m));
  const overPhotos = {};
  for (const m of over) overPhotos[m.id] = await photoUrlOf(m);
  const warnings = [];
  for (const m of active) {
    const si = await model.stockInfo(m);
    if (si.tracked && (si.low || si.out)) warnings.push(html`<li>${icon('box')} ${bdi(model.medName(m))}: ${stockPhrase(si)}</li>`);
    for (const p of m.packages || []) {
      const e = expiryInfo(p.expiry);
      if (e?.expired) warnings.push(html`<li class="danger-text">${icon('warning')} ${bdi(model.medName(m))}: ${SAFETY.expired}</li>`);
    }
  }
  const body = await cardHtml(now, { links: true, ramadan: !!patient.ramadan?.on, status: await cardStatus(patient.id, meds) });
  return {
    title: t('cards.card', { name: patient.name }),
    help: 'card',
    nav: 'cards',
    back: '#/cards',
    html: html`<section class="page card-page">
      <div class="page-head">
        <h1 class="who">${await faceOf(patient)}${bdi(patient.name)}${patient.isDemo ? html`<span class="pill pill-demo">${t('common.sample')}</span>` : ''}</h1>
        <p class="sub">${medCount(now.length)} · ${fmtDate(careDay(), { weekday: true })}</p>
      </div>
      ${waiting.length ? html`<a class="note warn link-note" href="#/confirm/${patient.id}">${icon('warning')}<span>${t('cards.press', { x: waiting.length === 1 ? t('cards.1MedicineWaitingConfirmationNot') : t('cards.waitingConfirmationTheyNotAppear', { medCount: medCount(waiting.length) }) })}</span></a>` : ''}
      ${changeNote(active, { links: true })}
      ${extrasNote(active)}
      ${warnings.length ? html`<ul class="note warn plain">${warnings}</ul>` : ''}
      <div class="action-bar" role="group" aria-label="${t('cards.cardActions')}" data-pm="1,3,4">
        <button type="button" class="act" data-act="listen" aria-pressed="false">${icon('speaker')}<span>${t('common.listen')}</span></button>
        <button type="button" class="act" data-act="print">${icon('print')}<span>${t('common.print')}</span></button>
        <button type="button" class="act" data-act="share">${icon('chat')}<span>${t('common.whatsapp')}</span></button>
        <button type="button" class="act act-main" data-act="give">${icon('hand')}<span>${t('common.givePatient')}</span></button>
      </div>
      ${body}
      ${over.length ? html`<section class="card" aria-labelledby="h-over" data-pm="6">
        <h2 id="h-over">${icon('calendar')}<span>${t('common.medicinesWhoseWrittenCourseOver')}</span></h2>
        <p>${t('cards.noLongerAppearCardPrints')}</p>
        <ul class="list">${over.map((m) => html`<li><a class="list-row" href="#/med/${m.id}">${medPhoto(m, overPhotos[m.id], 'lc-photo')}<span class="lc-main"><strong>${bdi(model.medName(m))}</strong><span class="lc-sub">${t('common.lastDay', { date: fmtDate(model.endDate(m.schedule)) })}</span></span><span class="chev" aria-hidden="true">${icon('next')}</span></a></li>`)}</ul>
      </section>` : ''}
      ${safety(SAFETY.cardMadeBy)}
      <div class="tile-grid">
        <a class="tile" href="#/today/${patient.id}">${icon('list')}<span>${t('common.todaysMedicines')}</span></a>
        <a class="tile" href="#/create/2?pid=${patient.id}">${icon('plus')}<span>${t('common.anotherMedicine')}</span></a>
        <a class="tile" href="#/rx-new/${patient.id}">${icon('rx')}<span>${t('common.newPrescription')}</span></a>
        <a class="tile" href="#/stock/${patient.id}">${icon('box')}<span>${t('common.stock')}</span></a>
        <a class="tile" href="#/patient-info/${patient.id}">${icon('user')}<span>${t('cards.patientInformation')}</span></a>
        <a class="tile" href="#/stopped/${patient.id}">${icon('history')}<span>${t('common.stoppedMedicines')}</span></a>
      </div>
    </section>`,
    mount(root) {
      return on(root, 'click', '[data-act]', (e, el) => {
        const a = el.dataset.act;
        if (a === 'listen') listenCard(root, now, el);
        if (a === 'print') printCard(patient, el);
        if (a === 'share') shareCard(patient, el);
        if (a === 'give') startPatientMode(patient);
      });
    },
  };
}

// ---------- medicine detail ----------
export async function medView({ params }) {
  const m = await model.getMed(params.id);
  if (!m) return { redirect: '#/cards' };
  const patient = await model.getPatient(m.patientId);
  const edit = canEdit();
  const photos = [];
  for (const k of ['box', 'blister', 'pill']) if (m.photos?.[k]) photos.push(await model.blobUrl(m.photos[k]));
  const si = await model.stockInfo(m);
  const recs = (await model.dosesOfMed(m.id)).slice(0, 12);
  const s = m.schedule;
  const d = m.details || {};
  const over = m.status === 'active' && model.courseOver(m), stopped = m.status === 'stopped';
  const status = over ? t('cards.courseFinished') : { draft: t('common.notConfirmedYet'), active: t('cards.card2'), stopped: t('cards.stopped', { date: fmtDate(m.stopDate) }) }[m.status];
  const last = s.mode === 'asneeded' ? await lastUse(m.id) : null;
  const rxUrl = d.prescriptionPhotoId ? await model.blobUrl(d.prescriptionPhotoId) : '';
  const r = role();
  const homeBack = edit ? null : r === 'doctor' ? '#/doctor' : '#/pharmacist';
  const canStock = ['helper', 'admin', 'pharmacist'].includes(r);
  const slotRows = s.mode === 'asneeded'
    ? [html`<tr><th scope="row">${icon('asneeded')} ${ASNEEDED.label}</th><td>${model.slotList(m).map(({ dose }) => `${doseText(dose)}${dose.when ? ` — ${iso(dose.when)}` : ''}`)}</td></tr>`]
    : BANDS.filter((b) => s.slots[b.key].on).map((b) => html`<tr style="--band:${b.color}"><th scope="row" class="band-cell">${icon(b.icon)} ${bandTime(b.label, s.slots[b.key].time)}</th><td>${doseText(s.slots[b.key])}</td></tr>`);
  return {
    title: model.medName(m),
    help: 'med',
    nav: 'cards',
    back: homeBack || (m.status === 'stopped' ? `#/stopped/${m.patientId}` : `#/card/${m.patientId}`),
    html: html`<section class="page med-page">
      <div class="page-head"><h1>${bdi(model.medName(m))}${over || stopped ? '' : labelPill(model.labelOf(m))}</h1>
        <p class="sub">${TYPE[m.type]?.label || ''} · ${status} · ${bdi(patient?.name || '')}</p></div>
      ${changeNote([m], { links: edit })}
      ${edit ? extrasNote([m]) : ''}
      ${edit && model.changeState(m) === 'due' ? html`<button type="button" class="btn btn-ghost" data-act="same">${icon('undo')}<span>${t('cards.instructionNotChangeChosenMistake')}</span></button>` : ''}
      ${stopped ? html`<div class="note warn">${icon('pause')}<span>${t('cards.accordingFamilysRecordMedicineStopped', { date: fmtDate(m.stopDate), x: m.stopNote ? html`<br>${t('cards.note', { noteText: model.noteText(m.stopNote) })}` : '' })}</span></div>` : ''}
      ${over ? note(t('cards.writtenCourseEndedMedicineNo', { date: fmtDate(model.endDate(s)) }), 'warn') : ''}
      ${photos.length ? html`<div class="cf-photos">${photos.map((u) => html`<img class="cf-photo" src="${u}" alt="${t('common.photoMedicine')}">`)}</div>` : ''}
      <table class="table slots-table"><caption>${stopped || over ? t('cards.oldInstruction') : t('common.whenHowMuch')}</caption><tbody>${slotRows}</tbody></table>
      <p class="cf-food">${icon(FOOD[m.food]?.icon || 'food-none')}<span>${FOOD[m.food]?.label || ''}</span></p>
      <p class="cf-dur">${icon('calendar')}<span>${[(stopped ? daysNote(m) : scheduleNote(m)) || (s.mode === 'asneeded' ? '' : t('common.everyDay')), t('cards.starts', { date: fmtDate(s.start) })].filter(Boolean).join(' · ')}${stopped ? ` ${t('cards.stopped2', { date: fmtDate(m.stopDate) })}` : ''}</span></p>
      ${s.mode === 'asneeded' ? html`<p class="cf-dur">${icon('history')}<span>${lastUseText(last)}</span></p>` : ''}
      <div class="row wrap">
        ${stopped || over ? '' : html`<button type="button" class="btn btn-secondary" data-act="listen" aria-pressed="false">${icon('speaker')}<span>${t('common.listen')}</span></button>`}
        ${edit && stopped ? html`<button type="button" class="btn btn-secondary" data-act="back">${icon('undo')}<span>${t('cards.stoppedMistakeBringBack')}</span></button>` : ''}
        ${edit && m.status !== 'stopped' ? html`<a class="btn btn-primary" href="#/create/review?med=${m.id}">${icon('edit')}<span>${t('common.change')}</span></a>` : ''}
        ${edit && m.status === 'draft' ? html`<a class="btn btn-primary" href="#/confirm/${m.patientId}">${icon('tick')}<span>${t('common.confirm')}</span></a>` : ''}
      </div>
      ${m.audio?.blobId ? html`<p class="hint">${icon('mic')} ${t('cards.familyVoiceSaved', { x: LANGS[m.audio.lang] || '' })}</p>` : stopped || over ? '' : html`<p class="hint">${icon('mic')} ${t('cards.noVoiceRecorded')} ${edit ? html`<a href="#/create/6?med=${m.id}&to=6" class="link">${t('cards.recordNow')}</a>` : ''}</p>`}
      ${d.purpose || d.doctorName || d.prescriptionDate || d.instructions || d.warnings || d.storage || rxUrl ? html`<section class="card"><h2>${icon('note')}<span>${t('cards.details')}</span></h2><dl class="kv">
        ${d.purpose ? html`<dt>${t('common.what')}</dt><dd>${chosenText(d.purpose, d.purposeOther)}</dd>` : ''}
        ${d.doctorName ? html`<dt>${t('common.doctor')}</dt><dd>${d.doctorName}</dd>` : ''}
        ${d.prescriptionDate ? html`<dt>${t('common.prescriptionDate')}</dt><dd>${fmtDate(d.prescriptionDate)}</dd>` : ''}
        ${d.storage ? html`<dt>${t('common.howStore')}</dt><dd>${chosenText(d.storage, d.storageOther)}</dd>` : ''}
        ${d.instructions ? html`<dt>${t('common.instruction')}</dt><dd>${d.instructions}</dd>` : ''}
        ${d.warnings ? html`<dt>${t('common.precautions')}</dt><dd>${d.warnings}</dd>` : ''}</dl>
        ${rxUrl ? html`<button type="button" class="btn btn-secondary" data-act="rx">${icon('rx')}<span>${t('common.seePhotoPrescription')}</span></button>` : ''}</section>` : ''}
      <section class="card"><h2>${icon('box')}<span>${t('cards.stockExpiry')}</span></h2>
        ${si.tracked ? html`<p class="big-num">${t('common.left', { remaining: fmtAmount(si.remaining), unit: unitWord(si.unit, si.remaining) })}</p>${stockPhrase(si) ? html`<p class="${si.low || si.out ? 'warn-text' : ''}">${stockPhrase(si)}</p>` : ''}` : (m.packages || []).length ? '' : html`<p>${t('cards.noBoxRecorded')}</p>`}
        ${(m.packages || []).map((p) => { const e = expiryInfo(p.expiry); return html`<p class="${e?.expired ? 'danger-text' : e?.soon ? 'warn-text' : ''}">${icon(e?.expired ? 'warning' : 'calendar')} ${t('cards.expiry')} ${e?.label || t('cards.notWritten')}${e?.expired ? ' — ' + SAFETY.expired : e?.soon ? ' ' + t('common.expiresSoon') : ''}${p.batch ? html` ${t('common.batch', { batch: bdi(p.batch) })}` : ''}</p>`; })}
        ${canStock ? html`<a class="btn btn-secondary" href="#/stock/${m.patientId}">${icon('box')}<span>${t('cards.seeStock')}</span></a>` : ''}
      </section>
      <section class="card"><h2>${icon('history')}<span>${t('cards.recentRecords')}</span></h2>
        ${recs.length ? html`<ul class="plain records">${recs.map((r) => html`<li class="${r.undone ? 'undone' : ''}">${BAND[r.slot]?.label || ''}: ${recordText(r, r.slot === 'asneeded' ? m.schedule.asneeded : m.schedule.slots[r.slot])}${r.undone ? ' ' + t('cards.undone') : ''}</li>`)}</ul>` : html`<p>${t('cards.noRecordsYet')}</p>`}
      </section>
      ${m.history?.length ? html`<section class="card"><h2>${icon('history')}<span>${t('cards.oldInstructions')}</span></h2><ul class="plain">${m.history.slice().reverse().map((h) => html`<li>${h.validTo < h.validFrom ? t('cards.changedSameDay', { date: fmtDate(h.validFrom) }) : t('cards.to', { date: fmtDate(h.validFrom), date2: fmtDate(h.validTo) })}: ${h.snapshot.schedule.mode === 'asneeded' ? `${ASNEEDED.label} ${doseText(h.snapshot.schedule.asneeded)}` : BANDS.filter((b) => h.snapshot.schedule.slots[b.key].on).map((b) => `${b.label} ${doseText(h.snapshot.schedule.slots[b.key])}`).join(t('common.comma') + ' ')} · ${FOOD[h.snapshot.food]?.label || ''}${h.snapshot.instructions ? ` · ${iso(h.snapshot.instructions)}` : ''}</li>`)}</ul></section>` : ''}
      <section class="card"><h2>${icon('stethoscope')}<span>${t('cards.askDoctor')}</span></h2><ul class="plain">${DOCTOR_QUESTIONS.map((q) => html`<li>${q}</li>`)}</ul></section>
      ${edit && m.status === 'active' ? html`<div class="danger-zone"><button type="button" class="btn btn-ghost danger" data-act="stop">${icon('close')}<span>${t('cards.doctorStoppedMedicine')}</span></button></div>` : ''}
      ${edit && m.status === 'draft' ? html`<div class="danger-zone"><button type="button" class="btn btn-ghost danger" data-act="delete">${icon('trash')}<span>${t('common.removeMedicine')}</span></button></div>` : ''}
    </section>`,
    mount(root) {
      return on(root, 'click', '[data-act]', async (e, el) => {
        const a = el.dataset.act;
        if (a === 'rx') showRxPhoto(rxUrl);
        if (a === 'listen') {
          if (el.getAttribute('aria-pressed') === 'true') { stopAll(); return; }
          const slots = model.slotList(m);
          // One family recording covers every time of this medicine, so here it is played once.
          const items = (m.audio?.blobId ? slots.slice(0, 1) : slots).map((x) => ({ ...x, med: m, v: m }));
          if (!items.length) return;
          el.setAttribute('aria-pressed', 'true');
          const res = await speakItems(items);
          el.setAttribute('aria-pressed', 'false');
          if (res === 'none') toast(t('cards.phoneNoUrduVoiceMedicine'), { kind: 'error', timeout: 8000 });
        }
        if (a === 'same') {
          if (!(await confirmSheet({ title: t('cards.instructionNotChange'), text: t('cards.checkPrescriptionSureMedicineContinue'), ok: t('cards.yesInstructionSame') }))) return;
          await model.keepInstruction(m.id);
          toast(t('cards.okInstructionStaysSame'), { kind: 'ok' });
          rerender();
        }
        if (a === 'stop') {
          const v = await formSheet({
            title: t('cards.stopMedicine'),
            intro: t('cards.stopOnlyIfDoctorSaid'),
            fields: [{ name: 'note', label: t('cards.noteSuchWhichDoctorSaid'), type: 'text' }],
            ok: t('cards.yesStop'),
          });
          if (!v) return;
          const before = await model.getMed(m.id);
          await model.stopMed(m.id, v.note);
          startReminders();
          toast(t('cards.medicineStoppedOffCard'), { kind: 'ok', timeout: 10000, action: t('common.undo'), onAction: async () => { await model.saveMed(before); startReminders(); toast(t('cards.medicineCardBefore'), { kind: 'ok' }); rerender(); } });
          location.hash = `#/card/${m.patientId}`;
        }
        if (a === 'back') {
          if (!(await confirmSheet({ title: t('cards.bringMedicineBack'), text: t('cards.onlyIfStoppedMistakeDoctor'), ok: t('cards.yesGoConfirmation'), okIcon: 'tick' }))) return;
          await model.bringBack(m.id);
          location.hash = `#/confirm/${m.patientId}`;
        }
        if (a === 'delete') {
          if (!(await confirmSheet({ title: t('common.removeMedicine2'), text: t('cards.medicineNotConfirmedYetRemoved'), ok: t('common.yesRemove'), danger: true }))) return;
          await model.deleteDraftMed(m.id);
          location.hash = `#/card/${m.patientId}`;
        }
      });
    },
  };
}

// ---------- stopped medicines ----------
export async function stoppedView({ params }) {
  const patient = await model.getPatient(params.pid);
  if (!patient) return { redirect: '#/cards' };
  const meds = (await model.medsOf(patient.id, { all: true })).filter((m) => m.status === 'stopped');
  const photos = {};
  for (const m of meds) photos[m.id] = await photoUrlOf(m);
  return {
    title: t('common.stoppedMedicines'),
    help: 'stopped',
    nav: 'cards',
    back: `#/card/${patient.id}`,
    html: html`<section class="page"><h1>${t('cards.stoppedMedicines', { name: bdi(patient.name) })}</h1>
      ${meds.length ? html`<ul class="list">${meds.map((m) => html`<li><a class="list-card" href="#/med/${m.id}">${medPhoto(m, photos[m.id], 'lc-photo')}
        <span class="lc-main"><strong>${bdi(model.medName(m))}</strong><span class="lc-sub">${t('cards.stopped3', { date: fmtDate(m.stopDate), x: m.stopNote ? ` · ${model.noteText(m.stopNote)}` : '' })}</span></span><span class="chev">${icon('next')}</span></a></li>`)}</ul>`
        : empty(t('cards.noStoppedMedicines'))}
    </section>`,
  };
}

// ---------- patient info & emergency details ----------
export async function patientInfo({ params }) {
  const p = await model.getPatient(params.pid);
  if (!p) return { redirect: '#/cards' };
  const e = p.emergency || {};
  const photo = p.photoId ? await model.blobUrl(p.photoId) : '';
  const f = (name, label, value, type = 'text', extra = '') => html`<label class="field"><span class="field-label">${label}</span><input name="${name}" type="${type}" value="${value || ''}" dir="${type === 'tel' ? 'ltr' : 'auto'}" ${raw(extra)}></label>`;
  return {
    title: t('cards.patientInformation'),
    help: 'patientInfo',
    nav: 'cards',
    back: `#/card/${p.id}`,
    html: html`<section class="page"><h1>${t('cards.patientInformation')}</h1>
      <form id="pi" class="stack" novalidate>
        ${f('name', t('cards.nameRequired'), p.name, 'text', 'maxlength="60" required')}
        ${f('relation', t('cards.relation'), p.relation, 'text', 'maxlength="30"')}
        <div class="row wrap">${photo ? html`<img class="avatar" src="${photo}" alt="${t('common.photoPatient')}">` : ''}
          <button type="button" class="btn btn-secondary" data-act="photo">${icon('camera')}<span>${photo ? t('common.changePhoto') : t('cards.photoOptional')}</span></button>
          ${photo ? html`<button type="button" class="btn btn-ghost danger" data-act="nophoto">${icon('trash')}<span>${t('common.removePhoto')}</span></button>` : ''}</div>
        <fieldset class="stack sub-card"><legend class="field-label">${icon('phone')} ${t('cards.familyPhoneNumbers')}</legend>
          ${f('familyName', t('common.name'), e.familyName)}${f('familyPhone', t('cards.phoneNumber'), e.familyPhone, 'tel', 'inputmode="tel" maxlength="20"')}
          ${f('contactName', t('cards.secondName'), e.contactName)}${f('contactPhone', t('cards.secondPhoneNumber'), e.contactPhone, 'tel', 'inputmode="tel" maxlength="20"')}</fieldset>
        <fieldset class="stack sub-card"><legend class="field-label">${icon('emergency')} ${t('cards.emergencyInformationToldDoctor')}</legend>
          ${f('bloodGroup', t('common.bloodGroup'), e.bloodGroup, 'text', 'maxlength="5"')}
          <label class="field"><span class="field-label">${t('common.allergies')}</span><textarea name="allergies" rows="2" dir="auto">${e.allergies || ''}</textarea></label>
          <label class="field"><span class="field-label">${t('cards.illnessesDiagnosedDoctor')}</span><textarea name="conditions" rows="2" dir="auto">${e.conditions || ''}</textarea></label>
          <label class="field"><span class="field-label">${t('cards.otherNotes')}</span><textarea name="notes" rows="2" dir="auto">${e.notes || ''}</textarea></label></fieldset>
        ${f('nextAppointment', t('cards.nextVisitDoctor'), p.nextAppointment, 'date')}
        <p class="err" role="alert" hidden></p>
        <button class="btn btn-primary btn-lg btn-wide" type="submit">${icon('tick')}<span>${t('common.save')}</span></button>
      </form>
      ${p.isDemo ? '' : note(t('cards.informationStaysOnlyPhone'))}
      <div class="danger-zone"><button type="button" class="btn btn-ghost danger" data-act="delete">${icon('trash')}<span>${t('cards.deletePatientAllTheirRecords')}</span></button></div>
    </section>`,
    mount(root) {
      const form = root.querySelector('#pi');
      const v = (k) => form.elements.namedItem(k).value.trim();
      /** Copies the typed fields into the record, so adding a photo never loses unsaved text. */
      const read = () => {
        if (v('name')) p.name = v('name');
        p.relation = v('relation');
        p.emergency = Object.fromEntries(['familyName', 'familyPhone', 'contactName', 'contactPhone', 'bloodGroup', 'allergies', 'conditions', 'notes'].map((k) => [k, v(k)]));
        p.nextAppointment = v('nextAppointment');
      };
      const keep = keepForm(form, `pi:${p.id}`);
      form.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        if (!v('name')) { const er = form.querySelector('.err'); er.textContent = t('cards.nameMustWritten'); er.hidden = false; form.elements.namedItem('name').focus(); return; }
        read();
        await model.savePatient(p);
        await keep.clear();
        toast(t('common.saved'), { kind: 'ok' });
        location.hash = `#/card/${p.id}`;
      });
      const off = on(root, 'click', '[data-act]', async (ev, el) => {
        const a = el.dataset.act;
        if (a === 'photo') {
          const file = await pickPhoto({ camera: true });
          if (!file) return;
          try {
            const id = await model.saveBlob(await compressImage(file, 600), 'photo');
            const old = p.photoId;
            read();
            p.photoId = id;
            await model.savePatient(p);
            if (old) await model.deleteBlob(old);
            rerender();
          } catch (er) { toast(errorText(er), { kind: 'error' }); }
        }
        if (a === 'nophoto') { const old = p.photoId; read(); p.photoId = null; await model.savePatient(p); await model.deleteBlob(old); rerender(); }
        if (a === 'delete') {
          const v = await formSheet({
            title: t('cards.deleteEverything'),
            intro: t('cards.deleteAllMedicinesRecordsPhotos', { name: p.name }),
            fields: [{ name: 'word', label: t('common.typeDelete'), type: 'text', required: true }],
            ok: t('common.deleteEver'),
            okIcon: 'trash',
            danger: true,
            validate: (val) => (isDeleteWord(val.word) ? null : t('common.confirmTypeExactlyDelete')),
          });
          if (!v) return;
          await keep.clear();
          await model.deletePatient(p.id);
          startReminders();
          toast(t('cards.patientTheirRecordDeleted'), { kind: 'ok' });
          location.hash = '#/cards';
        }
      });
      return () => { off(); keep.stop(); };
    },
  };
}

