// Encrypted backup: PBKDF2-SHA-256 → AES-GCM-256, optional gzip, versioned JSON envelope.
// Export is verified by decrypting the result again; restore runs in one transaction and is counted afterwards.
import { t } from './i18n.js';
import * as db from './db.js';
import { AppError, bytesToB64, b64ToBytes } from './util.js';
import { forgetBlobUrls } from './model.js';
import { dateStr, hm } from './time.js';

export const BACKUP_FORMAT = 1;
const ITERATIONS = 310000;
/** Device-only settings: who is logged in here and whether patient mode is on. Never exported or overwritten. */
const DEVICE_KEYS = new Set(['session', 'patientMode']);
const BINARY = new Set(['blobs', 'teamAudio']);
const KEY_OF = { settings: 'key', drafts: 'key', teamAudio: 'clipId' };
/** Every part must be a list of records that carry their key. A file that fails this never touches the data already on the phone. */
function checkShape(data) {
  for (const s of db.STORES) {
    const rows = data[s] ?? [], key = KEY_OF[s] || 'id';
    if (!Array.isArray(rows) || rows.some((r) => typeof r?.[key] !== 'string' || !r[key] || (BINARY.has(s) && typeof r.data !== 'string'))) throw new AppError('badfile');
  }
}

async function gzip(bytes) {
  if (!('CompressionStream' in window)) return null;
  try { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()); } catch { return null; }
}
async function gunzip(bytes) {
  if (!('DecompressionStream' in window)) throw new AppError('newer');
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
async function deriveKey(password, salt, iterations) {
  if (!globalThis.crypto?.subtle) throw new AppError('nocrypto');
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

async function collectAll() {
  const data = {};
  for (const s of db.STORES) {
    let rows = await db.getAll(s);
    if (s === 'settings') rows = rows.filter((r) => !DEVICE_KEYS.has(r.key));
    if (BINARY.has(s)) rows = rows.map((r) => ({ ...r, data: bytesToB64(new Uint8Array(r.data)) }));
    data[s] = rows;
  }
  return data;
}
export const countsOf = (data) => Object.fromEntries(db.STORES.map((s) => [s, (data[s] || []).length]));

/** Returns { blob, filename, counts }. Throws AppError on failure. */
export async function exportBackup(password) {
  if (!password || password.length < 6) throw new AppError('short');
  const data = await collectAll();
  const plain = new TextEncoder().encode(JSON.stringify({ format: BACKUP_FORMAT, dbVersion: db.DB_VERSION, data }));
  const z = await gzip(plain);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt, ITERATIONS);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, z || plain));
  const now = new Date();
  const env = {
    app: 'dawai-card', kind: 'backup', format: BACKUP_FORMAT, dbVersion: db.DB_VERSION,
    createdAt: now.getTime(), createdLocal: `${dateStr(now)} ${hm(now)}`,
    kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: ITERATIONS, salt: bytesToB64(salt) },
    cipher: { name: 'AES-GCM', iv: bytesToB64(iv) },
    compression: z ? 'gzip' : 'none',
    counts: countsOf(data),
    data: bytesToB64(ct),
  };
  const text = JSON.stringify(env);
  // Verify: the file we are about to hand over must open with this password and contain everything.
  const check = await readBackup(text, password);
  if (JSON.stringify(countsOf(check.data)) !== JSON.stringify(env.counts)) throw new AppError('verify');
  return { blob: new Blob([text], { type: 'application/json' }), filename: `dawai-card-backup-${dateStr(now)}.json`, counts: env.counts };
}

/** Decrypts and validates a backup file's text. Returns { env, data }. */
export async function readBackup(text, password) {
  let env;
  try { env = JSON.parse(text); } catch { throw new AppError('badfile'); }
  if (env?.app !== 'dawai-card' || env.kind !== 'backup' || typeof env.data !== 'string' || !env.kdf?.salt || !env.cipher?.iv) throw new AppError('badfile');
  if (env.format > BACKUP_FORMAT || env.dbVersion > db.DB_VERSION) throw new AppError('newer');
  const iterations = Math.min(Math.max(+env.kdf.iterations || ITERATIONS, 100000), 2000000);
  let salt, iv, sealed;
  try { salt = b64ToBytes(env.kdf.salt); iv = b64ToBytes(env.cipher.iv); sealed = b64ToBytes(env.data); } catch { throw new AppError('badfile'); }
  const key = await deriveKey(password, salt, iterations);
  let plain;
  try { plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, sealed)); } catch { throw new AppError('badpass'); }
  if (env.compression === 'gzip') plain = await gunzip(plain);
  let inner;
  try { inner = JSON.parse(new TextDecoder().decode(plain)); } catch { throw new AppError('badfile'); }
  if (!inner?.data || typeof inner.data !== 'object') throw new AppError('badfile');
  checkShape(inner.data);
  // Older formats would be migrated here (format 1 is the first).
  return { env, data: inner.data };
}

/** Replaces all data (except this device's login and patient-mode lock) in one transaction, then counts. */
export async function restoreBackup(data) {
  const expected = countsOf(data);
  expected.settings = (data.settings || []).filter((r) => !DEVICE_KEYS.has(r.key)).length;
  await db.tx(db.STORES, 'readwrite', async (t) => {
    for (const s of db.STORES) {
      const store = t.objectStore(s);
      if (s === 'settings') {
        const keys = await db.reqP(store.getAllKeys());
        for (const k of keys) if (!DEVICE_KEYS.has(k)) store.delete(k);
      } else store.clear();
      for (const r of data[s] || []) {
        if (s === 'settings' && DEVICE_KEYS.has(r.key)) continue;
        store.put(BINARY.has(s) ? { ...r, data: b64ToBytes(r.data).buffer } : r);
      }
    }
  });
  forgetBlobUrls();
  const actual = {};
  for (const s of db.STORES) actual[s] = await db.count(s);
  const device = (await db.getAll('settings')).filter((r) => DEVICE_KEYS.has(r.key)).length;
  actual.settings -= device;
  const ok = db.STORES.every((s) => actual[s] === expected[s]);
  return { ok, expected, actual };
}

export const STORE_LABELS = {
  get settings() { return t('common.settings'); }, get patients() { return t('backup.patients'); }, get medicines() { return t('backup.medicines'); }, get doses() { return t('backup.doseRecords'); }, get stock() { return t('backup.stockRecords'); },
  get prescriptions() { return t('common.prescriptions'); }, get readings() { return t('backup.bloodPressureSugar'); }, get symptoms() { return t('backup.healthNotes'); }, get blobs() { return t('backup.photosVoices'); }, get drafts() { return t('backup.unfinishedWork'); }, get teamAudio() { return t('common.teamVoices'); },
};
