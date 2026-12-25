// Reminders, unrecorded doses, the 3-question learning test and Ramadan labels.
import { tr } from '../i18n.js';
import { html, raw, FOOD, doseText, medCount, bdi } from '../util.js';
import { icon } from '../icons.js';
import { BANDS, BAND, careDay, addDays, fmtDate, dayTitle, today } from '../time.js';
import * as model from '../model.js';
import { SAFETY, QUIZ } from '../strings.js';
import { setting, setSetting, canEdit, role } from '../state.js';
import { toast, note, safety, on, download, rerender } from '../ui.js';
import { startReminders, buildICS } from '../reminders.js';
import { speakText, speakItems, stopAll } from '../audio.js';
import { photoMap, medPhoto, recordText, statusBadge, noCards, noMeds } from './parts.js';
import { keepForm } from '../keepform.js';
import { daysNote } from '../carddata.js';
import { takeItem, missedItem, undoRecord } from './doseactions.js';

const homeOf = () => ({ doctor: '#/doctor', pharmacist: '#/pharmacist' }[role()] || '#/more');

// ---------------- reminders ----------------
export async function reminders() {
  const patients = await model.listPatients();
  const rows = [];
  for (const p of patients) {
    const meds = await model.currentMeds(p.id);
    const timed = meds.filter((m) => m.schedule.mode === 'scheduled' && model.slotList(m).some((s) => s.time));
    rows.push({ p, meds, timed: timed.length });
  }
  const supported = 'Notification' in window;
  const perm = supported ? Notification.permission : 'unsupported';
  const on1 = !!setting('inAppReminders', false);
  return {
    title: tr('یاد دہانی'),
    help: 'reminders',
    nav: 'more',
    back: '#/more',
    html: html`<section class="page">
      <h1>یاد دہانی</h1>
      <article class="card" data-pm="1,7">
        <h2>${icon('calendar')}<span>بہتر طریقہ: فون کا کیلنڈر الارم</span></h2>
        <p>جن دواؤں کا ٹھیک وقت لکھا ہے، ان کی کیلنڈر فائل بنائیں اور فون کے کیلنڈر میں کھولیں۔ پھر ایپ بند ہو تب بھی فون کا کیلنڈر یاد دلا سکتا ہے۔</p>
        ${note(tr('یہ بھی ضمانت نہیں: خاموش فون، ختم بیٹری یا کیلنڈر کی سیٹنگ سے الارم رہ سکتا ہے۔ لگانے کے بعد ایک بار آزما کر دیکھ لیں۔'), 'warn')}
        ${note(tr('صرف وہ دوائیں کیلنڈر میں جائیں گی جن کا ٹھیک وقت (جیسے صبح 8:00) لکھا ہے۔ ایپ خود کوئی وقت طے نہیں کرتی۔'))}
        ${rows.length ? html`<ul class="list">${rows.map(({ p, timed }) => html`<li class="list-row">
          <span class="lc-main"><strong>${bdi(p.name)}</strong><span class="lc-sub">${medCount(timed)} جن کا ٹھیک وقت لکھا ہے</span></span>
          ${timed ? html`<button type="button" class="btn btn-primary" data-ics="${p.id}">${icon('download')}<span>کیلنڈر فائل</span></button>` : html`<a class="btn btn-ghost" href="#/card/${p.id}">${icon('edit')}<span>وقت لکھیں</span></a>`}
        </li>`)}</ul>` : noCards()}
        <label class="check"><input type="checkbox" id="ics-names"><span>کیلنڈر میں دوا کا نام بھی لکھیں (فون دیکھنے والا ہر شخص نام پڑھ سکے گا)</span></label>
      </article>
      <article class="card">
        <h2>${icon('bell')}<span>ایپ کے اندر یاد دہانی</span></h2>
        ${note(tr('یہ یاد دہانی صرف تب آتی ہے جب ایپ کھلی ہو یا تھوڑی دیر پہلے کھولی گئی ہو۔ کئی فون پس منظر میں ایپ بند کر دیتے ہیں۔ اس پر بھروسہ نہ کریں، کیلنڈر الارم لگائیں۔'), 'warn')}
        ${!supported ? html`<p>اس براؤزر میں نوٹیفکیشن کی سہولت نہیں۔</p>` : html`
          <p>اجازت: <strong>${{ granted: tr('مل گئی'), denied: tr('نہیں ملی (فون کی سیٹنگ سے بدلیں)'), default: tr('ابھی نہیں مانگی') }[perm] || perm}</strong></p>
          <label class="switch"><input type="checkbox" data-set="inAppReminders" ${on1 ? raw('checked') : ''} ${perm === 'denied' ? raw('disabled') : ''}><span>ایپ کے اندر یاد دہانی چلائیں</span></label>
          <label class="switch"><input type="checkbox" data-set="reminderNames" ${setting('reminderNames', false) ? raw('checked') : ''}><span>نوٹیفکیشن میں دوا کا نام دکھائیں</span></label>`}
      </article>
      ${safety(SAFETY.noGuess)}
    </section>`,
    mount(root) {
      return on(root, 'click', '[data-ics], [data-set]', async (e, el) => {
        if (el.dataset.ics) {
          const p = rows.find((r) => r.p.id === el.dataset.ics);
          const withMedName = root.querySelector('#ics-names').checked;
          const { text, count } = buildICS(p.p, p.meds, { withMedName });
          if (!count) { toast(tr('کوئی دوا ٹھیک وقت کے ساتھ نہیں ملی۔')); return; }
          download(new Blob([text], { type: 'text/calendar;charset=utf-8' }), `dawai-card-${today()}.ics`);
          toast(tr`${count} الارم والی فائل بن گئی۔ اسے کھول کر کیلنڈر میں شامل کریں۔`, { kind: 'ok', timeout: 8000 });
        }
        if (el.dataset.set) {
          const key = el.dataset.set;
          if (key === 'inAppReminders' && el.checked && Notification.permission !== 'granted') {
            const res = await Notification.requestPermission();
            if (res !== 'granted') { el.checked = false; toast(tr('اجازت نہیں ملی۔ کیلنڈر الارم استعمال کریں۔'), { kind: 'error' }); rerender(); return; }
          }
          await setSetting(key, el.checked);
          startReminders();
          toast(tr('محفوظ ہو گیا۔'), { kind: 'ok' });
          if (key === 'inAppReminders') rerender();
        }
      });
    },
  };
}

// ---------------- unrecorded / not taken (last 14 days) ----------------
export async function missed({ params }) {
  const patient = await model.getPatient(params.pid);
  if (!patient) return { redirect: homeOf() };
  const to = careDay(), from = addDays(to, -13);
  const { meds, days } = await model.rangePlans(patient.id, from, to);
  const photos = await photoMap(meds);
  const edit = canEdit();
  const list = days.slice().reverse().map((d) => ({ date: d.date, items: d.items.filter((i) => i.slot !== 'asneeded' && (i.when === 'late' || i.status === 'missed' || i.status === 'notnow')) })).filter((d) => d.items.length);
  const byKey = new Map(list.flatMap((d) => d.items.map((i) => [`${i.date}|${i.key}`, i])));
  return {
    title: tr('جن کا اندراج نہیں ہوا'),
    help: 'missed',
    nav: 'more',
    back: edit ? '#/more' : homeOf(),
    html: html`<section class="page">
      <h1>پچھلے 14 دن — ${bdi(patient.name)}</h1>
      ${safety(SAFETY.missed)}
      ${list.length ? list.map((d) => html`<section class="day-block">
        <h2 class="section-title">${icon('calendar')}<span>${dayTitle(d.date, to)}</span></h2>
        ${d.items.map((i) => html`<article class="today-item st-${i.status} when-${i.when}" style="--band:${BAND[i.slot].color}" data-k="${i.date}|${i.key}">
          <div class="ti-band">${icon(BAND[i.slot].icon)}<span>${BAND[i.slot].label}</span>${statusBadge(i)}</div>
          <div class="med-row flat">${medPhoto(i.med, photos[i.med.id])}<div class="med-text"><div class="med-name">${bdi(model.medName(i.v || i.med))}</div><div class="med-dose">${doseText(i.dose)}</div></div></div>
          ${i.last ? html`<p class="records">${recordText(i.last, i.dose)}</p>` : ''}
          ${edit ? html`<div class="row wrap">
            ${i.status !== 'taken' ? html`<button type="button" class="btn btn-secondary" data-act="take">${icon('tick')}<span>دراصل لے لی تھی</span></button>` : ''}
            ${i.when === 'late' ? html`<button type="button" class="btn btn-ghost" data-act="missed">${icon('close')}<span>نہیں لی — وجہ لکھیں</span></button>` : ''}
            ${i.last ? html`<button type="button" class="btn btn-ghost" data-act="undo">${icon('undo')}<span>اندراج واپس کریں</span></button>` : ''}
          </div>` : ''}
        </article>`)}
      </section>`) : html`<div class="empty">${icon('tick-circle')}<p>پچھلے 14 دنوں میں ہر مقررہ دوا کا اندراج موجود ہے۔</p></div>`}
    </section>`,
    mount(root) {
      return on(root, 'click', '[data-act]', async (e, el) => {
        const item = byKey.get(el.closest('[data-k]').dataset.k);
        if (!item) return;
        el.disabled = true;
        let ok = false;
        if (el.dataset.act === 'take') ok = !!(await takeItem(item, { askWhen: true, onUndo: rerender }));
        if (el.dataset.act === 'missed') ok = !!(await missedItem(item));
        if (el.dataset.act === 'undo') ok = await undoRecord(item.last);
        el.disabled = false;
        if (ok) rerender();
      });
    },
  };
}

// ---------------- learning test: three "which picture?" questions built only from this card ----------------
const shuffle = (a) => { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };
const DAY_KEYS = [...BANDS.map((b) => b.key), 'asneeded'];

/** Every question has exactly one right picture among its options, so one tap is always a clear answer. */
export function buildQuiz(meds) {
  const takes = (m, k) => (m.schedule.mode === 'asneeded' ? k === 'asneeded' : !!m.schedule.slots[k]?.on);
  const sched = meds.filter((m) => m.schedule.mode === 'scheduled');
  const asn = meds.filter((m) => m.schedule.mode === 'asneeded');
  const food = (k) => meds.filter((m) => m.food === k);
  const found = [];
  const used = new Set();
  const which = (key, right, wrong) => {
    if (found.length >= 3 || !right.length || !wrong.length) return;
    const fresh = right.filter((m) => !used.has(m.id));
    const m = shuffle(fresh.length ? fresh : right)[0];
    used.add(m.id);
    found.push({ kind: 'which', key, med: m, right: m.id, options: shuffle([m, ...shuffle(wrong).slice(0, 3)]) });
  };
  for (const b of shuffle(BANDS)) which(b.key, sched.filter((m) => takes(m, b.key)), sched.filter((m) => !takes(m, b.key)));
  which('asneeded', asn, sched);
  which('before', food('before'), food('after'));
  which('after', food('after'), food('before'));
  const quiz = found.sort((a, b) => DAY_KEYS.indexOf(a.key) - DAY_KEYS.indexOf(b.key));
  // A small card has too few pictures to choose from: ask about one medicine instead.
  for (const m of shuffle(meds)) {
    const right = shuffle(DAY_KEYS.filter((k) => takes(m, k)))[0];
    const wrong = shuffle(BANDS.map((b) => b.key).filter((k) => !takes(m, k))).slice(0, 3);
    if (quiz.length < 3 && right && wrong.length) quiz.push({ kind: 'when', key: 'when', med: m, right, options: DAY_KEYS.filter((k) => k === right || wrong.includes(k)) });
    if (quiz.length < 3 && FOOD[m.food]) quiz.push({ kind: 'food', key: 'food', med: m, right: m.food, options: ['before', 'after', 'none'] });
  }
  return quiz;
}

export async function learn({ params }) {
  const patient = await model.getPatient(params.pid);
  if (!patient) return { redirect: '#/more' };
  const meds = await model.currentMeds(patient.id);
  const photos = await photoMap(meds);
  const last = setting(`learn:${patient.id}`, null);
  const quiz = buildQuiz(meds);
  const base = { title: tr('تین سوال'), help: 'learn', nav: 'more', back: '#/more' };
  if (!quiz.length) {
    return { ...base, html: html`<section class="page"><h1>تین سوال</h1>${noMeds(patient)}</section>` };
  }
  /** The instruction that belongs to the right answer: shown, and played when the answer was wrong. */
  const slotOf = (q) => { const all = model.slotList(q.med); return all.find((s) => s.slot === (q.kind === 'when' ? q.right : q.key)) || all[0]; };
  const told = (q) => { const s = slotOf(q); return `${BAND[s.slot].label}: ${doseText(s.dose)} · ${FOOD[q.med.food]?.label || ''}`; };
  const option = (q, o) => {
    if (q.kind === 'which') return html`<button type="button" class="quiz-opt" data-pick="${o.id}">${medPhoto(o, photos[o.id])}<span class="qo-name">${bdi(model.medName(o))}</span></button>`;
    if (q.kind === 'food') return html`<button type="button" class="quiz-opt" data-pick="${o}">${icon(FOOD[o].icon)}<span class="qo-name">${FOOD[o].label}</span></button>`;
    return html`<button type="button" class="quiz-opt" data-pick="${o}"><span class="qo-band" style="--band:${BAND[o].color};--band-ink:${BAND[o].ink}">${icon(BAND[o].icon)}<span>${BAND[o].label}</span></span></button>`;
  };
  const question = (q, n) => html`<p class="step-count">سوال ${n + 1} (کل ${quiz.length})</p>
    <article class="card quiz-q" data-pm="1,2,4">
      <div class="row q-head"><h2 id="q-text" tabindex="-1">${QUIZ[q.key]}</h2>
        <button type="button" class="icon-btn" data-act="say" aria-label="سوال سنیں">${icon('speaker')}</button></div>
      ${q.kind === 'which' ? '' : html`<div class="quiz-med">${medPhoto(q.med, photos[q.med.id])}<strong>${bdi(model.medName(q.med))}</strong></div>`}
      <p class="hint q-hint">${q.kind === 'which' ? tr('درست تصویر پر دبائیں۔') : tr('درست جواب پر دبائیں۔')}</p>
      <div class="quiz-options ${q.kind === 'food' ? 'one' : ''}" role="group" aria-labelledby="q-text">${q.options.map((o) => option(q, o))}</div>
      <div class="quiz-answer" role="status"></div>
    </article>`;
  const result = (wrong) => html`<div class="success" role="status" data-pm="2">${icon(wrong.length ? 'cards' : 'tick-circle', { cls: 'success-ic' })}
      <h2 id="q-text" tabindex="-1">${quiz.length} میں سے ${quiz.length - wrong.length} درست</h2>
      <p>${wrong.length ? tr('نیچے والی دوائیں کارڈ پر دوبارہ ساتھ بیٹھ کر دیکھیں۔') : tr('کارڈ سمجھ آ گیا ہے۔')}</p></div>
    ${wrong.length ? html`<ul class="list">${wrong.map((q) => html`<li><a class="list-row" href="#/med/${q.med.id}">${medPhoto(q.med, photos[q.med.id], 'lc-photo')}<span class="lc-main"><strong>${bdi(model.medName(q.med))}</strong><span class="lc-sub">${told(q)}</span></span>${icon('next')}</a></li>`)}</ul>` : ''}
    <button type="button" class="btn btn-primary btn-lg btn-wide" data-act="again">${icon('refresh')}<span>دوبارہ کریں</span></button>
    <a class="btn btn-secondary btn-wide" href="#/card/${patient.id}">${icon('cards')}<span>کارڈ دیکھیں</span></a>`;
  return {
    ...base,
    html: html`<section class="page learn">
      <h1>کارڈ سمجھ آیا؟</h1>
      ${last ? html`<p class="hint">پچھلی بار (${fmtDate(last.date)}): ${last.total} میں سے ${last.score} درست</p>` : ''}
      <div id="quiz" class="stack">${question(quiz[0], 0)}</div>
    </section>`,
    mount(root) {
      const box = root.querySelector('#quiz');
      const wrong = [];
      let n = 0, answered = false;
      const play = async (q) => {
        const el = box.querySelector('.is-right') || box.querySelector('.quiz-med');
        el?.classList.add('speaking');
        const s = slotOf(q);
        const r = await speakItems([{ ...s, med: q.med, v: q.med }]);
        el?.classList.remove('speaking');
        const say = box.querySelector('[data-voice]');
        if (r === 'none' && say) say.hidden = false;
      };
      const show = () => {
        stopAll();
        answered = false;
        box.innerHTML = String(n < quiz.length ? question(quiz[n], n) : result(wrong));
        box.querySelector('#q-text')?.focus({ preventScroll: true });
        window.scrollTo({ top: 0 });
        if (n >= quiz.length) setSetting(`learn:${patient.id}`, { date: careDay(), score: quiz.length - wrong.length, total: quiz.length });
      };
      const off = on(root, 'click', '[data-pick], [data-act]', async (e, el) => {
        const q = quiz[n];
        if (el.dataset.act === 'again') { rerender(); return; }
        if (el.dataset.act === 'next') { n += 1; show(); return; }
        if (el.dataset.act === 'replay') { play(q); return; }
        if (el.dataset.act === 'say') {
          stopAll();
          const r = await speakText(`quiz-${q.key}`);
          if (r === 'none') toast(tr('اس فون میں اردو آواز نہیں۔ سوال پڑھ کر سنائیں۔'));
          return;
        }
        if (answered) return;
        answered = true;
        const ok = el.dataset.pick === q.right;
        if (!ok) wrong.push(q);
        for (const b of box.querySelectorAll('[data-pick]')) {
          b.setAttribute('aria-disabled', 'true');
          const right = b.dataset.pick === q.right;
          // Only the right picture (and the one that was tapped) stay, so the answer and the next button fit on the screen.
          if (!right && b !== el) { b.hidden = true; continue; }
          b.classList.add(right ? 'is-right' : 'is-wrong');
          b.insertAdjacentHTML('beforeend', String(html`<span class="qo-mark">${icon(right ? 'tick' : 'close')}<span>${right ? tr('یہ ہے') : tr('یہ نہیں')}</span></span>`));
        }
        box.querySelector('.quiz-options').classList.toggle('one', ok || q.kind === 'food');
        box.querySelector('.q-hint').hidden = true;
        const ans = box.querySelector('.quiz-answer');
        ans.innerHTML = String(html`<p class="q-result ${ok ? 'ok' : 'bad'}">${icon(ok ? 'tick-circle' : 'warning')}<span>${ok ? QUIZ.right : html`کارڈ کے مطابق: ${bdi(model.medName(q.med))}<br>${told(q)}`}</span></p>
          ${ok ? '' : html`<button type="button" class="btn btn-secondary" data-act="replay">${icon('speaker')}<span>ہدایت دوبارہ سنیں</span></button>
            <p class="hint" data-voice hidden>اس فون میں اردو آواز نہیں، اور اس دوا کی ریکارڈنگ بھی نہیں۔ ہدایت پڑھ کر سنائیں یا <a class="link" href="#/create/6?med=${q.med.id}&to=6">اپنی آواز میں ریکارڈ کریں</a>۔</p>`}
          <button type="button" class="btn btn-primary btn-lg btn-wide" data-act="next">${icon('next')}<span>${n + 1 < quiz.length ? tr('اگلا سوال') : tr('نتیجہ دیکھیں')}</span></button>`);
        box.querySelector('.quiz-q').scrollIntoView({ block: 'start', behavior: 'smooth' });
        if (ok) speakText('quiz-right');
        else play(q);
      });
      return () => { off(); stopAll(); };
    },
  };
}

// ---------------- Ramadan labels (never change the schedule) ----------------
export async function ramadan({ params }) {
  const patient = await model.getPatient(params.pid);
  if (!patient) return { redirect: '#/more' };
  const meds = (await model.currentMeds(patient.id)).filter((m) => m.schedule.mode === 'scheduled');
  const on1 = !!patient.ramadan?.on;
  return {
    title: tr('رمضان'),
    help: 'ramadan',
    nav: 'more',
    back: '#/more',
    html: html`<section class="page">
      <h1>رمضان کے لیبل — ${bdi(patient.name)}</h1>
      <p class="note danger" data-pm="6">${icon('warning')}<span>${SAFETY.ramadan}</span></p>
      <label class="switch big"><input type="checkbox" id="ram-on" ${on1 ? raw('checked') : ''}><span>کارڈ پر رمضان کے لیبل دکھائیں</span></label>
      ${meds.length ? html`<form id="ram" class="stack">
        <p class="lead">ڈاکٹر نے جو بتایا ہو، صرف وہ لیبل لگائیں۔ وقت اور مقدار ویسے ہی رہیں گے۔</p>
        ${meds.map((m) => html`<article class="card">
          <h2>${bdi(model.medName(m))}</h2>
          ${daysNote(m) ? html`<p class="hint">${daysNote(m)}</p>` : ''}
          ${model.slotList(m).map((s) => html`<div class="row wrap ram-row"><span class="band-chip" style="--band:${BAND[s.slot].color};--band-ink:${BAND[s.slot].ink}">${icon(BAND[s.slot].icon)}<span>${BAND[s.slot].label} · ${doseText(s.dose)}</span></span>
            <select name="${m.id}|${s.slot}" aria-label="${BAND[s.slot].label} کا لیبل">
              <option value="" ${!m.ramadanMeal?.[s.slot] ? raw('selected') : ''}>کوئی لیبل نہیں</option>
              <option value="sehri" ${m.ramadanMeal?.[s.slot] === 'sehri' ? raw('selected') : ''}>سحری</option>
              <option value="iftar" ${m.ramadanMeal?.[s.slot] === 'iftar' ? raw('selected') : ''}>افطار</option>
            </select></div>`)}
        </article>`)}
        <button type="submit" class="btn btn-primary btn-lg btn-wide">${icon('tick')}<span>لیبل محفوظ کریں</span></button>
      </form>` : noMeds(patient, tr('اس کارڈ پر ابھی ایسی کوئی دوا نہیں جس کا وقت مقرر ہو۔'))}
    </section>`,
    mount(root) {
      root.querySelector('#ram-on').addEventListener('change', async (e) => {
        patient.ramadan = { ...(patient.ramadan || {}), on: e.target.checked };
        await model.savePatient(patient);
        toast(e.target.checked ? tr('کارڈ پر رمضان کے لیبل نظر آئیں گے۔ اوقات نہیں بدلے۔') : tr('رمضان کے لیبل چھپا دیے گئے۔'), { kind: 'ok' });
      });
      const form = root.querySelector('#ram');
      const keep = form && keepForm(form, `ram:${patient.id}`);
      form?.addEventListener('submit', async (e) => {
        e.preventDefault();
        for (const m of meds) {
          const next = {};
          for (const s of model.slotList(m)) { const v = e.target.elements.namedItem(`${m.id}|${s.slot}`)?.value; if (v) next[s.slot] = v; }
          if (JSON.stringify(next) !== JSON.stringify(m.ramadanMeal || {})) { m.ramadanMeal = next; await model.saveMed(m); }
        }
        await keep.clear();
        toast(tr('لیبل محفوظ ہو گئے۔ دوا کے اوقات نہیں بدلے۔'), { kind: 'ok' });
        rerender();
      });
      return () => keep?.stop();
    },
  };
}

