// Card creation wizard: patient → medicine → dose → food → duration → voice → review.
// Every value is typed or chosen by the helper. Nothing is prefilled or suggested except today's date.
import { t, rich, iso, stored } from '../i18n.js';
import { html, raw, OTHER, normDigits, TYPES, DOSE_UNITS, parseAmount, validAmount, doseWords, unitWord, FOOD, PURPOSES, STORAGE, LANGS, normName, debounce, countableUnit, amountInput, howMany, bdi, dirOf } from '../util.js';
import { icon } from '../icons.js';
import { BANDS, BAND, ASNEEDED, today, isTime, dayPart, WEEKDAYS } from '../time.js';
import * as model from '../model.js';
import { SAFETY } from '../strings.js';
import { openSheet, toast, note, safety, on, announce, rerender, monthField, monthProblem } from '../ui.js';
import { pickPhoto, compressImage } from '../media.js';
import { mountRecorder, recorderSupported, deviceVoice } from '../audio.js';
import { medRow, medPhoto, photoUrlOf } from './parts.js';
import { cardGroups } from '../carddata.js';
import { errorText } from '../strings.js';
import { stepProblem, firstGap } from '../medcheck.js';

const KEY = 'wizard';
const STEPS = ['1', '2', '3', '4', '5', '6', 'review'];
const LABELS = [t('common.patient'), t('common.medicine'), t('create.amount'), t('common.food'), t('create.course'), t('create.voice')];
const PHOTO_SLOTS = [['box', t('common.box')], ['blister', t('create.stripBottle')], ['pill', t('create.medicineItself')]];

function blankValues(pid) {
  const m = model.blankMedicine(pid);
  return Object.fromEntries(model.EDIT_FIELDS.map((f) => [f, m[f]]));
}
const radioVal = (form, name) => form.querySelector(`input[name="${name}"]:checked`)?.value || '';
// Named controls are read through elements.namedItem so names like "name" or "lang" never clash with form properties.
const fld = (form, name) => form.elements.namedItem(name);
const val = (form, name) => { const el = fld(form, name); return el && 'value' in el ? String(el.value) : ''; };

function stepper(step, who) {
  const n = step === 'review' ? 7 : +step;
  return html`<ol class="stepper" aria-label="${t('create.stepsMakeCard')}" data-pm="1">
    ${LABELS.map((l, i) => html`<li class="${i + 1 < n ? 'done' : i + 1 === n ? 'current' : ''}" ${i + 1 === n ? html`aria-current="step"` : ''}><span class="dot">${i + 1 < n ? icon('tick') : i + 1}</span><span class="lbl">${l}</span></li>`)}
  </ol>
  <div class="wiz-who">${who}<p class="step-count">${n <= 6 ? t('create.step6', { n }) : t('create.summary')}</p></div>`;
}
function frame(step, title, body, { back, next = t('create.next'), nextIcon = 'next', extra = '', who = '' }) {
  return html`<section class="page wizard">
    ${stepper(step, who)}
    <h1>${title}</h1>
    <form id="wz" class="stack" novalidate autocomplete="off">
      ${body}
      <div class="wizard-foot">
        <p class="err" id="wz-err" role="alert" hidden></p>
        <div class="wizard-nav" data-pm="4">
          ${extra || html`<a class="btn btn-secondary" href="${back}">${icon('back')}<span>${t('common.back')}</span></a>`}
          <button type="submit" class="btn btn-primary btn-lg">${icon(nextIcon)}<span>${next}</span></button>
        </div>
      </div>
    </form>
  </section>`;
}
const choice = (name, value, label, ic, checked, extra = '') => html`<label class="choice">
  <input type="radio" name="${name}" value="${value}" ${checked ? raw('checked') : ''}>
  <span class="choice-box">${ic ? icon(ic) : ''}<span class="choice-label">${label}</span>${extra}</span></label>`;

// ---------- step bodies ----------
function step1(s, patients, current, face) {
  const sel = s.pick || s.pid || (patients.length ? '' : 'new');
  const resume = current && s.medId ? html`<div class="note warn">${icon('warning')}<span>${t('create.unfinishedCardContinueChoosePatient', { name: current.name })}</span>
      <button type="button" class="btn btn-ghost" data-act="fresh">${icon('refresh')}<span>${t('create.startNew')}</span></button></div>` : '';
  return html`${resume}
    ${patients.length ? html`<fieldset class="choice-list"><legend class="field-label">${t('create.existingPatient')}</legend>
      ${patients.map((p) => choice('patient', p.id, iso(p.name) + (p.relation && !p.isDemo ? ` (${iso(p.relation)})` : ''), 'user', sel === p.id))}
      ${choice('patient', 'new', t('create.newPatient'), 'plus', sel === 'new')}
    </fieldset>` : html`<input type="hidden" name="patient" value="new">`}
    <div class="stack" data-new-patient ${patients.length > 0 && sel !== 'new' ? raw('hidden') : ''}>
      <label class="field"><span class="field-label">${t('create.patientsName')} <span class="req">${t('create.required')}</span></span>
        <input name="pname" dir="auto" maxlength="60" value="${s.newPatient?.name || ''}" autocomplete="off"></label>
      <label class="field"><span class="field-label">${t('create.relationOptional')}</span>
        <input name="prel" dir="auto" maxlength="30" value="${s.newPatient?.relation || ''}"><span class="hint">${t('create.suchMotherFatherGrandmother')}</span></label>
      <div class="row wrap">${face ? html`<img class="avatar" src="${face}" alt="${t('common.photoPatient')}">` : ''}
        <button type="button" class="btn btn-secondary" data-act="face">${icon('camera')}<span>${face ? t('common.changePhoto') : t('create.photoPatientOptional')}</span></button>
        ${face ? html`<button type="button" class="btn btn-ghost danger" data-act="noface">${icon('trash')}<span>${t('common.removePhoto')}</span></button>` : ''}</div>
    </div>`;
}

async function photoTiles(values) {
  const out = [];
  for (const [k, label] of PHOTO_SLOTS) {
    const id = values.photos?.[k];
    const url = id ? await model.blobUrl(id) : '';
    out.push(html`<div class="photo-tile ${url ? 'has' : ''}">
      ${url ? html`<img src="${url}" alt="${t('create.photo', { x: label })}">` : html`<span class="ph-empty">${icon('camera')}</span>`}
      <span class="ph-label">${label}</span>
      <div class="ph-actions">
        <button type="button" class="btn btn-secondary btn-sm" data-photo="${k}" data-src="camera">${icon('camera')}<span>${url ? t('create.newPhoto') : t('create.takePhoto')}</span></button>
        <button type="button" class="btn btn-ghost btn-sm" data-photo="${k}" data-src="gallery">${icon('photo')}<span>${t('create.gallery')}</span></button>
        ${url ? html`<button type="button" class="btn btn-ghost btn-sm danger" data-photo-del="${k}">${icon('trash')}<span>${t('common.remove')}</span></button>` : ''}
      </div>
    </div>`);
  }
  return out;
}
const labelTitle = (name) => (name && dirOf(name) === 'rtl' ? t('create2.labelEn') : t('create2.label'));
async function step2(s) {
  const v = s.values;
  return html`<div class="photo-grid" data-pm="3,6">${await photoTiles(v)}</div>
    ${note(SAFETY.photoNotRead)}
    <label class="field"><span class="field-label">${t('create.medicineName')} <span class="hint-inline">${t('create.optionalIfPhoto')}</span></span>
      <input name="name" dir="auto" maxlength="80" value="${v.name || ''}" autocomplete="off"><span class="hint">${t('create.writeBoxUrduEnglish')}</span></label>
    <label class="field"><span class="field-label" data-label-title>${labelTitle(v.name)}</span>
      <input name="label" dir="auto" maxlength="80" value="${v.labels?.ur || v.labels?.en || ''}" autocomplete="off"><span class="hint">${t('create2.labelHint')}</span></label>
    <fieldset class="choice-grid types" data-pm="3"><legend class="field-label">${t('create.typeMedicine')} <span class="req">${t('create.required')}</span></legend>
      ${TYPES.map((t) => choice('type', t.key, t.label, t.icon, v.type === t.key))}
    </fieldset>`;
}
function amountField(key, slot, unit, rawText, when = '') {
  const forBand = when ? html`<span class="sr-only">${when}: </span>` : '';
  const manual = unit === 'manual';
  if (manual) {
    return html`<label class="field"><span class="field-label">${t('create.doctorsInstructionPrescription', { forBand })}</span>
      <textarea name="txt-${key}" rows="2" dir="auto" maxlength="160">${slot.text || ''}</textarea></label>`;
  }
  const raw0 = rawText ?? (slot.amount != null ? amountInput(slot.amount) : '');
  return html`<div class="amount">
    <label class="field"><span class="field-label">${t('create.howMuch', { forBand, unit: unitWord(unit, 2) || '' })}</span>
      <span class="amount-row"><input name="amt-${key}" inputmode="decimal" dir="ltr" maxlength="8" value="${raw0}" aria-describedby="pv-${key}">
      <span class="unit" aria-hidden="true">${unitWord(unit, 2)}</span></span></label>
    <div class="row frac" role="group" aria-label="${t('create.writeFraction', { x: when ? `${when}: ` : '' })}">${['½', '¼', '¾'].map((fr) => html`<button type="button" class="chip" data-frac="${fr}" data-for="amt-${key}">${fr}</button>`)}<button type="button" class="chip" data-clear="amt-${key}">${t('common.delete')}</button></div>
    <p class="preview" id="pv-${key}" aria-live="polite">${previewText(raw0, unit)}</p>
  </div>`;
}
function previewText(rawv, unit) {
  const n = parseAmount(rawv);
  if (n === null) return '';
  if (!validAmount(n)) return t('create.amountNotUnderstoodWriteLike');
  return t('create.thatIs', { n: doseWords({ amount: n, unit }) });
}
function step3(s) {
  const v = s.values;
  const unit = DOSE_UNITS[v.type]?.[0] || 'tablet';
  const sch = v.schedule;
  return html`${safety(t('create.lookDoctorsPrescriptionWriteYourself') + ' ' + SAFETY.noGuess)}
    <fieldset class="choice-list"><legend class="field-label">${t('create.howMedicineTaken')} <span class="req">${t('create.required')}</span></legend>
      ${choice('mode', 'scheduled', t('create.everyDayFixedTimes'), 'clock', sch.mode === 'scheduled')}
      ${choice('mode', 'asneeded', t('create.onlyWhenNeeded'), 'asneeded', sch.mode === 'asneeded')}
    </fieldset>
    <div class="stack" data-show-when="mode=scheduled" ${sch.mode === 'scheduled' ? '' : raw('hidden')}>
      <p class="field-label">${t('create.whatTimeChooseOneMore')}</p>
      ${BANDS.map((b) => {
        const sl = sch.slots[b.key];
        return html`<div class="band-pick" style="--band:${b.color};--band-ink:${b.ink}" data-pm="4">
          <label class="band-toggle"><input type="checkbox" name="on-${b.key}" ${sl.on ? raw('checked') : ''}>
            <span class="band-toggle-box">${icon(b.icon)}<span>${b.label}</span><span class="tog" aria-hidden="true"></span></span></label>
          <div class="band-amount" data-show-when="on-${b.key}" ${sl.on ? '' : raw('hidden')}>${amountField(b.key, sl, unit, s.raw?.[b.key], b.label)}</div>
        </div>`;
      })}
    </div>
    <div class="stack" data-show-when="mode=asneeded" ${sch.mode === 'asneeded' ? '' : raw('hidden')}>
      <div class="band-pick" style="--band:${ASNEEDED.color};--band-ink:${ASNEEDED.ink}">
        <div class="band-toggle-box static">${icon('asneeded')}<span>${ASNEEDED.label}</span></div>
        <div class="band-amount">${amountField('asneeded', sch.asneeded, unit, s.raw?.asneeded, ASNEEDED.label)}
          <label class="field"><span class="field-label">${t('create.whenShouldTakenDoctorsWords')}</span>
            <input name="when" dir="auto" maxlength="100" value="${sch.asneeded.when || ''}"></label></div>
      </div>
    </div>`;
}
function step4(s) {
  return html`<fieldset class="choice-list food" data-pm="3,4"><legend class="field-label">${t('create.choosePrescription')} <span class="req">${t('create.required')}</span></legend>
    ${['before', 'after', 'none'].map((k) => choice('food', k, FOOD[k].label, FOOD[k].icon, s.values.food === k))}
  </fieldset>
  ${note(t('create.ifNothingWrittenPrescriptionAsk'))}`;
}
function step5(s) {
  const sch = s.values.schedule;
  const scheduled = sch.mode === 'scheduled';
  return html`<label class="field"><span class="field-label">${t('create.startingWhen')}</span><input type="date" name="start" value="${sch.start || today()}"></label>
    <fieldset class="choice-list"><legend class="field-label">${t('create.untilWhen')} <span class="req">${t('create.required')}</span></legend>
      ${choice('durKind', 'days', t('common.howManyDays'), 'calendar', sch.durKind === 'days')}
      <div class="sub-field" data-show-when="durKind=days" ${sch.durKind === 'days' ? '' : raw('hidden')}>
        <label class="field"><span class="field-label">${t('create.numberDays')}</span><input name="days" inputmode="numeric" dir="ltr" maxlength="4" value="${sch.days || ''}"></label></div>
      ${choice('durKind', 'end', t('create.lastDate'), 'calendar', sch.durKind === 'end')}
      <div class="sub-field" data-show-when="durKind=end" ${sch.durKind === 'end' ? '' : raw('hidden')}>
        <label class="field"><span class="field-label">${t('create.lastDay')}</span><input type="date" name="end" value="${sch.end || ''}"></label></div>
      ${choice('durKind', 'ongoing', t('common.ongoingLongDoctorSays'), 'refresh', sch.durKind === 'ongoing')}
    </fieldset>
    ${scheduled ? html`<fieldset class="choice-list"><legend class="field-label">${t('create.whichDays')} <span class="req">${t('create.required')}</span></legend>
      ${choice('freq', 'daily', t('common.everyDay'), 'calendar', sch.freq === 'daily')}
      ${choice('freq', 'weekdays', t('create.onlyCertainDays'), 'calendar', sch.freq === 'weekdays')}
      <div class="sub-field row wrap" data-show-when="freq=weekdays" ${sch.freq === 'weekdays' ? '' : raw('hidden')} role="group" aria-label="${t('create.chooseDays')}">
        ${WEEKDAYS.map((d, i) => html`<label class="chip-check"><input type="checkbox" name="wd" value="${i}" ${sch.weekdays?.includes(i) ? raw('checked') : ''}><span>${d}</span></label>`)}
      </div>
    </fieldset>
    <details class="card" ${BANDS.some((b) => sch.slots[b.key].on && sch.slots[b.key].time) ? raw('open') : ''}>
      <summary>${icon('clock')}<span>${t('create.exactTimeOptional')}</span></summary>
      ${note(t('create.writeOnlyIfDoctorGiven'))}
      ${BANDS.filter((b) => sch.slots[b.key].on).map((b) => html`<label class="field"><span class="field-label">${icon(b.icon)} ${b.label}</span>
        <input type="time" name="time-${b.key}" value="${sch.slots[b.key].time || ''}" data-band="${b.label}"><span class="hint warn-text" data-time-warn="${b.key}" hidden></span></label>`)}
    </details>` : ''}`;
}
async function step6(s, hasUrdu) {
  const a = s.values.audio;
  return html`<p class="lead">${t('create.sayOwnVoiceWhichMedicine')}</p>
    <label class="field"><span class="field-label">${t('create.languageRecording')}</span>
      <select name="lang">${Object.entries(LANGS).map(([k, l]) => html`<option value="${k}" ${(a?.lang || s.lang || 'ur') === k ? raw('selected') : ''}>${l}</option>`)}</select></label>
    ${recorderSupported() ? html`<div id="rec-box" data-pm="2,6"></div>` : note(t('create.browserCannotRecordVoiceUse'), 'warn')}
    ${hasUrdu ? note(t('create.phoneUrduVoiceIfNo')) : note(t('create.phoneNoUrduVoiceRecording'), 'warn')}`;
}
async function review(s, patient) {
  const v = s.values;
  const med = { ...model.blankMedicine(s.pid), ...v, status: 'active', id: s.medId || 'preview' };
  const groups = cardGroups([med], { over: true });
  const url = v.photos?.box || v.photos?.blister || v.photos?.pill ? await model.blobUrl(v.photos.box || v.photos.blister || v.photos.pill) : '';
  const d = v.details || {};
  const pkg = d.firstPackage || {};
  const isEdit = s.mode === 'edit';
  const rxUrl = d.prescriptionPhotoId ? await model.blobUrl(d.prescriptionPhotoId) : '';
  return html`<p class="lead">${rich('common.patient2', { name: bdi(patient.name) })}</p>
    <div class="card-view">${groups.map((g) => html`<section class="band-group"><div class="band" style="--band:${g.band.color};--band-ink:${g.band.ink}">${icon(g.band.icon)}<span class="band-label">${g.band.label}</span></div>
      <div class="band-rows">${g.rows.map((r) => medRow(r, url))}</div></section>`)}</div>
    <div class="row wrap edit-links">
      <a class="chip" href="#/create/2">${icon('edit')}<span>${t('common.medicine')}</span></a>
      <a class="chip" href="#/create/3">${icon('edit')}<span>${t('create.amount')}</span></a>
      <a class="chip" href="#/create/4">${icon('edit')}<span>${t('common.food')}</span></a>
      <a class="chip" href="#/create/5">${icon('edit')}<span>${t('create.course')}</span></a>
      <a class="chip" href="#/create/6">${icon('edit')}<span>${t('create.voice2', { x: v.audio ? t('create.saved') : '' })}</span></a>
    </div>
    ${isEdit ? note(t('create.changeGoCardOnlyAfter'), 'warn') : ''}
    ${model.courseOver(v) ? note(t('common.writtenLastDayPassedMedicine'), 'warn') : ''}
    <details class="card more-details" ${s.more ? raw('open') : ''}>
      <summary>${icon('note')}<span>${t('create.moreDetailsOptional')}</span></summary>
      <div class="stack">
        <div class="field"><span class="field-label">${t('create.photoPrescriptionOnlyRecord')}</span>
          ${rxUrl ? html`<img class="rx-photo" src="${rxUrl}" alt="${t('common.photoPrescription')}">` : ''}
          <div class="row wrap"><button type="button" class="btn btn-secondary" data-act="rxphoto">${icon('camera')}<span>${rxUrl ? t('common.changePhotoPrescription') : t('create.takePhotoPrescription')}</span></button>
            ${rxUrl ? html`<button type="button" class="btn btn-ghost danger" data-act="norxphoto">${icon('trash')}<span>${t('common.removePhoto')}</span></button>` : ''}</div>
          <span class="hint">${SAFETY.photoNotRead}</span></div>
        <label class="field"><span class="field-label">${t('create.whatMedicineWhatDoctorSaid')}</span>
          <select name="purpose"><option value="">${t('create.notKnown')}</option>${PURPOSES.map((p) => html`<option value="${p}" ${d.purpose === p ? raw('selected') : ''}>${stored(p)}</option>`)}</select></label>
        <label class="field" data-show-when="purpose=${OTHER}" ${d.purpose === OTHER ? '' : raw('hidden')}><span class="field-label">${t('create.what')}</span><input name="purposeOther" dir="auto" maxlength="80" value="${d.purposeOther || ''}"></label>
        <label class="field"><span class="field-label">${t('common.doctorsName')}</span><input name="doctorName" dir="auto" maxlength="60" value="${d.doctorName || ''}"></label>
        <label class="field"><span class="field-label">${t('common.prescriptionDate')}</span><input type="date" name="prescriptionDate" value="${d.prescriptionDate || ''}"></label>
        <label class="field"><span class="field-label">${t('create.howStore')}</span>
          <select name="storage"><option value="">—</option>${STORAGE.map((p) => html`<option value="${p}" ${d.storage === p ? raw('selected') : ''}>${stored(p)}</option>`)}</select></label>
        <label class="field" data-show-when="storage=${OTHER}" ${d.storage === OTHER ? '' : raw('hidden')}><span class="field-label">${t('create.how')}</span><input name="storageOther" dir="auto" maxlength="80" value="${d.storageOther || ''}"></label>
        <label class="field"><span class="field-label">${t('create.moreInstructionsPrescription')}</span><textarea name="instructions" rows="2" dir="auto" maxlength="300">${d.instructions || ''}</textarea></label>
        <label class="field"><span class="field-label">${t('create.precautionsToldDoctorPharmacist')}</span><textarea name="warnings" rows="2" dir="auto" maxlength="300">${d.warnings || ''}</textarea></label>
        ${!isEdit ? html`<fieldset class="stack sub-card"><legend class="field-label">${icon('box')} ${t('create.boxInformationStock')}</legend>
          <label class="field"><span class="field-label">${t('common.box2', { howMany: howMany(model.PKG_UNIT[v.type]) })}</span><input name="pkgQty" inputmode="decimal" dir="ltr" maxlength="6" value="${pkg.qty || ''}"></label>
          ${monthField({ name: 'pkgExpiry', label: t('common.monthExpiry'), value: pkg.expiry || '' })}
          <label class="field"><span class="field-label">${t('common.batchNumber')}</span><input name="pkgBatch" dir="ltr" maxlength="30" value="${pkg.batch || ''}"></label>
        </fieldset>` : ''}
      </div>
    </details>`;
}

// ---------- validation ----------
function bigAmountCheck(s) {
  const v = s.values, sch = v.schedule;
  const limit = { tablet: 4, capsule: 4, ml: 30, drops: 10, puff: 4 };
  const list = sch.mode === 'asneeded' ? [[ASNEEDED.label, sch.asneeded]] : BANDS.filter((b) => sch.slots[b.key].on).map((b) => [b.label, sch.slots[b.key]]);
  return list.filter(([, sl]) => countableUnit(sl.unit) && sl.amount > (limit[sl.unit] || 1e9)).map(([l, sl]) => `${l}: ${doseWords(sl)}`);
}

// ---------- collect form → values ----------
function collect(step, form, s) {
  const v = s.values, sch = v.schedule;
  if (step === '1') {
    s.pick = radioVal(form, 'patient');
    s.newPatient = { name: val(form, 'pname').trim(), relation: val(form, 'prel').trim(), photoId: s.newPatient?.photoId || null };
  }
  if (step === '2') {
    v.name = val(form, 'name').trim();
    const label = val(form, 'label').trim();
    v.labels = label ? { [dirOf(label) === 'rtl' ? 'ur' : 'en']: label } : {};
    const type = radioVal(form, 'type');
    if (type && type !== v.type) {
      const u = DOSE_UNITS[type][0];
      let cleared = false;
      for (const sl of [...Object.values(sch.slots), sch.asneeded]) {
        if (!sl.unit || sl.unit === u) continue;
        if (sl.amount != null || sl.text) cleared = true;
        sl.amount = null; sl.text = ''; sl.unit = u;
      }
      s.raw = {};
      if (cleared) toast(t('create.typeMedicineChangedOldAmount'), { kind: 'info', timeout: 6000 });
      v.type = type;
    }
  }
  if (step === '3') {
    sch.mode = radioVal(form, 'mode');
    const unit = DOSE_UNITS[v.type]?.[0] || 'tablet';
    s.raw = s.raw || {};
    const read = (sl, key) => {
      if (unit === 'manual') { sl.unit = 'manual'; sl.amount = null; sl.text = val(form, `txt-${key}`).trim(); return; }
      const r = val(form, `amt-${key}`).trim();
      s.raw[key] = r;
      const n = parseAmount(r);
      sl.unit = unit; sl.amount = validAmount(n) ? n : null; sl.text = '';
    };
    for (const b of BANDS) {
      const sl = sch.slots[b.key];
      if (sch.mode === 'scheduled' && fld(form, `on-${b.key}`)?.checked) { sl.on = true; read(sl, b.key); }
      else {
        // A slot that is not in use is stored exactly blank, so an unchanged medicine never looks "edited".
        if (unit !== 'manual') s.raw[b.key] = val(form, `amt-${b.key}`).trim();
        Object.assign(sl, model.blankSlot());
      }
    }
    if (sch.mode === 'asneeded') { read(sch.asneeded, 'asneeded'); sch.asneeded.when = val(form, 'when').trim(); }
    else Object.assign(sch.asneeded, { amount: null, unit: '', text: '', when: '' });
  }
  if (step === '4') v.food = radioVal(form, 'food');
  if (step === '5') {
    sch.start = val(form, 'start');
    sch.durKind = radioVal(form, 'durKind');
    sch.days = sch.durKind === 'days' ? normDigits(val(form, 'days')).replace(/[^\d]/g, '') : '';
    sch.end = sch.durKind === 'end' ? val(form, 'end') : '';
    sch.ongoing = sch.durKind === 'ongoing';
    if (sch.mode === 'scheduled') {
      sch.freq = radioVal(form, 'freq');
      sch.weekdays = sch.freq === 'weekdays' ? [...form.querySelectorAll('input[name="wd"]:checked')].map((x) => +x.value) : [];
      for (const b of BANDS) if (fld(form, `time-${b.key}`)) sch.slots[b.key].time = val(form, `time-${b.key}`);
    }
  }
  if (step === '6') {
    s.lang = val(form, 'lang') || 'ur';
    if (v.audio) v.audio.lang = s.lang;
  }
  if (step === 'review') {
    const d = v.details;
    for (const k of ['purpose', 'purposeOther', 'doctorName', 'prescriptionDate', 'storage', 'storageOther', 'instructions', 'warnings']) if (fld(form, k)) d[k] = val(form, k).trim();
    if (d.purpose !== OTHER) d.purposeOther = '';
    if (d.storage !== OTHER) d.storageOther = '';
    if (fld(form, 'pkgQty')) {
      const q = parseAmount(val(form, 'pkgQty'));
      const pkg = { qty: validAmount(q) ? q : null, expiry: val(form, 'pkgExpiry'), batch: val(form, 'pkgBatch').trim() };
      d.firstPackage = pkg.qty || pkg.expiry || pkg.batch ? pkg : null;
    }
  }
}
function syncVisibility(form) {
  for (const el of form.querySelectorAll('[data-show-when]')) {
    const [name, val] = el.dataset.showWhen.split('=');
    let show;
    if (val === undefined) show = !!form.elements[name]?.checked;
    else show = form.elements[name]?.tagName === 'SELECT' ? form.elements[name].value === val : radioVal(form, name) === val;
    el.hidden = !show;
  }
}

async function persist(s) {
  await model.saveDraft(KEY, s);
  if (!s.medId) return;
  const m = await model.getMed(s.medId);
  if (!m) { s.medId = null; return; }
  if (m.status !== 'draft') {
    const live = JSON.stringify(Object.fromEntries(model.EDIT_FIELDS.map((f) => [f, m[f]])));
    if (m.status === 'active' && live === JSON.stringify(s.values)) { if (m.pending) { m.pending = null; await model.saveMed(m); } return; }
  }
  await model.applyEdit(m, s.values);
}

const hasStarted = (s) => !!(s.values?.name || s.values?.type || Object.values(s.values?.photos || {}).some(Boolean));
/** A medicine that was only started waits on its card, so opening another one never loses it. */
async function setAside(cur) {
  if (!cur || cur.medId || !cur.pid || !hasStarted(cur) || !(await model.getPatient(cur.pid))) return;
  const m = model.blankMedicine(cur.pid);
  Object.assign(m, structuredClone(cur.values));
  await model.saveMed(m);
}

// ---------- view ----------
export default async function wizard({ params, query }) {
  const step = params.step;
  if (!STEPS.includes(step)) return { redirect: '#/create/1' };
  if (query.get('med')) {
    const m = await model.getMed(query.get('med'));
    if (!m) return { redirect: '#/cards' };
    if (m.status === 'stopped' && !m.pending) return { redirect: `#/med/${m.id}` };
    const cur = await model.getDraft(KEY);
    const values = model.editable(m);
    // Typed earlier but never saved? Bring it back and say so, instead of dropping it.
    if (cur?.medId === m.id && JSON.stringify(cur.values) !== JSON.stringify(values)) await model.saveDraft(KEY, { ...cur, resumed: true });
    else { await setAside(cur); await model.saveDraft(KEY, { pid: m.patientId, medId: m.id, mode: m.status === 'draft' ? 'draft' : 'edit', values }); }
    return { redirect: `#/create/${STEPS.includes(query.get('to')) ? query.get('to') : 'review'}` };
  }
  if (query.get('pid')) {
    const pid = query.get('pid');
    const cur = await model.getDraft(KEY);
    if (cur && !cur.medId && cur.pid === pid && hasStarted(cur)) await model.saveDraft(KEY, { ...cur, resumed: true });
    else { await setAside(cur); await model.saveDraft(KEY, { pid, medId: null, mode: 'new', values: blankValues(pid) }); }
    return { redirect: '#/create/2' };
  }
  if (query.get('new')) {
    const cur = await model.getDraft(KEY);
    await model.saveDraft(KEY, { ...(cur || { pid: null, medId: null, mode: 'new', values: blankValues(null) }), pick: 'new' });
    return { redirect: '#/create/1' };
  }
  let s = await model.getDraft(KEY);
  if (step !== '1' && !s?.pid) return { redirect: '#/create/1' };
  if (!s) s = { pid: null, medId: null, mode: 'new', values: blankValues(null) };
  const patients = await model.listPatients();
  const patient = s.pid ? patients.find((p) => p.id === s.pid) : null;
  if (step !== '1' && !patient) { await model.clearDraft(KEY); return { redirect: '#/create/1' }; }
  if (['3', '4', '5', '6', 'review'].includes(step)) {
    const miss = firstGap(s.values)?.step;
    if (miss && +miss < (step === 'review' ? 7 : +step)) return { redirect: `#/create/${miss}` };
  }

  const prev = { 1: '#/home', 2: '#/create/1', 3: '#/create/2', 4: '#/create/3', 5: '#/create/4', 6: '#/create/5', review: '#/create/6' }[step];
  const title = { 1: t('create.whoPatient'), 2: t('create.whichMedicine'), 3: t('create.whenHowMuch'), 4: t('create.beforeAfterFood'), 5: t('create.whenUntilWhen'), 6: t('create.instructionVoice'), review: t('create.summaryMedicine') }[step];
  const hasUrdu = step === '6' ? !!(await deviceVoice()) : false;
  let body;
  if (step === '1') body = step1(s, patients, patient, s.newPatient?.photoId ? await model.blobUrl(s.newPatient.photoId) : '');
  else if (step === '2') body = await step2(s);
  else if (step === '3') body = step3(s);
  else if (step === '4') body = step4(s);
  else if (step === '5') body = step5(s);
  else if (step === '6') body = await step6(s, hasUrdu);
  else body = await review(s, patient);

  const who = +step >= 3 ? html`<p class="wiz-med">${medPhoto(s.values, await photoUrlOf(s.values), 'lc-photo')}<strong>${bdi(model.medName(s.values))}</strong></p>` : '';
  if (s.resumed && step !== '1') body = html`<div class="note kept" role="status">${icon('undo')}<span>${t('common.whatTypedEarlierBackNot')}</span>
    <button type="button" class="btn btn-ghost btn-sm" data-act="restart">${icon('close')}<span>${s.medId ? t('create.putBackBefore') : t('common.clear')}</span></button></div>${body}`;
  const extra = step === 'review' ? html`<button type="button" class="btn btn-secondary" data-act="another">${icon('plus')}<span>${t('common.anotherMedicine')}</span></button>` : '';
  const help = step === 'review' ? 'createReview' : `create${step}`;
  return {
    title: step === 'review' ? t('create.summary') : t('create.makeCard', { x: LABELS[+step - 1] }),
    help,
    nav: 'create',
    back: prev,
    html: frame(step, title, body, { back: prev, next: step === 'review' ? t('create.check') : step === '6' ? (s.values.audio ? t('create.next') : t('create.skip')) : t('create.next'), nextIcon: step === 'review' ? 'tick' : 'next', extra, who }),
    mount(root) {
      const form = root.querySelector('#wz');
      const err = root.querySelector('#wz-err');
      const offs = [];
      const autosave = debounce(() => { collect(step, form, s); model.saveDraft(KEY, s).catch(() => {}); }, 500);
      const showErr = (field, msg) => {
        err.textContent = msg; err.hidden = false;
        form.querySelectorAll('[aria-invalid]').forEach((x) => x.removeAttribute('aria-invalid'));
        const el = form.elements[field];
        let target = el instanceof RadioNodeList ? el[0] : el;
        target?.closest?.('details')?.setAttribute('open', '');
        if (target?.type === 'hidden') target = target.closest('[data-month-field]')?.querySelector('select') || target;
        if (target) { target.setAttribute?.('aria-invalid', 'true'); target.focus?.(); }
        else err.focus?.();
        announce(msg);
      };
      form.addEventListener('input', (e) => {
        const t = e.target;
        if (t.name?.startsWith('amt-')) {
          const key = t.name.slice(4);
          const unit = DOSE_UNITS[s.values.type]?.[0] || 'tablet';
          const pv = form.querySelector(`#pv-${key}`);
          if (pv) pv.textContent = previewText(t.value, unit);
        }
        if (t.name === 'name') form.querySelector('[data-label-title]').textContent = labelTitle(t.value);
        if (t.name?.startsWith('time-')) timeWarn(t);
        autosave();
      });
      form.addEventListener('change', (e) => {
        syncVisibility(form);
        if (e.target.name === 'patient') { form.querySelector('[data-new-patient]').hidden = e.target.value !== 'new'; showNew(); }
        autosave();
      });
      // The fields for a new person stand below the list of names: bring them into view.
      const showNew = () => { if (radioVal(form, 'patient') === 'new') form.elements.pname.scrollIntoView({ block: 'center' }); };
      if (step === '1') setTimeout(showNew);
      const timeWarn = (inp) => {
        const key = inp.name.slice(5);
        const w = form.querySelector(`[data-time-warn="${key}"]`);
        if (!w) return;
        if (isTime(inp.value) && dayPart(inp.value) !== BAND[key].label) { w.textContent = t('create.timePartDayButBox', { dayPart: dayPart(inp.value), x: BAND[key].label }); w.hidden = false; }
        else w.hidden = true;
      };
      form.querySelectorAll('input[type="time"]').forEach(timeWarn);

      offs.push(on(root, 'click', '[data-frac]', (e, b) => {
        const inp = form.elements[b.dataset.for];
        inp.value = inp.value.replace(/[½¼¾]/g, '') + b.dataset.frac;
        inp.dispatchEvent(new Event('input', { bubbles: true }));
        inp.focus();
      }));
      offs.push(on(root, 'click', '[data-clear]', (e, b) => {
        const inp = form.elements[b.dataset.clear];
        inp.value = '';
        inp.dispatchEvent(new Event('input', { bubbles: true }));
        inp.focus();
      }));
      offs.push(on(root, 'click', '[data-act="fresh"]', async () => {
        autosave.cancel();
        await model.clearDraft(KEY);
        rerender();
      }));
      offs.push(on(root, 'click', '[data-act="face"], [data-act="noface"]', async (e, b) => {
        const file = b.dataset.act === 'face' ? await pickPhoto({ camera: true }) : null;
        if (b.dataset.act === 'face' && !file) return;
        autosave.cancel();
        try {
          const id = file ? await model.saveBlob(await compressImage(file, 600), 'photo') : null;
          collect('1', form, s);
          s.newPatient.photoId = id;
          await model.saveDraft(KEY, s);
          rerender();
        } catch (er) { toast(er.code ? errorText(er) : t('create.photoCouldNotSavedTry'), { kind: 'error' }); }
      }));
      root.querySelector('.more-details')?.addEventListener('toggle', (e) => { s.more = e.target.open; });
      offs.push(on(root, 'click', '[data-act="rxphoto"], [data-act="norxphoto"]', async (e, b) => {
        const file = b.dataset.act === 'rxphoto' ? await pickPhoto({ camera: true }) : null;
        if (b.dataset.act === 'rxphoto' && !file) return;
        autosave.cancel();
        try {
          // A prescription is read by people later, so it keeps more detail than a pack photo.
          const id = file ? await model.saveBlob(await compressImage(file, 1400, 0.85), 'rx') : null;
          collect('review', form, s);
          s.values.details.prescriptionPhotoId = id;
          s.more = true;
          await persist(s);
          rerender();
        } catch (er) { toast(er.code ? errorText(er) : t('create.photoCouldNotSavedTry'), { kind: 'error' }); }
      }));
      offs.push(on(root, 'click', '[data-act="restart"]', async () => {
        autosave.cancel();
        const m = s.medId ? await model.getMed(s.medId) : null;
        await model.saveDraft(KEY, { pid: s.pid, medId: m ? m.id : null, mode: m ? s.mode : 'new', values: m ? model.editable(m) : blankValues(s.pid) });
        rerender();
      }));
      offs.push(on(root, 'click', '[data-photo]', async (e, b) => {
        const slot = b.dataset.photo;
        const file = await pickPhoto({ camera: b.dataset.src === 'camera' });
        if (!file) return;
        autosave.cancel();
        try {
          const blob = await compressImage(file);
          const id = await model.saveBlob(blob, 'photo');
          collect('2', form, s);
          s.values.photos[slot] = id;
          await persist(s);
          rerender();
        } catch (er) { toast(er.code ? errorText(er) : t('create.photoCouldNotSavedTry'), { kind: 'error' }); }
      }));
      offs.push(on(root, 'click', '[data-photo-del]', async (e, b) => {
        autosave.cancel();
        collect('2', form, s);
        s.values.photos[b.dataset.photoDel] = null;
        await persist(s);
        rerender();
      }));

      let stopRec = null, savingAudio = null;
      const box = root.querySelector('#rec-box');
      if (box) {
        (async () => {
          const existing = s.values.audio?.blobId ? await model.blobUrl(s.values.audio.blobId) : '';
          stopRec = mountRecorder(box, {
            existingUrl: existing,
            label: t('create.recordInstructionMedicine'),
            onChange: (blob) => { savingAudio = (async () => {
              try {
                if (blob) {
                  const id = await model.saveBlob(blob, 'audio');
                  s.values.audio = { blobId: id, lang: val(form, 'lang') || 'ur', mime: blob.type };
                  toast(t('create.voiceSaved'), { kind: 'ok' });
                } else s.values.audio = null;
                await persist(s);
                const nb = form.querySelector('[type=submit] span');
                if (nb) nb.textContent = s.values.audio ? t('create.next') : t('create.skip');
              } catch (er) { toast(errorText(er), { kind: 'error' }); }
            })(); },
          });
        })();
      }

      /** Optional pack details may stay empty, but what was typed must be readable. */
      const packProblem = () => {
        const q = val(form, 'pkgQty').trim();
        if (q && !validAmount(parseAmount(q))) { showErr('pkgQty', t('create.amountPacketNotUnderstoodWrite')); return true; }
        const mp = monthProblem(form);
        if (mp) { showErr('pkgExpiry', mp); return true; }
        return false;
      };
      offs.push(on(root, 'click', '[data-act="another"]', async () => {
        autosave.cancel();
        collect(step, form, s);
        if (packProblem()) return;
        const miss = firstGap(s.values)?.step;
        if (miss) { location.hash = `#/create/${miss}`; return; }
        await persist(s);
        await model.saveDraft(KEY, { pid: s.pid, medId: null, mode: 'new', values: blankValues(s.pid) });
        toast(t('create.medicineSavedNowNextMedicine'), { kind: 'ok' });
        location.hash = '#/create/2';
      }));

      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        autosave.cancel();
        err.hidden = true;
        await stopRec?.finish();
        await savingAudio;
        collect(step, form, s);
        s.resumed = false;
        try {
          // Save before checking, so a message about a missing field never costs what was already typed.
          await model.saveDraft(KEY, s);
          if (step === '1') {
            const sel = radioVal(form, 'patient') || val(form, 'patient');
            const before = patient;
            if (!sel) { showErr('patient', t('create.choosePatientWriteNewPatient')); return; }
            if (sel === 'new') {
              if (!s.newPatient.name) { showErr('pname', t('create.writePatientsName')); return; }
              const p = model.blankPatient(s.newPatient.name);
              p.relation = s.newPatient.relation;
              p.photoId = s.newPatient.photoId || null;
              await model.savePatient(p);
              s.pid = p.id;
              s.newPatient = null;
            } else s.pid = sel;
            s.pick = '';
            if (s.medId) {
              const m = await model.getMed(s.medId);
              if (!m || m.patientId !== s.pid) { s.medId = null; s.mode = 'new'; s.values = blankValues(s.pid); }
            } else if (before && before.id !== s.pid && hasStarted(s)) {
              // What was typed for one person must never end up on another person's card.
              await setAside({ ...s, pid: before.id });
              s.values = blankValues(s.pid);
              toast(t('create.unfinishedMedicineWrittenBeforePut', { name: before.name }), { timeout: 8000 });
            }
            await model.saveDraft(KEY, s);
            location.hash = '#/create/2';
            return;
          }
          const bad = stepProblem(step, s.values);
          if (bad) { showErr(bad[0], bad[1]); return; }
          if (step === '2' && s.values.name) {
            const dups = await model.findDuplicates(s.pid, s.values.name, s.medId);
            if (dups.length && s.dupOk !== normName(s.values.name)) {
              const same = model.hasName(dups[0], s.values.name);
              const choiceV = await openSheet({
                title: same ? t('create.medicineAlready') : t('create.medicineSimilarName'),
                body: html`<p class="lead">${t('create.patientsCardAlreadyMedicineName', { x: same ? t('create.same') : t('create.similar') })}</p>
                  <ul class="plain">${dups.map((d) => html`<li>${bdi(model.medName(d))} — ${d.status === 'draft' ? t('common.notConfirmedYet') : t('create.card')}</li>`)}</ul>
                  ${note(t('create.appNotMergeAnyMedicines'), 'warn')}`,
                actions: [{ label: t('create.seeOldMedicine'), value: 'view', kind: 'primary' }, { label: t('create.addAnywaySeparateMedicine'), value: 'add', kind: 'secondary' }, { label: t('common.back'), value: 'back', kind: 'ghost' }],
              });
              if (choiceV === 'view') { location.hash = `#/med/${dups[0].id}`; return; }
              if (choiceV !== 'add') return;
              s.dupOk = normName(s.values.name);
            }
          }
          if (step === '3') {
            const big = bigAmountCheck(s);
            if (big.length && s.bigOk !== JSON.stringify(big)) {
              const okBig = await openSheet({
                title: t('create.checkAmountAgain'),
                body: html`<p class="lead">${t('create.amountWrittenPrescription')}</p><ul class="plain">${big.map((b) => html`<li>${b}</li>`)}</ul>`,
                actions: [{ label: t('create.yesPrescription'), value: true }, { label: t('common.noICorrect'), value: false, kind: 'secondary' }],
              });
              if (!okBig) return;
              s.bigOk = JSON.stringify(big);
            }
          }
          if (!s.medId && step !== '1') {
            const m = model.blankMedicine(s.pid);
            Object.assign(m, structuredClone(s.values));
            await model.saveMed(m);
            s.medId = m.id;
          }
          await persist(s);
          if (step === 'review') {
            if (packProblem()) return;
            const miss = firstGap(s.values)?.step;
            if (miss) { location.hash = `#/create/${miss}`; return; }
            await model.clearDraft(KEY);
            location.hash = `#/confirm/${s.pid}`;
            return;
          }
          location.hash = `#/create/${STEPS[STEPS.indexOf(step) + 1]}`;
        } catch (er) {
          toast(errorText(er), { kind: 'error', timeout: 7000 });
        }
      });
      const onHide = () => { if (document.hidden) autosave.flush(); };
      document.addEventListener('visibilitychange', onHide);
      offs.push(() => document.removeEventListener('visibilitychange', onHide));
      return () => { offs.forEach((f) => f()); stopRec?.(); autosave.flush(); };
    },
  };
}

