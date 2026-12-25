// In-app reminders (only while the app is open or was opened recently) and calendar (.ics) export.
import { t, iso, DIR, LANG_TAG } from './i18n.js';
import { listPatients, medsOf, dayPlan, classify, slotList, scheduledOn, endDate, medName } from './model.js';
import { setting } from './state.js';
import { BAND, dateTimeOf, dateStr, diffDays, careDay, addDays, isTime } from './time.js';
import { doseText } from './util.js';

let timers = [];
export async function startReminders() {
  timers.forEach(clearTimeout);
  timers = [];
  if (!setting('inAppReminders', false)) return;
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const now = new Date();
  const days = [careDay(), addDays(careDay(), 1)];
  for (const p of await listPatients()) {
    const meds = await medsOf(p.id, { all: true });
    for (const day of days) {
      for (const i of classify(await dayPlan(p.id, day, meds), now)) {
        if (i.status !== 'pending' || !isTime(i.time)) continue;
        const ms = dateTimeOf(i.date, i.time).getTime() - now.getTime();
        if (ms > 0 && ms < 26 * 3600 * 1000) timers.push(setTimeout(() => notify(p, i), ms));
      }
    }
  }
  // Re-plan shortly after the next 03:00 day start.
  const next = dateTimeOf(addDays(careDay(), 1), '03:01').getTime() - now.getTime();
  timers.push(setTimeout(startReminders, Math.max(60000, next)));
}

async function notify(p, i) {
  // The dose may have been recorded, changed or stopped after this timer was set.
  // A reminder for a dose that was already given could lead to a second dose, so look again first.
  const fresh = (await dayPlan(p.id, i.date)).find((x) => x.key === i.key);
  if (!setting('inAppReminders', false) || !fresh || fresh.status !== 'pending' || fresh.time !== i.time) return;
  const withName = setting('reminderNames', false);
  const title = t('reminder.medicineTime', { x: BAND[i.slot].label });
  const body = withName ? `${iso(medName(i.med))} — ${doseText(i.dose)}` : t('reminder.openDawaiCardSee');
  const opts = { body, tag: `${i.key}|${i.date}`, icon: 'icons/icon-192.png', badge: 'icons/badge-96.png', lang: LANG_TAG, dir: DIR, data: { url: `#/today/${p.id}` } };
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) await reg.showNotification(title, opts);
    else new Notification(title, opts);
  } catch { /* notifications blocked */ }
}

// ---------- calendar export ----------
const DAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
const enc = new TextEncoder();
/** RFC 5545: a line may hold 75 bytes; longer ones continue after a line break and one space. Urdu letters take 2 bytes each. */
const fold = (line) => {
  const out = [];
  let cur = '', size = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (size + n > 73) { out.push(cur); cur = ' '; size = 1; }
    cur += ch; size += n;
  }
  out.push(cur);
  return out.join('\r\n');
};
const stamp = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

/** First day, from today on, when the medicine is really due. A calendar always rings on the start date, so it must be a due day. */
function firstDueDay(m) {
  let d = m.schedule.start > careDay() ? m.schedule.start : careDay();
  for (let i = 0; i < 8; i++, d = addDays(d, 1)) if (scheduledOn(m, d)) return d;
  return '';
}

/** Builds a calendar file for medicines that have an exact time. Returns { text, count }. */
export function buildICS(patient, meds, { withMedName = false, withPatientName = false } = {}) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Dawai Card//UR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  let count = 0;
  const now = stamp(new Date());
  for (const m of meds) {
    if (m.status !== 'active' || m.schedule.mode !== 'scheduled') continue;
    const first = firstDueDay(m);
    if (!first) continue;
    for (const s of slotList(m)) {
      if (!isTime(s.time)) continue;
      const dt = dateTimeOf(first, s.time);
      // Times after midnight (before 03:00) belong to the previous care day, so weekdays and the last day move by one.
      const shift = diffDays(first, dateStr(dt));
      const pad = (n) => String(n).padStart(2, '0');
      const local = `${dt.getFullYear()}${pad(dt.getMonth() + 1)}${pad(dt.getDate())}T${pad(dt.getHours())}${pad(dt.getMinutes())}00`;
      let rrule = 'RRULE:FREQ=DAILY';
      if (m.schedule.freq === 'weekdays' && m.schedule.weekdays?.length) rrule = `RRULE:FREQ=WEEKLY;BYDAY=${m.schedule.weekdays.map((d) => DAY[(d + shift) % 7]).join(',')}`;
      const end = endDate(m.schedule);
      if (end) rrule += `;UNTIL=${addDays(end, shift).replace(/-/g, '')}T235959`;
      const summary = [t('common.medicineTimes'), BAND[s.slot].label, withMedName ? iso(medName(m)) : '', withPatientName ? iso(patient.name) : ''].filter(Boolean).join(' — ');
      const desc = withMedName ? `${iso(medName(m))}: ${doseText(s.dose)}` : t('reminder.openDawaiCardSee');
      lines.push('BEGIN:VEVENT', `UID:${m.id}-${s.slot}@dawai-card`, `DTSTAMP:${now}`, `DTSTART:${local}`, 'DURATION:PT15M', rrule,
        fold(`SUMMARY:${esc(summary)}`), fold(`DESCRIPTION:${esc(desc)}`),
        'BEGIN:VALARM', 'ACTION:DISPLAY', fold(`DESCRIPTION:${esc(summary)}`), 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT');
      count++;
    }
  }
  lines.push('END:VCALENDAR');
  return { text: lines.join('\r\n') + '\r\n', count };
}
