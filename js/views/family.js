// Print and family tools: stickers, lock-screen wallpaper, emergency screen/card and the versioned QR list.
import { tr } from '../i18n.js';
import { html, raw, TYPE, FOOD, AppError, bdi } from '../util.js';
import { icon } from '../icons.js';
import { careDay, fmtDate } from '../time.js';
import * as model from '../model.js';
import { SAFETY } from '../strings.js';
import { canEdit, patientMode, role } from '../state.js';
import { note, on } from '../ui.js';
import { drawStickers, drawWallpaper, drawEmergency, drawQrCard, makeQR, toBlob } from '../canvas.js';
import { imageTools, imgButtons } from './imagetools.js';
import { cardReady } from './actions.js';
import { medsText, doseSummary } from '../carddata.js';
import { photoMap, medPhoto, changeNote, noMeds } from './parts.js';

// ---------------- stickers ----------------
export async function stickers({ params }) {
  const patient = await model.getPatient(params.pid);
  if (!patient) return { redirect: '#/more' };
  const meds = await model.currentMeds(patient.id);
  const photos = await photoMap(meds);
  return {
    title: tr('اسٹیکر'),
    help: 'stickers',
    nav: 'more',
    back: '#/more',
    html: html`<section class="page">
      <h1>ڈبیوں کے اسٹیکر</h1>
      <p class="lead">ہر دوا کا رنگین اسٹیکر: کون سا وقت، کتنی، اور کھانے سے پہلے یا بعد۔ کاٹ کر ڈبی پر لگائیں۔</p>
      ${changeNote(meds, { links: true })}
      ${meds.length ? html`<form id="st" class="card stack">
        <fieldset class="stack"><legend class="field-label">کن دواؤں کے؟</legend>
          ${meds.map((m) => html`<label class="check med-check"><input type="checkbox" name="m" value="${m.id}" checked>${medPhoto(m, photos[m.id], 'lc-photo')}<span>${bdi(model.medName(m))}</span></label>`)}</fieldset>
        <label class="field narrow"><span class="field-label">ہر دوا کے کتنے؟</span><select name="copies"><option>1</option><option>2</option><option>3</option></select></label>
      </form>
      <div class="img-box stack" data-pm="4"></div>
      ${imgButtons()}
      ${note(tr('پرنٹ کرتے وقت "اصل سائز" (100%) چنیں۔ A4 کاغذ پر 10 اسٹیکر آتے ہیں۔'))}` : noMeds(patient)}
    </section>`,
    mount(root) {
      const form = root.querySelector('#st');
      if (!form) return null;
      const chosen = () => meds.filter((m) => form.querySelector(`input[name="m"][value="${m.id}"]`).checked);
      const t = imageTools(root, async () => {
        const list = chosen();
        if (!list.length) return [];
        return Promise.all((await drawStickers(list, +form.elements.namedItem('copies').value)).map(toBlob));
      }, { title: tr`اسٹیکر — ${patient.name}`, file: `stickers-${careDay()}.png`, shareText: tr('اسٹیکر کی تصویر میں دواؤں کے نام ہیں۔'), alt: tr('دواؤں کے اسٹیکر'), guard: () => cardReady(patient), zoom: true });
      form.addEventListener('change', () => t.redraw());
      return t.cleanup;
    },
  };
}

// ---------------- lock-screen wallpaper (no patient name) ----------------
export async function wallpaper({ params }) {
  const patient = await model.getPatient(params.pid);
  if (!patient) return { redirect: '#/more' };
  const meds = await model.currentMeds(patient.id);
  const photos = await photoMap(meds);
  const sw = (m, k) => m.share?.wallpaper?.[k] === true;
  return {
    title: tr('لاک سکرین'),
    help: 'wallpaper',
    nav: 'more',
    back: '#/more',
    html: html`<section class="page">
      <h1>لاک سکرین کی تصویر</h1>
      <p class="note info" data-pm="6">${icon('lock')}<span>اس تصویر میں مریض کا نام نہیں ہوتا۔ فون کی لاک سکرین کوئی بھی دیکھ سکتا ہے، اس لیے صرف وہی چنیں جو دکھانا ٹھیک ہو۔</span></p>
      ${changeNote(meds, { links: true })}
      ${meds.length ? html`<form id="wp" class="stack">
        <button type="button" class="btn btn-secondary btn-wide" data-all>${icon('tick')}<span>سب دوائیں نام کے ساتھ شامل کریں</span></button>
        ${meds.map((m) => html`<div class="card wp-med" data-med="${m.id}">
          <div class="med-row flat">${medPhoto(m, photos[m.id])}<div class="med-text"><div class="med-name">${bdi(model.medName(m))}</div></div></div>
          <label class="switch"><input type="checkbox" data-k="on" ${sw(m, 'on') ? raw('checked') : ''}><span>تصویر میں شامل کریں</span></label>
          <div class="stack wp-more" ${sw(m, 'on') ? '' : raw('hidden')}>
            <label class="switch"><input type="checkbox" data-k="name" ${sw(m, 'name') ? raw('checked') : ''}><span>دوا کا نام دکھائیں (ورنہ صرف "${TYPE[m.type]?.label || tr('دوا')}")</span></label>
            <label class="switch"><input type="checkbox" data-k="photo" ${sw(m, 'photo') ? raw('checked') : ''}><span>دوا کی تصویر دکھائیں</span></label>
          </div>
        </div>`)}
      </form>
      <div class="img-box wallpaper-box"></div>
      ${imgButtons(tr('پرنٹ'))}
      <details class="card"><summary>${icon('help')}<span>لاک سکرین پر کیسے لگائیں؟</span></summary>
        <ol><li>"بھیجیں یا محفوظ کریں" دبا کر تصویر فون میں محفوظ کریں۔</li><li>فون کی گیلری میں تصویر کھولیں۔</li><li>"وال پیپر کے طور پر لگائیں" اور پھر "لاک سکرین" چنیں۔</li></ol>
        <p class="hint">اوپر کا حصہ خالی رکھا گیا ہے تاکہ گھڑی کے نیچے دوائیں نظر آئیں۔</p></details>` : noMeds(patient)}
    </section>`,
    mount(root) {
      const form = root.querySelector('#wp');
      if (!form) return null;
      const t = imageTools(root, async () => (meds.some((m) => sw(m, 'on')) ? [await toBlob(await drawWallpaper(meds))] : []), { none: tr('ابھی کوئی دوا نہیں چنی گئی۔ اوپر سے خود چنیں کہ کیا دکھانا ہے۔'), title: tr('لاک سکرین'), file: `lockscreen-${careDay()}.png`, shareText: tr('اس تصویر میں مریض کا نام نہیں، مگر دواؤں کے نام ہو سکتے ہیں۔'), alt: tr('لاک سکرین کے لیے دواؤں کی تصویر'), guard: () => cardReady(patient) });
      const save = async (m, change) => {
        m.share = { ...(m.share || {}), wallpaper: { ...(m.share?.wallpaper || {}), ...change } };
        await model.patchMed(m.id, (x) => { x.share = m.share; });
        const card = form.querySelector(`[data-med="${m.id}"]`);
        for (const k of ['on', 'name', 'photo']) card.querySelector(`[data-k="${k}"]`).checked = sw(m, k);
        card.querySelector('.wp-more').hidden = !sw(m, 'on');
      };
      form.addEventListener('change', async (e) => {
        await save(meds.find((x) => x.id === e.target.closest('[data-med]').dataset.med), { [e.target.dataset.k]: e.target.checked });
        t.redraw();
      });
      form.querySelector('[data-all]').addEventListener('click', async () => {
        for (const m of meds) await save(m, { on: true, name: true });
        t.redraw();
      });
      return t.cleanup;
    },
  };
}

// ---------------- emergency ----------------
export async function emergency({ params }) {
  const patient = await model.getPatient(params.pid);
  const pm = patientMode().active;
  if (!patient) return { redirect: pm ? '#/patient' : '#/more' };
  const meds = await model.currentMeds(patient.id);
  const e = patient.emergency || {};
  const tel = (n) => String(n || '').replace(/[^\d+]/g, '');
  return {
    title: tr('ایمرجنسی'),
    help: 'emergency',
    nav: pm ? false : 'more',
    back: pm ? '#/patient' : canEdit() ? '#/more' : ({ doctor: '#/doctor', pharmacist: '#/pharmacist', patient: '#/patient' }[role()] || '#/more'),
    html: html`<section class="page emergency">
      <h1>ایمرجنسی</h1>
      <a class="btn btn-danger btn-xl btn-wide" href="tel:1122" data-pm="1,3">${icon('phone')}<span>ریسکیو 1122 پر فون کریں</span></a>
      ${e.familyPhone ? html`<a class="btn btn-secondary btn-lg btn-wide" href="tel:${tel(e.familyPhone)}">${icon('phone')}<span>${e.familyName || tr('گھر والے')}: <bdi dir="ltr">${e.familyPhone}</bdi></span></a>` : ''}
      ${e.contactPhone ? html`<a class="btn btn-secondary btn-lg btn-wide" href="tel:${tel(e.contactPhone)}">${icon('phone')}<span>${e.contactName || tr('دوسرا نمبر')}: <bdi dir="ltr">${e.contactPhone}</bdi></span></a>` : ''}
      <p class="note danger">${icon('warning')}<span>${SAFETY.emergency}</span></p>
      <article class="card">
        <h2>${icon('user')}<span>${bdi(patient.name)}</span></h2>
        <dl class="kv">
          ${e.bloodGroup ? html`<dt>خون کا گروپ</dt><dd><bdi dir="ltr">${e.bloodGroup}</bdi></dd>` : ''}
          ${e.allergies ? html`<dt>الرجی</dt><dd>${e.allergies}</dd>` : ''}
          ${e.conditions ? html`<dt>بیماریاں (گھر والوں کے مطابق)</dt><dd>${e.conditions}</dd>` : ''}
          ${e.notes ? html`<dt>نوٹ</dt><dd>${e.notes}</dd>` : ''}
        </dl>
        ${!e.bloodGroup && !e.allergies && !e.conditions && canEdit() && !pm ? html`<a class="btn btn-ghost" href="#/patient-info/${patient.id}">${icon('edit')}<span>ایمرجنسی معلومات لکھیں</span></a>` : ''}
      </article>
      <article class="card">
        <h2>${icon('list')}<span>دوائیں جو لے رہے ہیں</span></h2>
        ${changeNote(meds, { links: canEdit() && !pm })}
        ${meds.length ? html`<ul class="plain">${meds.map((m) => html`<li>${bdi(model.medName(m))} — ${doseSummary(m)} · ${FOOD[m.food]?.label || ''}</li>`)}</ul>` : html`<p>کوئی تصدیق شدہ دوا نہیں۔</p>`}
        <p class="hint">یہ فہرست ڈاکٹر یا ریسکیو والوں کو دکھائیں۔</p>
      </article>
      ${pm ? '' : html`<article class="card">
        <h2>${icon('emergency')}<span>جیب کے لیے ایمرجنسی کارڈ</span></h2>
        <div class="img-box"></div>
        ${imgButtons()}
      </article>`}
    </section>`,
    mount(root) {
      if (pm) return null;
      const t = imageTools(root, async () => [await toBlob(await drawEmergency(patient, meds))], { title: tr`ایمرجنسی کارڈ — ${patient.name}`, file: `emergency-card.png`, shareText: tr('اس کارڈ میں مریض کا نام، فون نمبر اور دوائیں ہیں۔ صرف بھروسے والے شخص کو بھیجیں۔'), alt: tr('ایمرجنسی کارڈ'), guard: () => cardReady(patient), wallet: true });
      return t.cleanup;
    },
  };
}

// ---------------- versioned QR (no name, photos or audio) ----------------
export const QR_VERSION = 1;
export function qrPayload(meds) {
  return [`DAWAI-CARD v${QR_VERSION}`, tr`تاریخ: ${fmtDate(careDay())}`, medsText(meds, { withNames: true }), tr('یہ فہرست گھر والوں نے لکھی ہے۔ ') + tr('ڈاکٹر یا فارماسسٹ سے پوچھیں۔')].join('\n');
}
export async function qr({ params }) {
  const patient = await model.getPatient(params.pid);
  if (!patient) return { redirect: '#/more' };
  const meds = await model.currentMeds(patient.id);
  return {
    title: tr('کیو آر کوڈ'),
    help: 'qr',
    nav: 'more',
    back: '#/more',
    html: html`<section class="page">
      <h1>دواؤں کا کیو آر کوڈ</h1>
      <p class="note info" data-pm="6">${icon('lock')}<span>کیو آر کوڈ میں مریض کا نام، تصویر یا آواز نہیں ہوتی۔ صرف دواؤں کے نام، مقدار اور اوقات۔</span></p>
      ${changeNote(meds, { links: true })}
      ${meds.length ? html`<form id="qrf" class="card stack"><fieldset class="stack"><legend class="field-label">کون سی دوائیں شامل ہوں؟</legend>
          <button type="button" class="btn btn-secondary btn-wide" data-all>${icon('tick')}<span>سب شامل کریں</span></button>
          ${meds.map((m) => html`<label class="check"><input type="checkbox" data-med="${m.id}" ${m.share?.qr?.on === true ? raw('checked') : ''}><span>${bdi(model.medName(m))}</span></label>`)}</fieldset></form>
        <div class="img-box qr-box"></div>
        ${imgButtons()}
        <details class="card"><summary>${icon('eye')}<span>کوڈ میں کیا لکھا ہے؟</span></summary><pre class="summary-box" id="qr-text"></pre></details>
        ${note(tr('کوئی بھی فون کیمرہ اس کوڈ کو پڑھ کر یہ فہرست دیکھ سکتا ہے۔ یہ کوڈ کسی کی شناخت یا دوا کے اصلی ہونے کا ثبوت نہیں۔'))}` : noMeds(patient)}
    </section>`,
    mount(root) {
      const form = root.querySelector('#qrf');
      if (!form) return null;
      const chosen = () => meds.filter((m) => m.share?.qr?.on === true);
      const pre = root.querySelector('#qr-text');
      const t = imageTools(root, async () => {
        const list = chosen();
        if (!list.length) { pre.textContent = ''; return []; }
        const text = qrPayload(list);
        pre.textContent = text;
        const code = makeQR(text);
        if (!code) throw new AppError('qr-long');
        return [await toBlob(await drawQrCard(code, list.length))];
      }, { none: tr('ابھی کوئی دوا نہیں چنی گئی۔ اوپر سے خود چنیں کہ کوڈ میں کیا ہو۔'), title: tr('دواؤں کا کیو آر کوڈ'), file: `qr-${careDay()}.png`, shareText: tr('اس کوڈ میں دواؤں کے نام ہیں مگر مریض کا نام نہیں۔'), alt: tr('دواؤں کی فہرست کا کیو آر کوڈ'), guard: () => cardReady(patient) });
      const save = async (m, yes) => {
        m.share = { ...(m.share || {}), qr: { on: yes } };
        await model.patchMed(m.id, (x) => { x.share = m.share; });
        form.querySelector(`[data-med="${m.id}"]`).checked = yes;
      };
      form.addEventListener('change', async (e) => { await save(meds.find((x) => x.id === e.target.dataset.med), e.target.checked); t.redraw(); });
      form.querySelector('[data-all]').addEventListener('click', async () => { for (const m of meds) await save(m, true); t.redraw(); });
      return t.cleanup;
    },
  };
}

