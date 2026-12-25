// Voice: helper recording → team-verified clips → device Urdu voice → ask the family to record.
// Never plays a half sentence and never uses a Hindi or English voice.
import { tr, inUrdu } from './i18n.js';
import { html, raw, amountWords, countableUnit, isLatin, FOOD, doseWords } from './util.js';
import { BAND, spokenTime } from './time.js';
import * as model from './model.js';
import { icon } from './icons.js';
import { SCREEN, ICON_GUIDE, QUIZ } from './strings.js';

// ---------- team clip catalogue (also the recording list for the team) ----------
const AMOUNTS = [0.25, 0.5, 0.75, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 7, 8, 10, 15, 20];
export const CLIPS = inUrdu(() => [
  ...Object.values(BAND).map((b) => ({ id: `band-${b.key}`, text: b.label, group: 'وقت' })),
  { id: 'this-medicine', text: 'یہ دوا', group: 'جوڑ' },
  ...AMOUNTS.map((n) => ({ id: `amt-${n}`, text: amountWords(n), group: 'مقدار' })),
  { id: 'amt-0.5m', text: 'آدھا', group: 'مقدار' },
  { id: 'unit-tablet-1', text: 'گولی', group: 'اکائی' },
  { id: 'unit-tablet-n', text: 'گولیاں', group: 'اکائی' },
  { id: 'unit-capsule', text: 'کیپسول', group: 'اکائی' },
  { id: 'unit-ml', text: 'ملی لیٹر', group: 'اکائی' },
  { id: 'unit-drops-1', text: 'قطرہ', group: 'اکائی' },
  { id: 'unit-drops-n', text: 'قطرے', group: 'اکائی' },
  { id: 'unit-puff', text: 'پف', group: 'اکائی' },
  { id: 'food-before', text: FOOD.before.speak, group: 'کھانا' },
  { id: 'food-after', text: FOOD.after.speak, group: 'کھانا' },
  { id: 'food-none', text: FOOD.none.speak, group: 'کھانا' },
  { id: 'ui-taken', text: 'دوا کا اندراج ہو گیا۔', group: 'پیغام' },
  { id: 'ui-notnow', text: 'ٹھیک ہے۔ ڈاکٹر یا فارماسسٹ سے پوچھیں۔', group: 'پیغام' },
  { id: 'ui-nothing-now', text: 'ابھی کوئی دوا نہیں۔', group: 'پیغام' },
  { id: 'ui-all-done', text: 'آج کی سب دوائیں ہو گئیں۔', group: 'پیغام' },
  ...Object.entries(QUIZ).map(([k, text]) => ({ id: `quiz-${k}`, text, group: 'تین سوال' })),
  ...ICON_GUIDE.map((g) => ({ id: `sign-${g.icon}`, text: g.text, group: 'نشانوں کا مطلب' })),
  ...Object.entries(SCREEN).map(([k, text]) => ({ id: `help-${k}`, text, group: 'صفحوں کی وضاحت' })),
]);
export const CLIP = Object.fromEntries(CLIPS.map((c) => [c.id, c]));

function unitClip(unit, n) {
  if (unit === 'tablet') return n >= 2 ? 'unit-tablet-n' : 'unit-tablet-1';
  if (unit === 'drops') return n >= 2 ? 'unit-drops-n' : 'unit-drops-1';
  return { capsule: 'unit-capsule', ml: 'unit-ml', puff: 'unit-puff' }[unit] || null;
}
/** Clip ids for a full sentence, or null when a sentence cannot be built from clips. */
export function clipIdsFor(slot, dose, food) {
  if (!dose || !countableUnit(dose.unit) || dose.unit === 'piece') return null;
  if (slot === 'asneeded' && dose.when) return null; // the helper's own condition cannot be assembled
  const masc = ['capsule', 'ml', 'puff'].includes(dose.unit);
  const amt = dose.amount === 0.5 && masc ? 'amt-0.5m' : AMOUNTS.includes(dose.amount) ? `amt-${dose.amount}` : null;
  const unit = unitClip(dose.unit, dose.amount);
  if (!amt || !unit) return null;
  return [`band-${slot}`, 'this-medicine', amt, unit, `food-${food || 'none'}`];
}
/** The spoken sentence. It is Urdu whatever language the screens have. */
export const sentenceFor = (item, med) => inUrdu(() => {
  const d = item.dose || {};
  const parts = [BAND[item.slot]?.label || ''];
  if (item.time) parts.push(spokenTime(item.time));
  if (item.slot === 'asneeded' && d.when) parts.push(med.schedule?.asneeded?.when || d.when);
  parts.push(med.name && !isLatin(med.name) ? med.name : 'یہ دوا');
  if (d.unit === 'manual' || !countableUnit(d.unit)) {
    parts.push(doseWords(d));
    if (med.food && med.food !== 'none') parts.push(FOOD[med.food].label);
  } else {
    parts.push(doseWords(d));
    parts.push(FOOD[med.food || 'none'].speak);
  }
  return parts.filter(Boolean).join('، ') + '۔';
});

// ---------- bundled + team clips ----------
let manifestP = null;
function bundled() {
  manifestP ||= fetch('audio/manifest.json').then((r) => (r.ok ? r.json() : { clips: [] })).catch(() => ({ clips: [] }));
  return manifestP;
}
async function clipSource(id) {
  const team = (await model.teamClips()).find((c) => c.clipId === id && c.verified);
  if (team) return URL.createObjectURL(new Blob([team.data], { type: team.mime }));
  const b = (await bundled()).clips?.find((c) => c.id === id && c.verified && c.file);
  return b ? b.file : null;
}
export async function clipStatus() {
  const team = await model.teamClips();
  const man = (await bundled()).clips || [];
  return CLIPS.map((c) => {
    const t = team.find((x) => x.clipId === c.id);
    const b = man.find((x) => x.id === c.id && x.file);
    return { ...c, team: t || null, bundled: b || null, ready: !!((t && t.verified) || (b && b.verified)) };
  });
}

// ---------- playback ----------
let token = 0;
let seq = 0;
let current = null;
export function stopAll() {
  token++;
  seq++;
  if (current) { try { current.pause(); } catch { /* ignore */ } current = null; }
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}
function loadAudio(src) {
  return new Promise((resolve, reject) => {
    const a = new Audio();
    a.preload = 'auto';
    const t = setTimeout(() => reject(new Error('timeout')), 6000);
    const ok = () => { clearTimeout(t); a.oncanplaythrough = a.onloadeddata = null; resolve(a); };
    a.oncanplaythrough = ok;
    a.onloadeddata = ok;
    a.onerror = () => { clearTimeout(t); reject(new Error('load')); };
    a.src = src;
    a.load();
  });
}
function playEl(a, my) {
  return new Promise((resolve, reject) => {
    if (my !== token) { resolve('stopped'); return; }
    current = a;
    a.onended = () => resolve('ended');
    a.onpause = () => { if (my !== token) resolve('stopped'); };
    a.play().catch(reject);
  });
}
export async function playBlobId(id) {
  const my = ++token;
  const url = await model.blobUrl(id);
  if (!url) return 'missing';
  const a = await loadAudio(url);
  return playEl(a, my);
}
/** Loads every clip first; if any is missing or broken, nothing is played. */
async function playClips(ids) {
  const my = ++token;
  const srcs = await Promise.all(ids.map(clipSource));
  if (srcs.some((s) => !s)) return 'incomplete';
  let els;
  try { els = await Promise.all(srcs.map(loadAudio)); } catch { return 'incomplete'; }
  for (const a of els) {
    if (my !== token) return 'stopped';
    await playEl(a, my);
  }
  return 'ended';
}

let voicesP = null;
export function voices() {
  if (!('speechSynthesis' in window)) return Promise.resolve([]);
  const v = speechSynthesis.getVoices();
  if (v.length) return Promise.resolve(v);
  voicesP ||= new Promise((resolve) => {
    const done = () => resolve(speechSynthesis.getVoices());
    speechSynthesis.addEventListener('voiceschanged', done, { once: true });
    setTimeout(done, 1500);
  });
  return voicesP;
}
/** Only voices that live on this device: an online voice would send the medicine and its instruction to a server. */
export async function urduVoice() {
  const ur = (await voices()).filter((v) => /^ur([-_]|$)/i.test(v.lang) && v.localService);
  return ur.find((v) => /PK/i.test(v.lang)) || ur[0] || null;
}
function speak(text, voice) {
  const my = ++token;
  return new Promise((resolve) => {
    let started = false;
    // Some phones never report the end of a sentence; without this limit the button would stay on "stop" for ever.
    const limit = setTimeout(() => finish(started ? 'ended' : 'error'), 5000 + text.length * 250);
    const finish = (r) => { clearTimeout(limit); resolve(my === token ? r : 'stopped'); };
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.voice = voice; u.lang = voice.lang; u.rate = 0.85;
      u.onstart = () => { started = true; };
      u.onend = () => finish('ended');
      u.onerror = () => finish('error');
      speechSynthesis.cancel();
      speechSynthesis.speak(u);
    } catch { finish('error'); }
  });
}

/** Speaks one dose item. Returns which source was used: helper | team | tts | none. */
export async function speakItem(item) {
  const med = item.v || item.med;
  if (med.audio?.blobId) {
    try { const r = await playBlobId(med.audio.blobId); if (r !== 'missing') return 'helper'; } catch { /* fall through */ }
  }
  const ids = clipIdsFor(item.slot, item.dose, med.food);
  if (ids) {
    try { const r = await playClips(ids); if (r !== 'incomplete') return 'team'; } catch { /* fall through */ }
  }
  const v = await urduVoice();
  if (v) { const r = await speak(sentenceFor(item, med), v); if (r !== 'error') return 'tts'; }
  return 'none';
}
/** Speaks items in order; onItem(item|null) lets the screen highlight the one being spoken. */
export async function speakItems(items, onItem = () => {}) {
  stopAll();
  const my = seq;
  for (const it of items) {
    if (my !== seq) break;
    onItem(it);
    const src = await speakItem(it);
    if (my !== seq) break;
    if (src === 'none') { onItem(null); return 'none'; }
    await new Promise((r) => setTimeout(r, 350));
  }
  onItem(null);
  return my === seq ? 'ok' : 'stopped';
}
/** Fixed app sentence: verified team clip → Urdu voice → silent (text stays on screen). */
export async function speakText(clipId) {
  const src = await clipSource(clipId);
  if (src) { try { const my = ++token; await playEl(await loadAudio(src), my); return 'team'; } catch { /* fall through */ } }
  const v = await urduVoice();
  if (v && (await speak(CLIP[clipId].text, v)) !== 'error') return 'tts';
  return 'none';
}

// ---------- recording ----------
export const recorderSupported = () => !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
export function pickMime() {
  if (!window.MediaRecorder?.isTypeSupported) return '';
  return ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'].find((t) => MediaRecorder.isTypeSupported(t)) || '';
}
export class Recorder {
  async start() {
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    const mime = pickMime();
    this.rec = new MediaRecorder(this.stream, mime ? { mimeType: mime } : undefined);
    this.chunks = [];
    this.rec.ondataavailable = (e) => { if (e.data && e.data.size) this.chunks.push(e.data); };
    this.startedAt = Date.now();
    this.rec.start(250);
  }
  stop() {
    return new Promise((resolve) => {
      if (!this.rec || this.rec.state === 'inactive') { resolve(null); return; }
      this.rec.onstop = () => {
        this.release();
        const type = this.rec.mimeType || pickMime() || 'audio/webm';
        resolve(this.chunks.length ? new Blob(this.chunks, { type }) : null);
      };
      this.rec.stop();
    });
  }
  release() { this.stream?.getTracks().forEach((t) => t.stop()); }
  cancel() { try { if (this.rec?.state !== 'inactive') this.rec.stop(); } catch { /* ignore */ } this.release(); }
}

/**
 * Record → saved at once → listen. The first recording is kept the moment it stops, so leaving the screen never
 * loses it. A second recording is only a trial: the old one stays until the helper picks the new one.
 * Calls onChange(blob|null) when the kept recording changes. Returns a cleanup function with a finish() method.
 */
export function mountRecorder(el, { existingUrl = '', onChange, maxSec = 60, label = tr('آواز ریکارڈ کریں') }) {
  let kept = existingUrl;
  let rec = null, blob = null, url = existingUrl, timer = null, mode = existingUrl ? 'saved' : 'idle', problem = '';
  const secs = () => Math.floor((Date.now() - rec.startedAt) / 1000);
  const draw = () => {
    const err = problem ? html`<p class="err" role="alert">${problem}</p>` : '';
    el.innerHTML = String(
      mode === 'recording'
        ? html`<div class="rec rec-on" data-pm="2"><span class="rec-dot" aria-hidden="true"></span><span class="rec-time" aria-live="off">${secs()} سیکنڈ (حد ${maxSec})</span>
            <button type="button" class="btn btn-danger btn-lg" data-r="stop">${icon('stop')}<span>ریکارڈنگ روکیں</span></button></div>`
        : mode === 'idle'
          ? html`<button type="button" class="btn btn-primary btn-lg" data-r="start" data-pm="3">${icon('mic')}<span>${label}</span></button>${err}`
          : mode === 'trial'
            ? html`<div class="rec rec-done"><p class="field-label">نئی آواز سن کر چنیں</p>
              <button type="button" class="btn btn-secondary" data-r="play">${icon('play')}<span>نئی آواز سنیں</span></button>
              <button type="button" class="btn btn-primary" data-r="keep">${icon('tick')}<span>نئی آواز رکھیں</span></button>
              <button type="button" class="btn btn-secondary" data-r="old">${icon('undo')}<span>پرانی آواز رکھیں</span></button></div>`
            : html`<div class="rec rec-done"><p class="ok-line">${icon('tick-circle')} آواز محفوظ ہے</p>
              <button type="button" class="btn btn-secondary" data-r="play">${icon('play')}<span>سنیں</span></button>
              <button type="button" class="btn btn-secondary" data-r="again">${icon('refresh')}<span>دوبارہ ریکارڈ کریں</span></button>
              <button type="button" class="btn btn-ghost danger" data-r="remove">${icon('trash')}<span>آواز ہٹائیں</span></button>${err}</div>`,
    );
  };
  const keep = () => { kept = url; mode = 'saved'; draw(); onChange?.(blob); };
  const stopRec = async () => {
    clearInterval(timer);
    const r = rec;
    rec = null;
    if (!r) return;
    const b = await r.stop();
    problem = '';
    if (b && Date.now() - r.startedAt >= 500) {
      blob = b; url = URL.createObjectURL(b);
      if (kept) { mode = 'trial'; draw(); } else keep();
      return;
    }
    problem = tr('ریکارڈنگ بہت چھوٹی تھی، محفوظ نہیں ہوئی۔ دوبارہ ریکارڈ کریں۔');
    url = kept;
    mode = kept ? 'saved' : 'idle';
    draw();
  };
  const onClick = async (e) => {
    const b = e.target.closest('[data-r]');
    if (!b) return;
    const act = b.dataset.r;
    if (act === 'start' || act === 'again') {
      stopAll();
      problem = '';
      const r = new Recorder();
      try { await r.start(); } catch (err) {
        problem = err?.name === 'NotFoundError' ? tr('اس فون میں مائیکروفون نہیں ملا۔') : tr('مائیکروفون کی اجازت نہیں ملی۔ فون یا براؤزر کی سیٹنگ میں اجازت دیں، پھر دوبارہ دبائیں۔');
        draw();
        return;
      }
      if (!el.isConnected) { r.cancel(); return; }
      rec = r;
      mode = 'recording'; draw();
      timer = setInterval(() => { if (!rec) return; if (secs() >= maxSec) stopRec(); else { const t = el.querySelector('.rec-time'); if (t) t.textContent = tr`${secs()} سیکنڈ (حد ${maxSec})`; } }, 500);
    } else if (act === 'stop') await stopRec();
    else if (act === 'play') { stopAll(); const my = ++token; try { await playEl(await loadAudio(url), my); } catch { problem = tr('یہ آواز چل نہیں سکی۔ دوبارہ ریکارڈ کریں۔'); draw(); } }
    else if (act === 'keep') keep();
    else if (act === 'old') { stopAll(); url = kept; blob = null; mode = 'saved'; draw(); }
    else if (act === 'remove') { stopAll(); blob = null; url = ''; kept = ''; mode = 'idle'; draw(); onChange?.(null); }
  };
  el.addEventListener('click', onClick);
  draw();
  const cleanup = () => { clearInterval(timer); rec?.cancel(); rec = null; el.removeEventListener('click', onClick); };
  /** Stops a recording that is still running, so "next" pressed too early keeps what was said. */
  cleanup.finish = () => stopRec();
  return cleanup;
}

export function voiceNote(kind) {
  return kind === 'none'
    ? raw(String(html`<p class="note warn">${icon('warning')} اس فون میں اردو آواز موجود نہیں، اور اس دوا کی ریکارڈنگ بھی نہیں۔ براہ کرم گھر والے دوا کی ہدایت اپنی آواز میں ریکارڈ کریں۔</p>`))
    : '';
}
