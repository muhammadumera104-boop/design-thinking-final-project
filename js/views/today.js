import { tr, iso, DIR, LANG_TAG } from '../i18n.js';
import { personName } from '../accounts.js';
import { html, esc, doseText, bdi } from '../util.js';
import { icon } from '../icons.js';
import { BAND, careDay, addDays, fmtDate, dayTitle, fmtWhen, isDate, dateStr, hm } from '../time.js';
import * as model from '../model.js';
import { SAFETY } from '../strings.js';
import { recorderName } from '../state.js';
import { toast, note, safety, on, confirmSheet, copyText, rerender } from '../ui.js';
import { medRowInner, photoMap, statusBadge, recordText, progress, stockPhrase, changeNote, lastUse, lastUseText } from './parts.js';
import { takeItem, notNowItem, missedItem, undoRecord } from './doseactions.js';
import { startPatientMode } from './actions.js';
import { keepForm } from '../keepform.js';
import { printHtml } from '../canvas.js';

function itemRow(i, url, cd, last) {
  const acts = [];
  if (i.date > cd) {
    // Future days are shown for planning only; nothing can be recorded for them.
  } else if (i.slot === 'asneeded') {
    acts.push(html`<button type="button" class="btn btn-primary" data-act="take">${icon('tick')}<span>${i.date < cd ? tr('اس دن لی تھی') : tr('ابھی لی')}</span></button>`);
  } else if (i.when === 'now' || i.when === 'later') {
    acts.push(html`<button type="button" class="btn btn-primary" data-act="take">${icon('tick')}<span>لے لی</span></button>`);
    acts.push(html`<button type="button" class="btn btn-secondary" data-act="notnow">${icon('pause')}<span>ابھی نہیں</span></button>`);
  } else if (i.when === 'late') {
    acts.push(html`<button type="button" class="btn btn-primary" data-act="take">${icon('tick')}<span>لے لی تھی</span></button>`);
    acts.push(html`<button type="button" class="btn btn-secondary" data-act="missed">${icon('close')}<span>نہیں لی</span></button>`);
  } else if (i.status === 'notnow' && i.date === cd) {
    acts.push(html`<button type="button" class="btn btn-primary" data-act="take">${icon('tick')}<span>اب لے لی</span></button>`);
  } else if (i.status === 'notnow' || i.status === 'missed') {
    acts.push(html`<button type="button" class="btn btn-secondary" data-act="took">${icon('tick')}<span>دراصل لے لی تھی</span></button>`);
  }
  const recs = i.records.filter((r) => !r.undone);
  return html`<article class="today-item when-${i.when} st-${i.status}" style="--band:${BAND[i.slot].color};--band-ink:${BAND[i.slot].ink}" data-key="${i.key}">
    <div class="ti-band">${icon(BAND[i.slot].icon)}<span>${BAND[i.slot].label}</span>${statusBadge(i)}</div>
    <div class="med-row flat">${medRowInner({ ...i, med: i.v || i.med }, url)}</div>
    ${recs.length ? html`<ul class="plain records">${recs.map((r) => html`<li>${recordText(r, i.dose)} <button type="button" class="btn btn-ghost btn-sm" data-undo="${r.id}">${icon('undo')}<span>واپس کریں</span></button></li>`)}</ul>` : ''}
    ${last !== undefined && !recs.length ? html`<p class="med-note">${icon('history')}<span>${lastUseText(last)}</span></p>` : ''}
    ${acts.length ? html`<div class="row wrap ti-acts" data-pm="3,6">${acts}</div>` : ''}
  </article>`;
}

export async function todayView({ params, query }) {
  const patient = await model.getPatient(params.pid);
  if (!patient) return { redirect: '#/cards' };
  const cd = careDay();
  const day = isDate(query.get('d')) ? query.get('d') : cd;
  const meds = await model.medsOf(patient.id, { all: true });
  const items = model.classify(await model.dayPlan(patient.id, day, meds));
  const photos = await photoMap(meds);
  const prog = progress(items);
  const lastUses = {};
  if (day === cd) for (const i of items) if (i.slot === 'asneeded') lastUses[i.key] = await lastUse(i.med.id);
  const groups = [
    ['now', tr('ابھی کی دوا'), 'clock', items.filter((i) => i.when === 'now')],
    ['late', tr('اندراج نہیں ہوا'), 'warning', items.filter((i) => i.when === 'late')],
    ['later', day > cd ? tr('اس دن کی دوائیں') : tr('بعد میں'), 'clock', items.filter((i) => i.when === 'later')],
    ['done', tr('اندراج ہو گیا'), 'tick-circle', items.filter((i) => i.when === 'done')],
    ['asneeded', tr('ضرورت کے وقت'), 'asneeded', day > cd ? [] : items.filter((i) => i.when === 'asneeded')],
  ].filter((g) => g[3].length);
  const byKey = Object.fromEntries(items.map((i) => [i.key, i]));
  const dayLink = (d) => (d === cd ? `#/today/${patient.id}` : `#/today/${patient.id}?d=${d}`);
  return {
    title: tr`آج کی دوائیں — ${patient.name}`,
    help: 'today',
    nav: 'cards',
    back: `#/card/${patient.id}`,
    refresh: day === cd ? 60 : 0,
    html: html`<section class="page today">
      <div class="page-head"><h1>${bdi(patient.name)}</h1>
        <p class="sub">${dayTitle(day, cd)}</p></div>
      <nav class="day-nav" aria-label="دن بدلیں">
        <a class="btn btn-ghost btn-sm" href="${dayLink(addDays(day, -1))}">${icon('back')}<span>پچھلا دن</span></a>
        ${day !== cd ? html`<a class="btn btn-secondary btn-sm" href="${dayLink(cd)}">آج</a>` : ''}
        <a class="btn btn-ghost btn-sm" href="${dayLink(addDays(day, 1))}"><span>اگلا دن</span>${icon('next')}</a>
      </nav>
      ${day >= cd ? changeNote(meds, { links: true }) : ''}
      ${day <= cd && prog.total ? html`<div class="progress-box" data-pm="1,2" role="status">
        <span class="big-num">${prog.total} میں سے ${prog.done}</span><span>${day === cd ? tr('آج') : tr('اس دن')} کی مقررہ دوائیں لی گئیں</span>
        <span class="bar" aria-hidden="true"><span style="width:${prog.total ? Math.round((prog.done / prog.total) * 100) : 0}%"></span></span>
      </div>` : ''}
      ${day === cd ? html`<div class="row wrap">
        <button type="button" class="btn btn-primary" data-act="give">${icon('hand')}<span>مریض کو دیں</span></button>
        <a class="btn btn-secondary" href="#/handover/${patient.id}">${icon('family')}<span>ذمہ داری سونپیں</span></a></div>` : ''}
      ${groups.length ? groups.map(([key, title, ic, list]) => html`<section class="today-group g-${key}" aria-labelledby="tg-${key}">
        <h2 id="tg-${key}" class="section-title">${icon(ic)}<span>${title}</span><span class="count">${list.length}</span></h2>
        ${key === 'late' ? note(SAFETY.missed, 'warn') : ''}
        ${list.map((i) => itemRow(i, photos[i.med.id], cd, lastUses[i.key]))}
      </section>`) : html`<div class="empty">${icon('calendar')}<p>اس دن کے لیے کوئی دوا نہیں۔</p></div>`}
      ${safety(SAFETY.notDoctor)}
    </section>`,
    mount(root) {
      return on(root, 'click', '[data-act], [data-undo]', async (e, el) => {
        if (el.dataset.act === 'give') { startPatientMode(patient); return; }
        if (el.dataset.undo) {
          const item = items.find((i) => i.records.some((r) => r.id === el.dataset.undo));
          const rec = item?.records.find((r) => r.id === el.dataset.undo);
          if (rec && (await undoRecord(rec))) rerender();
          return;
        }
        const item = byKey[el.closest('[data-key]')?.dataset.key];
        if (!item) return;
        el.disabled = true;
        let done = null;
        if (el.dataset.act === 'take') done = await takeItem(item, { onUndo: rerender });
        if (el.dataset.act === 'took') done = await takeItem(item, { askWhen: true, onUndo: rerender });
        if (el.dataset.act === 'notnow') done = await notNowItem(item);
        if (el.dataset.act === 'missed') done = await missedItem(item);
        el.disabled = false;
        if (done) rerender();
      });
    },
  };
}

// ---------- handover ----------
function summaryText(patient, items, stockLines, meds) {
  const changing = meds.filter(model.changeState), waiting = model.waitingMeds(meds);
  const line = (i) => `• ${BAND[i.slot].label}: ${iso(model.medName(i.med))}${i.last ? '' : ` — ${doseText(i.dose)}`}${i.last ? ' — ' + recordText(i.last, i.dose) : ''}`;
  const parts = [tr`دوائی کارڈ — ${patient.name} — ${fmtDate(careDay(), { weekday: true })}`];
  const sec = (title, list) => { if (list.length) parts.push(`\n${title}:\n${list.map(line).join('\n')}`); };
  sec(tr('دی گئیں'), items.filter((i) => i.status === 'taken' && i.slot !== 'asneeded'));
  sec(tr('ابھی نہیں / نہیں لی'), items.filter((i) => i.status === 'notnow' || i.status === 'missed'));
  sec(tr('اندراج نہیں ہوا'), items.filter((i) => i.when === 'late'));
  sec(tr('ابھی یا بعد میں دینی ہیں'), items.filter((i) => i.when === 'now' || i.when === 'later'));
  const asn = items.filter((i) => i.slot === 'asneeded' && i.taken.length);
  if (asn.length) parts.push(tr`\nضرورت کے وقت والی دوا:\n${asn.map((i) => tr`• ${model.medName(i.med)}: ${i.taken.length} بار`).join('\n')}`);
  if (changing.length) parts.push(tr`\nتوجہ — ہدایت بدل رہی ہے، پہلے پرچی دیکھیں:\n${changing.map((m) => `• ${iso(model.medName(m))}`).join('\n')}`);
  if (waiting.length) parts.push(tr`\nتصدیق باقی ہے، ابھی کارڈ پر نہیں:\n${waiting.map((m) => `• ${iso(model.medName(m))}`).join('\n')}`);
  if (stockLines.length) parts.push(tr`\nاسٹاک:\n${stockLines.join('\n')}`);
  if (patient.handoverNote) parts.push(tr`\nنوٹ (${personName(patient.handoverBy || '')}): ${patient.handoverNote}`);
  parts.push(`\n${SAFETY.askBoth}`);
  return parts.join('\n');
}

export async function handoverView({ params }) {
  const patient = await model.getPatient(params.pid);
  if (!patient) return { redirect: '#/cards' };
  const meds = await model.medsOf(patient.id, { all: true });
  const items = model.classify(await model.dayPlan(patient.id, careDay(), meds));
  const stockLines = [];
  for (const m of meds.filter((x) => x.status === 'active')) {
    const si = await model.stockInfo(m);
    if (si.tracked && (si.low || si.out)) stockLines.push(`• ${iso(model.medName(m))}: ${stockPhrase(si)}`);
  }
  const build = () => summaryText(patient, items, stockLines, meds);
  return {
    title: tr('ذمہ داری سونپیں'),
    help: 'handover',
    nav: 'cards',
    back: `#/today/${patient.id}`,
    html: html`<section class="page handover"><h1>ذمہ داری سونپیں — ${bdi(patient.name)}</h1>
      <p class="lead">اگلے شخص کے لیے آج کی صورتحال:</p>
      <pre class="summary-box" dir="${DIR}">${build()}</pre>
      <form id="ho" class="stack">
        <label class="field"><span class="field-label">اگلے شخص کے لیے نوٹ</span><textarea name="note" rows="3" dir="auto" maxlength="500">${patient.handoverNote || ''}</textarea>
          ${patient.handoverAt ? html`<span class="hint">آخری نوٹ: ${personName(patient.handoverBy)} · ${fmtWhen(dateStr(new Date(patient.handoverAt)), hm(new Date(patient.handoverAt)))}</span>` : ''}</label>
        <button class="btn btn-primary" type="submit">${icon('tick')}<span>نوٹ محفوظ کریں</span></button>
      </form>
      <div class="row wrap">
        <button type="button" class="btn btn-secondary" data-act="share">${icon('share')}<span>بھیجیں</span></button>
        <button type="button" class="btn btn-secondary" data-act="copy">${icon('copy')}<span>کاپی کریں</span></button>
        <button type="button" class="btn btn-secondary" data-act="print">${icon('print')}<span>پرنٹ</span></button>
      </div>
      ${note(tr('بھیجنے سے پہلے دیکھ لیں: اس میں مریض کا نام اور دوائیں ہیں۔'))}
      ${note(tr('دوسرے فون پر یہ اندراج خود نہیں پہنچتا، کیونکہ سب کچھ صرف اسی فون میں ہے۔ یا تو یہ خلاصہ بھیجیں یا یہی فون اگلے شخص کو دیں۔'), 'warn')}
    </section>`,
    mount(root) {
      const form = root.querySelector('#ho');
      const keep = keepForm(form, `ho:${patient.id}`);
      /** Also used before sending, so a note that was typed but not saved is never left out. */
      const saveNote = async () => {
        const value = form.elements.namedItem('note').value.trim();
        if (value === (patient.handoverNote || '')) return false;
        Object.assign(patient, { handoverNote: value, handoverBy: recorderName(), handoverAt: Date.now() });
        await model.savePatient(patient);
        await keep.clear();
        return true;
      };
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        await saveNote();
        toast(tr('نوٹ محفوظ ہو گیا۔'), { kind: 'ok' });
        rerender();
      });
      const off = on(root, 'click', '[data-act]', async (e, el) => {
        const a = el.dataset.act;
        const saved = await saveNote();
        const text = build();
        if (a === 'copy') toast((await copyText(text)) ? tr('کاپی ہو گیا۔') : tr('کاپی نہیں ہو سکا۔'));
        if (a === 'print') printHtml(`<div class="print-doc" dir="${DIR}" lang="${LANG_TAG}"><pre>${esc(text)}</pre></div>`, tr`آج کی دوائیں — ${patient.name}`);
        if (a === 'share' && (await confirmSheet({ title: tr('بھیجیں؟'), text: tr('یہ پیغام مریض کے نام اور دواؤں کے ساتھ بھیجا جائے گا۔'), ok: tr('ہاں، بھیجیں'), okIcon: 'share' }))) {
          if (navigator.share) { try { await navigator.share({ title: tr('دوائی کارڈ'), text }); } catch { /* cancelled */ } }
          else toast((await copyText(text)) ? tr('اس براؤزر میں بھیجنے کی سہولت نہیں۔ پیغام کاپی ہو گیا ہے، واٹس ایپ میں چسپاں کریں۔') : tr('پیغام کاپی نہیں ہو سکا۔ اوپر سے خود چن کر کاپی کریں۔'), { timeout: 8000 });
        }
        if (saved) rerender();
      });
      return () => { off(); keep.stop(); };
    },
  };
}

