// IndexedDB wrapper with versioned migrations and clear error codes.
import { AppError } from './util.js';

const NAME = 'dawai-card';
export const DB_VERSION = 1;
export const STORES = ['settings', 'patients', 'medicines', 'doses', 'stock', 'prescriptions', 'readings', 'symptoms', 'blobs', 'drafts', 'teamAudio'];

let dbPromise = null;

/** Each case upgrades from that version; cases fall through so any old database reaches DB_VERSION. */
function upgrade(db, oldVersion) {
  switch (oldVersion) {
    case 0: {
      db.createObjectStore('settings', { keyPath: 'key' });
      db.createObjectStore('patients', { keyPath: 'id' });
      db.createObjectStore('medicines', { keyPath: 'id' }).createIndex('patientId', 'patientId');
      const doses = db.createObjectStore('doses', { keyPath: 'id' });
      doses.createIndex('patientId', 'patientId');
      doses.createIndex('medicineId', 'medicineId');
      doses.createIndex('patientDate', ['patientId', 'date']);
      const stock = db.createObjectStore('stock', { keyPath: 'id' });
      stock.createIndex('medicineId', 'medicineId');
      stock.createIndex('patientId', 'patientId');
      for (const s of ['prescriptions', 'readings', 'symptoms']) db.createObjectStore(s, { keyPath: 'id' }).createIndex('patientId', 'patientId');
      db.createObjectStore('blobs', { keyPath: 'id' });
      db.createObjectStore('drafts', { keyPath: 'key' });
      db.createObjectStore('teamAudio', { keyPath: 'clipId' });
    }
    // falls through
    // case 1: future migrations add stores/indexes here and keep existing data.
  }
}

export function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!('indexedDB' in globalThis)) { reject(new AppError('nodb')); return; }
    let req;
    try { req = indexedDB.open(NAME, DB_VERSION); } catch (e) { reject(new AppError('nodb', e.message)); return; }
    req.onupgradeneeded = (e) => upgrade(req.result, e.oldVersion);
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
        window.dispatchEvent(new CustomEvent('db-versionchange'));
      };
      resolve(db);
    };
    req.onerror = () => { dbPromise = null; reject(new AppError('nodb', req.error?.message)); };
    req.onblocked = () => window.dispatchEvent(new CustomEvent('db-blocked'));
  });
  return dbPromise;
}

function normalize(err) {
  if (!err) return new AppError('db');
  if (err instanceof AppError) return err;
  if (err.name === 'QuotaExceededError' || /quota/i.test(err.message || '')) return new AppError('quota', err.message);
  return new AppError('db', err.message || String(err));
}

export const reqP = (req) => new Promise((resolve, reject) => {
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});

/** Runs fn inside one transaction. fn may await IndexedDB requests (reqP) but nothing else. */
export async function tx(stores, mode, fn) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    let t;
    try { t = db.transaction(stores, mode); } catch (e) { reject(normalize(e)); return; }
    let result;
    let failed = false;
    t.oncomplete = () => { if (!failed) resolve(result); };
    t.onerror = (e) => { e.preventDefault?.(); };
    t.onabort = () => { if (!failed) { failed = true; reject(normalize(t.error || new DOMException('Aborted', 'AbortError'))); } };
    Promise.resolve()
      .then(() => fn(t))
      .then((r) => { result = r; })
      .catch((e) => {
        if (failed) return;
        failed = true;
        try { t.abort(); } catch { /* already finished */ }
        reject(normalize(e));
      });
  });
}

export const get = (store, key) => tx([store], 'readonly', (t) => reqP(t.objectStore(store).get(key)));
export const getAll = (store) => tx([store], 'readonly', (t) => reqP(t.objectStore(store).getAll()));
export const byIndex = (store, index, query) => tx([store], 'readonly', (t) => reqP(t.objectStore(store).index(index).getAll(query)));
export const put = (store, value) => tx([store], 'readwrite', (t) => reqP(t.objectStore(store).put(value)));
export const del = (store, key) => tx([store], 'readwrite', (t) => reqP(t.objectStore(store).delete(key)));
export const count = (store) => tx([store], 'readonly', (t) => reqP(t.objectStore(store).count()));
export const putMany = (store, values) => tx([store], 'readwrite', (t) => { const s = t.objectStore(store); for (const v of values) s.put(v); });
