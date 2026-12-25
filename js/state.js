// Settings cache (backed by IndexedDB) and the login session.
import * as db from './db.js';
import { ACCOUNTS } from './accounts.js';

const cache = new Map();

export async function loadSettings() {
  cache.clear();
  for (const r of await db.getAll('settings')) cache.set(r.key, r.value);
}
export const setting = (key, fallback) => (cache.has(key) ? cache.get(key) : fallback);
export async function setSetting(key, value) {
  cache.set(key, value);
  await db.put('settings', { key, value });
}

// ---------- session (which mode opens on this phone; not security) ----------
export const getSession = () => setting('session', null);
export const setSession = (s) => setSetting('session', s);
export const clearSession = () => setSetting('session', null);
export const role = () => getSession()?.role || null;
export const isHelper = () => ['helper', 'admin'].includes(role());
export const canEdit = isHelper;
export const isAdmin = () => role() === 'admin';

/** Name written on every record ("who gave it"). Editable in Settings. */
export function recorderName() {
  const s = getSession();
  if (!s) return '';
  const custom = setting(`name:${s.email}`, '');
  if (custom) return custom;
  return ACCOUNTS.find((a) => a.email === s.email)?.name || s.email;
}

// ---------- patient mode lock ----------
export const patientMode = () => setting('patientMode', { active: false });

// ---------- current patient for "More" tools ----------
export const activePatientId = () => setting('activePatientId', null);
export const setActivePatient = (id) => setSetting('activePatientId', id);
