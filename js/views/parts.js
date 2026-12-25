// Shared HTML pieces for medicines and cards.
import { tr, iso } from '../i18n.js';
import { personName } from '../accounts.js';
import { html, FOOD, TYPE, REASONS, doseText, bdi } from '../util.js';
import { icon } from '../icons.js';
import { BAND, fmtClock, fmtWhen, fmtDate, careDay } from '../time.js';
import { blobUrl, medName, changeState, instructionChanged, dayPlan, classify, dosesOfMed } from '../model.js';
import { cardGroups, scheduleNote, rowLine } from '../carddata.js';
import { SAFETY } from '../strings.js';
import { openSheet, note, empty } from '../ui.js';
import { isHelper } from '../state.js';

export async function photoUrlOf(m) {
  const id = m?.photos?.box || m?.photos?.blister || m?.photos?.pill;
  return id ? blobUrl(id) : '';
}
/** The patient's own small photo, when the family added one. The name always stands beside it. */
export async function faceOf(p) {
  const url = p?.photoId ? await blobUrl(p.photoId) : '';
  return url ? html`<img class="face" src="${url}" alt="">` : '';
}
export async function photoMap(meds) {
  const map = {};
  for (const m of meds) map[m.id] = await photoUrlOf(m);
  return map;
}
export function medPhoto(m, url, cls = 'med-photo') {
  return url
    ? html`<img class="${cls}" src="${url}" alt="${tr('تصویر: ') + iso(medName(m))}" decoding="async">`
    : html`<span class="${cls} med-photo-icon" aria-hidden="true">${icon(TYPE[m.type]?.icon || 'tablet')}</span>`;
}
/** Empty states always say where to go next, for those who are allowed to go there. */
export const noCards = (text = tr('ابھی کوئی کارڈ نہیں بنا۔')) => empty(text, isHelper() ? html`<a class="btn btn-primary btn-lg" href="#/create/1">${icon('plus')}<span>کارڈ بنائیں</span></a>` : html`<p>گھر والے کارڈ بنائیں گے تو یہاں نظر آئے گا۔</p>`);
export const noMeds = (patient, text = tr('اس کارڈ پر ابھی کوئی تصدیق شدہ دوا نہیں۔')) => empty(text, isHelper() ? html`<a class="btn btn-primary" href="#/card/${patient.id}">${icon('cards')}<span>کارڈ دیکھیں</span></a>` : '');
export const bandStyle = (band) => `--band:${band.color};--band-ink:${band.ink}`;
export function bandHead(band, extra = '') {
  return html`<div class="band" style="${bandStyle(band)}" data-pm="4">${icon(band.icon)}<span class="band-label">${band.label}</span>${extra}</div>`;
}
export function labelPill(kind) {
  return kind ? html`<span class="pill pill-${kind}">${kind === 'new' ? tr('نئی دوا') : tr('بدلی ہوئی')}</span>` : '';
}
/** Shown above any card, list or print whose medicines still carry an old instruction. */
export function changeNote(meds, { links = false } = {}) {
  const list = meds.filter(changeState);
  if (!list.length) return '';
  return html`<div class="note danger change-note" role="note" data-pm="6">${icon('warning')}<div>
    <p><strong>${list.length === 1 ? tr('اس دوا') : tr('ان دواؤں')} کی ہدایت بدل رہی ہے۔</strong> نئی ہدایت کی تصدیق تک یہاں پرانی ہدایت ہے۔</p>
    <ul class="plain">${list.map((m) => {
      const due = changeState(m) === 'due';
      return html`<li>${bdi(medName(m))}${links
        ? html`<a class="btn btn-secondary btn-sm" href="${due ? `#/create/3?med=${m.id}&to=3` : `#/confirm/${m.patientId}`}">${icon(due ? 'edit' : 'tick')}<span>${due ? tr('نئی ہدایت لکھیں') : tr('تصدیق کریں')}</span></a>`
        : html`<span>${due ? tr('— نئی ہدایت لکھنا باقی ہے') : tr('— تصدیق باقی ہے')}</span>`}</li>`;
    })}</ul></div></div>`;
}
/** A photo, voice or detail that still waits for "ٹھیک ہے". The instruction itself is the same, so nothing is held up. */
export function extrasNote(meds) {
  const list = meds.filter((m) => m.status === 'active' && m.pending && !instructionChanged(m));
  if (!list.length) return '';
  return html`<a class="note link-note" href="#/confirm/${list[0].patientId}" data-pm="6">${icon('tick')}<span>${list.map((m, i) => html`${i ? tr('، ') : ''}${bdi(medName(m))}`)}: نئی تصویر، آواز یا تفصیل تصدیق کی منتظر ہے۔ ہدایت وہی ہے۔ یہاں دبائیں۔</span></a>`;
}
export function foodLine(food) {
  const f = FOOD[food] || FOOD.none;
  return html`<span class="med-food">${icon(f.icon)}<span>${f.label}</span></span>`;
}
/** The newest real use of a medicine, by the time it was taken (not by when it was written down). */
export async function lastUse(medId) {
  const when = (r) => `${r.atDate} ${r.atTime}`;
  return (await dosesOfMed(medId)).filter((r) => r.status === 'taken' && !r.undone).sort((a, b) => (when(a) < when(b) ? 1 : -1))[0] || null;
}
export const lastUseText = (r) => (r ? tr`آخری بار لی: ${fmtWhen(r.atDate, r.atTime)}` : tr('ابھی تک کوئی اندراج نہیں'));
/** What the card says about today, by row key. Shown on screen only, never printed. */
export async function cardStatus(pid, meds) {
  const out = {};
  for (const i of classify(await dayPlan(pid, careDay(), meds))) {
    if (i.slot === 'asneeded' || i.extra || !['done', 'late'].includes(i.when)) continue;
    out[i.key] = html`<div class="med-status">${statusBadge(i)}${i.status === 'taken' ? html`<span>${fmtWhen(i.last.atDate, i.last.atTime)}</span>` : ''}</div>`;
  }
  for (const m of meds) {
    if (m.schedule.mode === 'asneeded') out[`${m.id}|asneeded`] = html`<div class="med-note">${icon('history')}<span>${lastUseText(await lastUse(m.id))}</span></div>`;
  }
  return out;
}
export function showRxPhoto(url) {
  return openSheet({ title: tr('پرچی'), cls: 'sheet-big', body: html`<img class="rx-photo-big" src="${url}" alt="پرچی کی تصویر">${note(SAFETY.photoNotRead)}` });
}
export function medRowInner(row, url, { ramadan = false, status = null } = {}) {
  const rm = ramadan ? row.med.ramadanMeal?.[row.slot] : '';
  const sn = scheduleNote(row.med);
  return html`${medPhoto(row.med, url)}
    <div class="med-text">
      <div class="med-name">${bdi(medName(row.med))}${changeState(row.med) ? html`<span class="pill pill-due">ہدایت بدل رہی ہے</span>` : labelPill(row.label)}</div>
      <div class="med-dose">${rowLine(row)}</div>
      ${row.slot === 'asneeded' && row.dose?.when ? html`<div class="med-note">کب: ${row.dose.when}</div>` : ''}
      ${foodLine(row.med.food)}
      ${sn ? html`<div class="med-note">${sn}</div>` : ''}
      ${rm ? html`<div class="med-note">${icon('lantern')}<span>رمضان: ${rm === 'sehri' ? tr('سحری') : tr('افطار')}</span></div>` : ''}
      ${status?.[`${row.med.id}|${row.slot}`] || ''}
    </div>`;
}
export function medRow(row, url, { href = '', ramadan = false, status = null } = {}) {
  const style = `--band:${BAND[row.slot].color}`;
  return href
    ? html`<a class="med-row" href="${href}" style="${style}" data-key="${row.med.id}|${row.slot}">${medRowInner(row, url, { ramadan, status })}<span class="chev" aria-hidden="true">${icon('next')}</span></a>`
    : html`<div class="med-row" style="${style}" data-key="${row.med.id}|${row.slot}">${medRowInner(row, url, { ramadan, status })}</div>`;
}
export async function cardHtml(meds, { links = false, ramadan = false, status = null } = {}) {
  const groups = cardGroups(meds);
  const photos = await photoMap(meds);
  if (!groups.length) return html`<div class="empty">${icon('cards')}<p>ابھی کوئی تصدیق شدہ دوا نہیں۔</p></div>`;
  return html`<div class="card-view">${groups.map((g) => html`<section class="band-group" aria-label="${g.band.label}">
    ${bandHead(g.band)}
    <div class="band-rows">${g.rows.map((r) => medRow(r, photos[r.med.id], { href: links ? `#/med/${r.med.id}` : '', ramadan, status }))}</div>
  </section>`)}</div>`;
}

/** "لے لی — آج صبح 8:05 · امی" */
/** Pass the dose shown beside the record: if the instruction changed later, the amount really recorded is written out. */
export function recordText(r, dose = null) {
  if (!r) return '';
  const who = r.by ? ` · ${iso(personName(r.by))}` : '';
  if (r.status === 'taken') {
    const other = dose && ((r.amount ?? null) !== (dose.amount ?? null) || (r.unit || '') !== (dose.unit || '') || (r.text || '') !== (dose.text || ''));
    return tr`لے لی — ${fmtWhen(r.atDate, r.atTime)}${who}${other ? tr` · اس وقت کی مقدار: ${doseText(r)}` : ''}`;
  }
  const reason = r.reason ? ` (${REASONS[r.reason] || r.reason}${r.reasonText ? ': ' + iso(r.reasonText) : ''})` : '';
  if (r.status === 'notnow') return tr`ابھی نہیں${reason} — ${fmtWhen(r.atDate, r.atTime)}${who}`;
  return tr`نہیں لی${reason} — اندراج: ${fmtWhen(r.atDate, r.atTime)}${who}`; // the time it was written down, not a dose time
}
export function statusBadge(item) {
  if (item.status === 'taken') return html`<span class="status st-taken">${icon('tick-circle')}<span>لے لی</span></span>`;
  if (item.status === 'notnow') return html`<span class="status st-notnow">${icon('pause')}<span>ابھی نہیں</span></span>`;
  if (item.status === 'missed') return html`<span class="status st-missed">${icon('close')}<span>نہیں لی</span></span>`;
  if (item.slot === 'asneeded') return ''; // it has no set time, so it is never "later" or "unrecorded"
  if (item.when === 'late') return html`<span class="status st-late">${icon('help')}<span>اندراج نہیں ہوا</span></span>`;
  if (item.when === 'now') return html`<span class="status st-now">${icon('clock')}<span>ابھی</span></span>`;
  return html`<span class="status st-later">${icon('clock')}<span>بعد میں</span></span>`;
}
export function progress(items) {
  const sched = items.filter((i) => i.slot !== 'asneeded');
  return { done: sched.filter((i) => i.status === 'taken').length, total: sched.length };
}
export function patientChooser(patients, activeId, hrefOf) {
  if (patients.length < 2) return '';
  return html`<nav class="patient-tabs" aria-label="مریض چنیں">${patients.map((p) => html`<a class="chip ${p.id === activeId ? 'on' : ''}" href="${hrefOf(p)}" ${p.id === activeId ? html`aria-current="true"` : ''}>${icon('user')}<span>${p.name}</span></a>`)}</nav>`;
}
/** How long the counted stock lasts, in words. '' when it cannot be worked out. */
export function stockPhrase(si) {
  if (!si.tracked) return '';
  if (si.out) return tr('دوا ختم ہو گئی ہے');
  if (si.enough) return si.end < careDay() ? tr('لکھی ہوئی مدت پوری ہو چکی ہے') : tr`آخری دن (${fmtDate(si.end)}) تک کافی ہے`;
  if (si.daysLeft === null) return '';
  return si.daysLeft < 1 ? tr('ایک دن سے بھی کم کی دوا باقی ہے') : tr`تقریباً ${si.daysLeft} دن کی دوا باقی ہے`;
}
export { fmtClock };
