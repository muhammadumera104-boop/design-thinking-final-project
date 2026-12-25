// Print and family tools: stickers, lock-screen wallpaper, emergency screen/card and the versioned QR list.
import { t } from '../i18n.js';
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
    title: t('family.stickers'),
    help: 'stickers',
    nav: 'more',
    back: '#/more',
    html: html`<section class="page">
      <h1>${t('common.stickersBoxes')}</h1>
      <p class="lead">${t('family.colouredStickerEachMedicineWhich')}</p>
      ${changeNote(meds, { links: true })}
      ${meds.length ? html`<form id="st" class="card stack">
        <fieldset class="stack"><legend class="field-label">${t('family.whichMedicines')}</legend>
          ${meds.map((m) => html`<label class="check med-check"><input type="checkbox" name="m" value="${m.id}" checked>${medPhoto(m, photos[m.id], 'lc-photo')}<span>${bdi(model.medName(m))}</span></label>`)}</fieldset>
        <label class="field narrow"><span class="field-label">${t('family.howManyEachMedicine')}</span><select name="copies"><option>1</option><option>2</option><option>3</option></select></label>
      </form>
      <div class="img-box stack" data-pm="4"></div>
      ${imgButtons()}
      ${note(t('family.whenPrintingChooseActualSize'))}` : noMeds(patient)}
    </section>`,
    mount(root) {
      const form = root.querySelector('#st');
      if (!form) return null;
      const chosen = () => meds.filter((m) => form.querySelector(`input[name="m"][value="${m.id}"]`).checked);
      const tools = imageTools(root, async () => {
        const list = chosen();
        if (!list.length) return [];
        return Promise.all((await drawStickers(list, +form.elements.namedItem('copies').value)).map(toBlob));
      }, { title: t('family.stickers2', { name: patient.name }), file: `stickers-${careDay()}.png`, shareText: t('family.pictureStickersMedicineNames'), alt: t('family.medicineStickers'), guard: () => cardReady(patient), zoom: true });
      form.addEventListener('change', () => tools.redraw());
      return tools.cleanup;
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
    title: t('family.lockScreen'),
    help: 'wallpaper',
    nav: 'more',
    back: '#/more',
    html: html`<section class="page">
      <h1>${t('common.pictureLockScreen')}</h1>
      <p class="note info" data-pm="7">${icon('lock')}<span>${t('family.patientsNameNotPictureAnyone')}</span></p>
      ${changeNote(meds, { links: true })}
      ${meds.length ? html`<form id="wp" class="stack">
        <button type="button" class="btn btn-secondary btn-wide" data-all>${icon('tick')}<span>${t('family.includeAllMedicinesTheirNames')}</span></button>
        ${meds.map((m) => html`<div class="card wp-med" data-med="${m.id}">
          <div class="med-row flat">${medPhoto(m, photos[m.id])}<div class="med-text"><div class="med-name">${bdi(model.medName(m))}</div></div></div>
          <label class="switch"><input type="checkbox" data-k="on" ${sw(m, 'on') ? raw('checked') : ''}><span>${t('family.includePicture')}</span></label>
          <div class="stack wp-more" ${sw(m, 'on') ? '' : raw('hidden')}>
            <label class="switch"><input type="checkbox" data-k="name" ${sw(m, 'name') ? raw('checked') : ''}><span>${t('family.showMedicineNameOtherwiseOnly', { x: TYPE[m.type]?.label || t('common.medicine') })}</span></label>
            <label class="switch"><input type="checkbox" data-k="photo" ${sw(m, 'photo') ? raw('checked') : ''}><span>${t('family.showPhotoMedicine')}</span></label>
          </div>
        </div>`)}
      </form>
      <div class="img-box wallpaper-box"></div>
      ${imgButtons(t('common.print'))}
      <details class="card"><summary>${icon('help')}<span>${t('family.howPutLockScreen')}</span></summary>
        <ol><li>${t('family.pressSendSaveSavePicture')}</li><li>${t('family.openPicturePhonesGallery')}</li><li>${t('family.chooseSetWallpaperLockScreen')}</li></ol>
        <p class="hint">${t('family.topPartLeftEmptyMedicines')}</p></details>` : noMeds(patient)}
    </section>`,
    mount(root) {
      const form = root.querySelector('#wp');
      if (!form) return null;
      const tools = imageTools(root, async () => (meds.some((m) => sw(m, 'on')) ? [await toBlob(await drawWallpaper(meds))] : []), { none: t('family.noMedicineChosenYetChoose'), title: t('family.lockScreen'), file: `lockscreen-${careDay()}.png`, shareText: t('family.patientsNameNotPictureBut'), alt: t('family.pictureMedicinesLockScreen'), guard: () => cardReady(patient) });
      const save = async (m, change) => {
        m.share = { ...(m.share || {}), wallpaper: { ...(m.share?.wallpaper || {}), ...change } };
        await model.patchMed(m.id, (x) => { x.share = m.share; });
        const card = form.querySelector(`[data-med="${m.id}"]`);
        for (const k of ['on', 'name', 'photo']) card.querySelector(`[data-k="${k}"]`).checked = sw(m, k);
        card.querySelector('.wp-more').hidden = !sw(m, 'on');
      };
      form.addEventListener('change', async (e) => {
        await save(meds.find((x) => x.id === e.target.closest('[data-med]').dataset.med), { [e.target.dataset.k]: e.target.checked });
        tools.redraw();
      });
      form.querySelector('[data-all]').addEventListener('click', async () => {
        for (const m of meds) await save(m, { on: true, name: true });
        tools.redraw();
      });
      return tools.cleanup;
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
    title: t('sign.emergency'),
    help: 'emergency',
    nav: pm ? false : 'more',
    back: pm ? '#/patient' : canEdit() ? '#/more' : ({ doctor: '#/doctor', pharmacist: '#/pharmacist', patient: '#/patient' }[role()] || '#/more'),
    html: html`<section class="page emergency">
      <h1>${t('sign.emergency')}</h1>
      <a class="btn btn-danger btn-xl btn-wide" href="tel:1122" data-pm="1,3">${icon('phone')}<span>${t('family.callRescue1122')}</span></a>
      ${e.familyPhone ? html`<a class="btn btn-secondary btn-lg btn-wide" href="tel:${tel(e.familyPhone)}">${icon('phone')}<span>${e.familyName || t('family.family')}: <bdi dir="ltr">${e.familyPhone}</bdi></span></a>` : ''}
      ${e.contactPhone ? html`<a class="btn btn-secondary btn-lg btn-wide" href="tel:${tel(e.contactPhone)}">${icon('phone')}<span>${e.contactName || t('family.secondNumber')}: <bdi dir="ltr">${e.contactPhone}</bdi></span></a>` : ''}
      <p class="note danger">${icon('warning')}<span>${SAFETY.emergency}</span></p>
      <article class="card">
        <h2>${icon('user')}<span>${bdi(patient.name)}</span></h2>
        <dl class="kv">
          ${e.bloodGroup ? html`<dt>${t('common.bloodGroup')}</dt><dd><bdi dir="ltr">${e.bloodGroup}</bdi></dd>` : ''}
          ${e.allergies ? html`<dt>${t('common.allergies')}</dt><dd>${e.allergies}</dd>` : ''}
          ${e.conditions ? html`<dt>${t('family.illnessesToldFamily')}</dt><dd>${e.conditions}</dd>` : ''}
          ${e.notes ? html`<dt>${t('family.note')}</dt><dd>${e.notes}</dd>` : ''}
        </dl>
        ${!e.bloodGroup && !e.allergies && !e.conditions && canEdit() && !pm ? html`<a class="btn btn-ghost" href="#/patient-info/${patient.id}">${icon('edit')}<span>${t('family.writeEmergencyInformation')}</span></a>` : ''}
      </article>
      <article class="card">
        <h2>${icon('list')}<span>${t('family.medicinesBeingTaken')}</span></h2>
        ${changeNote(meds, { links: canEdit() && !pm })}
        ${meds.length ? html`<ul class="plain">${meds.map((m) => html`<li>${bdi(model.medName(m))} — ${doseSummary(m)} · ${FOOD[m.food]?.label || ''}</li>`)}</ul>` : html`<p>${t('common.noConfirmedMedicine')}</p>`}
        <p class="hint">${t('family.showListDoctorRescueTeam')}</p>
      </article>
      ${pm ? '' : html`<article class="card">
        <h2>${icon('emergency')}<span>${t('family.emergencyCardPocket')}</span></h2>
        <div class="img-box"></div>
        ${imgButtons()}
      </article>`}
    </section>`,
    mount(root) {
      if (pm) return null;
      const tools = imageTools(root, async () => [await toBlob(await drawEmergency(patient, meds))], { title: t('family.emergencyCard', { name: patient.name }), file: `emergency-card.png`, shareText: t('family.cardPatientsNamePhoneNumbers'), alt: t('family.emergencyCard2'), guard: () => cardReady(patient), wallet: true });
      return tools.cleanup;
    },
  };
}

// ---------------- versioned QR (no name, photos or audio) ----------------
export const QR_VERSION = 1;
export function qrPayload(meds) {
  return [`DAWAI-CARD v${QR_VERSION}`, t('family.date', { date: fmtDate(careDay()) }), medsText(meds, { withNames: true }), t('family.listWrittenFamily') + ' ' + t('safety.askBoth')].join('\n');
}
export async function qr({ params }) {
  const patient = await model.getPatient(params.pid);
  if (!patient) return { redirect: '#/more' };
  const meds = await model.currentMeds(patient.id);
  return {
    title: t('family.qrCode'),
    help: 'qr',
    nav: 'more',
    back: '#/more',
    html: html`<section class="page">
      <h1>${t('common.qrCodeMedicines')}</h1>
      <p class="note info" data-pm="7">${icon('lock')}<span>${t('family.qrCodeHoldsNoPatient')}</span></p>
      ${changeNote(meds, { links: true })}
      ${meds.length ? html`<form id="qrf" class="card stack"><fieldset class="stack"><legend class="field-label">${t('family.whichMedicinesShouldIncluded')}</legend>
          <button type="button" class="btn btn-secondary btn-wide" data-all>${icon('tick')}<span>${t('family.includeAll')}</span></button>
          ${meds.map((m) => html`<label class="check"><input type="checkbox" data-med="${m.id}" ${m.share?.qr?.on === true ? raw('checked') : ''}><span>${bdi(model.medName(m))}</span></label>`)}</fieldset></form>
        <div class="img-box qr-box"></div>
        ${imgButtons()}
        <details class="card"><summary>${icon('eye')}<span>${t('family.whatWrittenCode')}</span></summary><pre class="summary-box" id="qr-text"></pre></details>
        ${note(t('family.anyPhoneCameraReadCode'))}` : noMeds(patient)}
    </section>`,
    mount(root) {
      const form = root.querySelector('#qrf');
      if (!form) return null;
      const chosen = () => meds.filter((m) => m.share?.qr?.on === true);
      const pre = root.querySelector('#qr-text');
      const tools = imageTools(root, async () => {
        const list = chosen();
        if (!list.length) { pre.textContent = ''; return []; }
        const text = qrPayload(list);
        pre.textContent = text;
        const code = makeQR(text);
        if (!code) throw new AppError('qr-long');
        return [await toBlob(await drawQrCard(code, list.length))];
      }, { none: t('family.noMedicineChosenYetChoose2'), title: t('common.qrCodeMedicines'), file: `qr-${careDay()}.png`, shareText: t('family.codeMedicineNamesButNot'), alt: t('family.qrCodeListMedicines'), guard: () => cardReady(patient) });
      const save = async (m, yes) => {
        m.share = { ...(m.share || {}), qr: { on: yes } };
        await model.patchMed(m.id, (x) => { x.share = m.share; });
        form.querySelector(`[data-med="${m.id}"]`).checked = yes;
      };
      form.addEventListener('change', async (e) => { await save(meds.find((x) => x.id === e.target.dataset.med), e.target.checked); tools.redraw(); });
      form.querySelector('[data-all]').addEventListener('click', async () => { for (const m of meds) await save(m, true); tools.redraw(); });
      return tools.cleanup;
    },
  };
}

