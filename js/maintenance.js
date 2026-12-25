// Housekeeping: removes photos/recordings that no record points to (e.g. an abandoned wizard).
import * as db from './db.js';
import { medBlobIds, forgetBlobUrls } from './model.js';

export async function gcBlobs({ minAgeMs = 3600 * 1000 } = {}) {
  const [patients, meds, rx, drafts, blobs] = await Promise.all(['patients', 'medicines', 'prescriptions', 'drafts', 'blobs'].map((s) => db.getAll(s)));
  const used = new Set();
  for (const p of patients) if (p.photoId) used.add(p.photoId);
  for (const m of meds) medBlobIds(m).forEach((id) => used.add(id));
  for (const r of rx) if (r.photoId) used.add(r.photoId);
  // Drafts may hold ids anywhere inside: scan their JSON for known blob ids.
  const draftText = JSON.stringify(drafts.map((d) => d.value));
  const now = Date.now();
  const orphans = blobs.filter((b) => !used.has(b.id) && !draftText.includes(b.id) && now - (b.createdAt || 0) > minAgeMs);
  if (!orphans.length) return 0;
  await db.tx(['blobs'], 'readwrite', (t) => { for (const b of orphans) t.objectStore('blobs').delete(b.id); });
  forgetBlobUrls();
  return orphans.length;
}
