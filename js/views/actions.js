// Card actions shared by several screens: give to patient, print, WhatsApp share, listen.
import { tr } from '../i18n.js';
import { html, bdi } from '../util.js';
import { setSetting, getSession } from '../state.js';
import { currentMeds, medsOf, waitingMeds, changeState, medName } from '../model.js';
import { drawCard, toBlob, printImages } from '../canvas.js';
import { confirmSheet, openSheet, note, toast, shareFile, openExternal, busy } from '../ui.js';
import { today } from '../time.js';
import { speakItems, stopAll } from '../audio.js';
import { cardGroups } from '../carddata.js';
import { errorText } from '../strings.js';

/** A card without a current medicine has nothing to print, send, speak or hand over. Says so instead of doing nothing. */
async function hasMeds(patient) {
  if ((await currentMeds(patient.id)).length) return true;
  toast(tr('اس کارڈ پر ابھی کوئی تصدیق شدہ دوا نہیں۔ پہلے دوا شامل کر کے تصدیق کریں۔'), { kind: 'error' });
  return false;
}

export async function startPatientMode(patient) {
  if (!(await hasMeds(patient))) return;
  const waiting = waitingMeds(await medsOf(patient.id, { all: true }));
  const ok = await confirmSheet({
    title: tr('مریض کو دیں'),
    body: html`<p class="lead">فون اب مریض والی آسان سکرین پر چلا جائے گا۔ اس میں صرف چار بٹن ہوں گے: لے لی، ابھی نہیں، سنیں، مدد۔</p>
      ${waiting.length ? note(html`${names(waiting)}: تصدیق باقی ہے، اس لیے مریض کی سکرین پر نہیں آئے گی۔`, 'warn') : ''}
      ${note(tr('واپس آنے کے لیے اوپر والا "باہر نکلیں" بٹن 3 سیکنڈ دبائے رکھیں، یا دوسرا طریقہ چن کر سکرین پر دکھایا گیا نمبر لکھیں۔'))}`,
    ok: tr('مریض کو دیں'),
    okIcon: 'hand',
    cancel: tr('ابھی نہیں'),
  });
  if (!ok) return;
  await setSetting('patientMode', { active: true, patientId: patient.id, startedBy: getSession()?.email || '', at: Date.now() });
  location.hash = '#/patient';
}

const names = (list) => html`<strong>${list.map((m, i) => html`${i ? tr('، ') : ''}${bdi(medName(m))}`)}</strong>`;

/**
 * Asked before anything leaves the phone on paper or as a picture. The card itself is made only when every medicine is confirmed (strict).
 * Stickers, charts and the like may still go out after a clear warning.
 */
export async function cardReady(patient, { strict = false } = {}) {
  const waiting = waitingMeds(await medsOf(patient.id, { all: true }));
  const changing = (await currentMeds(patient.id)).filter(changeState);
  if (!waiting.length && !changing.length) return true;
  const answer = await openSheet({
    title: strict ? tr('کارڈ ابھی مکمل نہیں') : tr('یہ ابھی مکمل نہیں'),
    body: html`${waiting.length ? note(html`${names(waiting)}: تصدیق باقی ہے، اس لیے اس میں شامل نہیں۔`, 'warn') : ''}
      ${changing.length ? note(html`${names(changing)}: ہدایت بدل رہی ہے، نئی ہدایت کی تصدیق نہیں ہوئی۔ اس میں ابھی پرانی ہدایت ہے۔`, 'danger') : ''}
      <p>${strict ? tr('سب دواؤں کی تصدیق کے بعد کارڈ پرنٹ کریں یا بھیجیں، ورنہ گھر میں ادھورا یا پرانا کارڈ چلتا رہے گا۔') : tr('بہتر ہے پہلے تصدیق مکمل کریں۔')}</p>`,
    actions: [
      { label: tr('پہلے تصدیق مکمل کریں'), value: 'go', kind: 'primary', icon: 'tick' },
      ...(strict ? [] : [{ label: tr('پھر بھی نکالیں'), value: 'anyway', kind: 'danger' }]),
      { label: tr('واپس'), value: '', kind: 'secondary' },
    ],
  });
  if (answer === 'go') {
    // A change that nobody has written yet is dealt with on the medicine's own page; everything else on the confirmation screen.
    const open = waiting.length || changing.some((m) => m.pending);
    location.hash = open ? `#/confirm/${patient.id}` : `#/med/${changing[0].id}`;
  }
  return answer === 'anyway';
}

/** The card as pictures, one per page. The same pictures are printed and shared. */
export async function cardBlobs(patient) {
  const meds = await currentMeds(patient.id);
  return Promise.all((await drawCard({ patient, meds })).map(toBlob));
}

export async function printCard(patient, btn) {
  if (!(await hasMeds(patient)) || !(await cardReady(patient, { strict: true }))) return;
  busy(btn, true);
  try { await printImages(await cardBlobs(patient), tr`دوائی کارڈ — ${patient.name}`); }
  catch (e) { toast(errorText(e), { kind: 'error' }); }
  finally { busy(btn, false); }
}

export async function shareCard(patient, btn) {
  if (!(await hasMeds(patient)) || !(await cardReady(patient, { strict: true }))) return;
  const ok = await confirmSheet({
    title: tr('واٹس ایپ پر بھیجیں'),
    body: html`<p class="lead">کارڈ کی تصویر بھیجی جائے گی۔ اس میں مریض کا نام، دواؤں کے نام اور تصویریں ہیں۔</p>${note(tr('صرف اسی کو بھیجیں جس پر آپ کو بھروسہ ہو۔ ایپ خود کچھ نہیں بھیجتی۔'), 'warn')}`,
    ok: tr('ہاں، بھیجیں'),
    okIcon: 'share',
    cancel: tr('نہیں'),
  });
  if (!ok) return;
  busy(btn, true);
  try {
    const r = await shareFile(await cardBlobs(patient), `dawai-card-${today()}.png`, tr('دوائی کارڈ'));
    if (r === 'downloaded') toast(tr('تصویر فون میں محفوظ ہو گئی۔ اب واٹس ایپ کھول کر یہ تصویر بھیجیں۔'), { action: tr('واٹس ایپ کھولیں'), onAction: () => openExternal('https://wa.me/'), timeout: 12000 });
    else if (r === 'shared') toast(tr('بھیجنے کے لیے کھل گیا۔'), { kind: 'ok' });
  } catch (e) { toast(errorText(e), { kind: 'error' }); }
  finally { busy(btn, false); }
}

/** Plays the whole card in order and highlights the row being spoken. */
export function listenCard(root, meds, btn) {
  if (btn.dataset.playing === '1') { stopAll(); return; }
  const rows = cardGroups(meds).flatMap((g) => g.rows).map((r) => ({ ...r, v: r.med, key: `${r.med.id}|${r.slot}` }));
  if (!rows.length) { toast(tr('اس کارڈ پر ابھی کوئی تصدیق شدہ دوا نہیں۔'), { kind: 'error' }); return; }
  const label = btn.querySelector('span');
  const old = label.textContent;
  btn.dataset.playing = '1';
  label.textContent = tr('روکیں');
  btn.setAttribute('aria-pressed', 'true');
  speakItems(rows, (it) => {
    root.querySelectorAll('.speaking').forEach((el) => el.classList.remove('speaking'));
    if (!it) return;
    const el = root.querySelector(`.med-row[data-key="${it.key}"]`);
    if (el) { el.classList.add('speaking'); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  }).then((r) => {
    btn.dataset.playing = '0';
    label.textContent = old;
    btn.setAttribute('aria-pressed', 'false');
    if (r === 'none') toast(tr('اس فون میں اردو آواز نہیں، اور اس دوا کی ریکارڈنگ بھی نہیں۔ دوا میں جا کر اپنی آواز ریکارڈ کریں۔'), { kind: 'error', timeout: 9000 });
  });
}
