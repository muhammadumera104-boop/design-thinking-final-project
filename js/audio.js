// Voice: helper recording → verified clips → a voice of this device in the spoken language → ask the family to record.
// English screens are read by an English voice, Urdu and Roman Urdu by an Urdu voice.
// Never plays a half sentence and never lets a Hindi or English voice read Urdu.
import { t, spoken, SPEECH } from './i18n.js';
import { html, raw, amountWords, countableUnit, isLatin, FOOD, doseWords } from './util.js';
import { BAND, spokenTime } from './time.js';
import * as model from './model.js';
import { setting } from './state.js';
import { icon } from './icons.js';
import { SCREEN, ICON_GUIDE, QUIZ } from './strings.js';

// ---------- clip catalogue of the spoken language (also the recording list for the team) ----------
const AMOUNTS = [0.25, 0.5, 0.75, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 7, 8, 10, 15, 20];
export const CLIPS = spoken(() => {
  const g = (k) => t(`clipGroup.${k}`);
  return [
    ...Object.values(BAND).map((b) => ({ id: `band-${b.key}`, text: b.label, group: 'time' })),
    { id: 'this-medicine', text: t('voice.thisMedicine'), group: 'linkWords' },
    ...AMOUNTS.map((n) => ({ id: `amt-${n}`, text: amountWords(n), group: 'amount' })),
    { id: 'amt-0.5m', text: amountWords(0.5, 'capsule'), group: 'amount' },
    { id: 'unit-tablet-1', text: t('unit.tablet.one'), group: 'unit' },
    { id: 'unit-tablet-n', text: t('unit.tablet.many'), group: 'unit' },
    { id: 'unit-capsule', text: t('unit.capsule.one'), group: 'unit' },
    ...(SPEECH === 'en' ? [{ id: 'unit-capsule-n', text: t('unit.capsule.many'), group: 'unit' }] : []),
    { id: 'unit-ml', text: SPEECH === 'en' ? 'millilitres' : t('unit.ml.one'), group: 'unit' },
    { id: 'unit-drops-1', text: t('unit.drops.one'), group: 'unit' },
    { id: 'unit-drops-n', text: t('unit.drops.many'), group: 'unit' },
    { id: 'unit-puff', text: t('unit.puff.one'), group: 'unit' },
    ...(SPEECH === 'en' ? [{ id: 'unit-puff-n', text: t('unit.puff.many'), group: 'unit' }] : []),
    { id: 'food-before', text: FOOD.before.speak, group: 'food' },
    { id: 'food-after', text: FOOD.after.speak, group: 'food' },
    { id: 'food-none', text: FOOD.none.speak, group: 'food' },
    { id: 'ui-taken', text: t('voice.taken'), group: 'message' },
    { id: 'ui-notnow', text: t('voice.notNow'), group: 'message' },
    { id: 'ui-nothing-now', text: t('voice.nothingNow'), group: 'message' },
    { id: 'ui-all-done', text: t('voice.allDone'), group: 'message' },
    ...Object.entries(QUIZ).map(([k, text]) => ({ id: `quiz-${k}`, text, group: 'threeQuestions' })),
    ...ICON_GUIDE.map((x) => ({ id: `sign-${x.icon}`, text: x.text, group: 'whatSignsMean' })),
    ...Object.entries(SCREEN).map(([k, text]) => ({ id: `help-${k}`, text, group: 'pageExplanations' })),
  ].map((c) => ({ ...c, groupName: g(c.group) }));
});
export const CLIP = Object.fromEntries(CLIPS.map((c) => [c.id, c]));
/** Team recordings of version 1 are Urdu and have no mark; recordings in another language carry one. */
const teamId = (id) => (SPEECH === 'ur' ? id : `${SPEECH}:${id}`);

const plural = (n) => (SPEECH === 'en' ? n > 1 : n >= 2);
function unitClip(unit, n) {
  if (unit === 'tablet' || unit === 'drops') return `unit-${unit}-${plural(n) ? 'n' : '1'}`;
  if (SPEECH === 'en' && plural(n) && (unit === 'capsule' || unit === 'puff')) return `unit-${unit}-n`;
  return { capsule: 'unit-capsule', ml: 'unit-ml', puff: 'unit-puff' }[unit] || null;
}
/** Clip ids for a full sentence, or null when a sentence cannot be built from clips. */
export function clipIdsFor(slot, dose, food) {
  if (!dose || !countableUnit(dose.unit) || dose.unit === 'piece') return null;
  if (slot === 'asneeded' && dose.when) return null; // the helper's own condition cannot be assembled
  const masc = SPEECH === 'ur' && ['capsule', 'ml', 'puff'].includes(dose.unit);
  const amt = dose.amount === 0.5 && masc ? 'amt-0.5m' : AMOUNTS.includes(dose.amount) ? `amt-${dose.amount}` : null;
  const unit = unitClip(dose.unit, dose.amount);
  if (!amt || !unit) return null;
  return [`band-${slot}`, 'this-medicine', amt, unit, `food-${food || 'none'}`];
}
/** The name in the script the voice can read: the name itself, else the label the helper wrote for this language. */
function sayName(med) {
  const latin = isLatin(med.name);
  if (med.name && latin === (SPEECH === 'en')) return med.name;
  return med.labels?.[SPEECH]?.trim() || t('voice.thisMedicine');
}
/** The spoken sentence, always whole. */
export const sentenceFor = (item, med) => spoken(() => {
  const d = item.dose || {};
  const parts = [BAND[item.slot]?.label || ''];
  if (item.time) parts.push(spokenTime(item.time));
  if (item.slot === 'asneeded' && d.when) parts.push(med.schedule?.asneeded?.when || d.when);
  parts.push(sayName(med), doseWords(d));
  if (d.unit === 'manual' || !countableUnit(d.unit)) {
    if (med.food && med.food !== 'none') parts.push(FOOD[med.food].label);
  } else parts.push(FOOD[med.food || 'none'].speak);
  return parts.filter(Boolean).join(SPEECH === 'en' ? ', ' : '، ') + (SPEECH === 'en' ? '.' : '۔');
});

// ---------- bundled + team clips ----------
let manifestP = null;
function bundled() {
  manifestP ||= fetch('audio/manifest.json').then((r) => (r.ok ? r.json() : { clips: [] })).catch(() => ({ clips: [] }));
  return manifestP;
}
const inLang = (c) => (c.lang || 'ur') === SPEECH;
async function clipSource(id) {
  const team = (await model.teamClips()).find((c) => c.clipId === teamId(id) && c.verified);
  if (team) return URL.createObjectURL(new Blob([team.data], { type: team.mime }));
  const b = (await bundled()).clips?.find((c) => c.id === id && inLang(c) && c.verified && c.file);
  return b ? b.file : null;
}
export async function clipStatus() {
  const team = await model.teamClips();
  const man = (await bundled()).clips || [];
  return CLIPS.map((c) => {
    const own = team.find((x) => x.clipId === teamId(c.id));
    const b = man.find((x) => x.id === c.id && inLang(x) && x.file);
    return { ...c, saveId: teamId(c.id), team: own || null, bundled: b || null, ready: !!((own && own.verified) || (b && b.verified)) };
  });
}

// ---------- playback: one voice at a time, with pause, repeat and stop ----------
let token = 0;
let seq = 0;
let current = null;
let again = null;
const state = { playing: false, paused: false };
const tell = (playing, paused = false) => {
  if (state.playing === playing && state.paused === paused) return;
  Object.assign(state, { playing, paused });
  window.dispatchEvent(new CustomEvent('voice-state', { detail: { ...state } }));
};
export function stopAll() {
  token++;
  seq++;
  if (current) { try { current.pause(); } catch { /* ignore */ } current = null; }
  if ('speechSynthesis' in window) { try { speechSynthesis.resume(); } catch { /* ignore */ } speechSynthesis.cancel(); }
  tell(false);
}
export function pauseVoice() {
  if (!state.playing || state.paused) return;
  tell(true, true);
  if (current) current.pause(); else speechSynthesis.pause();
}
export function resumeVoice() {
  if (!state.paused) return;
  tell(true, false);
  if (current) current.play().catch(stopAll); else speechSynthesis.resume();
}
/** Says the last instruction again from its beginning. */
export function repeatVoice() { const f = again; stopAll(); return f?.(); }

function loadAudio(src) {
  return new Promise((resolve, reject) => {
    const a = new Audio();
    a.preload = 'auto';
    const limit = setTimeout(() => reject(new Error('timeout')), 6000);
    const ok = () => { clearTimeout(limit); a.oncanplaythrough = a.onloadeddata = null; resolve(a); };
    a.oncanplaythrough = ok;
    a.onloadeddata = ok;
    a.onerror = () => { clearTimeout(limit); reject(new Error('load')); };
    a.src = src;
    a.load();
  });
}
function playEl(a, my) {
  return new Promise((resolve, reject) => {
    if (my !== token) { resolve('stopped'); return; }
    current = a;
    tell(true);
    a.onended = () => { if (current === a) current = null; resolve('ended'); };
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
const PREFER = { ur: [/PK/i], en: [/PK/i, /GB/i, /IN/i, /US/i] };
/**
 * A voice for the spoken language, or null. Voices on this device come first. An online voice sends the words to the
 * maker of the browser, so it is only used after the helper has allowed it in Settings.
 */
export async function deviceVoice(online = setting('onlineVoice', false)) {
  const all = (await voices()).filter((v) => new RegExp(`^${SPEECH}([-_]|$)`, 'i').test(v.lang));
  const pick = (list) => { for (const re of PREFER[SPEECH]) { const v = list.find((x) => re.test(x.lang)); if (v) return v; } return list[0] || null; };
  return pick(all.filter((v) => v.localService)) || (online ? pick(all.filter((v) => !v.localService)) : null);
}
/** True when only an online voice could read this language here: the screens then offer the choice. */
export const onlineVoiceExists = async () => !(await deviceVoice(false)) && !!(await deviceVoice(true));

function speak(text, voice) {
  const my = ++token;
  current = null;
  return new Promise((resolve) => {
    let started = false, left = 5000 + text.length * 250;
    // Some phones never report the end of a sentence; without this limit the button would stay on "stop" for ever.
    const clock = setInterval(() => { if (!state.paused) left -= 500; if (left <= 0) finish(started ? 'ended' : 'error'); }, 500);
    const finish = (r) => { clearInterval(clock); resolve(my === token ? r : 'stopped'); };
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.voice = voice; u.lang = voice.lang; u.rate = 0.85;
      u.onstart = () => { started = true; };
      u.onend = () => finish('ended');
      u.onerror = () => finish('error');
      speechSynthesis.cancel();
      speechSynthesis.speak(u);
      tell(true);
    } catch { finish('error'); }
  });
}

async function sayItem(item) {
  const med = item.v || item.med;
  if (med.audio?.blobId) {
    try { const r = await playBlobId(med.audio.blobId); if (r !== 'missing') return 'helper'; } catch { /* fall through */ }
  }
  const ids = clipIdsFor(item.slot, item.dose, med.food);
  if (ids) {
    try { const r = await playClips(ids); if (r !== 'incomplete') return 'team'; } catch { /* fall through */ }
  }
  const v = await deviceVoice();
  if (v) { const r = await speak(sentenceFor(item, med), v); if (r !== 'error') return 'tts'; }
  return 'none';
}
const finishTurn = (my) => { if (my === seq) tell(false); };
/** Speaks one dose item. Returns which source was used: helper | team | tts | none. */
export async function speakItem(item) {
  stopAll();
  const my = seq;
  again = () => speakItem(item);
  try { return await sayItem(item); } finally { finishTurn(my); }
}
/** Speaks items in order; onItem(item|null) lets the screen highlight the one being spoken. */
export async function speakItems(items, onItem = () => {}) {
  stopAll();
  const my = seq;
  again = () => speakItems(items, onItem);
  try {
    for (const it of items) {
      if (my !== seq) break;
      onItem(it);
      const src = await sayItem(it);
      if (my !== seq) break;
      if (src === 'none') { onItem(null); return 'none'; }
      await new Promise((r) => setTimeout(r, 350));
    }
    onItem(null);
    return my === seq ? 'ok' : 'stopped';
  } finally { finishTurn(my); }
}
/** Fixed app sentence: verified clip → voice of the device → silent (the text stays on the screen). */
export async function speakText(clipId) {
  stopAll();
  const my = seq;
  again = () => speakText(clipId);
  try {
    const src = await clipSource(clipId);
    if (my !== seq) return 'stopped';
    if (src) { try { const id = ++token; await playEl(await loadAudio(src), id); return 'team'; } catch { /* fall through */ } }
    const v = await deviceVoice();
    if (my !== seq) return 'stopped';
    if (v && (await speak(CLIP[clipId].text, v)) !== 'error') return 'tts';
    return 'none';
  } finally { finishTurn(my); }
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
export function mountRecorder(el, { existingUrl = '', onChange, maxSec = 60, label = t('voice.record') }) {
  let kept = existingUrl;
  let rec = null, blob = null, url = existingUrl, timer = null, mode = existingUrl ? 'saved' : 'idle', problem = '';
  const secs = () => Math.floor((Date.now() - rec.startedAt) / 1000);
  const draw = () => {
    const err = problem ? html`<p class="err" role="alert">${problem}</p>` : '';
    el.innerHTML = String(
      mode === 'recording'
        ? html`<div class="rec rec-on" data-pm="2"><span class="rec-dot" aria-hidden="true"></span><span class="rec-time" aria-live="off">${t('voice.secondsLimit', { secs: secs(), maxSec })}</span>
            <button type="button" class="btn btn-danger btn-lg" data-r="stop">${icon('stop')}<span>${t('voice.stopRecording')}</span></button></div>`
        : mode === 'idle'
          ? html`<button type="button" class="btn btn-primary btn-lg" data-r="start" data-pm="3">${icon('mic')}<span>${label}</span></button>${err}`
          : mode === 'trial'
            ? html`<div class="rec rec-done"><p class="field-label">${t('voice.listenNewVoiceChoose')}</p>
              <button type="button" class="btn btn-secondary" data-r="play">${icon('play')}<span>${t('voice.listenNewVoice')}</span></button>
              <button type="button" class="btn btn-primary" data-r="keep">${icon('tick')}<span>${t('voice.keepNewVoice')}</span></button>
              <button type="button" class="btn btn-secondary" data-r="old">${icon('undo')}<span>${t('voice.keepOldVoice')}</span></button></div>`
            : html`<div class="rec rec-done"><p class="ok-line">${icon('tick-circle')} ${t('voice.voiceSaved')}</p>
              <button type="button" class="btn btn-secondary" data-r="play">${icon('play')}<span>${t('common.listen')}</span></button>
              <button type="button" class="btn btn-secondary" data-r="again">${icon('refresh')}<span>${t('voice.recordAgain')}</span></button>
              <button type="button" class="btn btn-ghost danger" data-r="remove">${icon('trash')}<span>${t('voice.removeVoice')}</span></button>${err}</div>`,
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
    problem = t('voice.recordingTooShortNotSaved');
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
        problem = err?.name === 'NotFoundError' ? t('voice.noMicrophoneFoundPhone') : t('voice.microphoneNotAllowedAllowPhone');
        draw();
        return;
      }
      if (!el.isConnected) { r.cancel(); return; }
      rec = r;
      mode = 'recording'; draw();
      timer = setInterval(() => { if (!rec) return; if (secs() >= maxSec) stopRec(); else { const clock = el.querySelector('.rec-time'); if (clock) clock.textContent = t('voice.secondsLimit', { secs: secs(), maxSec }); } }, 500);
    } else if (act === 'stop') await stopRec();
    else if (act === 'play') { stopAll(); const my = ++token; try { await playEl(await loadAudio(url), my); } catch { problem = t('voice.voiceCouldNotPlayedRecord'); draw(); } }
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
    ? raw(String(html`<p class="note warn">${icon('warning')} ${t('voice.phoneNoUrduVoiceMedicine')}</p>`))
    : '';
}
