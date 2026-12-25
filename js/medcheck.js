// What is still missing in a medicine. Used by the wizard, by the confirmation screen and by the data layer,
// so a half-written medicine can never reach a patient's card.
import { tr } from './i18n.js';
import { DOSE_UNITS, validAmount } from './util.js';
import { BANDS, ASNEEDED, isDate } from './time.js';

/** [field, message] for the first problem in one wizard step, or null. */
export function stepProblem(step, v) {
  const sch = v.schedule;
  if (step === '2') {
    if (!v.type) return ['type', tr('دوا کی قسم چنیں۔')];
    if (!v.name?.trim() && !v.photos?.box && !v.photos?.blister && !v.photos?.pill) return ['name', tr('دوا کی تصویر لیں یا نام لکھیں۔')];
  }
  if (step === '3') {
    if (!sch.mode) return ['mode', tr('چنیں کہ دوا روزانہ مقررہ وقت پر لینی ہے یا صرف ضرورت کے وقت۔')];
    const unit = DOSE_UNITS[v.type]?.[0];
    const check = (sl, key, label) => {
      if (unit === 'manual') return sl.text?.trim() ? null : [`txt-${key}`, tr`${label} کی ہدایت لکھیں۔`];
      return validAmount(sl.amount) ? null : [`amt-${key}`, tr`${label} کی مقدار لکھیں، جیسے 1 یا ½۔`];
    };
    if (sch.mode === 'scheduled') {
      const on = BANDS.filter((b) => sch.slots[b.key].on);
      if (!on.length) return ['on-morning', tr('کم از کم ایک وقت چنیں: صبح، دوپہر، شام یا رات۔')];
      for (const b of on) { const e = check(sch.slots[b.key], b.key, b.label); if (e) return e; }
    } else { const e = check(sch.asneeded, 'asneeded', ASNEEDED.label); if (e) return e; }
  }
  if (step === '4' && !v.food) return ['food', tr('چنیں: کھانے سے پہلے، کھانے کے بعد، یا کوئی خاص شرط نہیں۔')];
  if (step === '5') {
    if (!isDate(sch.start)) return ['start', tr('شروع کی تاریخ لکھیں۔')];
    if (!sch.durKind) return ['durKind', tr('چنیں کہ دوا کب تک لینی ہے۔')];
    if (sch.durKind === 'days' && !(+sch.days >= 1 && +sch.days <= 3650)) return ['days', tr('دنوں کی تعداد لکھیں۔')];
    if (sch.durKind === 'end' && (!isDate(sch.end) || sch.end < sch.start)) return ['end', tr('آخری تاریخ شروع کی تاریخ کے بعد ہونی چاہیے۔')];
    if (sch.mode === 'scheduled') {
      if (!sch.freq) return ['freq', tr('چنیں: روزانہ یا خاص دنوں میں۔')];
      if (sch.freq === 'weekdays' && !sch.weekdays.length) return ['wd', tr('کم از کم ایک دن چنیں۔')];
    }
  }
  return null;
}
/** First wizard step that is not finished: { step, message }, or null when the medicine is complete. */
export function firstGap(v) {
  for (const step of ['2', '3', '4', '5']) { const p = stepProblem(step, v); if (p) return { step, message: p[1] }; }
  return null;
}
