// Expiry, stock ledger with refill message, barcode scanning (GS1) and official verification sources.
import { t, rich, iso } from '../i18n.js';
import { personName } from '../accounts.js';
import { html, unitWord, howMany, fmtAmount, parseAmount, validAmount, TYPE, AppError, bdi } from '../util.js';
import { icon } from '../icons.js';
import { expiryInfo, fmtDate, careDay } from '../time.js';
import * as model from '../model.js';
import { SAFETY, errorText } from '../strings.js';
import { canEdit, role, setting, setSetting } from '../state.js';
import { toast, note, safety, on, confirmSheet, formSheet, openSheet, openExternal, copyText, shareFile, rerender, empty } from '../ui.js';
import { photoMap, medPhoto, stockPhrase, noCards, noMeds } from './parts.js';

const homeOf = () => ({ doctor: '#/doctor', pharmacist: '#/pharmacist' }[role()] || '#/more');
const unitLabel = (u, n = 2) => unitWord(u, n) || t('stock.pieces');

// ---------------- expiry (all patients) ----------------
export async function expiry() {
  const patients = await model.listPatients();
  const rows = [];
  for (const p of patients) {
    for (const m of await model.medsOf(p.id)) {
      for (const pkg of m.packages || []) {
        const e = expiryInfo(pkg.expiry);
        rows.push({ p, m, pkg, e });
      }
    }
  }
  rows.sort((a, b) => (a.e ? a.e.days : 1e9) - (b.e ? b.e.days : 1e9));
  const photos = await photoMap(rows.map((r) => r.m));
  const expired = rows.filter((r) => r.e?.expired).length;
  return {
    title: t('common.expiry'),
    help: 'expiry',
    nav: 'more',
    back: homeOf(),
    html: html`<section class="page">
      <h1>${t('stock.expiryMedicines')}</h1>
      ${expired ? html`<p class="note danger" role="alert">${icon('warning')}<span>${t('stock.boxExpired', { expired, x: expired === 1 ? t('common.box') : t('stock.boxes'), x2: SAFETY.askPharmacist })}</span></p>` : ''}
      ${rows.length ? html`<ul class="list">${rows.map(({ p, m, pkg, e }) => html`<li class="list-row exp-row ${e?.expired ? 'is-expired' : e?.soon ? 'is-soon' : ''}">
        ${medPhoto(m, photos[m.id], 'lc-photo')}
        <span class="lc-main"><strong>${bdi(model.medName(m))}</strong>
          <span class="lc-sub">${bdi(p.name)}${pkg.batch ? html` ${t('common.batch', { batch: bdi(pkg.batch) })}` : ''}</span>
          <span class="exp-line ${e?.expired ? 'danger-text' : e?.soon ? 'warn-text' : ''}">${icon(e?.expired ? 'warning' : 'calendar')}<span>${e ? t('stock.expiry', { x: e.label }) : t('stock.expiryNotRecorded')}${e?.expired ? ` — ${SAFETY.expired}` : e?.soon ? ` ${t('stock.dayLeft', { days: e.days })}` : ''}</span></span></span>
      </li>`)}</ul>` : !patients.length ? noCards() : empty(t('stock.noExpiryRecordedAnyBox'), patients.map((p) => html`<a class="btn btn-secondary" href="#/stock/${p.id}">${icon('box')}<span>${t('stock.stock', { name: bdi(p.name) })}</span></a>`))}
      ${safety(t('stock.appNotSayWhetherMedicine') + ' ' + SAFETY.askPharmacist)}
    </section>`,
  };
}

// ---------------- stock ----------------
async function packageSheet(m, preset = {}) {
  const unit = model.PKG_UNIT[m.type] || 'piece';
  const v = await formSheet({
    title: t('stock.newBox', { name: model.medName(m) }),
    intro: t('stock.writeExactlyWhatBox'),
    fields: [
      { name: 'qty', label: t('common.box2', { howMany: howMany(unit) }), type: 'text', required: true, attrs: 'inputmode="decimal" dir="ltr" maxlength="6"', value: '' },
      { name: 'expiry', label: t('common.monthExpiry'), type: 'month', value: preset.expiry?.slice(0, 7) || '' },
      { name: 'batch', label: t('common.batchNumber'), type: 'text', value: preset.batch || '', dir: 'ltr', attrs: 'maxlength="30"' },
    ],
    ok: t('stock.addBox'),
    validate: (x) => (validAmount(parseAmount(x.qty)) ? null : t('stock.writeNumberCorrectlySuch10')),
  });
  if (!v) return false;
  await model.addPackage(m.id, { qty: parseAmount(v.qty), unit, expiry: v.expiry, batch: v.batch, gtin: preset.gtin || '' });
  toast(t('stock.boxRecorded'), { kind: 'ok' });
  return true;
}

function refillText(m, qty, unit, si) {
  const left = si.tracked ? `\n${t('stock.stillLeft', { remaining: fmtAmount(si.remaining), unit: unitLabel(si.unit, si.remaining) })}` : '';
  return t('stock.assalamOAlaikumINeed', { name: model.medName(m), x: TYPE[m.type]?.label || '', qty: fmtAmount(qty), unit: unitLabel(unit, qty), left });
}
/** The pack photo as a file, for the pharmacy message. Prescription and patient photos are never attached. */
async function packPhoto(m) {
  const id = m.photos?.box || m.photos?.blister || m.photos?.pill;
  return id && !id.startsWith('static:') ? model.getBlob(id) : null;
}

export async function stock({ params }) {
  const patient = await model.getPatient(params.pid);
  if (!patient) return { redirect: homeOf() };
  const meds = await model.medsOf(patient.id);
  const photos = await photoMap(meds);
  const edit = canEdit();
  const infos = {};
  for (const m of meds) infos[m.id] = await model.stockInfo(m);
  const pharm = setting('pharmacyPhone', '');
  const typeLabel = { package: t('stock.newBox2'), dose: t('stock.dose'), undo: t('common.back'), adjust: t('stock.correction') };
  return {
    title: t('common.stock'),
    help: 'stock',
    nav: 'more',
    back: edit ? `#/card/${patient.id}` : homeOf(),
    html: html`<section class="page">
      <h1>${t('stock.stock', { name: bdi(patient.name) })}</h1>
      ${note(t('stock.whenDoseRecordedStockGoes'))}
      ${meds.length ? meds.map((m) => {
        const si = infos[m.id];
        return html`<article class="card stock-card ${si.out ? 'is-out' : si.low ? 'is-low' : ''}" data-med="${m.id}" data-pm="1,7">
          <div class="med-row flat">${medPhoto(m, photos[m.id])}<div class="med-text"><div class="med-name">${bdi(model.medName(m))}</div>
            ${si.tracked ? html`<div class="big-num">${t('common.left', { remaining: fmtAmount(si.remaining), unit: unitLabel(si.unit, si.remaining) })}</div>
              ${si.daysLeft !== null ? html`<div class="${si.low || si.out ? 'warn-text' : ''}">${stockPhrase(si)}</div>${si.enough ? '' : html`<div class="hint">${t('stock.calculation', { x: m.schedule.freq === 'weekdays' ? t('stock.dailyAverage') : t('common.everyDay'), perDay: fmtAmount(si.perDay), unit: unitLabel(si.unit, si.perDay) })}</div>`}` : html`<div class="hint">${t('stock.dailyUseCannotEstimatedCorrect')}</div>`}`
              : html`<div class="hint">${t('stock.keepCountWriteNumberBox')}</div>`}
          </div></div>
          ${si.tracked ? html`<dl class="kv stock-sum"><dt>${t('stock.totalBoxes')}</dt><dd>${fmtAmount(si.added)} ${unitLabel(si.unit, si.added)}</dd>
            <dt>${t('stock.recordedUse')}</dt><dd>${fmtAmount(si.used)} ${unitLabel(si.unit, si.used)}</dd>
            ${si.fixed ? html`<dt>${t('stock.correctCount')}</dt><dd><bdi dir="ltr">${si.fixed > 0 ? '+' : '−'}${fmtAmount(Math.abs(si.fixed))}</bdi> ${unitLabel(si.unit, Math.abs(si.fixed))}</dd>` : ''}</dl>` : ''}
          ${(m.packages || []).map((p) => { const e = expiryInfo(p.expiry); return html`<div class="pkg-line ${e?.expired ? 'danger-text' : e?.soon ? 'warn-text' : ''}">${icon('box')}<span>${p.qty > 0 ? `${fmtAmount(p.qty)} ${unitLabel(p.unit, p.qty)}` : t('stock.boxNumberNotWritten')}${p.addedAt ? ` ${t('stock.recorded', { date: fmtDate(careDayOf(p.addedAt)) })}` : ''}${e ? ` ${t('stock.expiry2', { x: e.label })}` : ''}${e?.expired ? ` — ${SAFETY.expired}` : e?.soon ? ' ' + t('common.expiresSoon') : ''}${p.batch ? html` ${rich('stock.batch', { batch: p.batch })}` : ''}</span>
            ${edit ? html`<button type="button" class="btn btn-ghost btn-sm danger" data-act="rmpkg" data-pkg="${p.id}">${icon('trash')}<span>${t('common.remove')}</span></button>` : ''}</div>`; })}
          ${edit ? html`<div class="row wrap">
            <button type="button" class="btn btn-primary" data-act="add">${icon('plus')}<span>${t('stock.newBox2')}</span></button>
            ${si.tracked ? html`<button type="button" class="btn btn-secondary" data-act="count">${icon('edit')}<span>${t('stock.correctCount2')}</span></button>` : ''}
            <button type="button" class="btn btn-secondary" data-act="refill">${icon('chat')}<span>${t('stock.orderAgain')}</span></button>
          </div>` : ''}
          ${si.tracked && si.ledger.length ? html`<details><summary>${icon('history')}<span>${t('stock.stockHistory')}</span></summary>
            <ul class="plain ledger">${si.ledger.slice(-12).reverse().map((x) => html`<li><span>${typeLabel[x.type] || x.type}</span> <bdi dir="ltr">${x.qty > 0 ? '+' : x.qty < 0 ? '−' : ''}${fmtAmount(Math.abs(x.qty))}</bdi> ${unitLabel(x.unit, Math.abs(x.qty))} · ${fmtDate(careDayOf(x.at))}${x.by ? ` · ${iso(personName(x.by))}` : ''}${x.note ? ` · ${model.noteText(x.note)}` : ''}</li>`)}</ul></details>` : ''}
        </article>`;
      }) : noMeds(patient)}
      ${edit ? html`<button type="button" class="btn btn-secondary btn-wide" data-act="maps">${icon('pin')}<span>${t('stock.findNearbyPharmacyGoogleMaps')}</span></button>` : ''}
      ${safety(t('stock.appNotRecommendAnyPharmacy'))}
    </section>`,
    mount(root) {
      return on(root, 'click', '[data-act]', async (e, el) => {
        const a = el.dataset.act;
        if (a === 'maps') {
          if (await confirmSheet({ title: t('stock.openGoogleMaps'), text: t('stock.googleMapsSearchPharmacyGoogle'), ok: t('common.open'), okIcon: 'pin' })) {
            openExternal('https://www.google.com/maps/search/?api=1&query=pharmacy');
          }
          return;
        }
        const m = meds.find((x) => x.id === el.closest('[data-med]')?.dataset.med);
        if (!m) return;
        try {
          if (a === 'add' && (await packageSheet(m))) rerender();
          if (a === 'rmpkg') {
            if (!(await confirmSheet({ title: t('stock.removeRecordBox'), text: t('stock.amountBoxTakenOutStock'), ok: t('common.yesRemove'), danger: true }))) return;
            await model.removePackage(m.id, el.dataset.pkg);
            rerender();
          }
          if (a === 'count') {
            const si = infos[m.id];
            const v = await formSheet({
              title: t('stock.correctCount2'),
              intro: t('stock.appsCountLeftCountThem', { remaining: fmtAmount(si.remaining), unitLabel: unitLabel(si.unit) }),
              fields: [{ name: 'n', label: t('stock.realNumber', { unitLabel: unitLabel(si.unit) }), type: 'text', required: true, attrs: 'inputmode="decimal" dir="ltr" maxlength="6"' }, { name: 'note', label: t('common.noteOptional'), type: 'text' }],
              validate: (x) => { const n = parseAmount(x.n); return n === 0 || validAmount(n) ? null : t('stock.writeNumberCorrectly'); },
            });
            if (!v) return;
            const diff = Math.round((parseAmount(v.n) - si.remaining) * 100) / 100;
            if (diff) await model.adjustStock(m.id, diff, si.unit, v.note || model.COUNT_NOTE);
            toast(t('stock.countCorrected'), { kind: 'ok' });
            rerender();
          }
          if (a === 'refill') {
            const unit = model.PKG_UNIT[m.type] || 'piece';
            const v = await formSheet({
              title: t('stock.orderAgain'),
              intro: t('stock.writeYourselfHowMuchMedicine'),
              fields: [
                { name: 'qty', label: t('stock.text', { howMany: howMany(unit) }), type: 'text', required: true, attrs: 'inputmode="decimal" dir="ltr" maxlength="6"' },
                { name: 'phone', label: t('stock.whatsappNumberPharmacyOptional'), type: 'tel', value: pharm, dir: 'ltr', attrs: 'inputmode="tel" maxlength="20" placeholder="03xx xxxxxxx"' },
              ],
              ok: t('stock.makeMessage'),
              validate: (x) => (validAmount(parseAmount(x.qty)) ? null : t('stock.writeNumberCorrectly')),
            });
            if (!v) return;
            const text = refillText(m, parseAmount(v.qty), unit, infos[m.id]);
            const photo = await packPhoto(m);
            if (v.phone !== pharm) await setSetting('pharmacyPhone', v.phone);
            const choice = await openSheet({
              title: t('stock.message'),
              body: html`${photo ? html`<img class="thumb" src="${photos[m.id]}" alt="${t('stock.photoMedicineBox')}">` : ''}<pre class="summary-box">${text}</pre>${note(t('stock.readBeforeSendingAfterWhatsapp'))}
                ${photo ? '' : note(t('stock.noPhotoMedicinesBoxSaved'))}`,
              actions: [...(photo ? [{ label: t('stock.sendPhoto'), value: 'photo', icon: 'photo' }] : []), { label: photo ? t('stock.onlyMessageWhatsapp') : t('stock.openWhatsapp'), value: 'wa', icon: 'chat', kind: photo ? 'secondary' : 'primary' }, { label: t('common.copy'), value: 'copy', icon: 'copy', kind: 'secondary' }],
            });
            if (choice === 'photo') {
              const r = await shareFile(photo, `medicine.${photo.type === 'image/png' ? 'png' : 'jpg'}`, t('stock.medicineNeeded'), text);
              if (r === 'downloaded') toast((await copyText(text)) ? t('stock.browserCannotSendPictureDirectly') : t('stock.pictureSavedPhoneAddWhatsapp'), { timeout: 10000 });
            }
            if (choice === 'copy') toast((await copyText(text)) ? t('common.copied') : t('common.couldNotCopy'));
            if (choice === 'wa') {
              let num = (v.phone || '').replace(/[^\d]/g, '');
              if (num.startsWith('00')) num = num.slice(2);
              else if (num.startsWith('0')) num = '92' + num.slice(1);
              openExternal(`https://wa.me/${num}?text=${encodeURIComponent(text)}`);
            }
          }
        } catch (er) { toast(errorText(er), { kind: 'error' }); }
      });
    },
  };
}
function careDayOf(ms) { return careDay(new Date(ms)); }

// ---------------- barcode scan (GS1: 01 GTIN, 10 batch, 17 expiry) ----------------
const GS = '\x1d';
/** GTIN check digit: a mistyped number is caught before it is saved with a medicine. */
export function gtinValid(g) {
  if (!/^\d{14}$/.test(g || '')) return false;
  const sum = [...g.slice(0, 13)].reduce((a, d, i) => a + +d * (i % 2 ? 1 : 3), 0);
  return (10 - (sum % 10)) % 10 === +g[13];
}
/** Parses a GS1 element string. Returns { gtin, batch, expiry, serial } (only what was found). */
export function parseGS1(raw0) {
  let s = String(raw0 || '').trim();
  s = s.replace(/^\][A-Za-z]\d/, ''); // symbology identifier like ]d2
  const out = {};
  if (/^\d{8}$|^\d{12,14}$/.test(s)) { out.gtin = s.padStart(14, '0'); return out; }
  if (s.includes('(')) {
    for (const m of s.matchAll(/\((\d{2,4})\)([^(]*)/g)) take(out, m[1], m[2]);
    return out;
  }
  const FIXED = { '00': 18, '01': 14, '02': 14, '11': 6, '12': 6, '13': 6, '15': 6, '16': 6, '17': 6, '20': 2 };
  let i = 0, guard = 0;
  while (i < s.length && guard++ < 40) {
    if (s[i] === GS) { i++; continue; } // some printers also put a separator after fixed-length fields
    const ai = s.slice(i, i + 2);
    if (!/^\d{2}$/.test(ai)) break;
    i += 2;
    if (FIXED[ai]) { take(out, ai, s.slice(i, i + FIXED[ai])); i += FIXED[ai]; }
    else { let j = s.indexOf(GS, i); if (j === -1) j = s.length; take(out, ai, s.slice(i, j)); i = j + 1; }
  }
  return out;
}
function take(out, ai, v) {
  v = v.replace(new RegExp(GS, 'g'), '').trim();
  if (ai === '01') out.gtin = v;
  if (ai === '10') out.batch = v;
  if (ai === '21') out.serial = v;
  if (ai === '17' && /^\d{2}(0[1-9]|1[0-2])([0-2]\d|3[01])$/.test(v)) {
    const y = 2000 + +v.slice(0, 2), mo = v.slice(2, 4), d = v.slice(4, 6);
    if (+d <= new Date(y, +mo, 0).getDate()) out.expiry = d === '00' ? `${y}-${mo}` : `${y}-${mo}-${d}`; // an impossible date is left for the helper to read
  }
}

export async function scan() {
  const edit = canEdit();
  const hasDetector = 'BarcodeDetector' in window;
  let formats = [];
  if (hasDetector) { try { formats = await window.BarcodeDetector.getSupportedFormats(); } catch { formats = []; } }
  const usable = hasDetector && formats.length > 0;
  return {
    title: t('stock.barcode'),
    help: 'scan',
    nav: 'more',
    back: homeOf(),
    html: html`<section class="page">
      <h1>${t('common.barcodeBox')}</h1>
      <p class="note danger" data-pm="7">${icon('warning')}<span>${t('stock.checkWhetherGenuineFakeSee', { x: SAFETY.barcodeNotProof })} <a class="link" href="#/verify">${t('stock.officialSources')}</a> ${t('stock.page')}</span></p>
      ${usable ? html`<div class="stack">
          <div class="scan-box"><video id="scan-video" playsinline muted aria-label="${t('stock.camera')}"></video><div class="scan-frame" aria-hidden="true"></div></div>
          <div class="row wrap">
            <button type="button" class="btn btn-primary btn-lg" data-act="start">${icon('camera')}<span>${t('stock.startCamera')}</span></button>
            <button type="button" class="btn btn-secondary" data-act="photo">${icon('photo')}<span>${t('stock.readPhoto')}</span></button>
          </div></div>`
        : note(t('stock.phoneBrowserCannotReadBarcodes'), 'warn')}
      <form id="manual" class="stack card">
        <label class="field"><span class="field-label">${t('stock.barcodeNumberTextHand')}</span><input name="code" dir="ltr" maxlength="120" autocomplete="off" placeholder="(01)…(17)…(10)…"></label>
        <button type="submit" class="btn btn-secondary">${icon('scan')}<span>${t('stock.read')}</span></button>
      </form>
      <div id="scan-result" aria-live="polite"></div>
    </section>`,
    mount(root) {
      let stream = null, raf = 0, stopped = false;
      const video = root.querySelector('#scan-video');
      const resBox = root.querySelector('#scan-result');
      const stop = () => { stopped = true; cancelAnimationFrame(raf); stream?.getTracks().forEach((t) => t.stop()); stream = null; };
      const show = async (rawValue) => {
        stop();
        const g = parseGS1(rawValue);
        const badNumber = g.gtin && !gtinValid(g.gtin);
        if (badNumber) g.gtin = '';
        const patients = await model.listPatients();
        const all = [];
        for (const p of patients) for (const m of await model.medsOf(p.id)) all.push({ p, m });
        const matches = g.gtin ? all.filter(({ m }) => m.gtin && m.gtin === g.gtin) : [];
        const e = g.expiry ? expiryInfo(g.expiry) : null;
        resBox.innerHTML = String(html`<article class="card" data-pm="2,7">
          <h2>${icon('barcode')}<span>${t('stock.writtenBarcode')}</span></h2>
          <dl class="kv">
            <dt>GTIN</dt><dd><bdi dir="ltr">${g.gtin || '—'}</bdi></dd>
            <dt>${t('common.batch2')}</dt><dd><bdi dir="ltr">${g.batch || '—'}</bdi></dd>
            <dt>${t('common.expiry')}</dt><dd class="${e?.expired ? 'danger-text' : ''}">${e ? e.label : '—'}${e?.expired ? ` — ${SAFETY.expired}` : ''}</dd>
          </dl>
          ${badNumber ? note(t('stock.numberNotMakeValidBarcode'), 'danger') : ''}
          ${!badNumber && !g.gtin && !g.batch && !g.expiry ? html`<p>${rich('stock.noMedicineInformationFoundCode', { x: String(rawValue).slice(0, 80) })}</p>` : ''}
          ${note(t('stock.compareWhatPrintedBoxIf'), 'warn')}
          ${matches.length ? html`<p>${icon('link')} ${t('stock.barcodeLinkedEarlierMedicines')} ${matches.map(({ p, m }) => html`<a class="link" href="#/med/${m.id}">${bdi(model.medName(m))} (${bdi(p.name)})</a> `)}</p>` : ''}
          ${edit && all.length && (g.gtin || g.batch || g.expiry) ? html`<label class="field"><span class="field-label">${t('stock.whichMedicineBoxChooseYourself')}</span>
            <select id="scan-med"><option value="">${t('stock.choose')}</option>${all.map(({ p, m }) => html`<option value="${m.id}">${model.medName(m)} — ${p.name}</option>`)}</select></label>
            <button type="button" class="btn btn-primary" data-act="attach">${icon('box')}<span>${t('stock.yesInformationRightRecordNew')}</span></button>` : ''}
          <button type="button" class="btn btn-ghost" data-act="again">${icon('refresh')}<span>${t('stock.scanAgain')}</span></button>
        </article>`);
        resBox.dataset.code = JSON.stringify(g);
        resBox.scrollIntoView({ block: 'start', behavior: 'smooth' });
      };
      const detector = usable ? new window.BarcodeDetector({ formats: formats.filter((f) => ['data_matrix', 'qr_code', 'ean_13', 'ean_8', 'code_128', 'upc_a', 'upc_e', 'itf'].includes(f)) }) : null;
      const loop = async () => {
        if (stopped || !stream) return;
        try {
          const codes = await detector.detect(video);
          if (codes.length) { await show(codes[0].rawValue); return; }
        } catch { /* frame not ready */ }
        raf = requestAnimationFrame(loop);
      };
      const offClick = on(root, 'click', '[data-act]', async (e, el) => {
        const a = el.dataset.act;
        if (a === 'start') {
          try {
            stopped = false;
            stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
            video.srcObject = stream;
            await video.play();
            loop();
          } catch { toast(errorText(new AppError('camera')), { kind: 'error' }); }
        }
        if (a === 'photo') {
          const { pickPhoto } = await import('../media.js');
          const file = await pickPhoto({ camera: false });
          if (!file) return;
          try {
            const bmp = await createImageBitmap(file);
            const codes = await detector.detect(bmp);
            if (codes.length) await show(codes[0].rawValue);
            else toast(t('stock.noBarcodeFoundPhotoTake'), { kind: 'error', timeout: 7000 });
          } catch { toast(t('stock.photoCouldNotRead'), { kind: 'error' }); }
        }
        if (a === 'again') { resBox.innerHTML = ''; }
        if (a === 'attach') {
          const medId = root.querySelector('#scan-med')?.value;
          if (!medId) { toast(t('stock.firstChooseMedicine'), { kind: 'error' }); return; }
          const g = JSON.parse(resBox.dataset.code || '{}');
          const m = await model.getMed(medId);
          if (m.gtin && g.gtin && m.gtin !== g.gtin) {
            const ok = await confirmSheet({ title: t('stock.barcodeDifferent'), text: t('stock.differentBarcodeLinkedMedicineBefore'), ok: t('stock.yesMedicine'), cancel: t('common.no') });
            if (!ok) return;
          }
          if (await packageSheet(m, g)) location.hash = `#/stock/${m.patientId}`;
        }
      });
      const form = root.querySelector('#manual');
      form.addEventListener('submit', (e) => { e.preventDefault(); const v = form.elements.namedItem('code').value.trim(); if (v) show(v); });
      return () => { stop(); offClick(); };
    },
  };
}

// ---------------- official verification sources ----------------
export async function verify() {
  return {
    title: t('stock.verifyingMedicine'),
    help: 'verify',
    nav: 'more',
    back: homeOf(),
    html: html`<section class="page">
      <h1>${t('stock.medicineGenuineNot')}</h1>
      <p class="note danger" data-pm="7">${icon('warning')}<span>${t('stock.appNotCallAnyMedicine', { x: SAFETY.barcodeNotProof })}</span></p>
      <article class="card">
        <h2>${icon('shield')}<span>${t('stock.officialSources')}</span></h2>
        <ul class="plain links">
          <li><strong>${t('stock.drugRegulatoryAuthorityPakistanDrap')}</strong><br>${t('stock.medicineRecallsSafetyNotices')}
            <br><button type="button" class="btn btn-secondary btn-sm" data-url="https://www.dra.gov.pk/">${icon('link')}<span>${t('stock.openDraGovPk')}</span></button></li>
          <li><strong>${t('stock.mehfoozDawaApp')}</strong><br>${t('stock.appGovernmentPakistanMadeVerifying')}</li>
        </ul>
      </article>
      <article class="card">
        <h2>${icon('help')}<span>${t('stock.ifDoubt')}</span></h2>
        <ul class="plain">
          <li>${t('stock.askPharmacistDoctorBeforeUsing')}</li>
          <li>${t('stock.keepBoxBatchNumberReceipt')}</li>
        </ul>
      </article>
      ${safety(SAFETY.notDoctor)}
    </section>`,
    mount(root) {
      return on(root, 'click', '[data-url]', async (e, el) => {
        if (await confirmSheet({ title: t('stock.openWebsite'), text: t('stock.officialWebsiteOpenInternetApp'), ok: t('common.open'), okIcon: 'link' })) openExternal(el.dataset.url);
      });
    },
  };
}

