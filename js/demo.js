// Sample ("DEMO") card with obviously fictional medicines, for trying the app. Never real medical advice.
import { blankPatient, blankMedicine, savePatient, saveMed, listPatients, addPackage } from './model.js';
import { careDay, addDays } from './time.js';

export const DEMO_NOTE = 'یہ صرف نمونہ ہے۔ نام اور مقدار فرضی ہیں، کسی اصلی دوا کی ہدایت نہیں۔';

/** Static description used for the home-page preview (not saved). */
export function demoMeds(patientId = 'demo') {
  const day = careDay();
  const mk = (name, type, photo, set, food) => {
    const m = blankMedicine(patientId);
    Object.assign(m, { name, type, food, status: 'active', isDemo: true, validFrom: day, label: null, confirmedAt: Date.now() });
    m.photos.box = photo;
    m.schedule.start = day;
    m.schedule.durKind = 'ongoing';
    set(m.schedule);
    return m;
  };
  return [
    mk('DEMO-A نمونہ گولی', 'tablet', 'static:assets/img/demo-box-a.svg', (s) => {
      s.mode = 'scheduled'; s.freq = 'daily';
      Object.assign(s.slots.morning, { on: true, amount: 1, unit: 'tablet' });
      Object.assign(s.slots.night, { on: true, amount: 1, unit: 'tablet' });
    }, 'after'),
    mk('DEMO-B نمونہ کیپسول', 'capsule', 'static:assets/img/demo-box-b.svg', (s) => {
      s.mode = 'scheduled'; s.freq = 'daily';
      Object.assign(s.slots.noon, { on: true, amount: 1, unit: 'capsule' });
    }, 'before'),
    mk('DEMO-C نمونہ شربت', 'syrup', 'static:assets/img/demo-bottle-c.svg', (s) => {
      s.mode = 'scheduled'; s.freq = 'daily';
      Object.assign(s.slots.evening, { on: true, amount: 5, unit: 'ml' });
    }, 'none'),
    mk('DEMO-D نمونہ گولی', 'tablet', 'static:assets/img/demo-strip-d.svg', (s) => {
      s.mode = 'asneeded';
      Object.assign(s.asneeded, { amount: 0.5, unit: 'tablet', when: 'نمونہ: جب ضرورت ہو' });
    }, 'after'),
  ];
}

export async function createDemo() {
  const existing = (await listPatients()).find((p) => p.isDemo);
  if (existing) return existing;
  const p = blankPatient('نمونہ مریض (DEMO)');
  p.isDemo = true;
  p.emergency.notes = DEMO_NOTE;
  await savePatient(p);
  const meds = demoMeds(p.id);
  for (const m of meds) {
    m.label = { kind: 'new', at: careDay() };
    await saveMed(m);
  }
  const ym = (n) => addDays(careDay(), n).slice(0, 7);
  await addPackage(meds[0].id, { qty: 30, unit: 'tablet', expiry: ym(400), batch: 'DEMO-01' });
  await addPackage(meds[1].id, { qty: 6, unit: 'capsule', expiry: ym(15), batch: 'DEMO-02' });
  await addPackage(meds[2].id, { qty: 120, unit: 'ml', expiry: ym(-40), batch: 'DEMO-03' });
  return p;
}
