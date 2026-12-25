// Patient mode: one medicine at a time and exactly four actions — لے لی، ابھی نہیں، سنیں، مدد.
import { t, iso, LANG } from '../i18n.js';
import { html, FOOD, TYPE, doseText, medCount, bdi } from '../util.js';
import { icon } from '../icons.js';
import { BAND, careDay, fmtDate, hm, fmtClock, bandTime } from '../time.js';
import * as model from '../model.js';
import { SAFETY, SCREEN } from '../strings.js';
import { patientMode, setting, setSetting, getSession, role, clearSession } from '../state.js';
import { openSheet, holdButton, toast, on, announce, rerender, languageSeg } from '../ui.js';
import { speakItem, speakText, stopAll } from '../audio.js';
import { photoUrlOf, faceOf, recordText } from './parts.js';
import { takeItem, notNowItem } from './doseactions.js';

async function exitPatientMode(pid) {
  stopAll();
  await setSetting('patientMode', { active: false });
  if (role() === 'patient') { await clearSession(); location.hash = '#/login'; }
  else location.hash = pid ? `#/today/${pid}` : '#/home';
}

async function chooser(patients) {
  return {
    title: t('patient.card'),
    chrome: 'min',
    nav: false,
    help: 'patient',
    html: html`<section class="page"><h1>${t('patient.whichCardYours')}</h1>
      ${patients.length ? html`<div class="stack">${patients.map((p) => html`<a class="btn btn-secondary btn-xl btn-wide" href="#/patient?pick=${p.id}">${icon('user')}<span>${bdi(p.name)}</span></a>`)}</div>`
        : html`<div class="empty">${icon('cards')}<p>${t('patient.noCardMadeYetAsk')}</p><button type="button" class="btn btn-primary btn-xl" data-demo>${icon('play')}<span>${t('role.sample')}</span></button><p class="hint">${t('land.sampleNote')}</p></div>`}
      <button type="button" class="btn btn-ghost" data-act="logout">${icon('logout')}<span>${t('common.logOut')}</span></button>
    </section>`,
    mount: (root) => on(root, 'click', '[data-act="logout"]', async () => { await clearSession(); location.hash = '#/login'; }),
  };
}

export default async function patientView({ query }) {
  let pm = patientMode();
  if (!pm.active) {
    if (role() !== 'patient') return { redirect: '#/home' };
    const patients = await model.listPatients();
    const pick = query.get('pick') || (patients.length === 1 ? patients[0].id : '');
    if (!pick || !patients.some((p) => p.id === pick)) return chooser(patients);
    pm = { active: true, patientId: pick, lang: LANG, startedBy: getSession()?.email || '', at: Date.now() };
    await setSetting('patientMode', pm);
  }
  const patient = await model.getPatient(pm.patientId);
  if (!patient) { await setSetting('patientMode', { active: false }); return { redirect: role() === 'patient' ? '#/patient' : '#/home' }; }

  const meds = await model.medsOf(patient.id, { all: true });
  const items = model.classify(await model.dayPlan(patient.id, careDay(), meds));
  const f = model.focusOf(items);
  const item = f.now[0] || f.next || null;
  const isNow = !!f.now.length;
  const scheduled = items.filter((i) => i.slot !== 'asneeded' && !i.extra);
  // "All done" may only be said when every dose of the day was really recorded as taken.
  const allDone = scheduled.length > 0 && scheduled.every((i) => i.status === 'taken');
  const notTaken = scheduled.filter((i) => i.status === 'notnow' || i.status === 'missed').length;
  const photo = item ? await photoUrlOf(item.med) : '';
  const food = item ? FOOD[item.med.food] || FOOD.none : null;
  const band = item ? BAND[item.slot] : null;
  const ram = item && patient.ramadan?.on ? item.med.ramadanMeal?.[item.slot] : '';
  const after = isNow ? (f.now[1] || f.next) : f.later[1];
  const code = String(Math.floor(100 + Math.random() * 900));

  const main = item
    ? html`<div class="pm-band" style="--band:${band.color};--band-ink:${band.ink}" data-pm="4,1">
        ${icon(band.icon)}<span class="pm-band-label">${bandTime(band.label, item.time)}</span>
        <span class="pm-when">${isNow ? (f.now.length > 1 ? t('patient.medicinesNowOneFirst', { n: f.now.length }) : t('common.medicineNow')) : t('patient.nextMedicineNotTimeYet')}</span>
      </div>
      ${model.changeState(item.med) ? html`<p class="pm-late" data-pm="7">${icon('warning')}<span>${t('patient.instructionMedicineChangingAskFamily')}</span></p>` : ''}
      <article class="pm-card ${isNow ? '' : 'upcoming'}" id="pm-card" aria-live="polite" data-pm="1,6">
        ${photo ? html`<img class="pm-photo" src="${photo}" alt="${t('common.photoMedicine')}">` : html`<span class="pm-photo pm-photo-icon" aria-hidden="true">${icon(TYPE[item.med.type]?.icon || 'tablet')}</span>`}
        <div class="pm-text">
          <p class="pm-dose ${item.dose.unit === 'manual' ? 'long' : ''}">${doseText(item.dose)}</p>
          <p class="pm-name ${model.medName(item.med).length > 24 ? 'long' : ''}">${bdi(model.medName(item.med))}</p>
          ${model.medLabel(item.med) ? html`<p class="pm-label">${bdi(model.medLabel(item.med))}</p>` : ''}
          <p class="pm-food">${icon(food.icon)}<span>${food.label}</span></p>
          ${ram ? html`<p class="pm-note">${icon('lantern')}<span>${t('common.ramadan', { x: ram === 'sehri' ? t('common.sehri') : t('common.iftar') })}</span></p>` : ''}
        </div>
      </article>
      ${after ? html`<p class="pm-after">${f.now.length > 2 ? t('patient.afterStillTake', { medCount: medCount(f.now.length - 1) }) : f.now.length > 1 ? t('patient.afterStillTake2', { medCount: medCount(1) }) : t('patient.after', { x: BAND[after.slot].label })}</p>` : ''}`
    : allDone
      ? html`<div class="pm-done" role="status" data-pm="2">${icon('tick-circle', { cls: 'pm-done-ic' })}<p>${t('patient.allTodaysMedicinesDone')}</p></div>`
      : html`<div class="pm-done" role="status">${icon('clock', { cls: 'pm-done-ic muted' })}<p>${scheduled.length ? t('common.noMedicineRightNow') : t('patient.noScheduledMedicineToday')}</p></div>`;

  return {
    title: t('patient.patientScreen'),
    chrome: 'none',
    nav: false,
    help: 'patient',
    refresh: 60,
    html: html`<section class="pm" aria-label="${t('patient.patientScreen')}">
      <h1 class="sr-only">${t('patient.patientScreen2', { name: patient.name })}</h1>
      <header class="pm-top">
        <div class="pm-line">
          ${await faceOf(patient)}<strong class="pm-who" title="${patient.name}">${bdi(patient.name)}</strong>
          <div class="pm-exit" data-pm="7"><button type="button" class="hold-btn" id="pm-exit"><span class="hold-fill" aria-hidden="true"></span>${icon('exit')}<span class="hold-text"><span>${t('patient.exit')}</span><small>${t('patient.hold3Seconds')}</small></span></button></div>
        </div>
        <div class="pm-line">
          <span class="pm-date">${fmtDate(careDay(), { weekday: true, year: false })} · ${fmtClock(hm())}</span>
          <button type="button" class="link-btn" data-act="code" aria-label="${t('patient.anotherWayExit')}">${t('patient.otherWay')}</button>
        </div>
      </header>
      <div class="pm-main" tabindex="-1">${main}
        ${f.late.length ? html`<p class="pm-late">${icon('warning')}<span>${t('patient.earlierNotRecordedTellFamily', { n: medCount(f.late.length, true) })}</span></p>` : ''}
        ${!item && notTaken ? html`<p class="pm-late">${icon('pause')}<span>${notTaken > 1 ? t('patient.notTakenTodayTellFamily', { medCount: medCount(notTaken) }) : t('patient.notTakenTodayTellFamily2', { medCount: medCount(notTaken) })}</span></p>` : ''}
      </div>
      <nav class="pm-actions" aria-label="${t('patient.fourButtons')}" data-pm="5,3,6">
        <button type="button" class="pm-btn pm-take" data-act="take" ${item ? '' : 'disabled'}>${icon('tick')}<span>${t('common.taken')}</span></button>
        <button type="button" class="pm-btn pm-notnow" data-act="notnow" ${item ? '' : 'disabled'}>${icon('pause')}<span>${t('common.notNow')}</span></button>
        <button type="button" class="pm-btn pm-listen" data-act="listen" aria-pressed="false">${icon('speaker')}<span>${t('common.listen')}</span></button>
        <button type="button" class="pm-btn pm-help" data-act="help">${icon('help')}<span>${t('sign.help')}</span></button>
      </nav>
    </section>`,
    mount(root) {
      // The very first time, three pictures say what to do. The help button shows them again at any time.
      if (!setting(`coach:${patient.id}`, false)) coachSheet().then(() => setSetting(`coach:${patient.id}`, true));
      const offHold = holdButton(root.querySelector('#pm-exit'), 3000, () => exitPatientMode(patient.id));
      const card = root.querySelector('#pm-card');
      const area = root.querySelector('.pm-main');
      // If a long instruction does not fit, say so instead of hiding it silently behind the buttons.
      const more = document.createElement('p');
      more.className = 'pm-more';
      more.innerHTML = String(html`${icon('down')}<span>${t('patient.moreBelow')}</span>`);
      const fits = () => { more.hidden = area.scrollHeight - area.clientHeight - area.scrollTop < 12; };
      area.after(more);
      fits();
      area.addEventListener('scroll', fits, { passive: true });
      const ro = window.ResizeObserver ? new ResizeObserver(fits) : null;
      ro?.observe(area);
      if (card) ro?.observe(card);
      const off = on(root, 'click', '[data-act]', async (e, el) => {
        const a = el.dataset.act;
        if (a === 'take' && item) {
          el.disabled = true;
          const rec = await takeItem(item, { patientMode: true, onUndo: rerender });
          el.disabled = false;
          if (rec) {
            const tick = document.createElement('div');
            tick.className = 'big-tick';
            tick.setAttribute('role', 'status');
            tick.innerHTML = String(html`${icon('tick-circle')}<span>${t('common.taken')}</span>`);
            root.appendChild(tick);
            announce(t('patient.medicineRecorded'));
            setTimeout(rerender, 1300);
          }
        }
        if (a === 'notnow' && item) { if (await notNowItem(item, { patientMode: true })) rerender(); }
        if (a === 'listen') {
          if (el.getAttribute('aria-pressed') === 'true') { stopAll(); return; }
          el.setAttribute('aria-pressed', 'true');
          card?.classList.add('speaking');
          let src;
          if (item) src = await speakItem(item);
          else src = await speakText(allDone ? 'ui-all-done' : 'ui-nothing-now');
          card?.classList.remove('speaking');
          el.setAttribute('aria-pressed', 'false');
          if (src === 'none') toast(item ? t('patient.noVoiceMedicineAskFamily') : t('patient.phoneNoUrduVoice'), { kind: 'error', timeout: 9000 });
        }
        if (a === 'help') await helpSheet(patient, items);
        if (a === 'code') {
          const ok = await openSheet({
            title: t('patient.anotherWayExit'),
            body: html`<p class="lead">${t('patient.typeNumberBelow')}</p><p class="exit-code" dir="ltr" aria-label="${code.split('').join(' ')}">${code}</p>
              <label class="field"><span class="field-label">${t('patient.number')}</span><input name="c" inputmode="numeric" dir="ltr" maxlength="3" autocomplete="off"></label>
              <p class="err" hidden role="alert">${t('patient.numberNotRight')}</p>
              <button type="button" class="btn btn-primary btn-wide" data-ok>${icon('exit')}<span>${t('patient.exit')}</span></button>`,
            onMount: (r, close) => {
              const inp = r.querySelector('input');
              const go = () => { if (inp.value.trim() === code) close(true); else r.querySelector('.err').hidden = false; };
              r.querySelector('[data-ok]').addEventListener('click', go);
              inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') go(); });
            },
          });
          if (ok) exitPatientMode(patient.id);
        }
      });
      return () => { offHold(); off(); ro?.disconnect(); };
    },
  };
}

/** How the screen works, in three pictures. Spoken as well when this phone can. */
function coachSheet() {
  return openSheet({
    title: t('coach.title'),
    cls: 'sheet-big',
    body: html`<ol class="coach">
      <li>${icon('eye')}<span>${t('coach.c1')}</span></li>
      <li>${icon('tablet')}<span>${t('coach.c2')}</span></li>
      <li>${icon('tick')}<span>${t('coach.c3')}</span></li></ol>
      <button type="button" class="btn btn-secondary btn-lg btn-wide" data-say>${icon('speaker')}<span>${t('common.listen')}</span></button>`,
    actions: [{ label: t('coach.ok'), value: true, kind: 'primary', icon: 'tick', cls: 'btn-xl' }],
    onMount: (root) => {
      root.querySelector('[data-say]').addEventListener('click', async () => { if ((await speakText('help-patient')) === 'none') toast(t('patient.phoneNoUrduVoice'), { kind: 'error', timeout: 7000 }); });
      return stopAll;
    },
  });
}

async function helpSheet(patient, items) {
  const e = patient.emergency || {};
  const list = items.filter((i) => !i.extra);
  const again = await openSheet({
    title: t('sign.help'),
    cls: 'sheet-big',
    body: html`<div class="stack">
      ${e.familyPhone ? html`<a class="btn btn-primary btn-xl btn-wide" href="tel:${e.familyPhone.replace(/[^\d+]/g, '')}">${icon('phone')}<span>${t('patient.callFamily', { x: e.familyName ? `: ${iso(e.familyName)}` : '' })}</span></a>` : ''}
      ${e.contactPhone ? html`<a class="btn btn-secondary btn-xl btn-wide" href="tel:${e.contactPhone.replace(/[^\d+]/g, '')}">${icon('phone')}<span>${t('patient.call', { x: e.contactName ? `: ${iso(e.contactName)}` : '' })}</span></a>` : ''}
      <a class="btn btn-danger btn-xl btn-wide" href="tel:1122">${icon('emergency')}<span>${t('patient.emergency1122')}</span></a>
      <button type="button" class="btn btn-secondary btn-lg btn-wide" data-h="coach">${icon('eye')}<span>${t('coach.again')}</span></button>
      <button type="button" class="btn btn-secondary btn-lg btn-wide" data-h="explain">${icon('speaker')}<span>${t('patient.howUseScreen')}</span></button>
      <p class="lead" data-explain hidden>${SCREEN.patient}</p>
      <details class="card"><summary>${icon('list')}<span>${t('patient.allMedicinesToday')}</span></summary>
        <ul class="plain">${list.map((i) => html`<li>${BAND[i.slot].label}: ${bdi(model.medName(i.med))} — ${i.last ? recordText(i.last) : i.when === 'late' ? t('common.notRecorded') : i.slot === 'asneeded' ? t('common.needed') : t('patient.stillTake')}</li>`)}</ul></details>
      <a class="btn btn-ghost btn-wide" href="#/emergency/${patient.id}">${icon('emergency')}<span>${t('common.emergencyInformation')}</span></a>
      <p class="note safety">${icon('shield')}<span>${SAFETY.emergency}</span></p>
      <p class="field-label">${icon('globe')}<span>${t('common.language')}</span></p>${languageSeg()}
    </div>`,
    onMount: (root, close) => {
      root.querySelector('[data-h="coach"]').addEventListener('click', () => close('coach'));
      root.querySelector('[data-h="explain"]').addEventListener('click', () => {
        root.querySelector('[data-explain]').hidden = false;
        speakText('help-patient');
      });
      return () => stopAll();
    },
  });
  if (again === 'coach') await coachSheet();
}
