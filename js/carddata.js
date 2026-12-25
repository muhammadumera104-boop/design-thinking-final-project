// Turns confirmed medicines into card groups (morning → night → as needed). Shared by screen, print and images.
import { t, iso } from './i18n.js';
import { BANDS, ASNEEDED, careDay, fmtDate, WEEKDAYS, WEEKDAYS_SHORT, fmtClock, bandTime } from './time.js';
import { slotList, windowOf, labelOf, endDate, medName, courseOver } from './model.js';
import { doseText, FOOD, TYPE } from './util.js';

/** over: also show medicines whose last day has passed (only for checking what was typed). */
export function cardGroups(meds, { day = careDay(), over = false } = {}) {
  const groups = [...BANDS, ASNEEDED].map((band) => ({ band, rows: [] }));
  for (const m of meds) {
    if (m.status !== 'active' || (!over && courseOver(m, day))) continue;
    for (const s of slotList(m)) {
      const g = groups.find((x) => x.band.key === s.slot);
      g.rows.push({ med: m, slot: s.slot, dose: s.dose, time: s.time, label: labelOf(m, day) });
    }
  }
  for (const g of groups) g.rows.sort((a, b) => windowOf(a.slot, a.time)[0] - windowOf(b.slot, b.time)[0] || a.med.createdAt - b.med.createdAt);
  return groups.filter((g) => g.rows.length);
}

/** "صرف: پیر، بدھ" for medicines that are not taken every day. Must appear wherever a dose is shown. */
export function daysNote(m, short = false) {
  const s = m.schedule;
  return s?.mode === 'scheduled' && s.freq === 'weekdays' && s.weekdays?.length ? t('share.only') + ' ' + [...s.weekdays].sort().map((d) => (short ? WEEKDAYS_SHORT : WEEKDAYS)[d]).join(t('common.comma') + ' ') : '';
}
/** Short schedule notes: which days, until when, starts later. */
export function scheduleNote(m, day = careDay(), short = false) {
  const s = m.schedule || {};
  const out = [];
  if (daysNote(m)) out.push(daysNote(m, short));
  if (s.start && s.start > day) out.push(t('common.starts', { date: fmtDate(s.start) }));
  const end = endDate(s);
  if (end) out.push(end < day ? t('share.courseFinishedLastDay', { date: fmtDate(end) }) : t('common.lastDay', { date: fmtDate(end) }));
  else if (s.durKind === 'ongoing' || s.ongoing) out.push(t('share.ongoingUntilDoctorSays'));
  return out.join(' · ');
}

export function rowLine(row) {
  const parts = [doseText(row.dose)];
  if (row.time) parts.push(fmtClock(row.time));
  return parts.filter(Boolean).join(' · ');
}

const slotTexts = (m) => slotList(m).map((s) => `${s.slot === 'asneeded' ? ASNEEDED.label + (s.dose.when ? ` (${iso(s.dose.when)})` : '') : bandTime(BANDS.find((b) => b.key === s.slot).label, s.time)}: ${doseText(s.dose)}`).join(t('common.comma') + ' ');
/** One line for lists: "صبح 8:00: 1 گولی، رات: ½ گولی · صرف: پیر، بدھ". */
export const doseSummary = (m) => [slotTexts(m), daysNote(m)].filter(Boolean).join(' · ');

/** Plain-text list used by WhatsApp text, summary and QR. */
export function medsText(meds, { withNames = true } = {}) {
  const lines = [];
  meds.filter((m) => m.status === 'active' && !courseOver(m)).forEach((m, i) => {
    const name = withNames ? iso(medName(m)) : `${TYPE[m.type]?.label || t('common.medicine')} ${i + 1}`;
    lines.push(`${i + 1}) ${name} — ${TYPE[m.type]?.label || ''}\n   ${slotTexts(m)}\n   ${FOOD[m.food]?.label || ''}${scheduleNote(m) ? ' · ' + scheduleNote(m) : ''}`);
  });
  return lines.join('\n');
}
