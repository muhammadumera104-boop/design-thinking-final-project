// Expiry, stock ledger with refill message, barcode scanning (GS1) and official verification sources.
import { tr, iso } from '../i18n.js';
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
const unitLabel = (u, n = 2) => unitWord(u, n) || tr('عدد');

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
    title: tr('میعاد'),
    help: 'expiry',
    nav: 'more',
    back: homeOf(),
    html: html`<section class="page">
      <h1>دواؤں کی میعاد</h1>
      ${expired ? html`<p class="note danger" role="alert">${icon('warning')}<span>${expired} ${expired === 1 ? tr('ڈبی') : tr('ڈبیوں')} کی میعاد ختم ہو چکی ہے۔ ${SAFETY.askPharmacist}</span></p>` : ''}
      ${rows.length ? html`<ul class="list">${rows.map(({ p, m, pkg, e }) => html`<li class="list-row exp-row ${e?.expired ? 'is-expired' : e?.soon ? 'is-soon' : ''}">
        ${medPhoto(m, photos[m.id], 'lc-photo')}
        <span class="lc-main"><strong>${bdi(model.medName(m))}</strong>
          <span class="lc-sub">${bdi(p.name)}${pkg.batch ? html` · بیچ ${bdi(pkg.batch)}` : ''}</span>
          <span class="exp-line ${e?.expired ? 'danger-text' : e?.soon ? 'warn-text' : ''}">${icon(e?.expired ? 'warning' : 'calendar')}<span>${e ? tr`میعاد: ${e.label}` : tr('میعاد درج نہیں')}${e?.expired ? ` — ${SAFETY.expired}` : e?.soon ? tr` — ${e.days} دن باقی` : ''}</span></span></span>
      </li>`)}</ul>` : !patients.length ? noCards() : empty(tr('ابھی کسی ڈبی کی میعاد درج نہیں۔ اسٹاک کے صفحے پر نئی ڈبی لکھیں۔'), patients.map((p) => html`<a class="btn btn-secondary" href="#/stock/${p.id}">${icon('box')}<span>اسٹاک — ${bdi(p.name)}</span></a>`))}
      ${safety(tr('میعاد ختم ہونے کے بعد دوا لینی ہے یا نہیں، یہ ایپ نہیں بتاتی۔ ') + SAFETY.askPharmacist)}
    </section>`,
  };
}

// ---------------- stock ----------------
async function packageSheet(m, preset = {}) {
  const unit = model.PKG_UNIT[m.type] || 'piece';
  const v = await formSheet({
    title: tr`نئی ڈبی — ${model.medName(m)}`,
    intro: tr('ڈبی پر جو لکھا ہے وہی لکھیں۔'),
    fields: [
      { name: 'qty', label: tr`ڈبی میں ${howMany(unit)}؟`, type: 'text', required: true, attrs: 'inputmode="decimal" dir="ltr" maxlength="6"', value: '' },
      { name: 'expiry', label: tr('میعاد ختم ہونے کا مہینہ'), type: 'month', value: preset.expiry?.slice(0, 7) || '' },
      { name: 'batch', label: tr('بیچ نمبر'), type: 'text', value: preset.batch || '', dir: 'ltr', attrs: 'maxlength="30"' },
    ],
    ok: tr('ڈبی شامل کریں'),
    validate: (x) => (validAmount(parseAmount(x.qty)) ? null : tr('تعداد درست لکھیں، جیسے 10 یا 100۔')),
  });
  if (!v) return false;
  await model.addPackage(m.id, { qty: parseAmount(v.qty), unit, expiry: v.expiry, batch: v.batch, gtin: preset.gtin || '' });
  toast(tr('ڈبی کا اندراج ہو گیا۔'), { kind: 'ok' });
  return true;
}

function refillText(m, qty, unit, si) {
  const left = si.tracked ? tr`\nابھی باقی: ${fmtAmount(si.remaining)} ${unitLabel(si.unit, si.remaining)}` : '';
  return tr`السلام علیکم۔ مجھے یہ دوا چاہیے:\n${model.medName(m)} (${TYPE[m.type]?.label || ''}) — ${fmtAmount(qty)} ${unitLabel(unit, qty)}${left}\nشکریہ۔`;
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
  const typeLabel = { package: tr('نئی ڈبی'), dose: tr('خوراک'), undo: tr('واپس'), adjust: tr('درستی') };
  return {
    title: tr('اسٹاک'),
    help: 'stock',
    nav: 'more',
    back: edit ? `#/card/${patient.id}` : homeOf(),
    html: html`<section class="page">
      <h1>اسٹاک — ${bdi(patient.name)}</h1>
      ${note(tr('خوراک کا اندراج ہونے پر اسٹاک خود کم ہوتا ہے، اگر ڈبی اور خوراک کی اکائی ایک جیسی ہو (جیسے گولی اور گولی)۔ باقی دواؤں کی گنتی خود درست کریں۔'))}
      ${meds.length ? meds.map((m) => {
        const si = infos[m.id];
        return html`<article class="card stock-card ${si.out ? 'is-out' : si.low ? 'is-low' : ''}" data-med="${m.id}" data-pm="1,6">
          <div class="med-row flat">${medPhoto(m, photos[m.id])}<div class="med-text"><div class="med-name">${bdi(model.medName(m))}</div>
            ${si.tracked ? html`<div class="big-num">${fmtAmount(si.remaining)} ${unitLabel(si.unit, si.remaining)} باقی</div>
              ${si.daysLeft !== null ? html`<div class="${si.low || si.out ? 'warn-text' : ''}">${stockPhrase(si)}</div>${si.enough ? '' : html`<div class="hint">حساب: ${m.schedule.freq === 'weekdays' ? tr('اوسطاً روزانہ') : tr('روزانہ')} ${fmtAmount(si.perDay)} ${unitLabel(si.unit, si.perDay)}</div>`}` : html`<div class="hint">روزانہ خرچ کا اندازہ نہیں لگایا جا سکتا، گنتی خود درست کریں۔</div>`}`
              : html`<div class="hint">گنتی کے لیے ڈبی کی تعداد لکھیں۔</div>`}
          </div></div>
          ${si.tracked ? html`<dl class="kv stock-sum"><dt>کل ڈبیوں میں تھیں</dt><dd>${fmtAmount(si.added)} ${unitLabel(si.unit, si.added)}</dd>
            <dt>درج استعمال</dt><dd>${fmtAmount(si.used)} ${unitLabel(si.unit, si.used)}</dd>
            ${si.fixed ? html`<dt>گنتی کی درستی</dt><dd><bdi dir="ltr">${si.fixed > 0 ? '+' : '−'}${fmtAmount(Math.abs(si.fixed))}</bdi> ${unitLabel(si.unit, Math.abs(si.fixed))}</dd>` : ''}</dl>` : ''}
          ${(m.packages || []).map((p) => { const e = expiryInfo(p.expiry); return html`<div class="pkg-line ${e?.expired ? 'danger-text' : e?.soon ? 'warn-text' : ''}">${icon('box')}<span>${p.qty > 0 ? `${fmtAmount(p.qty)} ${unitLabel(p.unit, p.qty)}` : tr('ڈبی (تعداد نہیں لکھی)')}${p.addedAt ? tr` · درج ${fmtDate(careDayOf(p.addedAt))}` : ''}${e ? tr` · میعاد ${e.label}` : ''}${e?.expired ? ` — ${SAFETY.expired}` : e?.soon ? tr(' — میعاد قریب ہے') : ''}${p.batch ? html` · بیچ <bdi dir="ltr">${p.batch}</bdi>` : ''}</span>
            ${edit ? html`<button type="button" class="btn btn-ghost btn-sm danger" data-act="rmpkg" data-pkg="${p.id}">${icon('trash')}<span>ہٹائیں</span></button>` : ''}</div>`; })}
          ${edit ? html`<div class="row wrap">
            <button type="button" class="btn btn-primary" data-act="add">${icon('plus')}<span>نئی ڈبی</span></button>
            ${si.tracked ? html`<button type="button" class="btn btn-secondary" data-act="count">${icon('edit')}<span>گنتی درست کریں</span></button>` : ''}
            <button type="button" class="btn btn-secondary" data-act="refill">${icon('chat')}<span>دوبارہ منگوائیں</span></button>
          </div>` : ''}
          ${si.tracked && si.ledger.length ? html`<details><summary>${icon('history')}<span>حساب کتاب</span></summary>
            <ul class="plain ledger">${si.ledger.slice(-12).reverse().map((x) => html`<li><span>${typeLabel[x.type] || x.type}</span> <bdi dir="ltr">${x.qty > 0 ? '+' : x.qty < 0 ? '−' : ''}${fmtAmount(Math.abs(x.qty))}</bdi> ${unitLabel(x.unit, Math.abs(x.qty))} · ${fmtDate(careDayOf(x.at))}${x.by ? ` · ${iso(personName(x.by))}` : ''}${x.note ? ` · ${model.noteText(x.note)}` : ''}</li>`)}</ul></details>` : ''}
        </article>`;
      }) : noMeds(patient)}
      ${edit ? html`<button type="button" class="btn btn-secondary btn-wide" data-act="maps">${icon('pin')}<span>قریبی فارمیسی گوگل میپس پر تلاش کریں</span></button>` : ''}
      ${safety(tr('ایپ کسی فارمیسی کی سفارش نہیں کرتی۔ دوا ہمیشہ لائسنس یافتہ فارمیسی سے لیں۔'))}
    </section>`,
    mount(root) {
      return on(root, 'click', '[data-act]', async (e, el) => {
        const a = el.dataset.act;
        if (a === 'maps') {
          if (await confirmSheet({ title: tr('گوگل میپس کھولیں؟'), text: tr('گوگل میپس میں "pharmacy" تلاش ہو گی۔ آپ کا مقام گوگل دیکھ سکتا ہے۔ ایپ کوئی معلومات نہیں بھیجتی۔'), ok: tr('کھولیں'), okIcon: 'pin' })) {
            openExternal('https://www.google.com/maps/search/?api=1&query=pharmacy');
          }
          return;
        }
        const m = meds.find((x) => x.id === el.closest('[data-med]')?.dataset.med);
        if (!m) return;
        try {
          if (a === 'add' && (await packageSheet(m))) rerender();
          if (a === 'rmpkg') {
            if (!(await confirmSheet({ title: tr('ڈبی کا اندراج ہٹائیں؟'), text: tr('اس ڈبی کی مقدار اسٹاک سے نکال دی جائے گی۔'), ok: tr('ہاں، ہٹائیں'), danger: true }))) return;
            await model.removePackage(m.id, el.dataset.pkg);
            rerender();
          }
          if (a === 'count') {
            const si = infos[m.id];
            const v = await formSheet({
              title: tr('گنتی درست کریں'),
              intro: tr`ایپ کے حساب سے ${fmtAmount(si.remaining)} ${unitLabel(si.unit)} باقی ہیں۔ گن کر اصل تعداد لکھیں۔`,
              fields: [{ name: 'n', label: tr`اصل تعداد (${unitLabel(si.unit)})`, type: 'text', required: true, attrs: 'inputmode="decimal" dir="ltr" maxlength="6"' }, { name: 'note', label: tr('نوٹ (اختیاری)'), type: 'text' }],
              validate: (x) => { const n = parseAmount(x.n); return n === 0 || validAmount(n) ? null : tr('تعداد درست لکھیں۔'); },
            });
            if (!v) return;
            const diff = Math.round((parseAmount(v.n) - si.remaining) * 100) / 100;
            if (diff) await model.adjustStock(m.id, diff, si.unit, v.note || 'گنتی کے بعد درستی');
            toast(tr('گنتی درست ہو گئی۔'), { kind: 'ok' });
            rerender();
          }
          if (a === 'refill') {
            const unit = model.PKG_UNIT[m.type] || 'piece';
            const v = await formSheet({
              title: tr('دوبارہ منگوائیں'),
              intro: tr('کتنی دوا منگوانی ہے، خود لکھیں۔ ایپ مقدار تجویز نہیں کرتی۔ پیغام میں مریض کا نام نہیں ہو گا۔'),
              fields: [
                { name: 'qty', label: tr`${howMany(unit)}؟`, type: 'text', required: true, attrs: 'inputmode="decimal" dir="ltr" maxlength="6"' },
                { name: 'phone', label: tr('فارمیسی کا واٹس ایپ نمبر (اختیاری)'), type: 'tel', value: pharm, dir: 'ltr', attrs: 'inputmode="tel" maxlength="20" placeholder="03xx xxxxxxx"' },
              ],
              ok: tr('پیغام بنائیں'),
              validate: (x) => (validAmount(parseAmount(x.qty)) ? null : tr('تعداد درست لکھیں۔')),
            });
            if (!v) return;
            const text = refillText(m, parseAmount(v.qty), unit, infos[m.id]);
            const photo = await packPhoto(m);
            if (v.phone !== pharm) await setSetting('pharmacyPhone', v.phone);
            const choice = await openSheet({
              title: tr('پیغام'),
              body: html`${photo ? html`<img class="thumb" src="${photos[m.id]}" alt="دوا کی ڈبی کی تصویر">` : ''}<pre class="summary-box">${text}</pre>${note(tr('بھیجنے سے پہلے پڑھ لیں۔ واٹس ایپ کھلنے کے بعد بھیجیں کا بٹن آپ خود دبائیں گے۔'))}
                ${photo ? '' : note(tr('اس دوا کی ڈبی کی تصویر محفوظ نہیں، اس لیے صرف لکھا ہوا پیغام جائے گا۔'))}`,
              actions: [...(photo ? [{ label: tr('تصویر کے ساتھ بھیجیں'), value: 'photo', icon: 'photo' }] : []), { label: photo ? tr('صرف پیغام، واٹس ایپ میں') : tr('واٹس ایپ میں کھولیں'), value: 'wa', icon: 'chat', kind: photo ? 'secondary' : 'primary' }, { label: tr('کاپی کریں'), value: 'copy', icon: 'copy', kind: 'secondary' }],
            });
            if (choice === 'photo') {
              const r = await shareFile(photo, `medicine.${photo.type === 'image/png' ? 'png' : 'jpg'}`, tr('دوا چاہیے'), text);
              if (r === 'downloaded') toast((await copyText(text)) ? tr('اس براؤزر سے تصویر سیدھی نہیں بھیجی جا سکتی۔ تصویر فون میں محفوظ ہو گئی اور پیغام کاپی ہو گیا۔ واٹس ایپ میں دونوں خود لگائیں۔') : tr('تصویر فون میں محفوظ ہو گئی۔ واٹس ایپ میں خود لگائیں۔'), { timeout: 10000 });
            }
            if (choice === 'copy') toast((await copyText(text)) ? tr('کاپی ہو گیا۔') : tr('کاپی نہیں ہو سکا۔'));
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
    title: tr('بارکوڈ'),
    help: 'scan',
    nav: 'more',
    back: homeOf(),
    html: html`<section class="page">
      <h1>ڈبی کا بارکوڈ</h1>
      <p class="note danger" data-pm="6">${icon('warning')}<span>${SAFETY.barcodeNotProof} اصلی یا نقلی ہونے کی تصدیق کے لیے <a class="link" href="#/verify">سرکاری ذرائع</a> دیکھیں۔</span></p>
      ${usable ? html`<div class="stack">
          <div class="scan-box"><video id="scan-video" playsinline muted aria-label="کیمرہ"></video><div class="scan-frame" aria-hidden="true"></div></div>
          <div class="row wrap">
            <button type="button" class="btn btn-primary btn-lg" data-act="start">${icon('camera')}<span>کیمرہ چلائیں</span></button>
            <button type="button" class="btn btn-secondary" data-act="photo">${icon('photo')}<span>تصویر سے پڑھیں</span></button>
          </div></div>`
        : note(tr('اس فون یا براؤزر میں بارکوڈ پڑھنے کی سہولت نہیں۔ ڈبی پر لکھا نمبر نیچے خود لکھیں۔'), 'warn')}
      <form id="manual" class="stack card">
        <label class="field"><span class="field-label">بارکوڈ کا نمبر یا متن (ہاتھ سے)</span><input name="code" dir="ltr" maxlength="120" autocomplete="off" placeholder="(01)…(17)…(10)…"></label>
        <button type="submit" class="btn btn-secondary">${icon('scan')}<span>پڑھیں</span></button>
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
        resBox.innerHTML = String(html`<article class="card" data-pm="2,6">
          <h2>${icon('barcode')}<span>بارکوڈ میں یہ لکھا ہے</span></h2>
          <dl class="kv">
            <dt>GTIN</dt><dd><bdi dir="ltr">${g.gtin || '—'}</bdi></dd>
            <dt>بیچ</dt><dd><bdi dir="ltr">${g.batch || '—'}</bdi></dd>
            <dt>میعاد</dt><dd class="${e?.expired ? 'danger-text' : ''}">${e ? e.label : '—'}${e?.expired ? ` — ${SAFETY.expired}` : ''}</dd>
          </dl>
          ${badNumber ? note(tr('یہ نمبر درست بارکوڈ نہیں بنتا۔ شاید کوئی ہندسہ غلط ہے۔ ڈبی سے ملا کر دوبارہ لکھیں۔'), 'danger') : ''}
          ${!badNumber && !g.gtin && !g.batch && !g.expiry ? html`<p>اس کوڈ میں دوا کی معلومات نہیں ملیں: <bdi dir="ltr">${String(rawValue).slice(0, 80)}</bdi></p>` : ''}
          ${note(tr('ڈبی پر چھپی معلومات سے ملا کر دیکھیں۔ اگر فرق ہو تو فارماسسٹ سے پوچھیں۔'), 'warn')}
          ${matches.length ? html`<p>${icon('link')} یہ بارکوڈ پہلے ان دواؤں کے ساتھ جوڑا گیا: ${matches.map(({ p, m }) => html`<a class="link" href="#/med/${m.id}">${bdi(model.medName(m))} (${bdi(p.name)})</a> `)}</p>` : ''}
          ${edit && all.length && (g.gtin || g.batch || g.expiry) ? html`<label class="field"><span class="field-label">کس دوا کی ڈبی ہے؟ (خود چنیں)</span>
            <select id="scan-med"><option value="">— چنیں —</option>${all.map(({ p, m }) => html`<option value="${m.id}">${model.medName(m)} — ${p.name}</option>`)}</select></label>
            <button type="button" class="btn btn-primary" data-act="attach">${icon('box')}<span>ہاں، معلومات درست ہیں — نئی ڈبی درج کریں</span></button>` : ''}
          <button type="button" class="btn btn-ghost" data-act="again">${icon('refresh')}<span>دوبارہ اسکین کریں</span></button>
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
            else toast(tr('تصویر میں بارکوڈ نہیں ملا۔ قریب سے صاف تصویر لیں یا نمبر خود لکھیں۔'), { kind: 'error', timeout: 7000 });
          } catch { toast(tr('تصویر نہیں پڑھی جا سکی۔'), { kind: 'error' }); }
        }
        if (a === 'again') { resBox.innerHTML = ''; }
        if (a === 'attach') {
          const medId = root.querySelector('#scan-med')?.value;
          if (!medId) { toast(tr('پہلے دوا چنیں۔'), { kind: 'error' }); return; }
          const g = JSON.parse(resBox.dataset.code || '{}');
          const m = await model.getMed(medId);
          if (m.gtin && g.gtin && m.gtin !== g.gtin) {
            const ok = await confirmSheet({ title: tr('بارکوڈ مختلف ہے'), text: tr('اس دوا کے ساتھ پہلے کوئی دوسرا بارکوڈ جوڑا گیا تھا۔ ہو سکتا ہے یہ دوسری دوا ہو۔ کیا آپ نے ڈبی پر نام ملا لیا ہے؟'), ok: tr('ہاں، یہی دوا ہے'), cancel: tr('نہیں') });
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
    title: tr('دوا کی تصدیق'),
    help: 'verify',
    nav: 'more',
    back: homeOf(),
    html: html`<section class="page">
      <h1>دوا اصلی ہے یا نہیں؟</h1>
      <p class="note danger" data-pm="6">${icon('warning')}<span>یہ ایپ کسی دوا کو اصلی یا نقلی نہیں کہتی۔ ${SAFETY.barcodeNotProof}</span></p>
      <article class="card">
        <h2>${icon('shield')}<span>سرکاری ذرائع</span></h2>
        <ul class="plain links">
          <li><strong>ڈرگ ریگولیٹری اتھارٹی آف پاکستان (DRAP)</strong><br>دواؤں کی واپسی (ریکال) اور حفاظتی اعلانات۔
            <br><button type="button" class="btn btn-secondary btn-sm" data-url="https://www.dra.gov.pk/">${icon('link')}<span>dra.gov.pk کھولیں</span></button></li>
          <li><strong>محفوظ دوا ایپ</strong><br>حکومت پاکستان کی ایپ جو 2D بارکوڈ یا بیچ سے دوا کی تصدیق اور شکایت کے لیے بنائی گئی ہے۔ اسے فون کے ایپ اسٹور سے سرکاری نام دیکھ کر ڈاؤن لوڈ کریں۔</li>
        </ul>
      </article>
      <article class="card">
        <h2>${icon('help')}<span>شک ہو تو</span></h2>
        <ul class="plain">
          <li>دوا استعمال کرنے سے پہلے فارماسسٹ یا ڈاکٹر سے پوچھیں۔</li>
          <li>ڈبی، بیچ نمبر اور رسید سنبھال کر رکھیں تاکہ شکایت میں کام آئیں۔</li>
        </ul>
      </article>
      ${safety(SAFETY.notDoctor)}
    </section>`,
    mount(root) {
      return on(root, 'click', '[data-url]', async (e, el) => {
        if (await confirmSheet({ title: tr('ویب سائٹ کھولیں؟'), text: tr('یہ سرکاری ویب سائٹ انٹرنیٹ پر کھلے گی۔ ایپ آپ کی کوئی معلومات نہیں بھیجتی۔'), ok: tr('کھولیں'), okIcon: 'link' })) openExternal(el.dataset.url);
      });
    },
  };
}

