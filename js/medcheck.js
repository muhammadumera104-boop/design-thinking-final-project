// What is still missing in a medicine. Used by the wizard, by the confirmation screen and by the data layer,
// so a half-written medicine can never reach a patient's card.
import { t } from './i18n.js';
import { DOSE_UNITS, validAmount } from './util.js';
import { BANDS, ASNEEDED, isDate } from './time.js';

/** [field, message] for the first problem in one wizard step, or null. */
export function stepProblem(step, v) {
  const sch = v.schedule;
  if (step === '2') {
    if (!v.type) return ['type', t('check.chooseTypeMedicine')];
    if (!v.name?.trim() && !v.photos?.box && !v.photos?.blister && !v.photos?.pill) return ['name', t('check.takePhotoMedicineWriteName')];
  }
  if (step === '3') {
    if (!sch.mode) return ['mode', t('check.chooseWhetherMedicineTakenEvery')];
    const unit = DOSE_UNITS[v.type]?.[0];
    const check = (sl, key, label) => {
      if (unit === 'manual') return sl.text?.trim() ? null : [`txt-${key}`, t('check.writeInstruction', { x: label })];
      return validAmount(sl.amount) ? null : [`amt-${key}`, t('check.writeAmountSuch1', { x: label })];
    };
    if (sch.mode === 'scheduled') {
      const on = BANDS.filter((b) => sch.slots[b.key].on);
      if (!on.length) return ['on-morning', t('check.chooseLeastOneTimeMorning')];
      for (const b of on) { const e = check(sch.slots[b.key], b.key, b.label); if (e) return e; }
    } else { const e = check(sch.asneeded, 'asneeded', ASNEEDED.label); if (e) return e; }
  }
  if (step === '4' && !v.food) return ['food', t('check.chooseBeforeFoodAfterFood')];
  if (step === '5') {
    if (!isDate(sch.start)) return ['start', t('check.writeStartDate')];
    if (!sch.durKind) return ['durKind', t('check.chooseHowLongMedicineTaken')];
    if (sch.durKind === 'days' && !(+sch.days >= 1 && +sch.days <= 3650)) return ['days', t('check.writeNumberDays')];
    if (sch.durKind === 'end' && (!isDate(sch.end) || sch.end < sch.start)) return ['end', t('check.lastDateMustAfterStart')];
    if (sch.mode === 'scheduled') {
      if (!sch.freq) return ['freq', t('check.chooseEveryDayCertainDays')];
      if (sch.freq === 'weekdays' && !sch.weekdays.length) return ['wd', t('check.chooseLeastOneDay')];
    }
  }
  return null;
}
/** First wizard step that is not finished: { step, message }, or null when the medicine is complete. */
export function firstGap(v) {
  for (const step of ['2', '3', '4', '5']) { const p = stepProblem(step, v); if (p) return { step, message: p[1] }; }
  return null;
}
