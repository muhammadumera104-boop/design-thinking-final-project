// Recording doses: taken, not now, not taken, undo. Shared by Today, Patient mode and Missed.
import { t } from '../i18n.js';
import { html, REASONS, AppError, bdi } from '../util.js';
import { icon } from '../icons.js';
import { BAND, careDay, hm, addDays, dateStr, isTime, fmtClock } from '../time.js';
import * as model from '../model.js';
import { SAFETY, errorText } from '../strings.js';
import { openSheet, toast, note, confirmSheet } from '../ui.js';
import { speakText } from '../audio.js';

/** Reason sheet with the four fixed reasons (+ other). Resolves { reason, reasonText } or null. */
export async function askReason(title = t('dose.whyMedicineNotTaken'), { big = false } = {}) {
  const keys = ['forgot', 'refused', 'unwell', 'out'];
  const v = await openSheet({
    title,
    cls: big ? 'sheet-big' : '',
    body: html`<div class="reason-grid" role="group" aria-label="${t('dose.chooseReason')}">
      ${keys.map((k) => html`<button type="button" class="btn btn-secondary btn-lg reason" data-reason="${k}">${REASONS[k]}</button>`)}
      ${big ? '' : html`<button type="button" class="btn btn-ghost reason" data-reason="other">${REASONS.other}</button>`}
    </div>
    <div class="stack" data-other hidden><label class="field"><span class="field-label">${t('dose.writeReason')}</span><input name="other" dir="auto" maxlength="80"></label>
      <button type="button" class="btn btn-primary" data-reason-ok>${icon('tick')}<span>${t('common.ok')}</span></button></div>`,
    onMount: (root, close) => {
      root.addEventListener('click', (e) => {
        const b = e.target.closest('[data-reason]');
        if (b) {
          if (b.dataset.reason === 'other') { root.querySelector('[data-other]').hidden = false; root.querySelector('input[name=other]').focus(); return; }
          close({ reason: b.dataset.reason, reasonText: '' });
        }
        if (e.target.closest('[data-reason-ok]')) close({ reason: 'other', reasonText: root.querySelector('input[name=other]').value.trim() });
      });
    },
  });
  return v || null;
}

/** For a past time slot: when was it actually given? Returns { atDate, atTime } or null. */
export async function askTime(item) {
  const isToday = item.date === careDay();
  const v = await openSheet({
    title: t('dose.whenMedicineGiven'),
    body: html`<p class="lead">${t('dose.medicine', { x: BAND[item.slot].label, name: bdi(model.medName(item.med)) })}</p>
      <label class="field"><span class="field-label">${t('common.time')}</span><input type="time" name="t" value="${isToday ? hm() : ''}" required></label>
      <p class="err" hidden role="alert"></p>
      <button type="button" class="btn btn-primary btn-wide" data-ok>${icon('tick')}<span>${t('dose.record')}</span></button>`,
    onMount: (root, close) => {
      root.querySelector('[data-ok]').addEventListener('click', () => {
        const at = root.querySelector('input[name=t]').value;
        if (!isTime(at)) { const er = root.querySelector('.err'); er.textContent = t('dose.writeTime'); er.hidden = false; return; }
        const h = +at.slice(0, 2);
        const atDate = h < 3 ? addDays(item.date, 1) : item.date;
        if (`${atDate} ${at}` > `${dateStr(new Date())} ${hm()}`) { const er = root.querySelector('.err'); er.textContent = t('dose.futureTimeCannotRecorded'); er.hidden = false; return; }
        close({ atDate, atTime: at });
      });
    },
  });
  return v || null;
}

/** Records "taken". `askWhen`: it was taken earlier, so the real time is asked. Returns the record or null. */
export async function takeItem(item, { patientMode = false, onUndo = null, askWhen = false } = {}) {
  try {
    let opt = {};
    if (item.when === 'later' && item.date === careDay()) {
      const ok = await confirmSheet({
        title: patientMode ? t('dose.notYetTimeMedicine') : t('dose.beforeTime'),
        text: t('dose.notYetTimeMedicineMedicine', { x: BAND[item.slot].label }),
        ok: t('dose.yesTaken'),
        okIcon: 'tick',
        cancel: t('common.no'),
      });
      if (!ok) return null;
    }
    if (item.slot === 'asneeded' && item.taken.length) {
      const last = item.taken[item.taken.length - 1];
      if (Date.now() - last.at < 2 * 60 * 1000) {
        const ok = await confirmSheet({ title: t('dose.recordAgain'), text: t('dose.medicineRecordedJustNowReally', { time: fmtClock(last.atTime) }), ok: t('dose.yesTakenAgain'), cancel: t('common.no') });
        if (!ok) return null;
      }
    }
    if (!patientMode && (askWhen || item.when === 'late' || item.date < careDay())) {
      opt = await askTime(item);
      if (!opt) return null;
      opt.corrects = askWhen;
    }
    const rec = await model.recordDose(item, 'taken', opt);
    if (navigator.vibrate) { try { navigator.vibrate(60); } catch { /* ignore */ } }
    toast(t('dose.taken', { name: model.medName(item.med) }), {
      kind: 'ok',
      action: t('common.undo'),
      timeout: 10000,
      onAction: async () => { await model.undoDose(rec.id); toast(t('dose.recordUndone')); onUndo?.(); },
    });
    if (patientMode) speakText('ui-taken');
    return rec;
  } catch (e) {
    toast(e instanceof AppError ? errorText(e) : t('dose.couldNotRecordedTryAgain'), { kind: 'error' });
    return null;
  }
}

export async function notNowItem(item, { patientMode = false } = {}) {
  const r = await askReason(patientMode ? t('dose.whyNotNow') : t('dose.notNowWhy'), { big: patientMode });
  if (!r) return null;
  try {
    const rec = await model.recordDose(item, 'notnow', r);
    if (patientMode) speakText('ui-notnow');
    const back = await openSheet({
      title: t('dose.recorded'),
      body: html`<p class="lead">${icon('pause')} ${t('dose.notNow')} ${r.reasonText || REASONS[r.reason]}</p>${note(SAFETY.askBoth, 'warn')}`,
      actions: [{ label: t('common.ok'), value: true }, { label: t('common.undoRecord'), value: 'undo', icon: 'undo' }],
    });
    if (back === 'undo') { await model.undoDose(rec.id); toast(t('dose.recordUndone')); }
    return rec;
  } catch (e) {
    toast(e instanceof AppError ? errorText(e) : t('dose.couldNotRecorded'), { kind: 'error' });
    return null;
  }
}

export async function missedItem(item) {
  const r = await askReason(t('dose.medicineNotTakenWhy'));
  if (!r) return null;
  try {
    const rec = await model.recordDose(item, 'missed', r);
    toast(t('dose.recorded2', { missed: SAFETY.missed }), { timeout: 7000 });
    return rec;
  } catch (e) {
    toast(e instanceof AppError ? errorText(e) : t('dose.couldNotRecorded'), { kind: 'error' });
    return null;
  }
}

export async function undoRecord(rec) {
  const ok = await confirmSheet({ title: t('dose.undoRecord'), text: t('dose.recordKeptUndoneIfMedicine'), ok: t('dose.yesUndo'), cancel: t('common.no') });
  if (!ok) return false;
  await model.undoDose(rec.id);
  toast(t('dose.recordUndone'));
  return true;
}
