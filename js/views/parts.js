// Shared HTML pieces for medicines and cards.
import { t, rich, iso } from '../i18n.js';
import { personName, ROLE_INFO } from '../accounts.js';
import { html, FOOD, TYPE, REASONS, doseText, bdi, medCount } from '../util.js';
import { icon } from '../icons.js';
import { BANDS, BAND, fmtClock, fmtWhen, fmtDate, careDay, expiryInfo } from '../time.js';
import { blobUrl, medName, medLabel, changeState, instructionChanged, dayPlan, classify, dosesOfMed, medsOf, focusOf, stockInfo, courseOver } from '../model.js';
import { cardGroups, scheduleNote, rowLine } from '../carddata.js';
import { SAFETY } from '../strings.js';
import { openSheet, note, empty } from '../ui.js';
import { isHelper, role, recorderName } from '../state.js';
import { person } from '../art.js';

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
    ? html`<img class="${cls}" src="${url}" alt="${t('dose.photo') + ' ' + iso(medName(m))}" decoding="async">`
    : html`<span class="${cls} med-photo-icon" aria-hidden="true">${icon(TYPE[m.type]?.icon || 'tablet')}</span>`;
}
/** The top of every role's own home: who is logged in, as what, and the way out. */
export const roleHead = (title = '', action = '') => html`<div class="home-top"><div class="role-head">${person(role())}<div>
    ${title ? '' : html`<p class="role-salam">${t('role.salam')}</p>`}<h1>${title || bdi(personName(recorderName()))}</h1>
    <p class="role-line"><span class="pill pill-role">${ROLE_INFO[role()].label}</span><span>${fmtDate(careDay(), { weekday: true })}</span><button type="button" class="link-btn" data-logout>${icon('logout')}<span>${t('common.logOut')}</span></button></p></div></div>${action}</div>`;
export const statItem = (label, n, href = '', warn = false) => {
  const inner = html`<dt>${label}</dt><dd>${n}</dd>`;
  return href ? html`<a class="stat ${warn && n ? 'is-warn' : ''}" href="${href}">${inner}</a>` : html`<div class="stat ${warn && n ? 'is-warn' : ''}">${inner}</div>`;
};
/** One clear thing to do, above everything else on a home. */
export const nextStep = (ic, title, text, button, label = t('role.now')) => html`<section class="next-step" data-pm="1,6"><span class="next-ico">${icon(ic)}</span><div><p class="next-label">${label}</p><h2>${title}</h2>${text ? html`<p>${text}</p>` : ''}</div>${button}</section>`;
/** For a role that cannot make cards itself: why it is empty here, and a sample to look around. */
export const emptyRole = () => html`<section class="first"><div class="first-head"><h2>${t('role.emptyTitle')}</h2><p class="lead sub">${t('role.emptyText')}</p>
  <button type="button" class="btn btn-primary btn-xl" data-demo>${icon('play')}<span>${t('role.sample')}</span></button><p class="hint">${t('land.sampleNote')}</p></div></section>`;
/** Empty states always say where to go next, for those who are allowed to go there. */
export const noCards = (text = t('dose.noCardMadeYet')) => empty(text, isHelper() ? html`<a class="btn btn-primary btn-lg" href="#/create/1">${icon('plus')}<span>${t('common.makeCard')}</span></a>` : html`<p>${t('dose.appearWhenFamilyMakesCard')}</p>`);
export const noMeds = (patient, text = t('common.cardNoConfirmedMedicineYet')) => empty(text, isHelper() ? html`<a class="btn btn-primary" href="#/card/${patient.id}">${icon('cards')}<span>${t('common.seeCard')}</span></a>` : '');
export const bandStyle = (band) => `--band:${band.color};--band-ink:${band.ink}`;
export function bandHead(band, extra = '') {
  return html`<div class="band" style="${bandStyle(band)}" data-pm="4">${icon(band.icon)}<span class="band-label">${band.label}</span>${extra}</div>`;
}
export function labelPill(kind) {
  return kind ? html`<span class="pill pill-${kind}">${kind === 'new' ? t('common.newMedicine') : t('common.changed')}</span>` : '';
}
/** Shown above any card, list or print whose medicines still carry an old instruction. */
export function changeNote(meds, { links = false } = {}) {
  const list = meds.filter(changeState);
  if (!list.length) return '';
  return html`<div class="note danger change-note" role="note" data-pm="7">${icon('warning')}<div>
    <p>${rich('dose.instructionChangingUntilNewOne', { x: list.length === 1 ? t('dose.medicine2') : t('dose.medicines') })}</p>
    <ul class="plain">${list.map((m) => {
      const due = changeState(m) === 'due';
      return html`<li>${bdi(medName(m))}${links
        ? html`<a class="btn btn-secondary btn-sm" href="${due ? `#/create/3?med=${m.id}&to=3` : `#/confirm/${m.patientId}`}">${icon(due ? 'edit' : 'tick')}<span>${due ? t('common.writeNewInstruction') : t('common.confirm')}</span></a>`
        : html`<span>${due ? t('dose.newInstructionStillWritten') : t('dose.notConfirmedYet')}</span>`}</li>`;
    })}</ul></div></div>`;
}
/** A photo, voice or detail that still waits for "ٹھیک ہے". The instruction itself is the same, so nothing is held up. */
export function extrasNote(meds) {
  const list = meds.filter((m) => m.status === 'active' && m.pending && !instructionChanged(m));
  if (!list.length) return '';
  return html`<a class="note link-note" href="#/confirm/${list[0].patientId}" data-pm="7">${icon('tick')}<span>${t('dose.newPhotoVoiceDetailWaiting', { name: list.map((m, i) => html`${i ? t('common.comma') + ' ' : ''}${bdi(medName(m))}`) })}</span></a>`;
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
export const lastUseText = (r) => (r ? t('dose.lastTaken', { atDate: fmtWhen(r.atDate, r.atTime) }) : t('dose.noRecordYet'));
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
  return openSheet({ title: t('dose.prescription'), cls: 'sheet-big', body: html`<img class="rx-photo-big" src="${url}" alt="${t('common.photoPrescription')}">${note(SAFETY.photoNotRead)}` });
}
export function medRowInner(row, url, { ramadan = false, status = null } = {}) {
  const rm = ramadan ? row.med.ramadanMeal?.[row.slot] : '';
  const sn = scheduleNote(row.med);
  return html`${medPhoto(row.med, url)}
    <div class="med-text">
      <div class="med-dose">${rowLine(row)}</div>
      <div class="med-name">${bdi(medName(row.med))}${changeState(row.med) ? html`<span class="pill pill-due">${t('dose.instructionChanging')}</span>` : labelPill(row.label)}</div>
      ${medLabel(row.med) ? html`<div class="med-label">${bdi(medLabel(row.med))}</div>` : ''}
      ${row.slot === 'asneeded' && row.dose?.when ? html`<div class="med-note">${t('common.when', { when: row.dose.when })}</div>` : ''}
      ${foodLine(row.med.food)}
      ${sn ? html`<div class="med-note">${sn}</div>` : ''}
      ${rm ? html`<div class="med-note">${icon('lantern')}<span>${t('common.ramadan', { x: rm === 'sehri' ? t('common.sehri') : t('common.iftar') })}</span></div>` : ''}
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
  if (!groups.length) return html`<div class="empty">${icon('cards')}<p>${t('common.noConfirmedMedicineYet')}</p></div>`;
  return html`<div class="card-view cols">${groups.map((g) => html`<section class="band-group" aria-label="${g.band.label}">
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
    return t('dose.taken2', { atDate: fmtWhen(r.atDate, r.atTime), who, x: other ? ` ${t('dose.amountTime', { dose: doseText(r) })}` : '' });
  }
  const reason = r.reason ? ` (${REASONS[r.reason] || r.reason}${r.reasonText ? ': ' + iso(r.reasonText) : ''})` : '';
  if (r.status === 'notnow') return t('dose.notNow2', { reason, atDate: fmtWhen(r.atDate, r.atTime), who });
  return t('dose.notTakenRecorded', { reason, atDate: fmtWhen(r.atDate, r.atTime), who }); // the time it was written down, not a dose time
}
export function statusBadge(item) {
  if (item.status === 'taken') return html`<span class="status st-taken">${icon('tick-circle')}<span>${t('common.taken')}</span></span>`;
  if (item.status === 'notnow') return html`<span class="status st-notnow">${icon('pause')}<span>${t('common.notNow')}</span></span>`;
  if (item.status === 'missed') return html`<span class="status st-missed">${icon('close')}<span>${t('common.notTaken')}</span></span>`;
  if (item.slot === 'asneeded') return ''; // it has no set time, so it is never "later" or "unrecorded"
  if (item.when === 'late') return html`<span class="status st-late">${icon('help')}<span>${t('common.notRecorded')}</span></span>`;
  if (item.when === 'now') return html`<span class="status st-now">${icon('clock')}<span>${t('dose.now')}</span></span>`;
  return html`<span class="status st-later">${icon('clock')}<span>${t('common.later')}</span></span>`;
}
export function progress(items) {
  const sched = items.filter((i) => i.slot !== 'asneeded');
  return { done: sched.filter((i) => i.status === 'taken').length, total: sched.length };
}
export function patientChooser(patients, activeId, hrefOf) {
  if (patients.length < 2) return '';
  return html`<nav class="patient-tabs" aria-label="${t('dose.choosePatient')}">${patients.map((p) => html`<a class="chip ${p.id === activeId ? 'on' : ''}" href="${hrefOf(p)}" ${p.id === activeId ? html`aria-current="true"` : ''}>${icon('user')}<span>${p.name}</span></a>`)}</nav>`;
}
/** How long the counted stock lasts, in words. '' when it cannot be worked out. */
export function stockPhrase(si) {
  if (!si.tracked) return '';
  if (si.out) return t('dose.medicineRunOut');
  if (si.enough) return si.end < careDay() ? t('dose.writtenCourseOver') : t('dose.enoughUntilLastDay', { date: fmtDate(si.end) });
  if (si.daysLeft === null) return '';
  return si.daysLeft < 1 ? t('dose.medicineLeftLessThanOne') : t('dose.medicineLeftAboutDay', { daysLeft: si.daysLeft });
}
export { fmtClock };

// ---------- the day at a glance ----------
const SLOT_STATE = {
  none: ['', 'dash.sNone'], now: ['clock', 'dash.sNow'], late: ['warning', 'dash.sLate'], later: ['clock', 'dash.sLater'],
  done: ['tick', 'dash.sDone'], notnow: ['pause', 'common.notNow'], missed: ['close', 'common.notTaken'],
};
function slotState(items) {
  if (!items.length) return 'none';
  for (const k of ['now', 'late', 'later']) if (items.some((i) => i.when === k)) return k;
  if (items.every((i) => i.status === 'taken')) return 'done';
  return items.some((i) => i.status === 'notnow') ? 'notnow' : 'missed';
}
/** Morning, afternoon, evening and night with what happened to each. Same colours and signs as the card. */
export function dayStrip(items) {
  return html`<ul class="daystrip" aria-label="${t('dash.dayTitle')}" data-pm="1,4">${BANDS.map((b) => {
    const st = slotState(items.filter((i) => i.slot === b.key && !i.extra));
    const [ic, label] = SLOT_STATE[st];
    return html`<li class="ds is-${st}" style="${bandStyle(b)}">${icon(b.icon)}<strong>${b.label}</strong><span class="ds-st">${ic ? icon(ic) : ''}<span>${t(label)}</span></span></li>`;
  })}</ul>`;
}
/** Everything the overview screens say about one patient, counted from the records. */
export async function patientSummary(p) {
  const meds = await medsOf(p.id, { all: true });
  const items = classify(await dayPlan(p.id, careDay(), meds));
  const planned = items.filter((i) => i.slot !== 'asneeded' && !i.extra);
  let low = 0, expiring = 0;
  for (const m of meds) {
    if (m.status !== 'active') continue;
    const si = await stockInfo(m);
    if (si.low || si.out) low += 1;
    expiring += (m.packages || []).filter((k) => { const e = expiryInfo(k.expiry); return e?.expired || e?.soon; }).length;
  }
  return {
    p, items, focus: focusOf(items), low, expiring, face: await faceOf(p),
    total: planned.length, done: planned.filter((i) => i.status === 'taken').length, left: planned.filter((i) => ['now', 'late', 'later'].includes(i.when)).length,
    active: meds.filter((m) => m.status === 'active' && !courseOver(m)).length,
    drafts: meds.filter((m) => m.status === 'draft' || m.pending).length,
    due: meds.filter((m) => changeState(m) === 'due').length,
    voiced: meds.some((m) => m.audio?.blobId),
  };
}
export function patientCard({ p, items, focus: f, low, face, total, done, drafts, due }) {
  const now = f.now.length ? t('home.now', { medCount: medCount(f.now.length), x: BAND[f.now[0].slot].label })
    : f.next ? `${t('home.nextMedicine')} ${BAND[f.next.slot].label}` : !total ? t('home.noScheduledMedicineToday') : done === total ? t('home.allTodaysScheduledMedicinesTaken') : t('common.noMedicineRightNow');
  const attention = [
    f.late.length && ['warning', `#/today/${p.id}`, html`${medCount(f.late.length, true)} ${t('home.notRecorded')}`],
    drafts && ['tick', `#/confirm/${p.id}`, html`${medCount(drafts)} ${t('home.waitingConfirmation')}`],
    due && ['edit', `#/card/${p.id}`, html`${medCount(due, true)} ${t('home.newInstructionStillWrittenOpen')}`],
    low && ['box', `#/stock/${p.id}`, low === 1 ? t('home.1MedicineRunningOutRun') : t('home.runningOutRunOut', { medCount: medCount(low) })],
  ].filter(Boolean);
  return html`<article class="card patient-card" data-pm="1,6">
    <div class="pc-head">${face || html`<span class="face-ph">${icon('user')}</span>`}<h3>${bdi(p.name)}${p.isDemo ? html`<span class="pill pill-demo">${t('common.sample')}</span>` : ''}</h3>
      <span class="count" aria-label="${t('home.todayTaken', { total, done })}">${t('common.of', { total, done })}</span></div>
    <p class="pc-now">${icon(total && done === total ? 'tick-circle' : 'clock')}<span>${now}</span></p>
    ${dayStrip(items)}
    ${attention.length ? html`<ul class="attention" aria-label="${t('dash.attention')}">${attention.map(([ic, href, text]) => html`<li><a href="${href}">${icon(ic)}<span>${text}</span></a></li>`)}</ul>` : ''}
    <div class="row wrap">
      <a class="btn btn-primary" href="#/today/${p.id}" data-pm="3">${icon('list')}<span>${t('common.todaysMedicines')}</span></a>
      <a class="btn btn-secondary" href="#/card/${p.id}">${icon('cards')}<span>${t('home.card')}</span></a>
      <button type="button" class="btn btn-ghost" data-give="${p.id}">${icon('hand')}<span>${t('common.givePatient')}</span></button>
    </div>
  </article>`;
}
