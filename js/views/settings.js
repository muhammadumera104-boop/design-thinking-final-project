// Settings, About (public), Backup, Admin and the team Audio Studio.
import { html, raw, formatBytes } from '../util.js';
import { icon } from '../icons.js';
import { fmtDate, dateStr } from '../time.js';
import * as model from '../model.js';
import * as db from '../db.js';
import { SAFETY, PRINCIPLES, APP_VERSION, errorText } from '../strings.js';
import { setting, setSetting, getSession, clearSession, role, isHelper, recorderName } from '../state.js';
import { ACCOUNTS, ROLE_INFO, ROLE_ORDER } from '../accounts.js';
import { toast, note, safety, on, confirmSheet, formSheet, openSheet, download, rerender, busy } from '../ui.js';
import { exportBackup, readBackup, restoreBackup, STORE_LABELS } from '../backup.js';
import { clipStatus, mountRecorder, stopAll } from '../audio.js';
import { createDemo } from '../demo.js';
import { startReminders } from '../reminders.js';
import { zipFiles } from '../zip.js';

const applyPrefs = () => window.dispatchEvent(new Event('app-prefs'));
const homeOf = () => ({ patient: '#/patient', doctor: '#/doctor', pharmacist: '#/pharmacist' }[role()] || '#/home');

// ---------------- settings ----------------
export async function settings() {
  const s = getSession();
  const helper = isHelper();
  const info = await model.storageInfo();
  const size = setting('textSize', 'normal');
  const pm = !!setting('projectMode', false);
  return {
    title: 'سیٹنگ',
    help: 'settings',
    nav: helper ? 'more' : false,
    back: helper ? '#/more' : homeOf(),
    html: html`<section class="page">
      <h1>سیٹنگ</h1>
      <article class="card stack">
        <h2>${icon('eye')}<span>متن کا سائز</span></h2>
        <div class="seg" role="radiogroup" aria-label="متن کا سائز" data-pm="7">
          <label class="seg-opt"><input type="radio" name="size" value="normal" ${size !== 'large' ? raw('checked') : ''}><span>عام</span></label>
          <label class="seg-opt"><input type="radio" name="size" value="large" ${size === 'large' ? raw('checked') : ''}><span class="big-a">بڑا</span></label>
        </div>
      </article>
      <article class="card stack">
        <h2>${icon('grid')}<span>پروجیکٹ موڈ</span></h2>
        <p>پروجیکٹ موڈ میں ہر سکرین پر چھوٹے نشان نظر آتے ہیں کہ کون سا ڈیزائن اصول کہاں استعمال ہوا (جیسے "1: نمایاں")۔</p>
        <label class="switch"><input type="checkbox" id="pm" ${pm ? raw('checked') : ''}><span>پروجیکٹ موڈ دکھائیں</span></label>
        <a class="link" href="#/about">سات اصولوں کی تفصیل</a>
      </article>
      ${helper ? html`<article class="card stack">
        <h2>${icon('user')}<span>آپ کا نام</span></h2>
        <p class="hint">یہ نام ہر اندراج کے ساتھ لکھا جاتا ہے ("کس نے دوا دی")۔</p>
        <form id="nm" class="row wrap"><label class="field"><span class="field-label">نام</span><input name="n" dir="auto" maxlength="40" value="${recorderName()}"></label>
          <button type="submit" class="btn btn-secondary">${icon('tick')}<span>محفوظ کریں</span></button></form>
      </article>
      <article class="card stack">
        <h2>${icon('box')}<span>فون میں جگہ</span></h2>
        <p>${info.persisted ? html`${icon('tick-circle')} ڈیٹا پکا محفوظ ہے: فون جگہ خالی کرتے وقت اسے خود نہیں مٹائے گا۔` : html`${icon('warning')} فون جگہ کم ہونے پر یہ ڈیٹا مٹا سکتا ہے۔ نیچے بٹن دبائیں اور باقاعدہ بیک اپ بنائیں۔`}</p>
        ${info.usage != null ? html`<p class="hint">استعمال: ${formatBytes(info.usage)}${info.quota ? ` (گنجائش ${formatBytes(info.quota)})` : ''}</p>` : ''}
        ${info.persisted ? '' : html`<button type="button" class="btn btn-secondary" data-act="persist">${icon('lock')}<span>ڈیٹا پکا محفوظ کرنے کی درخواست</span></button>`}
        <a class="btn btn-secondary" href="#/backup">${icon('backup')}<span>بیک اپ</span></a>
      </article>` : ''}
      <article class="card stack">
        <h2>${icon('lock')}<span>لاگ اِن</span></h2>
        <p>اس فون پر: <bdi dir="ltr">${s?.email || ''}</bdi> — ${ROLE_INFO[s?.role]?.label || ''}</p>
        ${note(SAFETY.loginNote)}
        <button type="button" class="btn btn-ghost danger" data-act="logout">${icon('logout')}<span>لاگ آؤٹ</span></button>
      </article>
      <article class="card stack">
        <h2>${icon('eye')}<span>یہ معلومات کون دیکھ سکتا ہے؟</span></h2>
        <ul class="plain">${SAFETY.sharedPhone.map((t) => html`<li>${t}</li>`)}</ul>
      </article>
      ${safety(SAFETY.privacy)}
      <p class="hint center">دوائی کارڈ ورژن ${APP_VERSION}</p>
    </section>`,
    mount(root) {
      root.addEventListener('change', async (e) => {
        if (e.target.name === 'size') { await setSetting('textSize', e.target.value); applyPrefs(); toast('متن کا سائز بدل گیا۔', { kind: 'ok' }); }
        if (e.target.id === 'pm') { await setSetting('projectMode', e.target.checked); applyPrefs(); toast(e.target.checked ? 'پروجیکٹ موڈ چالو ہے۔' : 'پروجیکٹ موڈ بند ہے۔', { kind: 'ok' }); }
      });
      root.querySelector('#nm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        await setSetting(`name:${s.email}`, e.target.elements.namedItem('n').value.trim());
        toast('نام محفوظ ہو گیا۔', { kind: 'ok' });
      });
      return on(root, 'click', '[data-act]', async (e, el) => {
        if (el.dataset.act === 'persist') {
          const ok = await model.persistStorage();
          toast(ok ? 'ڈیٹا پکا محفوظ ہو گیا۔' : 'براؤزر نے اجازت نہیں دی۔ ایپ کو ہوم سکرین پر انسٹال کریں اور بیک اپ بناتے رہیں۔', { kind: ok ? 'ok' : 'error', timeout: 8000 });
          rerender();
        }
        if (el.dataset.act === 'logout') {
          if (!(await confirmSheet({ title: 'لاگ آؤٹ کریں؟', text: 'ڈیٹا اسی فون میں رہے گا۔ دوبارہ لاگ اِن کر کے کھول سکتے ہیں۔', ok: 'لاگ آؤٹ', okIcon: 'logout' }))) return;
          await setSetting('patientMode', { active: false });
          await clearSession();
          location.hash = '#/login';
        }
      });
    },
  };
}

// ---------------- about (public) ----------------
const PRINCIPLE_WHERE = {
  1: 'مریض کی سکرین پر ابھی کی دوا سب سے بڑی؛ آج کی دوائیں سب سے اوپر؛ کارڈ بنائیں کا سب سے بڑا بٹن۔',
  2: 'لے لی پر سبز ٹک اور آواز؛ ہر محفوظ کام پر پیغام؛ ریکارڈنگ کا وقت چلتا دکھائی دیتا ہے۔',
  3: 'ہر بٹن پر تصویر اور لفظ؛ کھانے سے پہلے/بعد کے نشان؛ دبانے والی چیزیں بٹن جیسی۔',
  4: 'صبح، دوپہر، شام، رات کے رنگ اور نشان کارڈ، پرنٹ، اسٹیکر اور لاک سکرین پر ایک جیسے۔',
  5: 'ہر قدم پر ایک سوال؛ مریض کے لیے صرف چار بٹن؛ اضافی تفصیل چھپی رہتی ہے۔',
  6: 'ہر دوا کی تصدیق، دوہری دوا کی وارننگ، واپس کرنے کا موقع، باہر نکلنے کے لیے 3 سیکنڈ دبانا، اور کوئی خود ساختہ مقدار نہیں۔',
  7: 'نستعلیق اردو خط، بڑا متن، آواز میں ہدایت، رنگوں کے ساتھ نشان بھی، بڑے بٹن اور کی بورڈ سے چلنے کی سہولت۔',
};
export async function about() {
  const s = getSession();
  return {
    title: 'ایپ کے بارے میں',
    help: 'about',
    nav: isHelper() ? 'more' : false,
    back: s ? (isHelper() ? '#/more' : homeOf()) : '#/login',
    html: html`<section class="page about">
      <h1>دوائی کارڈ کے بارے میں</h1>
      <p class="lead">دوائی کارڈ گھر والوں کو ڈاکٹر کی پرچی سے ایک تصویری اور آواز والا کارڈ بنانے میں مدد دیتا ہے، تاکہ بزرگ اور وہ لوگ جو پڑھ نہیں سکتے، دیکھ اور سن کر اپنی دوا لے سکیں۔</p>
      ${safety(SAFETY.notDoctor)}
      <article class="card">
        <h2>${icon('grid')}<span>سات ڈیزائن اصول اور وہ کہاں ہیں</span></h2>
        <ol class="principles">${Object.entries(PRINCIPLES).map(([n, p]) => html`<li data-pm="${n}"><strong>${n}. ${p.ur} (${p.en})</strong><p>${p.text}</p><p class="hint">${icon('pin')} ${PRINCIPLE_WHERE[n]}</p></li>`)}</ol>
        ${s ? html`<label class="switch"><input type="checkbox" id="pm" ${setting('projectMode', false) ? raw('checked') : ''}><span>پروجیکٹ موڈ: ہر سکرین پر اصول کے نشان دکھائیں</span></label>` : ''}
      </article>
      <article class="card">
        <h2>${icon('shield')}<span>حفاظت کے اصول</span></h2>
        <ul class="plain">
          <li>${SAFETY.noGuess}</li><li>${SAFETY.photoNotRead}</li><li>${SAFETY.barcodeNotProof}</li><li>${SAFETY.noInteraction}</li>
          <li>ایپ کسی بیماری کی تشخیص نہیں کرتی، اور دوا بند کرنے، دوبارہ شروع کرنے یا بدلنے کا مشورہ نہیں دیتی۔</li>
          <li>رمضان میں ایپ کوئی وقت نہیں بدلتی، صرف لیبل دکھاتی ہے۔</li>
          <li>${SAFETY.missed}</li>
        </ul>
      </article>
      <article class="card">
        <h2>${icon('lock')}<span>رازداری</span></h2>
        <p>${SAFETY.privacy} کوئی چیز تب ہی باہر جاتی ہے جب آپ خود "بھیجیں" دبا کر تصدیق کریں۔</p>
        <p>${SAFETY.loginNote}</p>
      </article>
      <article class="card">
        <h2>${icon('note')}<span>لائسنس</span></h2>
        <ul class="plain">
          <li>خط: Noto Nastaliq Urdu — SIL Open Font License 1.1 (<a class="link" href="assets/fonts/OFL.txt" target="_blank" rel="noopener">متن</a>)</li>
          <li>کیو آر کوڈ: qrcode-generator از Kazuhiko Arase — MIT License (<a class="link" href="libraries/qrcode-generator/LICENSE.txt" target="_blank" rel="noopener">متن</a>)</li>
          <li>سب آئیکن اس منصوبے کے لیے خود بنائے گئے ہیں۔</li>
        </ul>
        <p class="hint">ورژن ${APP_VERSION}</p>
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
    title: 'بیک اپ',
    help: 'backup',
    nav: 'more',
    back: '#/more',
    html: html`<section class="page">
      <h1>بیک اپ</h1>
      <p class="lead">سارا ڈیٹا (مریض، دوائیں، تصویریں، آوازیں اور اندراج) ایک فائل میں پاس ورڈ کے ساتھ تالا لگا کر محفوظ کریں۔ فون بدلیں یا خراب ہو تو اسی فائل سے سب واپس آ جائے گا۔</p>
      ${!secure ? note('یہ کام صرف محفوظ (https) لنک پر ہو سکتا ہے۔', 'danger') : ''}
      <p>${last ? html`${icon('history')} آخری بیک اپ: ${fmtDate(dateStr(new Date(last)))}` : html`${icon('warning')} ابھی تک کوئی بیک اپ نہیں بنا۔`}</p>
      <form id="ex" class="card stack" novalidate data-pm="6">
        <h2>${icon('download')}<span>بیک اپ فائل بنائیں</span></h2>
        <label class="field"><span class="field-label">نیا پاس ورڈ (کم از کم 6 حروف)</span><input type="password" name="p1" autocomplete="new-password" dir="ltr"></label>
        <label class="field"><span class="field-label">پاس ورڈ دوبارہ</span><input type="password" name="p2" autocomplete="new-password" dir="ltr"></label>
        ${note('یہ پاس ورڈ بھول گئے تو بیک اپ نہیں کھلے گا۔ کوئی اسے واپس نہیں لا سکتا۔', 'warn')}
        <p class="err" role="alert" hidden></p>
        <button type="submit" class="btn btn-primary" ${secure ? '' : raw('disabled')}>${icon('download')}<span>بیک اپ بنائیں</span></button>
      </form>
      <form id="im" class="card stack" novalidate>
        <h2>${icon('upload')}<span>بیک اپ سے واپس لائیں</span></h2>
        <label class="field"><span class="field-label">بیک اپ فائل</span><input type="file" name="f" accept=".json,application/json"></label>
        <label class="field"><span class="field-label">اس بیک اپ کا پاس ورڈ</span><input type="password" name="p" autocomplete="current-password" dir="ltr"></label>
        ${note('واپس لانے سے اس فون کا موجودہ ڈیٹا بیک اپ والے ڈیٹا سے بدل جائے گا۔', 'warn')}
        <p class="err" role="alert" hidden></p>
        <button type="submit" class="btn btn-secondary" ${secure ? '' : raw('disabled')}>${icon('upload')}<span>فائل کھولیں</span></button>
      </form>
      ${safety('بیک اپ فائل پاس ورڈ سے بند ہوتی ہے۔ پھر بھی اسے صرف اپنے پاس رکھیں۔')}
    </section>`,
    mount(root) {
      const ex = root.querySelector('#ex');
      const im = root.querySelector('#im');
      const fail = (form, msg) => { const er = form.querySelector('.err'); er.textContent = msg; er.hidden = false; };
      ex.addEventListener('submit', async (e) => {
        e.preventDefault();
        ex.querySelector('.err').hidden = true;
        const p1 = ex.elements.namedItem('p1').value, p2 = ex.elements.namedItem('p2').value;
        if (p1.length < 6) { fail(ex, 'پاس ورڈ کم از کم 6 حروف کا ہو۔'); return; }
        if (p1 !== p2) { fail(ex, 'دونوں پاس ورڈ ایک جیسے نہیں۔'); return; }
        const btn = ex.querySelector('[type=submit]');
        busy(btn, true);
        try {
          const { blob, filename, counts } = await exportBackup(p1);
          download(blob, filename);
          await setSetting('lastBackupAt', Date.now());
          ex.reset();
          await openSheet({
            title: 'بیک اپ بن گیا اور جانچ ہو گئی',
            body: html`<p class="lead">${icon('tick-circle')} فائل <bdi dir="ltr">${filename}</bdi> فون میں محفوظ ہو گئی۔ فائل دوبارہ کھول کر جانچی گئی ہے۔</p>
              <ul class="plain">${Object.entries(counts).filter(([, n]) => n).map(([k, n]) => html`<li>${STORE_LABELS[k]}: ${n}</li>`)}</ul>
              ${note('اس فائل کو کسی دوسری جگہ بھی رکھیں، جیسے کسی رشتہ دار کا فون یا اپنی ای میل۔')}`,
            actions: [{ label: 'ٹھیک ہے', value: true }],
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
        if (!file) { fail(im, 'بیک اپ فائل چنیں۔'); return; }
        if (!pw) { fail(im, 'پاس ورڈ لکھیں۔'); return; }
        const btn = im.querySelector('[type=submit]');
        busy(btn, true);
        try {
          const { env, data } = await readBackup(await file.text(), pw);
          const ok = await confirmSheet({
            title: 'یہ بیک اپ واپس لائیں؟',
            body: html`<p class="lead">بیک اپ کی تاریخ: <bdi dir="ltr">${env.createdLocal || ''}</bdi></p>
              <ul class="plain">${Object.entries(env.counts || {}).filter(([, n]) => n).map(([k, n]) => html`<li>${STORE_LABELS[k] || k}: ${n}</li>`)}</ul>
              ${note('اس فون کا موجودہ ڈیٹا ہٹ کر بیک اپ والا ڈیٹا آ جائے گا۔ آپ کا لاگ اِن ویسا ہی رہے گا۔', 'warn')}`,
            ok: 'ہاں، واپس لائیں',
            okIcon: 'upload',
            danger: true,
          });
          if (!ok) return;
          const res = await restoreBackup(data);
          if (!res.ok) { fail(im, 'ڈیٹا واپس آ گیا مگر گنتی میں فرق ہے۔ دوبارہ کوشش کریں۔'); return; }
          toast('بیک اپ واپس آ گیا اور جانچ ہو گئی۔', { kind: 'ok', timeout: 6000 });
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
    title: 'ایڈمن',
    help: 'admin',
    nav: 'more',
    back: '#/more',
    html: html`<section class="page">
      <h1>ایڈمن</h1>
      ${note(SAFETY.loginNote, 'warn')}
      <article class="card">
        <h2>${icon('family')}<span>اکاؤنٹس (${ACCOUNTS.length})</span></h2>
        ${ROLE_ORDER.map((r) => html`<details class="acc-group"><summary>${icon(ROLE_INFO[r].icon)}<span>${ROLE_INFO[r].label} (${ACCOUNTS.filter((a) => a.role === r).length})</span></summary>
          <p class="hint">${ROLE_INFO[r].note}</p>
          <ul class="plain">${ACCOUNTS.filter((a) => a.role === r).map((a) => html`<li><bdi dir="ltr">${a.email}</bdi> — ${a.name}</li>`)}</ul></details>`)}
      </article>
      <article class="card">
        <h2>${icon('speaker')}<span>ٹیم کی آوازیں</span></h2>
        <p>${clips.length} ٹکڑوں میں سے ${recorded} ریکارڈ ہوئے، ${ready} تصدیق شدہ۔</p>
        <a class="btn btn-primary" href="#/audio-studio">${icon('mic')}<span>آڈیو اسٹوڈیو</span></a>
      </article>
      <article class="card">
        <h2>${icon('box')}<span>ڈیٹا</span></h2>
        <ul class="plain">${db.STORES.map((s) => html`<li>${STORE_LABELS[s]}: ${counts[s]}</li>`)}</ul>
        ${info.usage != null ? html`<p class="hint">استعمال: ${formatBytes(info.usage)}${info.quota ? ` (گنجائش ${formatBytes(info.quota)})` : ''} · ${info.persisted ? 'پکا محفوظ' : 'پکا محفوظ نہیں'}</p>` : ''}
        <div class="row wrap">
          <button type="button" class="btn btn-secondary" data-act="demo">${icon('cards')}<span>نمونہ کارڈ بنائیں</span></button>
          <a class="btn btn-secondary" href="#/backup">${icon('backup')}<span>بیک اپ</span></a>
        </div>
      </article>
      <div class="danger-zone"><button type="button" class="btn btn-ghost danger" data-act="wipe">${icon('trash')}<span>اس فون کا سارا ڈیٹا مٹائیں</span></button></div>
    </section>`,
    mount(root) {
      return on(root, 'click', '[data-act]', async (e, el) => {
        if (el.dataset.act === 'demo') { const p = await createDemo(); location.hash = `#/card/${p.id}`; }
        if (el.dataset.act === 'wipe') {
          const v = await formSheet({
            title: 'سارا ڈیٹا مٹائیں؟',
            intro: 'سب مریض، دوائیں، تصویریں، آوازیں اور اندراج ہمیشہ کے لیے مٹ جائیں گے۔ پہلے بیک اپ بنا لیں۔ تصدیق کے لیے نیچے "مٹائیں" لکھیں۔',
            fields: [{ name: 'w', label: 'یہاں لکھیں: مٹائیں', required: true }],
            ok: 'ہمیشہ کے لیے مٹائیں',
            okIcon: 'trash',
            danger: true,
            validate: (x) => (x.w === 'مٹائیں' ? null : 'تصدیق کے لیے بالکل "مٹائیں" لکھیں۔'),
          });
          if (!v) return;
          await model.wipeAll(['session', 'textSize', 'projectMode']);
          toast('سارا ڈیٹا مٹا دیا گیا۔', { kind: 'ok' });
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
      clips.push({ id: c.id, file, verified: true, verifiedBy: c.team.verifiedBy || '' });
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
  const statusOf = (c) => (c.ready ? (c.team?.verified ? 'تصدیق شدہ' : 'ایپ کے ساتھ موجود') : c.team ? 'تصدیق باقی' : 'ریکارڈ نہیں ہوا');
  return {
    title: 'آڈیو اسٹوڈیو',
    help: 'audioStudio',
    nav: 'more',
    back: '#/admin',
    html: html`<section class="page studio">
      <h1>آڈیو اسٹوڈیو</h1>
      <p class="lead">یہ چھوٹے ٹکڑے جڑ کر جملہ بناتے ہیں، جیسے "صبح — یہ دوا — ایک — گولی — کھانے کے بعد لیں"۔ جملہ تب ہی چلتا ہے جب اس کے سب ٹکڑے تصدیق شدہ ہوں، ورنہ کچھ نہیں چلتا۔</p>
      ${note('ایک شخص ریکارڈ کرے، دوسرا سن کر تصدیق کرے۔ صاف، آہستہ اور مکمل لفظ بولیں۔', 'warn')}
      <p>${list.length} میں سے ${list.filter((c) => c.ready).length} تیار</p>
      ${list.some((c) => c.team?.verified) ? html`<button type="button" class="btn btn-secondary" data-act="export">${icon('download')}<span>تصدیق شدہ آوازیں فائل میں نکالیں</span></button>
        <p class="hint">یہ فائل ٹیم کے لیے ہے۔ اس کے اندر کا audio فولڈر ایپ کے audio فولڈر کی جگہ رکھیں، تو یہ آوازیں ہر فون پر چلیں گی۔</p>` : ''}
      ${groups.map((g) => html`<section class="card"><h2>${g}</h2><ul class="list clip-list">
        ${list.filter((c) => c.group === g).map((c) => html`<li class="list-row clip ${c.ready ? 'is-ready' : ''}" data-clip="${c.id}">
          <span class="lc-main"><strong>${c.text}</strong><span class="lc-sub"><bdi dir="ltr">${c.id}</bdi> · ${statusOf(c)}${c.team?.recordedBy ? ` · ریکارڈ: ${c.team.recordedBy}` : ''}${c.team?.verifiedBy ? ` · تصدیق: ${c.team.verifiedBy}` : ''}</span></span>
          <span class="row">
            ${c.team ? html`<button type="button" class="icon-btn" data-a="play" aria-label="سنیں">${icon('play')}</button>` : ''}
            <button type="button" class="icon-btn" data-a="rec" aria-label="ریکارڈ کریں">${icon('mic')}</button>
            ${c.team && !c.team.verified ? html`<button type="button" class="btn btn-sm btn-primary" data-a="verify" ${c.team.recordedBy === me ? raw('disabled title="کوئی دوسرا شخص تصدیق کرے"') : ''}>${icon('tick')}<span>تصدیق</span></button>` : ''}
            ${c.team?.verified ? html`<button type="button" class="btn btn-sm btn-ghost" data-a="unverify">${icon('undo')}<span>تصدیق واپس</span></button>` : ''}
            ${c.team ? html`<button type="button" class="icon-btn" data-a="del" aria-label="مٹائیں">${icon('trash')}</button>` : ''}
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
          playing.play().catch(() => toast('آواز نہیں چل سکی۔', { kind: 'error' }));
        }
        if (a === 'rec') {
          let cleanup = null;
          await openSheet({
            title: `ریکارڈ کریں: ${c.text}`,
            body: html`<p class="lead">بالکل یہی بولیں: <strong>${c.text}</strong></p><div id="studio-rec"></div>`,
            onMount: (sheet, close) => {
              cleanup = mountRecorder(sheet.querySelector('#studio-rec'), {
                maxSec: id.startsWith('help-') ? 30 : 8,
                label: 'ریکارڈ کریں',
                onChange: async (blob) => {
                  if (!blob) return;
                  await model.saveTeamClip(id, blob);
                  toast('محفوظ ہو گیا۔ اب کوئی دوسرا شخص سن کر تصدیق کرے۔', { kind: 'ok', timeout: 6000 });
                  close(true);
                },
              });
              return () => cleanup?.();
            },
          });
          rerender();
        }
        if (a === 'verify') {
          if (c.team.recordedBy === me) { toast('اپنی ریکارڈنگ کی تصدیق خود نہیں کر سکتے۔', { kind: 'error' }); return; }
          await model.setTeamClipVerified(id, true);
          rerender();
        }
        if (a === 'unverify') { await model.setTeamClipVerified(id, false); rerender(); }
        if (a === 'del') {
          if (!(await confirmSheet({ title: 'یہ ریکارڈنگ مٹائیں؟', ok: 'ہاں، مٹائیں', danger: true }))) return;
          await model.deleteTeamClip(id);
          rerender();
        }
      });
      const offExport = on(root, 'click', '[data-act="export"]', () => {
        download(clipPackage(list), `dawai-card-audio-${dateStr(new Date())}.zip`);
        toast('فائل فون کے ڈاؤن لوڈ میں محفوظ ہو گئی۔', { kind: 'ok' });
      });
      return () => { off(); offExport(); playing?.pause(); };
    },
  };
}

