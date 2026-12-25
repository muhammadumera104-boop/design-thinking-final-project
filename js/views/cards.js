import { tr, iso } from '../i18n.js';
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
    title: tr('میرے کارڈ'),
    help: 'cards',
    nav: 'cards',
    html: html`<section class="page">
      <h1>میرے کارڈ</h1>
      ${rows.length ? html`<ul class="list cards-list">${rows.map(({ p, face, active, waiting, prog }) => html`<li>
        <a class="list-card" href="#/card/${p.id}" data-pm="3">
          ${face || html`<span class="lc-ic">${icon('user')}</span>`}
          <span class="lc-main"><strong>${bdi(p.name)}${p.relation && !p.isDemo ? ` (${iso(p.relation)})` : ''}${p.isDemo ? html`<span class="pill pill-demo">نمونہ</span>` : ''}</strong>
            <span class="lc-sub">${medCount(active)} · آج ${prog.total} میں سے ${prog.done} لی${waiting ? html` · <span class="warn-text">${medCount(waiting, true)} کی ہدایت یا تصدیق باقی</span>` : ''}</span></span>
          <span class="chev" aria-hidden="true">${icon('next')}</span>
        </a></li>`)}</ul>
        <a class="btn btn-secondary btn-wide" href="#/create/1?new=1">${icon('plus')}<span>نئے مریض کا کارڈ</span></a>` : noCards()}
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
    title: tr`کارڈ — ${patient.name}`,
    help: 'card',
    nav: 'cards',
    back: '#/cards',
    html: html`<section class="page card-page">
      <div class="page-head">
        <h1 class="who">${await faceOf(patient)}${bdi(patient.name)}${patient.isDemo ? html`<span class="pill pill-demo">نمونہ</span>` : ''}</h1>
        <p class="sub">${medCount(now.length)} · ${fmtDate(careDay(), { weekday: true })}</p>
      </div>
      ${waiting.length ? html`<a class="note warn link-note" href="#/confirm/${patient.id}">${icon('warning')}<span>${waiting.length === 1 ? tr('1 دوا تصدیق کی منتظر ہے۔ تصدیق کے بغیر کارڈ پر نہیں آئے گی۔') : tr`${medCount(waiting.length)} تصدیق کی منتظر ہیں۔ تصدیق کے بغیر کارڈ پر نہیں آئیں گی۔`} یہاں دبائیں۔</span></a>` : ''}
      ${changeNote(active, { links: true })}
      ${extrasNote(active)}
      ${warnings.length ? html`<ul class="note warn plain">${warnings}</ul>` : ''}
      <div class="action-bar" role="group" aria-label="کارڈ کے کام" data-pm="1,3,4">
        <button type="button" class="act" data-act="listen" aria-pressed="false">${icon('speaker')}<span>سنیں</span></button>
        <button type="button" class="act" data-act="print">${icon('print')}<span>پرنٹ</span></button>
        <button type="button" class="act" data-act="share">${icon('chat')}<span>واٹس ایپ</span></button>
        <button type="button" class="act act-main" data-act="give">${icon('hand')}<span>مریض کو دیں</span></button>
      </div>
      ${body}
      ${over.length ? html`<section class="card" aria-labelledby="h-over" data-pm="6">
        <h2 id="h-over">${icon('calendar')}<span>جن کی لکھی ہوئی مدت پوری ہو گئی</span></h2>
        <p>یہ اب کارڈ، پرنٹ اور مریض کی سکرین پر نہیں آتیں۔ آگے لینی ہیں یا نہیں، ڈاکٹر سے پوچھیں۔</p>
        <ul class="list">${over.map((m) => html`<li><a class="list-row" href="#/med/${m.id}">${medPhoto(m, overPhotos[m.id], 'lc-photo')}<span class="lc-main"><strong>${bdi(model.medName(m))}</strong><span class="lc-sub">آخری دن: ${fmtDate(model.endDate(m.schedule))}</span></span><span class="chev" aria-hidden="true">${icon('next')}</span></a></li>`)}</ul>
      </section>` : ''}
      ${safety(SAFETY.cardMadeBy)}
      <div class="tile-grid">
        <a class="tile" href="#/today/${patient.id}">${icon('list')}<span>آج کی دوائیں</span></a>
        <a class="tile" href="#/create/2?pid=${patient.id}">${icon('plus')}<span>ایک اور دوا</span></a>
        <a class="tile" href="#/rx-new/${patient.id}">${icon('rx')}<span>نئی پرچی</span></a>
        <a class="tile" href="#/stock/${patient.id}">${icon('box')}<span>اسٹاک</span></a>
        <a class="tile" href="#/patient-info/${patient.id}">${icon('user')}<span>مریض کی معلومات</span></a>
        <a class="tile" href="#/stopped/${patient.id}">${icon('history')}<span>بند دوائیں</span></a>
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
  const status = over ? tr('مدت پوری ہو گئی') : { draft: tr('تصدیق باقی'), active: tr('کارڈ پر'), stopped: tr`بند (${fmtDate(m.stopDate)})` }[m.status];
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
      ${edit && model.changeState(m) === 'due' ? html`<button type="button" class="btn btn-ghost" data-act="same">${icon('undo')}<span>ہدایت نہیں بدلی — غلطی سے چنا تھا</span></button>` : ''}
      ${stopped ? html`<div class="note warn">${icon('pause')}<span>گھر والوں کے اندراج کے مطابق یہ دوا ${fmtDate(m.stopDate)} سے بند ہے۔ نیچے پرانی ہدایت صرف ریکارڈ کے لیے ہے۔${m.stopNote ? html`<br>نوٹ: ${model.noteText(m.stopNote)}` : ''}</span></div>` : ''}
      ${over ? note(tr`لکھی ہوئی مدت ${fmtDate(model.endDate(s))} کو پوری ہو گئی، اس لیے یہ دوا اب کارڈ پر نہیں ہے۔ ڈاکٹر نے آگے لینے کو کہا ہو تو "بدلیں" دبا کر نئی مدت لکھیں۔ یقین نہ ہو تو ڈاکٹر سے پوچھیں۔`, 'warn') : ''}
      ${photos.length ? html`<div class="cf-photos">${photos.map((u) => html`<img class="cf-photo" src="${u}" alt="دوا کی تصویر">`)}</div>` : ''}
      <table class="table slots-table"><caption>${stopped || over ? tr('پرانی ہدایت') : tr('کب اور کتنی')}</caption><tbody>${slotRows}</tbody></table>
      <p class="cf-food">${icon(FOOD[m.food]?.icon || 'food-none')}<span>${FOOD[m.food]?.label || ''}</span></p>
      <p class="cf-dur">${icon('calendar')}<span>${[(stopped ? daysNote(m) : scheduleNote(m)) || (s.mode === 'asneeded' ? '' : tr('روزانہ')), tr`شروع ${fmtDate(s.start)}`].filter(Boolean).join(' · ')}${stopped ? tr` · بند ${fmtDate(m.stopDate)}` : ''}</span></p>
      ${s.mode === 'asneeded' ? html`<p class="cf-dur">${icon('history')}<span>${lastUseText(last)}</span></p>` : ''}
      <div class="row wrap">
        ${stopped || over ? '' : html`<button type="button" class="btn btn-secondary" data-act="listen" aria-pressed="false">${icon('speaker')}<span>سنیں</span></button>`}
        ${edit && stopped ? html`<button type="button" class="btn btn-secondary" data-act="back">${icon('undo')}<span>غلطی سے بند ہوئی؟ واپس لائیں</span></button>` : ''}
        ${edit && m.status !== 'stopped' ? html`<a class="btn btn-primary" href="#/create/review?med=${m.id}">${icon('edit')}<span>بدلیں</span></a>` : ''}
        ${edit && m.status === 'draft' ? html`<a class="btn btn-primary" href="#/confirm/${m.patientId}">${icon('tick')}<span>تصدیق کریں</span></a>` : ''}
      </div>
      ${m.audio?.blobId ? html`<p class="hint">${icon('mic')} گھر والوں کی آواز (${LANGS[m.audio.lang] || ''}) موجود ہے</p>` : stopped || over ? '' : html`<p class="hint">${icon('mic')} آواز ریکارڈ نہیں۔ ${edit ? html`<a href="#/create/6?med=${m.id}&to=6" class="link">ابھی ریکارڈ کریں</a>` : ''}</p>`}
      ${d.purpose || d.doctorName || d.prescriptionDate || d.instructions || d.warnings || d.storage || rxUrl ? html`<section class="card"><h2>${icon('note')}<span>تفصیل</span></h2><dl class="kv">
        ${d.purpose ? html`<dt>کس لیے</dt><dd>${chosenText(d.purpose, d.purposeOther)}</dd>` : ''}
        ${d.doctorName ? html`<dt>ڈاکٹر</dt><dd>${d.doctorName}</dd>` : ''}
        ${d.prescriptionDate ? html`<dt>پرچی کی تاریخ</dt><dd>${fmtDate(d.prescriptionDate)}</dd>` : ''}
        ${d.storage ? html`<dt>کیسے رکھیں</dt><dd>${chosenText(d.storage, d.storageOther)}</dd>` : ''}
        ${d.instructions ? html`<dt>ہدایت</dt><dd>${d.instructions}</dd>` : ''}
        ${d.warnings ? html`<dt>احتیاط</dt><dd>${d.warnings}</dd>` : ''}</dl>
        ${rxUrl ? html`<button type="button" class="btn btn-secondary" data-act="rx">${icon('rx')}<span>پرچی کی تصویر دیکھیں</span></button>` : ''}</section>` : ''}
      <section class="card"><h2>${icon('box')}<span>اسٹاک اور میعاد</span></h2>
        ${si.tracked ? html`<p class="big-num">${fmtAmount(si.remaining)} ${unitWord(si.unit, si.remaining)} باقی</p>${stockPhrase(si) ? html`<p class="${si.low || si.out ? 'warn-text' : ''}">${stockPhrase(si)}</p>` : ''}` : (m.packages || []).length ? '' : html`<p>ڈبی کا اندراج نہیں ہوا۔</p>`}
        ${(m.packages || []).map((p) => { const e = expiryInfo(p.expiry); return html`<p class="${e?.expired ? 'danger-text' : e?.soon ? 'warn-text' : ''}">${icon(e?.expired ? 'warning' : 'calendar')} میعاد: ${e?.label || tr('درج نہیں')}${e?.expired ? ' — ' + SAFETY.expired : e?.soon ? tr(' — میعاد قریب ہے') : ''}${p.batch ? html` · بیچ ${bdi(p.batch)}` : ''}</p>`; })}
        ${canStock ? html`<a class="btn btn-secondary" href="#/stock/${m.patientId}">${icon('box')}<span>اسٹاک دیکھیں</span></a>` : ''}
      </section>
      <section class="card"><h2>${icon('history')}<span>حالیہ اندراج</span></h2>
        ${recs.length ? html`<ul class="plain records">${recs.map((r) => html`<li class="${r.undone ? 'undone' : ''}">${BAND[r.slot]?.label || ''}: ${recordText(r, r.slot === 'asneeded' ? m.schedule.asneeded : m.schedule.slots[r.slot])}${r.undone ? tr(' (واپس کیا گیا)') : ''}</li>`)}</ul>` : html`<p>ابھی کوئی اندراج نہیں۔</p>`}
      </section>
      ${m.history?.length ? html`<section class="card"><h2>${icon('history')}<span>پرانی ہدایات</span></h2><ul class="plain">${m.history.slice().reverse().map((h) => html`<li>${h.validTo < h.validFrom ? tr`${fmtDate(h.validFrom)} (اسی دن بدل دی گئی)` : tr`${fmtDate(h.validFrom)} سے ${fmtDate(h.validTo)} تک`}: ${h.snapshot.schedule.mode === 'asneeded' ? `${ASNEEDED.label} ${doseText(h.snapshot.schedule.asneeded)}` : BANDS.filter((b) => h.snapshot.schedule.slots[b.key].on).map((b) => `${b.label} ${doseText(h.snapshot.schedule.slots[b.key])}`).join(tr('، '))} · ${FOOD[h.snapshot.food]?.label || ''}${h.snapshot.instructions ? ` · ${iso(h.snapshot.instructions)}` : ''}</li>`)}</ul></section>` : ''}
      <section class="card"><h2>${icon('stethoscope')}<span>ڈاکٹر سے پوچھیں</span></h2><ul class="plain">${DOCTOR_QUESTIONS.map((q) => html`<li>${q}</li>`)}</ul></section>
      ${edit && m.status === 'active' ? html`<div class="danger-zone"><button type="button" class="btn btn-ghost danger" data-act="stop">${icon('close')}<span>ڈاکٹر نے یہ دوا بند کر دی</span></button></div>` : ''}
      ${edit && m.status === 'draft' ? html`<div class="danger-zone"><button type="button" class="btn btn-ghost danger" data-act="delete">${icon('trash')}<span>یہ دوا ہٹائیں</span></button></div>` : ''}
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
          if (res === 'none') toast(tr('اس فون میں اردو آواز نہیں اور اس دوا کی ریکارڈنگ بھی نہیں۔'), { kind: 'error', timeout: 8000 });
        }
        if (a === 'same') {
          if (!(await confirmSheet({ title: tr('ہدایت نہیں بدلی؟'), text: tr('پرچی دیکھ کر یقین کر لیں۔ دوا پرانی ہدایت کے ساتھ جاری رہے گی۔'), ok: tr('ہاں، ہدایت وہی ہے') }))) return;
          await model.keepInstruction(m.id);
          toast(tr('ٹھیک ہے، ہدایت وہی رہی۔'), { kind: 'ok' });
          rerender();
        }
        if (a === 'stop') {
          const v = await formSheet({
            title: tr('دوا بند کریں؟'),
            intro: tr('صرف اسی صورت میں بند کریں جب ڈاکٹر نے کہا ہو۔ ایپ خود کسی دوا کو بند کرنے کا مشورہ نہیں دیتی۔ پرانا ریکارڈ محفوظ رہے گا۔'),
            fields: [{ name: 'note', label: tr('نوٹ (جیسے کس ڈاکٹر نے، کب کہا)'), type: 'text' }],
            ok: tr('ہاں، بند کریں'),
          });
          if (!v) return;
          const before = await model.getMed(m.id);
          await model.stopMed(m.id, v.note);
          startReminders();
          toast(tr('دوا بند کر دی گئی اور کارڈ سے ہٹ گئی۔'), { kind: 'ok', timeout: 10000, action: tr('واپس کریں'), onAction: async () => { await model.saveMed(before); startReminders(); toast(tr('دوا پہلے کی طرح کارڈ پر ہے۔'), { kind: 'ok' }); rerender(); } });
          location.hash = `#/card/${m.patientId}`;
        }
        if (a === 'back') {
          if (!(await confirmSheet({ title: tr('دوا واپس لائیں؟'), text: tr('صرف اسی صورت میں جب یہ غلطی سے بند ہوئی ہو یا ڈاکٹر نے دوبارہ لینے کو کہا ہو۔ کارڈ پر آنے سے پہلے آپ پرچی سے ملا کر تصدیق کریں گے۔'), ok: tr('ہاں، تصدیق پر جائیں'), okIcon: 'tick' }))) return;
          await model.bringBack(m.id);
          location.hash = `#/confirm/${m.patientId}`;
        }
        if (a === 'delete') {
          if (!(await confirmSheet({ title: tr('یہ دوا ہٹائیں؟'), text: tr('یہ دوا ابھی تصدیق شدہ نہیں، اس لیے مکمل ہٹ جائے گی۔'), ok: tr('ہاں، ہٹائیں'), danger: true }))) return;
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
    title: tr('بند دوائیں'),
    help: 'stopped',
    nav: 'cards',
    back: `#/card/${patient.id}`,
    html: html`<section class="page"><h1>بند دوائیں — ${bdi(patient.name)}</h1>
      ${meds.length ? html`<ul class="list">${meds.map((m) => html`<li><a class="list-card" href="#/med/${m.id}">${medPhoto(m, photos[m.id], 'lc-photo')}
        <span class="lc-main"><strong>${bdi(model.medName(m))}</strong><span class="lc-sub">بند: ${fmtDate(m.stopDate)}${m.stopNote ? ` · ${model.noteText(m.stopNote)}` : ''}</span></span><span class="chev">${icon('next')}</span></a></li>`)}</ul>`
        : empty(tr('کوئی بند دوا نہیں۔'))}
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
    title: tr('مریض کی معلومات'),
    help: 'patientInfo',
    nav: 'cards',
    back: `#/card/${p.id}`,
    html: html`<section class="page"><h1>مریض کی معلومات</h1>
      <form id="pi" class="stack" novalidate>
        ${f('name', tr('نام (ضروری)'), p.name, 'text', 'maxlength="60" required')}
        ${f('relation', tr('رشتہ'), p.relation, 'text', 'maxlength="30"')}
        <div class="row wrap">${photo ? html`<img class="avatar" src="${photo}" alt="مریض کی تصویر">` : ''}
          <button type="button" class="btn btn-secondary" data-act="photo">${icon('camera')}<span>${photo ? tr('تصویر بدلیں') : tr('تصویر (اختیاری)')}</span></button>
          ${photo ? html`<button type="button" class="btn btn-ghost danger" data-act="nophoto">${icon('trash')}<span>تصویر ہٹائیں</span></button>` : ''}</div>
        <fieldset class="stack sub-card"><legend class="field-label">${icon('phone')} گھر والوں کے فون</legend>
          ${f('familyName', tr('نام'), e.familyName)}${f('familyPhone', tr('فون نمبر'), e.familyPhone, 'tel', 'inputmode="tel" maxlength="20"')}
          ${f('contactName', tr('دوسرا نام'), e.contactName)}${f('contactPhone', tr('دوسرا فون نمبر'), e.contactPhone, 'tel', 'inputmode="tel" maxlength="20"')}</fieldset>
        <fieldset class="stack sub-card"><legend class="field-label">${icon('emergency')} ایمرجنسی معلومات (جو ڈاکٹر نے بتایا)</legend>
          ${f('bloodGroup', tr('خون کا گروپ'), e.bloodGroup, 'text', 'maxlength="5"')}
          <label class="field"><span class="field-label">الرجی</span><textarea name="allergies" rows="2" dir="auto">${e.allergies || ''}</textarea></label>
          <label class="field"><span class="field-label">بیماریاں (ڈاکٹر کی تشخیص کے مطابق)</span><textarea name="conditions" rows="2" dir="auto">${e.conditions || ''}</textarea></label>
          <label class="field"><span class="field-label">اور نوٹ</span><textarea name="notes" rows="2" dir="auto">${e.notes || ''}</textarea></label></fieldset>
        ${f('nextAppointment', tr('ڈاکٹر سے اگلی ملاقات'), p.nextAppointment, 'date')}
        <p class="err" role="alert" hidden></p>
        <button class="btn btn-primary btn-lg btn-wide" type="submit">${icon('tick')}<span>محفوظ کریں</span></button>
      </form>
      ${p.isDemo ? '' : note(tr('یہ معلومات صرف اسی فون میں رہتی ہیں۔'))}
      <div class="danger-zone"><button type="button" class="btn btn-ghost danger" data-act="delete">${icon('trash')}<span>یہ مریض اور اس کا سارا ریکارڈ مٹائیں</span></button></div>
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
        if (!v('name')) { const er = form.querySelector('.err'); er.textContent = tr('نام لکھنا ضروری ہے۔'); er.hidden = false; form.elements.namedItem('name').focus(); return; }
        read();
        await model.savePatient(p);
        await keep.clear();
        toast(tr('محفوظ ہو گیا۔'), { kind: 'ok' });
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
            title: tr('سب کچھ مٹائیں؟'),
            intro: tr`یہ ${p.name} کی سب دوائیں، اندراج، تصویریں اور آوازیں ہمیشہ کے لیے مٹا دے گا۔ واپس نہیں آ سکے گا۔ پہلے بیک اپ بنا لیں۔ تصدیق کے لیے نیچے "مٹائیں" لکھیں۔`,
            fields: [{ name: 'word', label: tr('یہاں لکھیں: مٹائیں'), type: 'text', required: true }],
            ok: tr('ہمیشہ کے لیے مٹائیں'),
            okIcon: 'trash',
            danger: true,
            validate: (val) => (isDeleteWord(val.word) ? null : tr('تصدیق کے لیے بالکل "مٹائیں" لکھیں۔')),
          });
          if (!v) return;
          await keep.clear();
          await model.deletePatient(p.id);
          startReminders();
          toast(tr('مریض اور اس کا ریکارڈ مٹا دیا گیا۔'), { kind: 'ok' });
          location.hash = '#/cards';
        }
      });
      return () => { off(); keep.stop(); };
    },
  };
}

