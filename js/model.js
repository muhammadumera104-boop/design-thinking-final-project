// Data operations. Views never touch IndexedDB directly.
import { t, stored, iso } from './i18n.js';
import * as db from './db.js';
import { uid, normName, alikeNames, countableUnit, round2, AppError, TYPE } from './util.js';
import { careDay, dateStr, hm, tzName, addDays, weekday, SLOT_KEYS, careMinutes, isTime, today, diffDays, fmtDate, urduDate } from './time.js';
import { recorderName } from './state.js';
import { firstGap } from './medcheck.js';

// ---------- blobs (photos, audio) stored as ArrayBuffer + mime ----------
const urls = new Map();
export async function saveBlob(blob, kind = '') {
  const id = uid();
  const data = await blob.arrayBuffer();
  await db.put('blobs', { id, data, mime: blob.type || '', kind, size: blob.size, createdAt: Date.now() });
  return id;
}
export async function getBlob(id) {
  if (!id) return null;
  if (id.startsWith('static:')) { const r = await fetch(id.slice(7)); return r.ok ? r.blob() : null; }
  const r = await db.get('blobs', id);
  return r ? new Blob([r.data], { type: r.mime }) : null;
}
export async function blobUrl(id) {
  if (!id) return '';
  if (id.startsWith('static:')) return id.slice(7);
  if (urls.has(id)) return urls.get(id);
  const b = await getBlob(id);
  if (!b) return '';
  const u = URL.createObjectURL(b);
  urls.set(id, u);
  return u;
}
export async function deleteBlob(id) {
  if (!id || id.startsWith('static:')) return;
  if (urls.has(id)) { URL.revokeObjectURL(urls.get(id)); urls.delete(id); }
  await db.del('blobs', id);
}
export function forgetBlobUrls() { for (const u of urls.values()) URL.revokeObjectURL(u); urls.clear(); }

// ---------- patients ----------
export function blankPatient(name = '') {
  return {
    id: uid(), name, relation: '', photoId: null, createdAt: Date.now(), updatedAt: Date.now(), isDemo: false,
    emergency: { familyName: '', familyPhone: '', contactName: '', contactPhone: '', bloodGroup: '', allergies: '', conditions: '', notes: '' },
    nextAppointment: '', ramadan: { on: false }, handoverNote: '', handoverBy: '', handoverAt: 0,
  };
}
/** The sample patient's name and note were written by the app: saved in Urdu, shown in the chosen language. */
export const DEMO_PATIENT = 'نمونہ مریض (DEMO)';
export const DEMO_NOTE = 'یہ صرف نمونہ ہے۔ نام اور مقدار فرضی ہیں، کسی اصلی دوا کی ہدایت نہیں۔';
const DEMO_TEXTS = [DEMO_PATIENT, DEMO_NOTE];
const demoTexts = (p, change) => (p?.isDemo ? { ...p, name: change(p.name), emergency: { ...p.emergency, notes: change(p.emergency?.notes) } } : p);
const shown = (p) => demoTexts(p, (s) => (DEMO_TEXTS.includes(s) ? stored(s) : s));
const forSaving = (p) => demoTexts(p, (s) => DEMO_TEXTS.find((x) => stored(x) === s) ?? s);
export async function listPatients() { return (await db.getAll('patients')).sort((a, b) => a.createdAt - b.createdAt).map(shown); }
export const getPatient = async (id) => (id ? shown(await db.get('patients', id)) : undefined);
export async function savePatient(p) { p.updatedAt = Date.now(); await db.put('patients', forSaving(p)); return p; }

export async function deletePatient(id) {
  const p = await getPatient(id);
  const meds = await medsOf(id, { all: true });
  const rx = await db.byIndex('prescriptions', 'patientId', id);
  const blobIds = [p?.photoId, ...meds.flatMap(medBlobIds), ...rx.map((r) => r.photoId)].filter((b) => b && !b.startsWith('static:'));
  await db.tx(['patients', 'medicines', 'doses', 'stock', 'prescriptions', 'readings', 'symptoms', 'blobs', 'drafts'], 'readwrite', async (t) => {
    t.objectStore('patients').delete(id);
    // Half-filled forms about this person go too.
    for (const d of await db.reqP(t.objectStore('drafts').getAll())) if (d.key.includes(id) || JSON.stringify(d.value).includes(id)) t.objectStore('drafts').delete(d.key);
    for (const store of ['medicines', 'doses', 'stock', 'prescriptions', 'readings', 'symptoms']) {
      const keys = await db.reqP(t.objectStore(store).index('patientId').getAllKeys(id));
      for (const k of keys) t.objectStore(store).delete(k);
    }
    for (const b of blobIds) t.objectStore('blobs').delete(b);
  });
  forgetBlobUrls();
}

// ---------- medicines ----------
export const EDIT_FIELDS = ['name', 'labels', 'type', 'photos', 'gtin', 'schedule', 'food', 'audio', 'details'];
export const blankSlot = () => ({ on: false, amount: null, unit: '', text: '', time: '' });
export function blankMedicine(patientId) {
  return {
    id: uid(), patientId, status: 'draft', isDemo: false,
    name: '', labels: {}, type: '', photos: { box: null, blister: null, pill: null }, gtin: '',
    schedule: {
      mode: '', slots: Object.fromEntries(SLOT_KEYS.map((k) => [k, blankSlot()])),
      asneeded: { amount: null, unit: '', text: '', when: '' },
      freq: '', weekdays: [], start: today(), durKind: '', days: '', end: '', ongoing: false,
    },
    food: '', audio: null,
    details: { prescriptionPhotoId: null, doctorName: '', prescriptionDate: '', purpose: '', purposeOther: '', instructions: '', storage: '', storageOther: '', warnings: '' },
    packages: [], validFrom: '', history: [], label: null, pending: null,
    confirmedAt: null, stoppedAt: null, stopDate: '', stopNote: '', createdAt: Date.now(), updatedAt: Date.now(),
    share: { wallpaper: { on: false, photo: false, name: false }, qr: { on: false } }, // nothing leaves the card until the helper ticks it
    ramadanMeal: {},
  };
}
export function medBlobIds(m) {
  const ids = [m.photos?.box, m.photos?.blister, m.photos?.pill, m.audio?.blobId, m.details?.prescriptionPhotoId];
  if (m.pending) ids.push(m.pending.photos?.box, m.pending.photos?.blister, m.pending.photos?.pill, m.pending.audio?.blobId, m.pending.details?.prescriptionPhotoId);
  return ids.filter(Boolean);
}
export async function medsOf(pid, { all = false } = {}) {
  const list = (await db.byIndex('medicines', 'patientId', pid)).sort((a, b) => a.createdAt - b.createdAt);
  return all ? list : list.filter((m) => m.status === 'active');
}
export const getMed = (id) => db.get('medicines', id);
export async function saveMed(m) { m.updatedAt = Date.now(); await db.put('medicines', m); return m; }
export async function deleteDraftMed(id) {
  const m = await getMed(id);
  if (!m || m.status !== 'draft') return;
  for (const b of medBlobIds(m)) await deleteBlob(b);
  await db.del('medicines', id);
}

/** What the helper is editing: the pending edit if any, otherwise the live fields. */
export function editable(m) {
  const base = structuredClone(Object.fromEntries(EDIT_FIELDS.map((f) => [f, m[f]])));
  return m.pending ? { ...base, ...structuredClone(m.pending) } : base;
}
const snap = (m) => structuredClone({ name: m.name, type: m.type, schedule: m.schedule, food: m.food, instructions: m.details?.instructions || '' });
/** Everything that says how a medicine is taken, in one comparable text. */
function instructionKey(v) {
  const s = v.schedule || {};
  return JSON.stringify([(v.name || '').trim(), v.type, v.food, (v.details?.instructions || '').trim(), s.mode, s.freq || '',
    s.freq === 'weekdays' ? [...(s.weekdays || [])].sort() : [], s.start || '', endDate(s), s.mode === 'asneeded' ? s.asneeded?.when || '' : '',
    slotList(v).map(({ slot, dose, time }) => [slot, dose.unit || '', Number(dose.amount) || 0, dose.unit === 'manual' ? dose.text || '' : '', time])]);
}
/** Would the waiting edit change how the medicine is taken? A photo, a voice recording or the doctor's name alone does not. */
export const instructionChanged = (m) => !!m.pending && (m.status === 'stopped' || instructionKey({ ...m, ...m.pending }) !== instructionKey(m));

/** Saves wizard values: drafts change directly, confirmed medicines get a pending edit. */
export async function applyEdit(m, values) {
  if (m.status === 'draft') Object.assign(m, structuredClone(values));
  else m.pending = structuredClone(values);
  return saveMed(m);
}
export async function discardPending(id) {
  const m = await getMed(id);
  if (!m?.pending) return m;
  const keep = new Set(medBlobIds({ ...m, pending: null }));
  for (const b of medBlobIds(m.pending)) if (!keep.has(b)) await deleteBlob(b);
  m.pending = null;
  return saveMed(m);
}
export async function confirmMed(id) {
  const m = await getMed(id);
  const day = careDay();
  if (firstGap({ ...m, ...(m.pending || {}) })) throw new AppError('incomplete');
  if (m.status === 'draft') {
    m.status = 'active'; m.validFrom = day; m.label = { kind: 'new', at: day };
  } else if (m.pending && !instructionChanged(m)) {
    // Only a photo, a voice or a detail: no old instruction to keep, no "changed" label, and a change the doctor asked for stays open.
    const open = changeOpen(m);
    Object.assign(m, m.pending);
    m.pending = null;
    if (open) return saveMed(m);
  } else if (m.pending) {
    // A stopped medicine that comes back was not due on the days in between.
    const last = m.status === 'stopped' && m.stopDate < day ? m.stopDate : day;
    m.history.push({ validFrom: m.validFrom, validTo: addDays(last, -1), snapshot: snap(m), replacedAt: Date.now() });
    Object.assign(m, m.pending, { status: 'active', stoppedAt: null, stopDate: '', stopNote: '' });
    m.pending = null; m.validFrom = day; m.label = { kind: 'changed', at: day };
  }
  m.confirmedAt = Date.now();
  return saveMed(m);
}
/** Notes the app wrote itself are saved in Urdu and shown in the chosen language; what a person typed is never changed. */
export const COUNT_NOTE = 'گنتی کے بعد درستی';
const OWN_NOTES = ['ڈبی کا اندراج ہٹایا', COUNT_NOTE];
export const rxStopNote = (date) => `پرچی ${urduDate(date)}: بند`;
export function noteText(note) {
  const m = /^پرچی (\d+) (\S+) (\d{4}): بند$/.exec(note || '');
  return m ? t('record.prescriptionStopped', { x: `${m[1]} ${stored(m[2])} ${m[3]}` }) : OWN_NOTES.includes(note) ? stored(note) : iso(note || '');
}
const applyStop = (m, note) => { m.status = 'stopped'; m.stoppedAt = Date.now(); m.stopDate = careDay(); m.stopNote = note; m.pending = null; };
export async function stopMed(id, note = '') {
  const m = await getMed(id);
  applyStop(m, note);
  return saveMed(m);
}
/** A medicine stopped by mistake. It waits for confirmation first; until then it stays stopped and off the card. */
export async function bringBack(id) {
  const m = await getMed(id);
  if (m?.status !== 'stopped' || m.pending) return m;
  m.pending = editable(m);
  return saveMed(m);
}
/** Changes one medicine inside a single transaction, so a stale copy on screen never overwrites newer data. */
export async function patchMed(id, fn) {
  await db.tx(['medicines'], 'readwrite', async (t) => {
    const m = await db.reqP(t.objectStore('medicines').get(id));
    if (!m) return;
    fn(m);
    m.updatedAt = Date.now();
    t.objectStore('medicines').put(m);
  });
}
/**
 * Is this medicine's instruction being changed? Until the new one is confirmed, every screen still shows the old one.
 * 'due' = a new prescription changed it but nothing new is written; 'pending' = written, waiting for confirmation; '' = no.
 */
const changeOpen = (m) => !!m.changeDue && !(m.confirmedAt > m.changeDue);
export const changeState = (m) => (m.status !== 'active' ? '' : instructionChanged(m) ? 'pending' : changeOpen(m) ? 'due' : '');
/** Medicines that are not on the card yet: new ones, and stopped ones that are coming back. */
export const waitingMeds = (meds) => meds.filter((m) => m.status === 'draft' || (m.status === 'stopped' && m.pending));
export function labelOf(m, day = careDay()) {
  if (!m.label?.at) return '';
  return diffDays(m.label.at, day) < 7 ? m.label.kind : '';
}
export function medName(m) {
  const name = (m.name || '').trim();
  return (m.isDemo ? stored(name) : name) || t('record.noNameWritten', { x: TYPE[m.type]?.label || t('common.medicine') });
}
/** The name in the other letters, exactly as the helper typed it. Nothing is ever translated or guessed. */
export const medLabel = (m) => [m.labels?.ur, m.labels?.en].map((x) => (x || '').trim()).filter((x) => x && x !== (m.name || '').trim()).join(' · ');
const namesOf = (m) => [m.name, m.pending?.name].filter(Boolean);
export const hasName = (m, name) => namesOf(m).some((x) => normName(x) === normName(name));
/** Medicines of this patient with the same or a similar name, the same name first. Nothing is ever merged. */
export async function findDuplicates(pid, name, excludeId) {
  if (!normName(name)) return [];
  return (await medsOf(pid, { all: true }))
    .filter((m) => m.id !== excludeId && m.status !== 'stopped' && namesOf(m).some((x) => normName(x) === normName(name) || alikeNames(x, name)))
    .sort((a, b) => hasName(b, name) - hasName(a, name));
}

// ---------- schedule ----------
export const ORDER = { morning: 0, noon: 1, evening: 2, night: 3, asneeded: 4 };
const B_START = { morning: 0, noon: 540, evening: 780, night: 1020 }; // minutes after 03:00
const B_END = { morning: 540, noon: 780, evening: 1020, night: 1440 };

export function endDate(s) {
  if (s.durKind === 'ongoing' || s.ongoing) return '';
  if (s.durKind === 'days' && +s.days > 0) return addDays(s.start, +s.days - 1);
  return s.end || '';
}
/** The helper wrote a last day and it has passed. The app decides nothing further; it only stops showing the medicine as a current one. */
export const courseOver = (m, day = careDay()) => { const e = endDate(m.schedule || {}); return !!e && e < day; };
/** What this patient takes now (or starts later): confirmed, not stopped, last day not passed. Used by every card, list and print. */
export const currentMeds = async (pid) => (await medsOf(pid)).filter((m) => !courseOver(m));
export function versionOn(m, date) {
  if (m.status === 'draft') return null;
  if (m.stopDate && date >= m.stopDate) return null;
  if (!m.validFrom || date >= m.validFrom) return m;
  const h = m.history.find((x) => date >= x.validFrom && date <= x.validTo);
  return h ? { ...m, ...h.snapshot } : null;
}
export function scheduledOn(v, date) {
  const s = v.schedule;
  if (!s?.start || date < s.start) return false;
  const end = endDate(s);
  if (end && date > end) return false;
  if (s.mode === 'asneeded') return true;
  if (s.freq === 'weekdays') return (s.weekdays || []).includes(weekday(date));
  return true;
}
export function slotList(v) {
  const s = v.schedule;
  if (s.mode === 'asneeded') return [{ slot: 'asneeded', dose: v.isDemo ? { ...s.asneeded, when: stored(s.asneeded.when) } : s.asneeded, time: '' }];
  return SLOT_KEYS.filter((k) => s.slots[k]?.on).map((k) => ({ slot: k, dose: s.slots[k], time: s.slots[k].time || '' }));
}
/** Display window in minutes after 03:00. Used only to decide which item is "now". */
export function windowOf(slot, time) {
  if (slot === 'asneeded') return [0, 1440];
  const start = isTime(time) ? careMinutes(time) : B_START[slot];
  let end = B_END[slot];
  if (start >= end) end = Math.min(1440, start + 240);
  return [start, end];
}

function makeItem(m, v, s, date, recs, extra = false) {
  const [start, end] = windowOf(s.slot, s.time);
  const live = recs.filter((r) => !r.undone).sort((a, b) => a.at - b.at);
  const taken = live.filter((r) => r.status === 'taken');
  const last = live[live.length - 1] || null;
  const status = taken.length ? 'taken' : s.slot === 'asneeded' ? 'pending' : last ? last.status : 'pending';
  return { key: `${m.id}|${s.slot}`, med: m, v, slot: s.slot, dose: s.dose, time: s.time, date, start, end, records: live, taken, last, status, extra };
}

/** Everything planned (and recorded) for one patient on one care day, morning → night. */
export async function dayPlan(pid, date = careDay(), meds = null) {
  meds = meds || (await medsOf(pid, { all: true }));
  const recs = await db.byIndex('doses', 'patientDate', [pid, date]);
  const items = [];
  for (const m of meds) {
    const v = versionOn(m, date);
    if (!v || !scheduledOn(v, date)) continue;
    for (const s of slotList(v)) items.push(makeItem(m, v, s, date, recs.filter((r) => r.medicineId === m.id && r.slot === s.slot)));
  }
  for (const r of recs) {
    if (r.undone || items.some((i) => i.med.id === r.medicineId && i.slot === r.slot)) continue;
    const m = meds.find((x) => x.id === r.medicineId);
    if (m) items.push(makeItem(m, m, { slot: r.slot, dose: { amount: r.amount, unit: r.unit, text: r.text }, time: '' }, date, recs.filter((x) => x.medicineId === m.id && x.slot === r.slot), true));
  }
  items.sort((a, b) => ORDER[a.slot] - ORDER[b.slot] || a.start - b.start || a.med.createdAt - b.med.createdAt);
  return items;
}

/** Marks each item: now | later | late (window passed, nothing recorded) | done | asneeded. */
export function classify(items, now = new Date()) {
  const cd = careDay(now);
  const nowMin = careMinutes(hm(now));
  for (const i of items) {
    if (i.slot === 'asneeded') i.when = 'asneeded';
    else if (i.status !== 'pending') i.when = 'done';
    else if (i.date < cd) i.when = 'late';
    else if (i.date > cd || nowMin < i.start) i.when = 'later';
    else if (nowMin < i.end) i.when = 'now';
    else i.when = 'late';
  }
  return items;
}
export function focusOf(items) {
  const now = items.filter((i) => i.when === 'now');
  const later = items.filter((i) => i.when === 'later').sort((a, b) => a.start - b.start);
  const late = items.filter((i) => i.when === 'late');
  return { now, next: later[0] || null, later, late };
}

// ---------- dose records ----------
/** Stock left inside a running transaction, never below zero (a count cannot be negative). */
const balanceIn = async (t, medId) => Math.max(0, round2((await db.reqP(t.objectStore('stock').index('medicineId').getAll(medId))).reduce((a, e) => a + e.qty, 0)));
/** `opt.corrects`: an earlier "not taken" for this dose was a mistake, so this record takes its place. */
export async function recordDose(item, status, opt = {}) {
  const now = new Date();
  const d = item.dose || {};
  const rec = {
    id: uid(), patientId: item.med.patientId, medicineId: item.med.id, date: item.date, slot: item.slot, status,
    reason: opt.reason || '', reasonText: opt.reasonText || '', amount: d.amount ?? null, unit: d.unit || '', text: d.text || '',
    at: now.getTime(), atDate: opt.atDate || dateStr(now), atTime: opt.atTime || hm(now), tz: tzName(), by: opt.by || recorderName(),
    undone: false,
  };
  // Only packs with a written quantity are counted; a pack noted just for its expiry never changes the stock.
  const counted = (item.med.packages || []).filter((p) => p.qty > 0).pop()?.unit || '';
  const deduct = status === 'taken' && counted && counted === rec.unit && countableUnit(rec.unit) && rec.amount > 0;
  await db.tx(['doses', 'stock'], 'readwrite', async (t) => {
    if (item.slot !== 'asneeded') {
      const same = await db.reqP(t.objectStore('doses').index('patientDate').getAll([rec.patientId, rec.date]));
      const clash = same.some((r) => !r.undone && r.medicineId === rec.medicineId && r.slot === rec.slot && (r.status === 'taken' || status !== 'taken'));
      if (clash) throw new AppError('duplicate');
      if (opt.corrects) {
        for (const r of same) {
          if (r.undone || r.status !== 'missed' || r.medicineId !== rec.medicineId || r.slot !== rec.slot) continue;
          t.objectStore('doses').put({ ...r, undone: true, undoneAt: rec.at, undoneBy: rec.by, replacedBy: rec.id });
        }
      }
    }
    t.objectStore('doses').put(rec);
    if (deduct) {
      const cut = Math.min(rec.amount, await balanceIn(t, rec.medicineId));
      if (cut > 0) t.objectStore('stock').put({ id: uid(), medicineId: rec.medicineId, patientId: rec.patientId, type: 'dose', qty: -cut, unit: rec.unit, at: rec.at, doseId: rec.id, by: rec.by });
    }
  });
  return rec;
}
export async function undoDose(id) {
  await db.tx(['doses', 'stock'], 'readwrite', async (t) => {
    const r = await db.reqP(t.objectStore('doses').get(id));
    if (!r || r.undone) return;
    r.undone = true; r.undoneAt = Date.now(); r.undoneBy = recorderName();
    t.objectStore('doses').put(r);
    // Taking back a correction brings back the record it had replaced.
    for (const old of await db.reqP(t.objectStore('doses').index('patientDate').getAll([r.patientId, r.date]))) {
      if (old.replacedBy !== id) continue;
      const { replacedBy, undoneAt, undoneBy, ...rest } = old;
      t.objectStore('doses').put({ ...rest, undone: false });
    }
    const entries = await db.reqP(t.objectStore('stock').index('medicineId').getAll(r.medicineId));
    const e = entries.find((x) => x.doseId === id && x.type === 'dose');
    if (e && !entries.some((x) => x.doseId === id && x.type === 'undo')) {
      t.objectStore('stock').put({ id: uid(), medicineId: r.medicineId, patientId: r.patientId, type: 'undo', qty: -e.qty, unit: e.unit, at: Date.now(), doseId: id, by: r.undoneBy });
    }
  });
}
export const dosesOfMed = async (medId) => (await db.byIndex('doses', 'medicineId', medId)).sort((a, b) => b.at - a.at);

// ---------- stock ----------
export const LOW_DAYS = 5;
export const PKG_UNIT = { tablet: 'tablet', capsule: 'capsule', syrup: 'ml', drops: 'piece', inhaler: 'puff', ointment: 'piece', injection: 'piece' };
/** A pack can be recorded for its expiry or batch alone; only packs with a quantity take part in the stock count. */
export const stockTracked = (m) => (m.packages || []).some((p) => p.qty > 0);
export async function ledger(medId) { return (await db.byIndex('stock', 'medicineId', medId)).sort((a, b) => a.at - b.at); }
export function perDay(m, unit) {
  const s = m.schedule;
  if (!s || s.mode !== 'scheduled') return 0;
  const sum = SLOT_KEYS.reduce((acc, k) => acc + (s.slots[k]?.on && s.slots[k].unit === unit && s.slots[k].amount > 0 ? s.slots[k].amount : 0), 0);
  return s.freq === 'weekdays' ? round2((sum * (s.weekdays || []).length) / 7) : sum;
}
/** Amount still to be given up to the last written day, or null when no last day is written. */
async function neededToEnd(m, unit) {
  const end = endDate(m.schedule), cd = careDay();
  if (m.schedule.mode !== 'scheduled' || !end) return null;
  const perDue = slotList(m).reduce((a, s) => a + (s.dose.unit === unit && s.dose.amount > 0 ? s.dose.amount : 0), 0);
  let due = 0;
  for (let d = cd, i = 0; d <= end; d = addDays(d, 1), i++) {
    if (i > 730) return Infinity;
    if (scheduledOn(m, d)) due++;
  }
  const given = (await db.byIndex('doses', 'patientDate', [m.patientId, cd]))
    .filter((r) => r.medicineId === m.id && !r.undone && r.status === 'taken' && r.slot !== 'asneeded' && r.unit === unit)
    .reduce((a, r) => a + (r.amount || 0), 0);
  return Math.max(0, round2(due * perDue - given));
}
export async function stockInfo(m) {
  if (!stockTracked(m)) return { tracked: false, ledger: [] };
  const L = await ledger(m.id);
  const remaining = Math.max(0, round2(L.reduce((s, e) => s + e.qty, 0)));
  const unit = m.packages.filter((p) => p.qty > 0).pop().unit;
  const pd = perDay(m, unit);
  const daysLeft = pd > 0 ? Math.max(0, Math.floor(remaining / pd)) : null;
  // A short course that is already covered to its last day is not "running low": no refill is needed.
  const need = pd > 0 ? await neededToEnd(m, unit) : null;
  const enough = need !== null && remaining >= need;
  const sum = (...types) => round2(L.reduce((s, e) => s + (types.includes(e.type) ? e.qty : 0), 0));
  return { tracked: true, added: sum('package'), used: -sum('dose', 'undo'), fixed: sum('adjust'), remaining, unit, perDay: pd, daysLeft, enough, end: endDate(m.schedule), low: daysLeft !== null && daysLeft <= LOW_DAYS && !enough, out: remaining <= 0 && !enough, ledger: L };
}
export async function addPackage(medId, { qty, unit, batch = '', expiry = '', gtin = '' }) {
  const by = recorderName();
  await db.tx(['medicines', 'stock'], 'readwrite', async (t) => {
    const m = await db.reqP(t.objectStore('medicines').get(medId));
    const pkg = { id: uid(), qty, unit, batch, expiry, gtin, addedAt: Date.now(), by };
    m.packages = [...(m.packages || []), pkg];
    if (gtin && !m.gtin) m.gtin = gtin;
    m.updatedAt = Date.now();
    t.objectStore('medicines').put(m);
    if (qty > 0) t.objectStore('stock').put({ id: uid(), medicineId: medId, patientId: m.patientId, type: 'package', qty, unit, at: Date.now(), packageId: pkg.id, by });
  });
}
export async function adjustStock(medId, qty, unit, note) {
  const m = await getMed(medId);
  await db.put('stock', { id: uid(), medicineId: medId, patientId: m.patientId, type: 'adjust', qty, unit, at: Date.now(), note, by: recorderName() });
}
export async function removePackage(medId, pkgId) {
  await db.tx(['medicines', 'stock'], 'readwrite', async (t) => {
    const m = await db.reqP(t.objectStore('medicines').get(medId));
    const pkg = m.packages.find((p) => p.id === pkgId);
    if (!pkg) return;
    m.packages = m.packages.filter((p) => p.id !== pkgId);
    t.objectStore('medicines').put(m);
    // Part of this pack may already be used or corrected, so take away only what is still counted.
    const cut = pkg.qty > 0 ? Math.min(pkg.qty, await balanceIn(t, medId)) : 0;
    if (cut > 0) t.objectStore('stock').put({ id: uid(), medicineId: medId, patientId: m.patientId, type: 'adjust', qty: -cut, unit: pkg.unit, at: Date.now(), note: 'ڈبی کا اندراج ہٹایا', by: recorderName() });
  });
}

// ---------- prescriptions, readings, symptoms ----------
export async function listOf(store, pid) { return (await db.byIndex(store, 'patientId', pid)).sort((a, b) => b.at - a.at || b.createdAt - a.createdAt); }
export async function addRecord(store, rec) {
  const now = new Date();
  const r = { id: uid(), at: now.getTime(), createdAt: now.getTime(), date: dateStr(now), time: hm(now), by: recorderName(), ...rec };
  await db.put(store, r);
  return r;
}
/** Saves a prescription and applies its decisions in one step: a stopped medicine can never stay on the card by accident. */
export async function savePrescription(rec, stopNote) {
  const now = new Date();
  const r = { id: uid(), at: now.getTime(), createdAt: now.getTime(), time: hm(now), by: recorderName(), ...rec };
  await db.tx(['prescriptions', 'medicines'], 'readwrite', async (t) => {
    const store = t.objectStore('medicines');
    for (const d of r.decisions) {
      if (d.decision === 'continue') continue;
      const m = await db.reqP(store.get(d.medId));
      if (!m || m.status !== 'active') continue;
      if (d.decision === 'stopped') applyStop(m, stopNote); else m.changeDue = r.createdAt;
      m.updatedAt = r.createdAt;
      store.put(m);
    }
    t.objectStore('prescriptions').put(r);
  });
  return r;
}
/** The helper chose "changed" by mistake: the instruction stays as it was. */
export async function keepInstruction(medId) {
  await db.tx(['prescriptions', 'medicines'], 'readwrite', async (t) => {
    const m = await db.reqP(t.objectStore('medicines').get(medId));
    if (!m?.changeDue) return;
    for (const r of await db.reqP(t.objectStore('prescriptions').index('patientId').getAll(m.patientId))) {
      const d = r.createdAt === m.changeDue && r.decisions?.find((x) => x.medId === medId && x.decision === 'changed');
      if (d) { d.decision = 'continue'; t.objectStore('prescriptions').put(r); }
    }
    m.changeDue = null;
    m.updatedAt = Date.now();
    t.objectStore('medicines').put(m);
  });
}
export const putRecord = (store, rec) => db.put(store, rec);
export const delRecord = (store, id) => db.del(store, id);

// ---------- history & counts ----------
export async function rangePlans(pid, from, to) {
  const meds = await medsOf(pid, { all: true });
  const days = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push({ date: d, items: classify(await dayPlan(pid, d, meds)) });
  return { meds, days };
}
/** Plain counts per medicine. No percentages or judgements. */
export function countsOf(days) {
  const per = new Map();
  for (const { items } of days) {
    for (const i of items) {
      if (i.slot === 'asneeded') {
        const c = per.get(i.med.id) || { med: i.med, planned: 0, taken: 0, notnow: 0, missed: 0, unrecorded: 0, pending: 0, asneeded: 0 };
        c.asneeded += i.taken.length;
        per.set(i.med.id, c);
        continue;
      }
      const c = per.get(i.med.id) || { med: i.med, planned: 0, taken: 0, notnow: 0, missed: 0, unrecorded: 0, pending: 0, asneeded: 0 };
      c.planned++; // also a recorded dose whose medicine was changed or stopped later that day
      if (i.status === 'taken') c.taken++;
      else if (i.status === 'notnow') c.notnow++;
      else if (i.status === 'missed') c.missed++;
      else if (i.when === 'late') c.unrecorded++;
      else c.pending++;
      per.set(i.med.id, c);
    }
  }
  return [...per.values()];
}

// ---------- drafts ----------
export const getDraft = async (key) => (await db.get('drafts', key))?.value ?? null;
export const saveDraft = (key, value) => db.put('drafts', { key, value, at: Date.now() });
export const clearDraft = (key) => db.del('drafts', key);

// ---------- team audio ----------
export const teamClips = () => db.getAll('teamAudio');
export async function saveTeamClip(clipId, blob) {
  await db.put('teamAudio', { clipId, data: await blob.arrayBuffer(), mime: blob.type, verified: false, recordedBy: recorderName(), at: Date.now() });
}
export async function setTeamClipVerified(clipId, verified) {
  const c = await db.get('teamAudio', clipId);
  if (!c) return;
  c.verified = verified; c.verifiedBy = verified ? recorderName() : ''; c.verifiedAt = verified ? Date.now() : 0;
  await db.put('teamAudio', c);
}
export const deleteTeamClip = (clipId) => db.del('teamAudio', clipId);

// ---------- storage ----------
export async function persistStorage() {
  try {
    if (!navigator.storage?.persist) return false;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch { return false; }
}
export async function storageInfo() {
  const out = { persisted: false, usage: null, quota: null };
  try { out.persisted = (await navigator.storage?.persisted?.()) || false; } catch { /* unsupported */ }
  try { const e = await navigator.storage?.estimate?.(); if (e) { out.usage = e.usage; out.quota = e.quota; } } catch { /* unsupported */ }
  return out;
}
export async function wipeAll(keepSettings = []) {
  await db.tx(db.STORES, 'readwrite', async (t) => {
    const keep = [];
    for (const k of keepSettings) { const v = await db.reqP(t.objectStore('settings').get(k)); if (v) keep.push(v); }
    for (const s of db.STORES) t.objectStore(s).clear();
    for (const v of keep) t.objectStore('settings').put(v);
  });
  forgetBlobUrls();
}
