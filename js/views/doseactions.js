// Recording doses: taken, not now, not taken, undo. Shared by Today, Patient mode and Missed.
import { tr } from '../i18n.js';
import { html, REASONS, AppError, bdi } from '../util.js';
import { icon } from '../icons.js';
import { BAND, careDay, hm, addDays, dateStr, isTime, fmtClock } from '../time.js';
import * as model from '../model.js';
import { SAFETY, errorText } from '../strings.js';
import { openSheet, toast, note, confirmSheet } from '../ui.js';
import { speakText } from '../audio.js';

/** Reason sheet with the four fixed reasons (+ other). Resolves { reason, reasonText } or null. */
export async function askReason(title = tr('دوا کیوں نہیں لی؟'), { big = false } = {}) {
  const keys = ['forgot', 'refused', 'unwell', 'out'];
  const v = await openSheet({
    title,
    cls: big ? 'sheet-big' : '',
    body: html`<div class="reason-grid" role="group" aria-label="وجہ چنیں">
      ${keys.map((k) => html`<button type="button" class="btn btn-secondary btn-lg reason" data-reason="${k}">${REASONS[k]}</button>`)}
      ${big ? '' : html`<button type="button" class="btn btn-ghost reason" data-reason="other">${REASONS.other}</button>`}
    </div>
    <div class="stack" data-other hidden><label class="field"><span class="field-label">وجہ لکھیں</span><input name="other" dir="auto" maxlength="80"></label>
      <button type="button" class="btn btn-primary" data-reason-ok>${icon('tick')}<span>ٹھیک ہے</span></button></div>`,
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
    title: tr('دوا کب دی تھی؟'),
    body: html`<p class="lead">${BAND[item.slot].label} کی دوا: ${bdi(model.medName(item.med))}</p>
      <label class="field"><span class="field-label">وقت</span><input type="time" name="t" value="${isToday ? hm() : ''}" required></label>
      <p class="err" hidden role="alert"></p>
      <button type="button" class="btn btn-primary btn-wide" data-ok>${icon('tick')}<span>درج کریں</span></button>`,
    onMount: (root, close) => {
      root.querySelector('[data-ok]').addEventListener('click', () => {
        const t = root.querySelector('input[name=t]').value;
        if (!isTime(t)) { const er = root.querySelector('.err'); er.textContent = tr('وقت لکھیں۔'); er.hidden = false; return; }
        const h = +t.slice(0, 2);
        const atDate = h < 3 ? addDays(item.date, 1) : item.date;
        if (`${atDate} ${t}` > `${dateStr(new Date())} ${hm()}`) { const er = root.querySelector('.err'); er.textContent = tr('آنے والا وقت درج نہیں ہو سکتا۔'); er.hidden = false; return; }
        close({ atDate, atTime: t });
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
        title: patientMode ? tr('اس دوا کا وقت ابھی نہیں آیا') : tr('وقت سے پہلے؟'),
        text: tr`${BAND[item.slot].label} کی دوا کا وقت ابھی نہیں آیا۔ کیا یہ دوا ابھی لے لی ہے؟`,
        ok: tr('ہاں، لے لی'),
        okIcon: 'tick',
        cancel: tr('نہیں'),
      });
      if (!ok) return null;
    }
    if (item.slot === 'asneeded' && item.taken.length) {
      const last = item.taken[item.taken.length - 1];
      if (Date.now() - last.at < 2 * 60 * 1000) {
        const ok = await confirmSheet({ title: tr('دوبارہ درج کریں؟'), text: tr`یہ دوا ابھی ${fmtClock(last.atTime)} پر درج ہوئی ہے۔ کیا واقعی دوبارہ لی ہے؟`, ok: tr('ہاں، دوبارہ لی'), cancel: tr('نہیں') });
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
    toast(tr`لے لی — ${model.medName(item.med)}`, {
      kind: 'ok',
      action: tr('واپس کریں'),
      timeout: 10000,
      onAction: async () => { await model.undoDose(rec.id); toast(tr('اندراج واپس ہو گیا۔')); onUndo?.(); },
    });
    if (patientMode) speakText('ui-taken');
    return rec;
  } catch (e) {
    toast(e instanceof AppError ? errorText(e) : tr('درج نہیں ہو سکا۔ دوبارہ کوشش کریں۔'), { kind: 'error' });
    return null;
  }
}

export async function notNowItem(item, { patientMode = false } = {}) {
  const r = await askReason(patientMode ? tr('ابھی کیوں نہیں؟') : tr('ابھی نہیں — وجہ؟'), { big: patientMode });
  if (!r) return null;
  try {
    const rec = await model.recordDose(item, 'notnow', r);
    if (patientMode) speakText('ui-notnow');
    const back = await openSheet({
      title: tr('درج ہو گیا'),
      body: html`<p class="lead">${icon('pause')} ابھی نہیں — ${r.reasonText || REASONS[r.reason]}</p>${note(SAFETY.askBoth, 'warn')}`,
      actions: [{ label: tr('ٹھیک ہے'), value: true }, { label: tr('اندراج واپس کریں'), value: 'undo', icon: 'undo' }],
    });
    if (back === 'undo') { await model.undoDose(rec.id); toast(tr('اندراج واپس ہو گیا۔')); }
    return rec;
  } catch (e) {
    toast(e instanceof AppError ? errorText(e) : tr('درج نہیں ہو سکا۔'), { kind: 'error' });
    return null;
  }
}

export async function missedItem(item) {
  const r = await askReason(tr('دوا نہیں لی — وجہ؟'));
  if (!r) return null;
  try {
    const rec = await model.recordDose(item, 'missed', r);
    toast(tr`درج ہو گیا۔ ${SAFETY.missed}`, { timeout: 7000 });
    return rec;
  } catch (e) {
    toast(e instanceof AppError ? errorText(e) : tr('درج نہیں ہو سکا۔'), { kind: 'error' });
    return null;
  }
}

export async function undoRecord(rec) {
  const ok = await confirmSheet({ title: tr('اندراج واپس کریں؟'), text: tr('یہ اندراج "واپس کیا گیا" کے طور پر محفوظ رہے گا۔ اگر دوا لی گئی تھی تو اسٹاک بھی واپس ہو جائے گا۔'), ok: tr('ہاں، واپس کریں'), cancel: tr('نہیں') });
  if (!ok) return false;
  await model.undoDose(rec.id);
  toast(tr('اندراج واپس ہو گیا۔'));
  return true;
}
