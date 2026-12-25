// Settings, About (public), Backup, Admin and the team Audio Studio.
import { t, rich, iso, SPEECH } from '../i18n.js';
import { html, raw, esc, bdi, formatBytes } from '../util.js';
import { icon } from '../icons.js';
import { fmtDate, dateStr } from '../time.js';
import * as model from '../model.js';
import * as db from '../db.js';
import { SAFETY, PRINCIPLES, APP_VERSION, errorText } from '../strings.js';
import { setting, setSetting, getSession, role, isHelper, recorderName } from '../state.js';
import { ACCOUNTS, ROLE_INFO, ROLE_ORDER, personName } from '../accounts.js';
import { toast, note, safety, on, confirmSheet, formSheet, openSheet, download, rerender, busy, isDeleteWord, languageSeg } from '../ui.js';
import { exportBackup, readBackup, restoreBackup, STORE_LABELS } from '../backup.js';
import { clipStatus, mountRecorder, stopAll, deviceVoice, onlineVoiceExists, speakText } from '../audio.js';
import { createDemo } from '../demo.js';
import { logOut } from './actions.js';
import { roleHead } from './parts.js';
import { person } from '../art.js';
import { startReminders } from '../reminders.js';
import { zipFiles } from '../zip.js';

const applyPrefs = () => window.dispatchEvent(new Event('app-prefs'));
const homeOf = () => ({ patient: '#/patient', doctor: '#/doctor', pharmacist: '#/pharmacist', admin: '#/admin' }[role()] || '#/home');

// ---------------- settings ----------------
export async function settings() {
  const s = getSession();
  const helper = isHelper();
  const info = await model.storageInfo();
  const size = setting('textSize', 'normal');
  const pm = !!setting('projectMode', false);
  const voice = await deviceVoice(), online = await onlineVoiceExists();
  return {
    title: t('common.settings'),
    help: 'settings',
    nav: role() === 'patient' ? false : 'settings',
    back: role() === 'patient' ? homeOf() : null,
    html: html`<section class="page wide">
      <h1>${t('common.settings')}</h1>
      <div class="set-cols"><article class="card stack">
        <h2>${icon('globe')}<span>${t('common.language')}</span></h2>
        ${languageSeg()}
        <p class="hint">${t('common.voiceStaysUrduEveryLanguage')}</p>
      </article>
      <article class="card stack">
        <h2>${icon('eye')}<span>${t('settings.textSize')}</span></h2>
        <div class="seg" role="radiogroup" aria-label="${t('settings.textSize')}" data-pm="6">
          <label class="seg-opt"><input type="radio" name="size" value="normal" ${size !== 'large' ? raw('checked') : ''}><span>${t('settings.normal')}</span></label>
          <label class="seg-opt"><input type="radio" name="size" value="large" ${size === 'large' ? raw('checked') : ''}><span class="big-a">${t('settings.large')}</span></label>
        </div>
      </article>
      <article class="card stack">
        <h2>${icon('speaker')}<span>${t('online.title')}</span></h2>
        <p>${voice ? html`${icon('tick-circle')} ${t('online.have', { name: voice.name })}` : html`${icon('warning')} ${t('online.none')}`}</p>
        ${online ? html`<label class="switch"><input type="checkbox" id="onlineVoice" ${setting('onlineVoice', false) ? raw('checked') : ''}><span>${t('online.allow')}</span></label><p class="hint">${t('online.explain')}</p>` : ''}
        ${voice ? html`<button type="button" class="btn btn-secondary" data-act="voice">${icon('speaker')}<span>${t('online.test')}</span></button>` : ''}
        <p class="hint">${t('online.order')}</p>
      </article>
      <article class="card stack">
        <h2>${icon('grid')}<span>${t('settings.projectMode')}</span></h2>
        <p>${t('settings.projectModeSmallMarksEvery')}</p>
        <label class="switch"><input type="checkbox" id="pm" ${pm ? raw('checked') : ''}><span>${t('settings.showProjectMode')}</span></label>
        <a class="link" href="#/about">${t('settings.detailsSevenPrinciples')}</a>
      </article>
      ${helper ? html`<article class="card stack">
        <h2>${icon('user')}<span>${t('settings.name')}</span></h2>
        <p class="hint">${t('settings.nameWrittenEveryRecordWho')}</p>
        <form id="nm" class="row wrap"><label class="field"><span class="field-label">${t('common.name')}</span><input name="n" dir="auto" maxlength="40" value="${personName(recorderName())}"></label>
          <button type="submit" class="btn btn-secondary">${icon('tick')}<span>${t('common.save')}</span></button></form>
      </article>
      <article class="card stack">
        <h2>${icon('box')}<span>${t('settings.spacePhone')}</span></h2>
        <p>${info.persisted ? html`${icon('tick-circle')} ${t('settings.dataKeptSafePhoneNot')}` : html`${icon('warning')} ${t('settings.phoneDeleteDataWhenSpace')}`}</p>
        ${info.usage != null ? html`<p class="hint">${t('settings.used', { formatBytes: formatBytes(info.usage), x: info.quota ? ` ${t('settings.capacity', { formatBytes: formatBytes(info.quota) })}` : '' })}</p>` : ''}
        ${info.persisted ? '' : html`<button type="button" class="btn btn-secondary" data-act="persist">${icon('lock')}<span>${t('settings.askPhoneKeepDataSafe')}</span></button>`}
        <a class="btn btn-secondary" href="#/backup">${icon('backup')}<span>${t('common.backup')}</span></a>
      </article>` : ''}
      <article class="card stack">
        <h2>${icon('lock')}<span>${t('common.login')}</span></h2>
        <p>${rich('settings.phone', { x: s?.email || '', x2: ROLE_INFO[s?.role]?.label || '' })}</p>
        ${note(SAFETY.loginNote)}
        <button type="button" class="btn btn-ghost danger" data-act="logout">${icon('logout')}<span>${t('common.logOut')}</span></button>
      </article>
      <article class="card stack">
        <h2>${icon('eye')}<span>${t('settings.whoSeeInformation')}</span></h2>
        <ul class="plain">${SAFETY.sharedPhone.map((t) => html`<li>${t}</li>`)}</ul>
      </article></div>
      ${safety(SAFETY.privacy)}
      <p class="hint center">${t('settings.dawaiCardVersion', { APP_VERSION })}</p>
    </section>`,
    mount(root) {
      root.addEventListener('change', async (e) => {
        if (e.target.name === 'size') { await setSetting('textSize', e.target.value); applyPrefs(); toast(t('settings.textSizeChanged'), { kind: 'ok' }); }
        if (e.target.id === 'onlineVoice') { await setSetting('onlineVoice', e.target.checked); toast(t('common.saved'), { kind: 'ok' }); rerender(); }
        if (e.target.id === 'pm') { await setSetting('projectMode', e.target.checked); applyPrefs(); toast(e.target.checked ? t('settings.projectMode2') : t('settings.projectModeOff'), { kind: 'ok' }); }
      });
      root.querySelector('#nm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        await setSetting(`name:${s.email}`, e.target.elements.namedItem('n').value.trim());
        toast(t('settings.nameSaved'), { kind: 'ok' });
      });
      return on(root, 'click', '[data-act]', async (e, el) => {
        if (el.dataset.act === 'voice') speakText('help-settings');
        if (el.dataset.act === 'persist') {
          const ok = await model.persistStorage();
          toast(ok ? t('settings.dataNowKeptSafe') : t('settings.browserNotAllowInstallApp'), { kind: ok ? 'ok' : 'error', timeout: 8000 });
          rerender();
        }
        if (el.dataset.act === 'logout') await logOut();
      });
    },
  };
}

// ---------------- about (public) ----------------
const PRINCIPLE_WHERE = {
  get 1() { return t('settings.medicineNowBiggestPatientScreen'); },
  get 2() { return t('settings.greenTickSoundTakenMessage'); },
  get 3() { return t('settings.pictureWordEveryButtonSigns'); },
  get 4() { return t('settings.coloursSignsMorningAfternoonEvening'); },
  get 5() { return t('settings.oneQuestionEveryStepOnly'); },
  get 6() { return t('settings.hierarchyWhere'); },
  get 7() { return t('settings.everyMedicineConfirmedWarningDouble'); },
};
export async function about() {
  const s = getSession();
  return {
    title: t('common.aboutApp'),
    help: 'about',
    nav: s && role() !== 'patient' ? 'more' : false,
    back: s ? (isHelper() ? '#/more' : homeOf()) : '#/welcome',
    html: html`<section class="page about">
      <h1>${t('settings.aboutDawaiCard')}</h1>
      <p class="lead">${t('settings.dawaiCardHelpsFamilyMake')}</p>
      ${safety(SAFETY.notDoctor)}
      <article class="card">
        <h2>${icon('grid')}<span>${t('settings.sevenDesignPrinciplesWhereThey')}</span></h2>
        <ol class="principles">${Object.entries(PRINCIPLES).map(([n, p]) => html`<li data-pm="${n}"><strong>${n}. ${p.ur}${p.ur === p.en ? '' : ` (${p.en})`}</strong><p>${p.text}</p><p class="hint">${icon('pin')} ${PRINCIPLE_WHERE[n]}</p></li>`)}</ol>
        <p>${icon('eye')} <strong>${t('settings.accessTitle')}:</strong> ${t('settings.nastaliqUrduLetteringLargeText')}</p>
        ${s ? html`<label class="switch"><input type="checkbox" id="pm" ${setting('projectMode', false) ? raw('checked') : ''}><span>${t('settings.projectModeShowMarksPrinciples')}</span></label>` : ''}
      </article>
      <article class="card">
        <h2>${icon('shield')}<span>${t('settings.safetyRules')}</span></h2>
        <ul class="plain">
          <li>${SAFETY.noGuess}</li><li>${SAFETY.photoNotRead}</li><li>${SAFETY.barcodeNotProof}</li><li>${SAFETY.noInteraction}</li>
          <li>${t('settings.appNotDiagnoseAnyIllness')}</li>
          <li>${t('settings.ramadanAppChangesNoTime')}</li>
          <li>${SAFETY.missed}</li>
        </ul>
      </article>
      <article class="card">
        <h2>${icon('lock')}<span>${t('settings.privacy')}</span></h2>
        <p>${t('settings.somethingLeavesPhoneOnlyWhen', { privacy: SAFETY.privacy })}</p>
        <p>${SAFETY.loginNote}</p>
      </article>
      <article class="card">
        <h2>${icon('note')}<span>${t('settings.licences')}</span></h2>
        <ul class="plain">
          <li>${t('settings.fontNotoNastaliqUrduSil')}<a class="link" href="assets/fonts/OFL.txt" target="_blank" rel="noopener">${t('settings.text')}</a>)</li>
          <li>${t('settings.fontGeist')}<a class="link" href="assets/fonts/OFL-Geist.txt" target="_blank" rel="noopener">${t('settings.text')}</a>)</li>
          <li>${t('settings.qrCodeQrcodeGeneratorKazuhiko')}<a class="link" href="libraries/qrcode-generator/LICENSE.txt" target="_blank" rel="noopener">${t('settings.text')}</a>)</li>
          <li>${t('settings.allIconsMadeProject')}</li>
        </ul>
        <p class="hint">${t('settings.version', { APP_VERSION })}</p>
      </article>
    </section>`,
    mount(root) {
      root.querySelector('#pm')?.addEventListener('change', async (e) => { await setSetting('projectMode', e.target.checked); applyPrefs(); });
      return null;
    },
  };
}

// ---------------- backup ----------------
export async function backup() {
  const last = setting('lastBackupAt', 0);
  const secure = !!globalThis.crypto?.subtle;
  return {
    title: t('common.backup'),
    help: 'backup',
    nav: 'more',
    back: '#/more',
    html: html`<section class="page">
      <h1>${t('common.backup')}</h1>
      <p class="lead">${t('settings.saveAllDataPatientsMedicines')}</p>
      ${!secure ? note(t('error.nocrypto'), 'danger') : ''}
      <p>${last ? html`${icon('history')} ${t('settings.lastBackup')} ${fmtDate(dateStr(new Date(last)))}` : html`${icon('warning')} ${t('settings.noBackupMadeYet')}`}</p>
      <form id="ex" class="card stack" novalidate data-pm="7">
        <h2>${icon('download')}<span>${t('settings.makeBackupFile')}</span></h2>
        <label class="field"><span class="field-label">${t('settings.newPasswordLeast6Characters')}</span><input type="password" name="p1" autocomplete="new-password" dir="ltr"></label>
        <label class="field"><span class="field-label">${t('settings.passwordAgain')}</span><input type="password" name="p2" autocomplete="new-password" dir="ltr"></label>
        ${note(t('settings.ifForgetPasswordBackupNot'), 'warn')}
        <p class="err" role="alert" hidden></p>
        <button type="submit" class="btn btn-primary" ${secure ? '' : raw('disabled')}>${icon('download')}<span>${t('settings.makeBackup')}</span></button>
      </form>
      <form id="im" class="card stack" novalidate>
        <h2>${icon('upload')}<span>${t('settings.restoreBackup')}</span></h2>
        <label class="field"><span class="field-label">${t('settings.backupFile')}</span><input type="file" name="f" accept=".json,application/json"></label>
        <label class="field"><span class="field-label">${t('settings.passwordBackup')}</span><input type="password" name="p" autocomplete="current-password" dir="ltr"></label>
        ${note(t('settings.restoringReplacesDataNowPhone'), 'warn')}
        <p class="err" role="alert" hidden></p>
        <button type="submit" class="btn btn-secondary" ${secure ? '' : raw('disabled')}>${icon('upload')}<span>${t('settings.openFile')}</span></button>
      </form>
      ${safety(t('settings.backupFileLockedPasswordStill'))}
    </section>`,
    mount(root) {
      const ex = root.querySelector('#ex');
      const im = root.querySelector('#im');
      const fail = (form, msg) => { const er = form.querySelector('.err'); er.textContent = msg; er.hidden = false; };
      ex.addEventListener('submit', async (e) => {
        e.preventDefault();
        ex.querySelector('.err').hidden = true;
        const p1 = ex.elements.namedItem('p1').value, p2 = ex.elements.namedItem('p2').value;
        if (p1.length < 6) { fail(ex, t('error.short')); return; }
        if (p1 !== p2) { fail(ex, t('settings.twoPasswordsNotSame')); return; }
        const btn = ex.querySelector('[type=submit]');
        busy(btn, true);
        try {
          const { blob, filename, counts } = await exportBackup(p1);
          download(blob, filename);
          await setSetting('lastBackupAt', Date.now());
          ex.reset();
          await openSheet({
            title: t('settings.backupMadeChecked'),
            body: html`<p class="lead">${icon('tick-circle')} ${rich('settings.fileSavedPhoneOpenedAgain', { filename })}</p>
              <ul class="plain">${Object.entries(counts).filter(([, n]) => n).map(([k, n]) => html`<li>${STORE_LABELS[k]}: ${n}</li>`)}</ul>
              ${note(t('settings.keepFileAnotherPlaceToo'))}`,
            actions: [{ label: t('common.ok'), value: true }],
          });
          rerender();
        } catch (er) { fail(ex, errorText(er)); }
        finally { busy(btn, false); }
      });
      im.addEventListener('submit', async (e) => {
        e.preventDefault();
        im.querySelector('.err').hidden = true;
        const file = im.elements.namedItem('f').files[0];
        const pw = im.elements.namedItem('p').value;
        if (!file) { fail(im, t('settings.chooseBackupFile')); return; }
        if (!pw) { fail(im, t('settings.writePassword')); return; }
        const btn = im.querySelector('[type=submit]');
        busy(btn, true);
        try {
          const { env, data } = await readBackup(await file.text(), pw);
          const ok = await confirmSheet({
            title: t('settings.restoreBackup2'),
            body: html`<p class="lead">${rich('settings.dateBackup', { x: env.createdLocal || '' })}</p>
              <ul class="plain">${Object.entries(env.counts || {}).filter(([, n]) => n).map(([k, n]) => html`<li>${STORE_LABELS[k] || k}: ${n}</li>`)}</ul>
              ${note(t('settings.dataNowPhoneRemovedData'), 'warn')}`,
            ok: t('settings.yesRestore'),
            okIcon: 'upload',
            danger: true,
          });
          if (!ok) return;
          const res = await restoreBackup(data);
          if (!res.ok) { fail(im, t('settings.dataCameBackButCounts')); return; }
          toast(t('settings.backupRestoredChecked'), { kind: 'ok', timeout: 6000 });
          startReminders();
          setTimeout(() => location.reload(), 900);
        } catch (er) { fail(im, errorText(er)); }
        finally { busy(btn, false); }
      });
      return null;
    },
  };
}

// ---------------- admin ----------------
export async function admin() {
  const counts = {};
  for (const s of db.STORES) counts[s] = await db.count(s);
  const info = await model.storageInfo();
  const clips = await clipStatus();
  const ready = clips.filter((c) => c.ready).length;
  const recorded = clips.filter((c) => c.team).length;
  return {
    title: t('common.admin'),
    help: 'admin',
    nav: 'admin',
    html: html`<section class="page">
      ${roleHead(t('common.admin'))}
      <section class="more-group" aria-labelledby="ad-open"><h2 id="ad-open" class="section-title">${icon('grid')}<span>${t('role.openPart')}</span></h2>
        <ul class="feat-list">${[['home', 'helper'], ['doctor', 'doctor'], ['pharmacist', 'pharmacist']].map(([href, r]) => html`<li><a class="feat-row door-row" href="#/${href}">${person(r)}<span class="lc-main"><strong>${ROLE_INFO[r].label}</strong><span class="lc-sub">${t(`who.${r}Sub`)}</span></span><span class="chev">${icon('next')}</span></a></li>`)}</ul></section>
      ${note(SAFETY.loginNote, 'warn')}
      <article class="card">
        <h2>${icon('family')}<span>${t('settings.accounts', { n: ACCOUNTS.length })}</span></h2>
        ${ROLE_ORDER.map((r) => html`<details class="acc-group"><summary>${icon(ROLE_INFO[r].icon)}<span>${ROLE_INFO[r].label} (${ACCOUNTS.filter((a) => a.role === r).length})</span></summary>
          <p class="hint">${ROLE_INFO[r].note}</p>
          <ul class="plain">${ACCOUNTS.filter((a) => a.role === r).map((a) => html`<li><bdi dir="ltr">${a.email}</bdi> — ${personName(a.name)}</li>`)}</ul></details>`)}
      </article>
      <article class="card">
        <h2>${icon('speaker')}<span>${t('common.teamVoices')}</span></h2>
        <p>${t('settings.piecesRecordedVerified', { n: clips.length, recorded, ready })}</p>
        <a class="btn btn-primary" href="#/audio-studio">${icon('mic')}<span>${t('settings.audioStudio')}</span></a>
      </article>
      <article class="card">
        <h2>${icon('box')}<span>${t('settings.data')}</span></h2>
        <ul class="plain">${db.STORES.map((s) => html`<li>${STORE_LABELS[s]}: ${counts[s]}</li>`)}</ul>
        ${info.usage != null ? html`<p class="hint">${t('settings.used2', { formatBytes: formatBytes(info.usage), x: info.quota ? ` ${t('settings.capacity', { formatBytes: formatBytes(info.quota) })}` : '', x2: info.persisted ? t('settings.keptSafe') : t('settings.notKeptSafe') })}</p>` : ''}
        <div class="row wrap">
          <button type="button" class="btn btn-secondary" data-act="demo">${icon('cards')}<span>${t('settings.makeSampleCard')}</span></button>
          <a class="btn btn-secondary" href="#/backup">${icon('backup')}<span>${t('common.backup')}</span></a>
        </div>
      </article>
      <div class="danger-zone"><button type="button" class="btn btn-ghost danger" data-act="wipe">${icon('trash')}<span>${t('settings.deleteAllDataPhone')}</span></button></div>
    </section>`,
    mount(root) {
      return on(root, 'click', '[data-act]', async (e, el) => {
        if (el.dataset.act === 'demo') { const p = await createDemo(); location.hash = `#/card/${p.id}`; }
        if (el.dataset.act === 'wipe') {
          const v = await formSheet({
            title: t('settings.deleteAllData'),
            intro: t('settings.allPatientsMedicinesPhotosVoices'),
            fields: [{ name: 'w', label: t('common.typeDelete'), required: true }],
            ok: t('common.deleteEver'),
            okIcon: 'trash',
            danger: true,
            validate: (x) => (isDeleteWord(x.w) ? null : t('common.confirmTypeExactlyDelete')),
          });
          if (!v) return;
          await model.wipeAll(['session', 'textSize', 'projectMode']);
          toast(t('settings.allDataDeleted'), { kind: 'ok' });
          setTimeout(() => location.reload(), 700);
        }
      });
    },
  };
}

/** Checked team recordings plus a ready audio/manifest.json, laid out like the app's own folder. */
function clipPackage(list) {
  const files = [], clips = [];
  for (const c of list) {
    if (c.team?.verified) {
      const ext = /mp4/.test(c.team.mime) ? 'm4a' : /ogg/.test(c.team.mime) ? 'ogg' : 'webm';
      const file = `audio/${c.id}.${ext}`;
      files.push({ name: file, data: new Uint8Array(c.team.data) });
      clips.push({ id: c.id, lang: SPEECH, file, verified: true, verifiedBy: c.team.verifiedBy || '' });
    } else if (c.bundled?.verified) clips.push(c.bundled);
  }
  files.push({ name: 'audio/manifest.json', data: new TextEncoder().encode(JSON.stringify({ version: 1, clips }, null, 2)) });
  return zipFiles(files);
}

// ---------------- audio studio: team clips, recorded by one person and verified by another ----------------
export async function audioStudio() {
  const list = await clipStatus();
  const me = recorderName();
  const groups = [...new Set(list.map((c) => c.group))];
  const statusOf = (c) => (c.ready ? (c.team?.verified ? t('settings.verified') : t('settings.comesApp')) : c.team ? t('common.notConfirmedYet') : t('settings.notRecorded'));
  return {
    title: t('settings.audioStudio'),
    help: 'audioStudio',
    nav: 'more',
    back: '#/admin',
    html: html`<section class="page studio">
      <h1>${t('settings.audioStudio')}</h1>
      <p class="lead">${t('settings.smallUrduPiecesJoinMake')}</p>
      ${note(t('settings.onePersonRecordsAnotherListens'), 'warn')}
      <p>${t('settings.ready', { n: list.length, n2: list.filter((c) => c.ready).length })}</p>
      ${list.some((c) => c.team?.verified) ? html`<button type="button" class="btn btn-secondary" data-act="export">${icon('download')}<span>${t('settings.exportVerifiedVoicesFile')}</span></button>
        <p class="hint">${t('settings.fileTeamPutAudioFolder')}</p>` : ''}
      ${groups.map((g) => html`<section class="card"><h2>${list.find((c) => c.group === g).groupName}</h2><ul class="list clip-list">
        ${list.filter((c) => c.group === g).map((c) => html`<li class="list-row clip ${c.ready ? 'is-ready' : ''}" data-clip="${c.id}">
          <span class="lc-main"><strong>${bdi(c.text)}</strong><span class="lc-sub"><bdi dir="ltr">${c.id}</bdi> · ${statusOf(c)}${c.team?.recordedBy ? ` ${t('settings.recorded', { recordedBy: personName(c.team.recordedBy) })}` : ''}${c.team?.verifiedBy ? ` ${t('settings.verified2', { verifiedBy: personName(c.team.verifiedBy) })}` : ''}</span></span>
          <span class="row">
            ${c.team ? html`<button type="button" class="icon-btn" data-a="play" aria-label="${t('common.listen')}">${icon('play')}</button>` : ''}
            <button type="button" class="icon-btn" data-a="rec" aria-label="${t('settings.record')}">${icon('mic')}</button>
            ${c.team && !c.team.verified ? html`<button type="button" class="btn btn-sm btn-primary" data-a="verify" ${c.team.recordedBy === me ? raw(`disabled title="${esc(t('settings.anotherPersonMustConfirm'))}"`) : ''}>${icon('tick')}<span>${t('common.confirm2')}</span></button>` : ''}
            ${c.team?.verified ? html`<button type="button" class="btn btn-sm btn-ghost" data-a="unverify">${icon('undo')}<span>${t('settings.takeBackConfirmation')}</span></button>` : ''}
            ${c.team ? html`<button type="button" class="icon-btn" data-a="del" aria-label="${t('common.delete')}">${icon('trash')}</button>` : ''}
          </span></li>`)}
      </ul></section>`)}
    </section>`,
    mount(root) {
      let playing = null;
      const off = on(root, 'click', '[data-a]', async (e, el) => {
        const id = el.closest('[data-clip]').dataset.clip;
        const c = list.find((x) => x.id === id);
        const a = el.dataset.a;
        if (a === 'play') {
          stopAll();
          playing?.pause();
          const url = URL.createObjectURL(new Blob([c.team.data], { type: c.team.mime }));
          playing = new Audio(url);
          playing.onended = () => URL.revokeObjectURL(url);
          playing.play().catch(() => toast(t('settings.voiceCouldNotPlayed'), { kind: 'error' }));
        }
        if (a === 'rec') {
          let cleanup = null;
          await openSheet({
            title: t('settings.record2', { text: c.text }),
            body: html`<p class="lead">${rich('settings.sayExactly', { text: c.text })}</p><div id="studio-rec"></div>`,
            onMount: (sheet, close) => {
              cleanup = mountRecorder(sheet.querySelector('#studio-rec'), {
                maxSec: id.startsWith('help-') ? 30 : 8,
                label: t('settings.record'),
                onChange: async (blob) => {
                  if (!blob) return;
                  await model.saveTeamClip(c.saveId, blob);
                  toast(t('settings.savedNowAnotherPersonShould'), { kind: 'ok', timeout: 6000 });
                  close(true);
                },
              });
              return () => cleanup?.();
            },
          });
          rerender();
        }
        if (a === 'verify') {
          if (c.team.recordedBy === me) { toast(t('settings.cannotConfirmOwnRecording'), { kind: 'error' }); return; }
          await model.setTeamClipVerified(c.saveId, true);
          rerender();
        }
        if (a === 'unverify') { await model.setTeamClipVerified(c.saveId, false); rerender(); }
        if (a === 'del') {
          if (!(await confirmSheet({ title: t('settings.deleteRecording'), ok: t('common.yesDelete'), danger: true }))) return;
          await model.deleteTeamClip(c.saveId);
          rerender();
        }
      });
      const offExport = on(root, 'click', '[data-act="export"]', () => {
        download(clipPackage(list), `dawai-card-audio-${dateStr(new Date())}.zip`);
        toast(t('settings.fileSavedPhonesDownloads'), { kind: 'ok' });
      });
      return () => { off(); offExport(); playing?.pause(); };
    },
  };
}

