// Images drawn on canvas after the Urdu font has loaded (no html2canvas).
// The same PNG is used for printing and for sharing.
import { t, iso, DIR } from './i18n.js';
import { iconSvg } from './icons.js';
import { BANDS, ASNEEDED, BAND, fmtDate, careDay, WEEKDAYS, weekday } from './time.js';
import { doseText, FOOD, TYPE, fmtAmount, ltr, dirOf, medCount, esc } from './util.js';
import { blobUrl, medName, slotList, medLabel } from './model.js';
import { cardGroups, scheduleNote, daysNote, rowLine } from './carddata.js';
import { SAFETY, APP_NAME } from './strings.js';
import qrcode from '../libraries/qrcode-generator/qrcode.js';
import { stringToBytes } from '../libraries/qrcode-generator/qrcode_UTF8.js';

qrcode.stringToBytes = stringToBytes;

const FONT = '"Geist", "Noto Nastaliq Urdu", "Segoe UI", Tahoma, Arial, sans-serif';
const C = { green: '#19745A', greenDark: '#123D35', ink: '#202923', muted: '#52625A', line: '#D9E2DB', surface: '#F7F5EF', white: '#FFFFFF', danger: '#B42318', warnBg: '#FBF1DF', warnInk: '#5E4300', pale: '#E7F0E9' };

export async function fontsReady() {
  if (!document.fonts?.load) return;
  try {
    await Promise.race([
      Promise.all([
        document.fonts.load(`400 40px "Noto Nastaliq Urdu"`, 'دوائی کارڈ'),
        document.fonts.load(`700 40px "Noto Nastaliq Urdu"`, 'دوائی کارڈ'),
      ]).then(() => document.fonts.ready),
      new Promise((r) => setTimeout(r, 5000)),
    ]);
  } catch { /* draw with fallback font */ }
}

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.direction = DIR;
  ctx.textBaseline = 'middle';
  if (DIR === 'ltr') mirror(ctx, w);
  return { c, ctx };
}
/**
 * Every picture below is laid out from the right edge, as Urdu reads. For English and Roman Urdu the same places are counted
 * from the left edge instead. Letters, icons and photos themselves are not turned around, only where they stand.
 */
function mirror(ctx, w) {
  const box = (name, i) => { const draw = ctx[name]?.bind(ctx); if (draw) ctx[name] = (...a) => { a[i] = w - a[i] - a[i + 2]; draw(...a); }; };
  ctx.plainRect = ctx.fillRect.bind(ctx); // for the QR code: a mirrored code cannot be read by every camera
  box('fillRect', 0); box('strokeRect', 0); box('roundRect', 0); box('drawImage', 1);
  const point = (name) => { const draw = ctx[name].bind(ctx); ctx[name] = (x, y) => draw(w - x, y); };
  point('moveTo'); point('lineTo');
  const arc = ctx.arcTo.bind(ctx);
  ctx.arcTo = (x1, y1, x2, y2, r) => arc(w - x1, y1, w - x2, y2, r);
  const write = ctx.fillText.bind(ctx), other = { left: 'right', right: 'left' };
  ctx.fillText = (s, x, y) => { const a = ctx.textAlign; ctx.textAlign = other[a] || a; write(s, w - x, y); ctx.textAlign = a; };
}
const f = (px, w = 400) => `${w} ${px}px ${FONT}`;
/** Medicine name for a picture: names without Urdu letters keep their own left-to-right order, also "D3 (1000 IU)"; Urdu names keep theirs on an English picture. */
const nameOf = (m) => { const n = medName(m); return dirOf(n) === 'ltr' ? ltr(n) : iso(n); };
function fit(ctx, s, maxW) {
  s = String(s ?? '');
  if (!maxW || ctx.measureText(s).width <= maxW) return s;
  while (s.length > 1 && ctx.measureText(s + '…').width > maxW) s = s.slice(0, -1);
  return s + '…';
}
/** A medicine name with no room is cut before its strength: "Longname For… 500mg", never "Longname Forte 50…". */
function fitName(ctx, s, maxW) {
  if (!maxW || ctx.measureText(s).width <= maxW) return s;
  const [, open, body, close] = s.match(/^([\u200E\u2067]?)([^]*?)([\u200E\u2069]?)$/);
  const tail = body.match(/\s\S*\d\S*(?:\s\D{1,8})?$/)?.[0] || '';
  let head = body.slice(0, body.length - tail.length);
  while (head.length > 1 && ctx.measureText(`${open}${head}…${tail}${close}`).width > maxW) head = head.slice(0, -1);
  return `${open}${head.trimEnd()}…${tail}${close}`;
}
/**
 * mid: centre the drawn letters on y. Nastaliq words such as "صبح" sit far above the font's own middle line.
 * min: smallest size to try before a long text is cut. name: the text ends with a medicine name.
 */
function text(ctx, s, x, y, { size = 36, weight = 400, color = C.ink, align = 'right', maxW = 0, mid = false, min = 0, name = false } = {}) {
  ctx.font = f(size, weight);
  while (maxW && min && size > min && ctx.measureText(String(s ?? '')).width > maxW) { size -= 2; ctx.font = f(size, weight); }
  ctx.fillStyle = color;
  ctx.textAlign = align;
  const t = (name ? fitName : fit)(ctx, s, maxW);
  if (mid) { const b = ctx.measureText(t); y += (b.actualBoundingBoxAscent - b.actualBoundingBoxDescent) / 2; }
  ctx.fillText(t, x, y);
}
function wrap(ctx, s, maxW, maxLines = 3) {
  const words = String(s ?? '').split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (!line || ctx.measureText(t).width <= maxW) line = t;
    else { lines.push(line); line = w; }
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] = fit(ctx, lines[maxLines - 1] + ' …', maxW); }
  // Marks of iso() around a long Urdu text count for each line on its own.
  let open = false;
  return lines.map((l) => {
    const s = open ? `\u2067${l}` : l;
    open = s.lastIndexOf('\u2067') > s.lastIndexOf('\u2069');
    return fit(ctx, s, maxW);
  });
}
/** The first wording that fits. An instruction is never cut in the middle; a shorter complete sentence is used instead. */
function firstFit(ctx, options, maxW) {
  return options.find((s) => ctx.measureText(s).width <= maxW) ?? options[options.length - 1];
}
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) { ctx.roundRect(x, y, w, h, r); return; }
  r = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
const imgCache = new Map();
export function loadImg(src) {
  return new Promise((resolve, reject) => {
    const i = new Image();
    i.decoding = 'async';
    i.onload = () => resolve(i);
    i.onerror = () => reject(new Error('img'));
    i.src = src;
  });
}
function iconImg(name, color) {
  const key = `${name}|${color}`;
  if (!imgCache.has(key)) imgCache.set(key, loadImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(iconSvg(name, color, 96))));
  return imgCache.get(key);
}
async function medPhoto(m) {
  const id = m.photos?.box || m.photos?.blister || m.photos?.pill;
  if (!id) return null;
  try { return await loadImg(await blobUrl(id)); } catch { return null; }
}
function cover(ctx, img, x, y, w, h, r = 16) {
  ctx.save();
  rr(ctx, x, y, w, h, r);
  ctx.clip();
  const s = Math.max(w / img.width, h / img.height);
  const iw = img.width * s, ih = img.height * s;
  ctx.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
  ctx.restore();
}
async function photoOrIcon(ctx, m, x, y, size) {
  const img = await medPhoto(m);
  if (img) { cover(ctx, img, x, y, size, size, 16); return; }
  ctx.fillStyle = C.surface; rr(ctx, x, y, size, size, 16); ctx.fill();
  const ti = await iconImg(TYPE[m.type]?.icon || 'tablet', C.green);
  ctx.drawImage(ti, x + size * 0.18, y + size * 0.18, size * 0.64, size * 0.64);
}
function pill(ctx, label, x, y, kind) {
  ctx.font = f(28, 700);
  const w = ctx.measureText(label).width + 36;
  ctx.fillStyle = kind === 'changed' ? C.warnBg : C.green;
  rr(ctx, x, y - 26, w, 52, 26); ctx.fill();
  text(ctx, label, x + w / 2, y, { size: 28, weight: 700, color: kind === 'changed' ? C.warnInk : C.white, align: 'center' });
}
export const labelText = (k) => (k === 'new' ? t('common.newMedicine') : k === 'changed' ? t('common.changed') : '');
export const toBlob = (c) => new Promise((r) => c.toBlob(r, 'image/png'));

// ---------------- medicine card ----------------
const PAGE_RATIO = 1.45; // printable part of A4: height / width
/**
 * Returns one canvas per page. A medicine is never cut between two pages, and a page is never so tall
 * that A4 would shrink it below 70 % of the full paper width.
 */
export async function drawCard({ patient, meds }) {
  await fontsReady();
  const groups = cardGroups(meds);
  const ramadan = !!patient.ramadan?.on;
  const W = 1240, M = 40, IN = W - 2 * M, PH = 150, STRIP = 16;
  const HEAD = 214, BANDH = 96, BGAP = 10, GAP = 22, RG = 12, FOOT = 126;
  const MAXH = Math.round((W * PAGE_RATIO) / 0.7);
  const TX = IN - STRIP - PH - 20 - 24 - 24, LW = 400, RW = TX - LW - 30;
  const m = canvas(10, 10).ctx;
  const lines = (s, size, weight, w) => { m.font = f(size, weight); return wrap(m, s, w, 30); };
  // Nastaliq needs tall lines; Latin letters do not.
  const [NAME, DOSE, FOOD_H, NOTE] = DIR === 'rtl' ? [80, 78, 68, 54] : [58, 60, 62, 42];
  const PILL = 62, PAD = 26;
  const measure = (r) => {
    const rm = ramadan ? r.med.ramadanMeal?.[r.slot] : '';
    const notes = [medLabel(r.med), r.slot === 'asneeded' && r.dose.when ? t('common.when', { when: r.dose.when }) : '', scheduleNote(r.med), rm ? t('common.ramadan', { x: rm === 'sehri' ? t('common.sehri') : t('common.iftar') }) : ''].filter(Boolean);
    const lay = (nameW, doseW, noteW) => ({ name: lines(nameOf(r.med), 46, 700, nameW), dose: lines(rowLine(r), 42, 700, doseW), notes: notes.flatMap((n) => lines(n, 30, 400, noteW)) });
    // Two ways to lay out a row; the shorter one is used. Side: food and notes beside the name. Below: under the dose.
    const side = lay(RW, RW, LW), below = lay(TX - (r.label ? 190 : 0), TX, TX);
    const hSide = Math.max(PAD + side.name.length * NAME + side.dose.length * DOSE + 10, PAD + (r.label ? PILL : 0) + FOOD_H + side.notes.length * NOTE + 22);
    const hBelow = PAD + below.name.length * NAME + below.dose.length * DOSE + FOOD_H + below.notes.length * NOTE + 22;
    const isSide = hSide <= hBelow;
    return { r, isSide, ...(isSide ? side : below), h: Math.max(PH + 40, isSide ? hSide : hBelow) };
  };
  const pages = [[]];
  const room = MAXH - HEAD - GAP - FOOT, bandCost = BANDH + BGAP + GAP;
  let left = room;
  for (const g of groups) {
    let part = null;
    for (const [i, row] of g.rows.map(measure).entries()) {
      if (row.h + RG + (part ? 0 : bandCost) > left && pages[pages.length - 1].length) { pages.push([]); left = room; part = null; }
      if (!part) { part = { g, rows: [], more: i > 0 }; pages[pages.length - 1].push(part); left -= bandCost; }
      part.rows.push(row);
      left -= row.h + RG;
    }
  }
  const heightOf = (page) => HEAD + GAP + FOOT + (page.length ? page.reduce((t, p) => t + bandCost + p.rows.reduce((x, r) => x + r.h + RG, 0), 0) : 160);
  const H = Math.max(...pages.map(heightOf)); // the same size for every page, so all print equally large
  const out = [];
  for (const [n, page] of pages.entries()) {
    const { c, ctx } = canvas(W, H);
    ctx.fillStyle = C.white; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = C.green; ctx.fillRect(0, 0, W, HEAD);
    ctx.drawImage(await iconImg('logo', C.white), M, 42, 130, 130);
    text(ctx, APP_NAME, W - M, 48, { size: 32, color: C.pale });
    text(ctx, iso(patient.name || ''), W - M, 116, { size: 60, weight: 700, color: C.white, maxW: IN - 170, min: 38 });
    text(ctx, t('print.date', { date: fmtDate(careDay()), x: pages.length > 1 ? ` ${t('print.page', { x: n + 1, n: pages.length })}` : '' }), W - M, 180, { size: 30, color: C.pale });
    let y = HEAD + GAP;
    if (!page.length) { text(ctx, t('common.noConfirmedMedicineYet'), W / 2, y + 70, { size: 40, align: 'center', color: C.muted }); y += 160; }
    for (const { g, rows, more } of page) {
      ctx.fillStyle = g.band.color; rr(ctx, M, y, IN, BANDH, 22); ctx.fill();
      ctx.drawImage(await iconImg(g.band.icon, g.band.ink), W - M - 28 - 66, y + (BANDH - 66) / 2, 66, 66);
      text(ctx, `${g.band.label}${more ? ' ' + t('print.continuedLastPage') : ''}`, W - M - 28 - 66 - 22, y + BANDH / 2, { size: more ? 38 : 48, weight: 700, color: g.band.ink, mid: true });
      y += BANDH + BGAP;
      for (const row of rows) {
        const { r } = row;
        ctx.fillStyle = C.white; ctx.strokeStyle = C.line; ctx.lineWidth = 3;
        rr(ctx, M, y, IN, row.h, 20); ctx.fill(); ctx.stroke();
        ctx.fillStyle = g.band.color; rr(ctx, W - M - STRIP, y, STRIP, row.h, 8); ctx.fill();
        const px = W - M - STRIP - 20 - PH;
        await photoOrIcon(ctx, r.med, px, y + 20, PH);
        const tx = px - 24;
        let ty = y + PAD + 42;
        for (const ln of row.name) { text(ctx, ln, tx, ty, { size: 46, weight: 700 }); ty += NAME; }
        for (const ln of row.dose) { text(ctx, ln, tx, ty, { size: 42, weight: 700, color: C.green }); ty += DOSE; }
        const nx = row.isSide ? M + 24 + LW : tx; // right edge of food and notes
        if (r.label) pill(ctx, labelText(r.label), M + 24, y + PAD + (row.isSide ? 28 : 42), r.label);
        if (row.isSide) ty = y + PAD + (r.label ? PILL : 0) + 36;
        const food = FOOD[r.med.food] || FOOD.none;
        ctx.drawImage(await iconImg(food.icon, C.ink), nx - 104, ty - 26, 104, 52);
        text(ctx, food.label, nx - 104 - 16, ty, { size: 34, maxW: row.isSide ? LW - 124 : 0, min: 24 });
        ty += FOOD_H;
        for (const ln of row.notes) { text(ctx, ln, nx, ty, { size: 30, color: C.muted }); ty += NOTE; }
        y += row.h + RG;
      }
      y += GAP;
    }
    y = H - FOOT;
    ctx.strokeStyle = C.line; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(M, y + 8); ctx.lineTo(W - M, y + 8); ctx.stroke();
    text(ctx, SAFETY.cardMadeBy, W - M, y + 62, { size: 30, color: C.muted, maxW: IN, min: 20 });
    out.push(c);
  }
  return out;
}

// ---------------- stickers (A4 portrait @200 dpi, 2 × 5) ----------------
export async function drawStickers(meds, copies = 1) {
  await fontsReady();
  const W = 1654, H = 2339, M = 60, COLS = 2, ROWS = 5, GX = 40, GY = 30;
  const sw = (W - 2 * M - GX) / COLS, sh = (H - 2 * M - GY * (ROWS - 1)) / ROWS;
  const list = meds.filter((m) => m.status === 'active').flatMap((m) => Array(copies).fill(m));
  const pages = [];
  for (let p = 0; p < Math.max(1, Math.ceil(list.length / 10)); p++) {
    const { c, ctx } = canvas(W, H);
    ctx.fillStyle = C.white; ctx.fillRect(0, 0, W, H);
    const chunk = list.slice(p * 10, p * 10 + 10);
    for (let i = 0; i < chunk.length; i++) {
      const med = chunk[i];
      const col = i % COLS, row = Math.floor(i / COLS);
      const x = W - M - (col + 1) * sw - col * GX, y = M + row * (sh + GY);
      ctx.setLineDash([14, 10]); ctx.strokeStyle = '#9FB3A9'; ctx.lineWidth = 3;
      rr(ctx, x, y, sw, sh, 24); ctx.stroke(); ctx.setLineDash([]);
      const slots = slotList(med);
      const bx = x + 24, bw = sw - 48, bh = 150, by = y + 24;
      if (med.schedule.mode === 'asneeded') {
        ctx.fillStyle = '#E7F0E9'; rr(ctx, bx, by, bw, bh, 18); ctx.fill();
        ctx.drawImage(await iconImg('asneeded', C.ink), bx + bw - 110, by + 30, 90, 90);
        ctx.font = f(26, 700);
        const asn = `${ASNEEDED.label}: ${firstFit(ctx, [doseText(med.schedule.asneeded), t('print.seeInstructionCard')], bw - 150 - ctx.measureText(`${ASNEEDED.label}: `).width)}`;
        text(ctx, asn, bx + bw - 130, by + bh / 2, { size: 36, weight: 700, maxW: bw - 150, min: 26 });
      } else {
        const cw = (bw - 3 * 12) / 4;
        for (let k = 0; k < 4; k++) {
          const band = BANDS[k];
          const s = slots.find((z) => z.slot === band.key);
          const cx = bx + bw - (k + 1) * cw - k * 12;
          if (s) {
            ctx.fillStyle = band.color; rr(ctx, cx, by, cw, bh, 18); ctx.fill();
            ctx.drawImage(await iconImg(band.icon, band.ink), cx + cw / 2 - 30, by + 12, 60, 60);
            const amt = s.dose.unit === 'manual' ? t('common.instruction') : s.dose.unit === 'ml' ? ltr(`${fmtAmount(s.dose.amount)} ml`) : fmtAmount(s.dose.amount);
            text(ctx, amt, cx + cw / 2, by + 110, { size: 40, weight: 700, color: band.ink, align: 'center', maxW: cw - 10, min: 22 });
          } else {
            ctx.strokeStyle = '#D5DED9'; ctx.lineWidth = 3; rr(ctx, cx, by, cw, bh, 18); ctx.stroke();
            ctx.globalAlpha = 0.25;
            ctx.drawImage(await iconImg(band.icon, C.ink), cx + cw / 2 - 30, by + 12, 60, 60);
            ctx.globalAlpha = 1;
          }
        }
      }
      text(ctx, nameOf(med), x + sw - 28, by + bh + 52, { size: 44, weight: 700, maxW: sw - 56, min: 26, name: true });
      const food = FOOD[med.food] || FOOD.none;
      ctx.drawImage(await iconImg(food.icon, C.ink), x + sw - 28 - 112, by + bh + 98, 112, 56);
      text(ctx, food.label, x + sw - 28 - 130, by + bh + 126, { size: 34, maxW: sw - 180 });
      const say = med.schedule.mode === 'asneeded' ? iso(slots[0].dose.when) : slots.filter((z) => z.dose.unit === 'manual').map((z) => iso(z.dose.text)).join(t('common.comma') + ' ');
      const join = (...a) => a.filter(Boolean).join(' · ');
      ctx.font = f(28);
      const line = firstFit(ctx, [join(say, scheduleNote(med)), join(say, scheduleNote(med, careDay(), true)), join(say, daysNote(med)), join(daysNote(med), say ? t('print.seeFullInstructionCard') : scheduleNote(med)), ...[false, true].map((short) => join(daysNote(med, short), say ? t('print.instructionCard') : ''))], sw - 56);
      if (line) text(ctx, line, x + sw - 28, by + bh + 192, { size: 28, color: C.muted, maxW: sw - 56, min: 20 });
    }
    pages.push(c);
  }
  return pages;
}

// ---------------- lock-screen wallpaper 1080 × 2400 (no patient name) ----------------
export async function drawWallpaper(meds) {
  await fontsReady();
  const W = 1080, H = 2400, TOP = 720, M = 56;
  const chosen = meds.filter((m) => m.status === 'active' && m.share?.wallpaper?.on === true);
  const groups = cardGroups(chosen);
  const nRows = groups.reduce((s, g) => s + g.rows.length, 0);
  const avail = H - TOP - 220;
  let scale = 1;
  const need = (sc) => groups.length * 110 * sc + nRows * 128 * sc + groups.length * 24;
  while (need(scale) > avail && scale > 0.55) scale -= 0.05;
  const { c, ctx } = canvas(W, H);
  ctx.fillStyle = C.ink; ctx.fillRect(0, 0, W, H);
  let y = TOP;
  text(ctx, t('common.medicineTimes'), W - M, y, { size: 50, weight: 700, color: C.white });
  y += 70;
  if (!groups.length) text(ctx, t('print.noMedicineSelected'), W / 2, y + 80, { size: 40, color: C.pale, align: 'center' });
  for (const g of groups) {
    const bh = 96 * scale;
    ctx.fillStyle = g.band.color; rr(ctx, M, y, W - 2 * M, bh, 22); ctx.fill();
    ctx.drawImage(await iconImg(g.band.icon, g.band.ink), W - M - 24 - 64 * scale, y + (bh - 64 * scale) / 2, 64 * scale, 64 * scale);
    text(ctx, g.band.label, W - M - 40 - 64 * scale, y + bh / 2, { size: 46 * scale, weight: 700, color: g.band.ink, mid: true });
    y += bh + 12;
    for (const r of g.rows) {
      const rh = 116 * scale;
      ctx.fillStyle = '#22382E'; rr(ctx, M, y, W - 2 * M, rh, 18); ctx.fill();
      let tx = W - M - 24;
      if (r.med.share?.wallpaper?.photo) {
        const img = await medPhoto(r.med);
        if (img) { cover(ctx, img, tx - 90 * scale, y + (rh - 90 * scale) / 2, 90 * scale, 90 * scale, 12); tx -= 90 * scale + 20; }
      }
      const name = r.med.share?.wallpaper?.name === true ? nameOf(r.med) : (TYPE[r.med.type]?.label || t('common.medicine'));
      const food = FOOD[r.med.food] || FOOD.none;
      ctx.drawImage(await iconImg(food.icon, C.white), M + 20, y + (rh - 48 * scale) / 2, 96 * scale, 48 * scale);
      ctx.font = f(30 * scale);
      const doseX = M + 20 + 96 * scale + 16, doseW = (W - 2 * M) * 0.34;
      const dose = firstFit(ctx, r.dose.unit === 'manual' ? [rowLine(r), t('print.seeInstructionCard')] : [rowLine(r), doseText(r.dose)], doseW);
      text(ctx, dose, doseX, y + rh / 2, { size: 36 * scale, color: C.pale, align: 'left', maxW: doseW, min: 24 * scale });
      const free = tx - doseX - ctx.measureText(dose).width - 16; // name and days stand beside the dose and may never cover it
      ctx.font = f(25 * scale);
      const days = firstFit(ctx, [daysNote(r.med), daysNote(r.med, true)], free);
      text(ctx, name, tx, y + rh * (days ? 0.33 : 0.5), { size: 40 * scale, weight: 700, color: C.white, maxW: Math.min((W - 2 * M) * 0.45, free), min: 24 * scale, name: true });
      if (days) text(ctx, days, tx, y + rh * 0.74, { size: 25 * scale, color: C.pale, maxW: free, min: 14 * scale });
      y += rh + 10;
    }
    y += 24;
  }
  text(ctx, APP_NAME, W / 2, H - 120, { size: 30, color: '#8DA79A', align: 'center' });
  return c;
}

// ---------------- emergency wallet card 1012 × 638 ----------------
export async function drawEmergency(patient, meds) {
  await fontsReady();
  const W = 1012, M = 32, TOP = 238, IN = W - 2 * M;
  const e = patient.emergency || {};
  const phone = (name, no) => (no ? [iso(name), ltr(no)].filter(Boolean).join(' ') : '');
  const phones = [phone(e.familyName, e.familyPhone), phone(e.contactName, e.contactPhone)].filter(Boolean).join(t('common.comma') + ' ');
  const active = meds.filter((m) => m.status === 'active');
  const items = [
    e.bloodGroup && t('print.bloodGroup', { ltr: ltr(e.bloodGroup) }),
    e.allergies && t('print.allergy', { allergies: e.allergies }),
    e.conditions && t('print.illnessToldFamily', { conditions: e.conditions }),
    phones && t('print.family', { phones }),
    t('print.medicines', { x: active.map(nameOf).join(t('print.text') + ' ') || t('common.none') }),
  ].filter(Boolean);
  // Nothing on this card is ever cut: the letters get smaller first, then the card gets taller.
  const mctx = canvas(10, 10).ctx;
  let size = 36, lines = [], H = 638;
  for (; size >= 26; size -= 2) {
    mctx.font = f(size);
    lines = items.flatMap((t) => wrap(mctx, t, IN, 40));
    if (TOP + lines.length * size * 1.75 <= H - 10) break;
  }
  size = Math.max(size, 26);
  const step = size * 1.75;
  H = Math.max(H, Math.ceil(TOP + lines.length * step + 10));
  const { c, ctx } = canvas(W, H);
  ctx.fillStyle = C.white; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = C.danger; ctx.lineWidth = 8; rr(ctx, 4, 4, W - 8, H - 8, 28); ctx.stroke();
  ctx.fillStyle = C.danger; rr(ctx, 4, 4, W - 8, 112, 28); ctx.fill(); ctx.fillRect(4, 60, W - 8, 56);
  ctx.drawImage(await iconImg('emergency', C.white), W - M - 76, 22, 72, 72);
  text(ctx, t('common.emergencyInformation'), W - M - 92, 60, { size: 40, weight: 700, color: C.white });
  text(ctx, t('print.rescue1122'), M, 60, { size: 40, weight: 700, color: C.white, align: 'left' });
  text(ctx, iso(patient.name || ''), W - M, 168, { size: 44, weight: 700, maxW: IN, min: 28 });
  lines.forEach((ln, i) => text(ctx, ln, W - M, TOP + i * step, { size }));
  return c;
}

// ---------------- QR ----------------
export function makeQR(textValue) {
  for (const level of ['M', 'L']) {
    try { const q = qrcode(0, level); q.addData(textValue, 'Byte'); q.make(); return q; } catch { /* too long for this level */ }
  }
  return null;
}
export function drawQRModules(ctx, q, x, y, size) {
  const n = q.getModuleCount(), quiet = 4;
  const cell = size / (n + quiet * 2);
  const rect = ctx.plainRect || ctx.fillRect.bind(ctx);
  ctx.fillStyle = '#FFFFFF'; rect(x, y, size, size);
  ctx.fillStyle = '#000000';
  for (let r = 0; r < n; r++) for (let col = 0; col < n; col++) if (q.isDark(r, col)) rect(Math.floor(x + (col + quiet) * cell), Math.floor(y + (r + quiet) * cell), Math.ceil(cell), Math.ceil(cell));
}
export async function drawQrCard(q, count) {
  await fontsReady();
  const W = 1080, H = 1350, M = 60;
  const { c, ctx } = canvas(W, H);
  ctx.fillStyle = C.white; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = C.green; ctx.fillRect(0, 0, W, 170);
  text(ctx, t('common.listMedicines'), W - M, 88, { size: 52, weight: 700, color: C.white });
  ctx.drawImage(await iconImg('qr', C.white), M, 45, 80, 80);
  drawQRModules(ctx, q, (W - 820) / 2, 210, 820);
  text(ctx, t('print.version1', { medCount: medCount(count), date: fmtDate(careDay()) }), W / 2, 1100, { size: 34, align: 'center', color: C.muted });
  ctx.font = f(32);
  let y = 1170;
  for (const ln of wrap(ctx, t('print.codeHoldsOnlyMedicineNames'), W - 2 * M, 2)) { text(ctx, ln, W / 2, y, { size: 32, align: 'center' }); y += 62; }
  return c;
}

// ---------------- weekly chart (A4 landscape @200 dpi) ----------------
const WEEK_ROWS = 12;
/**
 * Returns one canvas per page. Every medicine, time and dose has its own row: a dose that was changed
 * in the middle of the week gets two rows, so no day shows an amount that was not the instruction then.
 */
export async function drawWeekly({ patient, days, blank = false }) {
  await fontsReady();
  const W = 2339, H = 1654, M = 70;
  const keyOf = (i) => `${i.key}|${doseText(i.dose)}`;
  const rows = [];
  for (const d of days) for (const i of d.items) if (i.slot !== 'asneeded' && !rows.some((r) => r.key === keyOf(i))) rows.push({ key: keyOf(i), item: i });
  const order = (r) => BANDS.findIndex((x) => x.key === r.item.slot);
  rows.sort((a, b) => order(a) - order(b) || a.item.start - b.item.start || a.item.med.createdAt - b.item.med.createdAt);
  const hasAsneeded = days.some((d) => d.items.some((i) => i.slot === 'asneeded'));
  const ticks = { taken: await iconImg('tick-circle', C.green), notnow: await iconImg('pause', '#946200'), missed: await iconImg('close', C.danger) };
  const pages = [];
  const total = Math.max(1, Math.ceil(rows.length / WEEK_ROWS));
  for (let p = 0; p < total; p++) {
    const { c, ctx } = canvas(W, H);
    ctx.fillStyle = C.white; ctx.fillRect(0, 0, W, H);
    text(ctx, `${blank ? t('print.chartTickHand') : t('common.weeklyChart')} — ${iso(patient.name || '')}`, W - M, 80, { size: 52, weight: 700, maxW: W - 2 * M - 800, min: 34 });
    text(ctx, t('print.to', { date: fmtDate(days[0].date), date2: fmtDate(days[days.length - 1].date), x: total > 1 ? ` ${t('print.page2', { x: p + 1 })}` : '' }), M, 80, { size: 34, color: C.muted, align: 'left' });
    const top = 160, headH = 90, legendH = 110;
    const nameW = 760, dayW = (W - 2 * M - nameW) / days.length;
    const rh = Math.min(120, (H - top - headH - legendH - M) / Math.max(1, Math.min(rows.length, WEEK_ROWS)));
    ctx.fillStyle = C.surface; ctx.fillRect(M, top, W - 2 * M, headH);
    text(ctx, t('common.medicine'), W - M - 34, top + 45, { size: 36, weight: 700 });
    days.forEach((d, k) => {
      const x = W - M - nameW - (k + 1) * dayW;
      text(ctx, WEEKDAYS[weekday(d.date)], x + dayW / 2, top + 30, { size: 28, weight: 700, align: 'center' });
      text(ctx, d.date.slice(8) + '/' + d.date.slice(5, 7), x + dayW / 2, top + 66, { size: 24, color: C.muted, align: 'center' });
    });
    let y = top + headH;
    for (const { key, item } of rows.slice(p * WEEK_ROWS, (p + 1) * WEEK_ROWS)) {
      ctx.fillStyle = BAND[item.slot].color; ctx.fillRect(W - M - 18, y, 18, rh);
      const tx = W - M - 34, tw = nameW - 50;
      text(ctx, `${BAND[item.slot].label} · ${nameOf(item.med)}`, tx, y + rh * 0.33, { size: 32, weight: 700, maxW: tw, min: 22, name: true });
      ctx.font = f(22);
      text(ctx, firstFit(ctx, [doseText(item.dose), t('print.seeInstructionCard')], tw), tx, y + rh * 0.76, { size: 30, maxW: tw, min: 22 });
      days.forEach((d, k) => {
        const x = W - M - nameW - (k + 1) * dayW;
        const it = d.items.find((i) => keyOf(i) === key);
        ctx.strokeStyle = C.line; ctx.lineWidth = 2; ctx.strokeRect(x, y, dayW, rh);
        if (!it) { ctx.fillStyle = '#E3EAE6'; ctx.fillRect(x + 2, y + 2, dayW - 4, rh - 4); return; }
        // On the empty chart a dose already written down as taken is ticked, so nobody gives it a second time.
        const img = blank && it.status !== 'taken' ? null : ticks[it.status];
        const s = Math.min(66, rh * 0.62);
        if (img) ctx.drawImage(img, x + dayW / 2 - s / 2, y + (rh - s) / 2, s, s);
        else if (blank) { ctx.strokeStyle = '#5F7A6E'; ctx.lineWidth = 3; ctx.strokeRect(x + dayW / 2 - s / 2, y + (rh - s) / 2, s, s); }
        else if (it.when === 'late') text(ctx, t('common.text2'), x + dayW / 2, y + rh / 2, { size: s * 0.8, color: C.muted, align: 'center' });
      });
      ctx.strokeStyle = C.line; ctx.beginPath(); ctx.moveTo(M, y + rh); ctx.lineTo(W - M, y + rh); ctx.stroke();
      y += rh;
    }
    if (!rows.length) text(ctx, t('print.noScheduledMedicineDays'), W / 2, y + 80, { size: 40, align: 'center', color: C.muted });
    const ly = H - M - legendH / 2 + 20;
    const legend = blank ? [[t('print.takenRecordedApp'), ticks.taken], [t('print.tickAfterGivingMedicine'), 'box'], [t('print.notDay'), 'grey']]
      : [[t('common.taken'), ticks.taken], [t('common.notNow'), ticks.notnow], [t('common.notTaken'), ticks.missed], [t('print.notRecorded'), null], [t('print.notDay'), 'grey']];
    if (hasAsneeded) legend.push([t('print.neededMedicinesNotChart'), null]);
    let lx = W - M;
    for (const [label, mark] of legend) {
      if (mark === 'grey') { ctx.fillStyle = '#E3EAE6'; ctx.fillRect(lx - 50, ly - 25, 50, 50); ctx.strokeStyle = C.line; ctx.strokeRect(lx - 50, ly - 25, 50, 50); lx -= 66; }
      else if (mark === 'box') { ctx.strokeStyle = '#5F7A6E'; ctx.lineWidth = 3; ctx.strokeRect(lx - 50, ly - 25, 50, 50); lx -= 66; }
      else if (mark) { ctx.drawImage(mark, lx - 52, ly - 26, 52, 52); lx -= 68; }
      ctx.font = f(28);
      text(ctx, label, lx, ly, { size: 28 });
      lx -= ctx.measureText(label).width + 56;
    }
    pages.push(c);
  }
  return pages;
}

// ---------------- print helpers ----------------
let endPrint = null;
/**
 * Android draws the page again every time the printer or the paper size is changed, long after "afterprint".
 * So the printed content stays in the page (visible only to the printer) until the person touches the app again.
 */
function startPrint(title, after = () => {}) {
  const oldTitle = document.title;
  title = title.replace(/[\u2066-\u2069]/g, '');
  if (title) document.title = title; // becomes the file name when saving as PDF
  document.body.classList.add('printing');
  const events = ['pointerdown', 'keydown', 'hashchange'];
  endPrint = () => {
    endPrint = null;
    events.forEach((e) => window.removeEventListener(e, stop, true));
    document.body.classList.remove('printing', 'print-wide');
    document.getElementById('print-root').innerHTML = '';
    if (title && document.title === title) document.title = oldTitle;
    after();
  };
  const stop = () => endPrint?.();
  setTimeout(() => { events.forEach((e) => window.addEventListener(e, stop, true)); window.print(); }, 60);
}
/** wide: A4 landscape. wallet: the picture large for the wall and once more in bank-card size to cut out, on one sheet. */
export async function printImages(blobs, title = t('common.dawaiCard'), { wide = false, wallet = false } = {}) {
  endPrint?.();
  const root = document.getElementById('print-root');
  const urls = blobs.map((b) => URL.createObjectURL(b));
  root.innerHTML = wallet
    ? `<div class="print-pair"><img src="${urls[0]}" alt=""><p>${esc(t('print.cutOutSmallCardKeep'))}</p><img class="small" src="${urls[0]}" alt=""></div>`
    : urls.map((u) => `<img class="print-img" src="${u}" alt="">`).join('');
  await Promise.all([...root.querySelectorAll('img')].map((i) => i.decode().catch(() => {})));
  document.body.classList.toggle('print-wide', wide);
  startPrint(title, () => urls.forEach((u) => URL.revokeObjectURL(u)));
}
export async function printHtml(markup, title = '') {
  endPrint?.();
  document.getElementById('print-root').innerHTML = markup;
  await fontsReady();
  startPrint(title);
}
