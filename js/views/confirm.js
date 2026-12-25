// Per-medicine confirmation. A medicine reaches the card only after "ٹھیک ہے".
import { tr, iso, DIR } from '../i18n.js';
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
      ${s.asneeded.when ? html`<span class="cf-when">کب: ${s.asneeded.when}</span>` : ''}</div>`;
  }
  return BANDS.filter((b) => s.slots[b.key].on).map((b) => html`<div class="cf-slot" style="--band:${b.color};--band-ink:${b.ink}">
    ${icon(b.icon)}<span class="cf-band">${bandTime(b.label, s.slots[b.key].time)}</span><strong class="cf-dose">${doseText(s.slots[b.key])}</strong></div>`);
}
function durationText(s) {
  const parts = [tr`شروع: ${fmtDate(s.start)}`];
  if (s.durKind === 'days') parts.push(tr`${s.days} دن (آخری دن ${fmtDate(model.endDate(s))})`);
  else if (s.durKind === 'end') parts.push(tr`آخری دن: ${fmtDate(s.end)}`);
  else parts.push(tr('جاری — جب تک ڈاکٹر کہیں'));
  if (s.mode === 'scheduled') parts.push(s.freq === 'weekdays' ? tr`صرف: ${s.weekdays.slice().sort().map((d) => WEEKDAYS[d]).join(tr('، '))}` : tr('روزانہ'));
  return parts.join(' · ');
}
async function photosHtml(v) {
  const out = [];
  for (const k of ['box', 'blister', 'pill']) {
    const id = v.photos?.[k];
    if (id) out.push(html`<img class="cf-photo" src="${await model.blobUrl(id)}" alt="دوا کی تصویر">`);
  }
  return out.length ? html`<div class="cf-photos">${out}</div>` : html`<div class="cf-photos"><span class="med-photo med-photo-icon big" aria-hidden="true">${icon(TYPE[v.type]?.icon || 'tablet')}</span></div>`;
}
function diffList(m) {
  const a = m, b = { ...m, ...m.pending };
  const out = [];
  if (m.status === 'stopped') out.push(tr('بند دوا دوبارہ کارڈ پر آ جائے گی'));
  if (a.name !== b.name) out.push(tr`نام: ${model.medName(a)} ← ${model.medName(b)}`);
  if (a.type !== b.type) out.push(tr`قسم: ${TYPE[a.type]?.label} ← ${TYPE[b.type]?.label}`);
  if (a.food !== b.food) out.push(tr`کھانا: ${FOOD[a.food]?.label} ← ${FOOD[b.food]?.label}`);
  const sa = a.schedule, sb = b.schedule;
  if (sa.mode !== sb.mode) out.push(tr('مقررہ وقت / ضرورت کے وقت بدلا'));
  for (const bd of BANDS) {
    const x = sa.slots[bd.key], y = sb.slots[bd.key];
    const tx = x.on ? doseText(x) + (x.time ? ` ${fmtClock(x.time)}` : '') : tr('نہیں', 'none');
    const ty = y.on ? doseText(y) + (y.time ? ` ${fmtClock(y.time)}` : '') : tr('نہیں', 'none');
    if (sb.mode === 'scheduled' && tx !== ty) out.push(`${bd.label}: ${tx} ${ARROW} ${ty}`);
  }
  if (sb.mode === 'asneeded' && doseText(sa.asneeded) !== doseText(sb.asneeded)) out.push(tr`ضرورت کے وقت: ${doseText(sa.asneeded) || tr('نہیں', 'none')} ← ${doseText(sb.asneeded)}`);
  if (sb.mode === 'asneeded' && (sa.asneeded.when || '') !== (sb.asneeded.when || '')) out.push(tr`کب: ${sa.asneeded.when || tr('نہیں لکھا')} ← ${sb.asneeded.when || tr('نہیں لکھا')}`);
  if (durationText(sa) !== durationText(sb)) out.push(tr`مدت: ${durationText(sb)}`);
  if (JSON.stringify(a.photos) !== JSON.stringify(b.photos)) out.push(tr('تصویر بدلی'));
  if ((a.audio?.blobId || '') !== (b.audio?.blobId || '')) out.push(tr('آواز بدلی'));
  const da = a.details || {}, db = b.details || {};
  const said = { purpose: [tr('کس لیے'), (d) => chosenText(d.purpose, d.purposeOther)], doctorName: [tr('ڈاکٹر'), (d) => iso(d.doctorName)], prescriptionDate: [tr('پرچی کی تاریخ'), (d) => (d.prescriptionDate ? fmtDate(d.prescriptionDate) : '')], storage: [tr('کیسے رکھیں'), (d) => chosenText(d.storage, d.storageOther)], instructions: [tr('ہدایت'), (d) => d.instructions], warnings: [tr('احتیاط'), (d) => d.warnings] };
  for (const [label, get] of Object.values(said)) if ((get(da) || '') !== (get(db) || '')) out.push(`${label}: ${get(da) || tr('نہیں', 'none')} ${ARROW} ${get(db) || tr('نہیں', 'none')}`);
  if ((da.prescriptionPhotoId || '') !== (db.prescriptionPhotoId || '')) out.push(tr('پرچی کی تصویر بدلی'));
  return out;
}

/** "Cancel this change" and "remove this medicine", shared by both versions of the screen. */
async function removeStep(act, m, v) {
  if (act === 'discard') {
    if (!(await confirmSheet({ title: tr('تبدیلی منسوخ کریں؟'), text: m.status === 'stopped' ? tr('یہ دوا بند ہی رہے گی۔') : tr('پرانی ہدایت ہی کارڈ پر رہے گی۔'), ok: tr('ہاں، منسوخ کریں'), danger: true }))) return;
    await model.discardPending(m.id);
    dispatchEvent(new HashChangeEvent('hashchange'));
  }
  if (act === 'delete') {
    if (!(await confirmSheet({ title: tr('یہ دوا ہٹائیں؟'), text: tr`${model.medName(v)} کارڈ میں شامل نہیں ہو گی۔`, ok: tr('ہاں، ہٹائیں'), danger: true }))) return;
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
      title: done ? tr('کارڈ تیار ہے') : tr('تصدیق'),
      help: 'confirm',
      nav: 'create',
      back,
      html: html`<section class="page confirm-done">
        <div class="success" role="status" data-pm="2">${icon('tick-circle', { cls: 'success-ic' })}<h1>${done ? tr('کارڈ تیار ہے') : tr('سب دوائیں تصدیق شدہ ہیں')}</h1>
          <p class="lead">${bdi(patient.name)} کا دوائی کارڈ اب استعمال کے لیے تیار ہے۔</p></div>
        <div class="stack">
          <a class="btn btn-primary btn-lg btn-wide" href="#/card/${patient.id}">${icon('cards')}<span>کارڈ دیکھیں</span></a>
          <button type="button" class="btn btn-secondary btn-lg btn-wide" data-act="give">${icon('hand')}<span>مریض کو دیں</span></button>
          <a class="btn btn-ghost btn-wide" href="#/create/2?pid=${patient.id}">${icon('plus')}<span>ایک اور دوا</span></a>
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
      title: tr('ادھوری دوا'),
      help: 'confirm',
      nav: 'create',
      back,
      html: html`<section class="page confirm">
        <p class="step-count">تصدیق باقی: ${medCount(total)}</p>
        <h1>یہ دوا ابھی ادھوری ہے</h1>
        <article class="card cf-card" data-pm="6">
          ${await photosHtml(v)}
          <h2 class="cf-name">${bdi(model.medName(v))}</h2>
        </article>
        ${note(tr`جب تک یہ مکمل نہ ہو، کارڈ پر نہیں آئے گی${m.status === 'active' ? tr('، پرانی ہدایت ہی رہے گی') : ''}۔ باقی ہے: ${gap.message}`, 'warn')}
        <a class="btn btn-primary btn-xl btn-wide" href="#/create/${gap.step}?med=${m.id}&to=${gap.step}">${icon('edit')}<span>مکمل کریں</span></a>
        <div class="row center">
          ${isEdit ? html`<button type="button" class="btn btn-ghost danger" data-act="discard">${icon('undo')}<span>یہ تبدیلی منسوخ کریں</span></button>`
            : html`<button type="button" class="btn btn-ghost danger" data-act="delete">${icon('trash')}<span>یہ دوا ہٹائیں</span></button>`}
        </div>
      </section>`,
      mount: (root) => on(root, 'click', '[data-act]', (e, el) => removeStep(el.dataset.act, m, v)),
    };
  }
  const d = v.details || {};
  const pack = !isEdit && d.firstPackage;
  const rxUrl = d.prescriptionPhotoId ? await model.blobUrl(d.prescriptionPhotoId) : '';
  return {
    title: tr('تصدیق کریں'),
    help: 'confirm',
    nav: 'create',
    back,
    html: html`<section class="page confirm">
      <p class="step-count">تصدیق باقی: ${medCount(total)}</p>
      <h1>کیا یہ بالکل ڈاکٹر کی پرچی کے مطابق ہے؟</h1>
      ${safety(tr('پرچی ہاتھ میں لے کر ہر چیز ملائیں: نام، وقت، مقدار اور کھانا۔'))}
      ${rxUrl ? html`<button type="button" class="btn btn-secondary btn-wide" data-act="rx">${icon('rx')}<span>پرچی کی تصویر دیکھیں</span></button>` : ''}
      ${model.courseOver(v) ? note(tr('لکھا ہوا آخری دن گزر چکا ہے، اس لیے یہ دوا کارڈ پر نہیں آئے گی۔ تاریخ پرچی سے دوبارہ ملا لیں۔'), 'warn') : ''}
      <article class="card cf-card" data-pm="6,1">
        ${await photosHtml(v)}
        <h2 class="cf-name">${bdi(model.medName(v))}${model.instructionChanged(m) ? labelPill('changed') : ''}</h2>
        <p class="cf-type">${icon(TYPE[v.type]?.icon || 'tablet')}<span>${TYPE[v.type]?.label || ''}</span></p>
        <div class="cf-slots">${slotsHtml(v)}</div>
        <p class="cf-food">${icon(FOOD[v.food]?.icon || 'food-none')}<span>${FOOD[v.food]?.label || ''}</span></p>
        <p class="cf-dur">${icon('calendar')}<span>${durationText(v.schedule)}</span></p>
        ${v.audio?.blobId ? html`<button type="button" class="btn btn-secondary" data-act="play">${icon('speaker')}<span>ریکارڈ کی ہوئی آواز سنیں (${LANGS[v.audio.lang] || ''})</span></button>` : html`<p class="hint">${icon('mic')} آواز ریکارڈ نہیں کی گئی</p>`}
        ${d.purpose || d.doctorName || d.prescriptionDate || d.storage || d.instructions || d.warnings || pack ? html`<dl class="kv">
          ${d.purpose ? html`<dt>کس لیے</dt><dd>${chosenText(d.purpose, d.purposeOther)}</dd>` : ''}
          ${d.doctorName ? html`<dt>ڈاکٹر</dt><dd>${d.doctorName}</dd>` : ''}
          ${d.prescriptionDate ? html`<dt>پرچی کی تاریخ</dt><dd>${fmtDate(d.prescriptionDate)}</dd>` : ''}
          ${d.storage ? html`<dt>کیسے رکھیں</dt><dd>${chosenText(d.storage, d.storageOther)}</dd>` : ''}
          ${d.instructions ? html`<dt>ہدایت</dt><dd>${d.instructions}</dd>` : ''}
          ${d.warnings ? html`<dt>احتیاط</dt><dd>${d.warnings}</dd>` : ''}
          ${pack?.qty ? html`<dt>ڈبی</dt><dd>${fmtAmount(pack.qty)} ${unitWord(model.PKG_UNIT[v.type] || 'piece', pack.qty)}</dd>` : ''}
          ${pack?.expiry ? html`<dt>میعاد</dt><dd>${fmtMonth(pack.expiry)}</dd>` : ''}
          ${pack?.batch ? html`<dt>بیچ</dt><dd>${bdi(pack.batch)}</dd>` : ''}</dl>` : ''}
      </article>
      ${isEdit ? html`<div class="card warn-card"><h2>${icon('history')}<span>کیا بدلا؟ (پہلے ← اب)</span></h2>
        ${diffs.length ? html`<ul class="plain">${diffs.map((x) => html`<li>${x}</li>`)}</ul>` : html`<p>کوئی فرق نہیں۔</p>`}</div>` : ''}
      <div class="confirm-actions" data-pm="3,6">
        <button type="button" class="btn btn-primary btn-xl" data-act="ok">${icon('tick')}<span>ٹھیک ہے</span></button>
        <a class="btn btn-secondary btn-xl" href="#/create/review?med=${m.id}">${icon('edit')}<span>بدلیں</span></a>
      </div>
      <div class="row center">
        ${isEdit ? html`<button type="button" class="btn btn-ghost danger" data-act="discard">${icon('undo')}<span>یہ تبدیلی منسوخ کریں</span></button>`
          : html`<button type="button" class="btn btn-ghost danger" data-act="delete">${icon('trash')}<span>یہ دوا ہٹائیں</span></button>`}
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
            toast(tr`${model.medName(v)}: تصدیق ہو گئی`, { kind: 'ok' });
            if (total === 1) location.hash = `#/confirm/${patient.id}?done=1`;
            else dispatchEvent(new HashChangeEvent('hashchange'));
          }
          await removeStep(act, m, v);
        } catch (er) { el.disabled = false; toast(errorText(er), { kind: 'error' }); }
      });
    },
  };
}

