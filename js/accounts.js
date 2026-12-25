// Demo accounts requested by the team. This login runs only in the browser:
// emails and salted SHA-256 hashes are public in this file, so it is NOT security.
// It only decides which part of the app opens on this phone.
import { t, stored } from './i18n.js';

export const ROLE_INFO = {
  helper: { get label() { return t('account.familyHelper'); }, get short() { return t('account.helper'); }, icon: 'family', home: '#/home', get note() { return t('account.makeCardsKeepMedicineRecord'); } },
  patient: { get label() { return t('common.patient'); }, get short() { return t('common.patient'); }, icon: 'user', home: '#/patient', get note() { return t('account.onlySeeHearTheirOwn'); } },
  doctor: { get label() { return t('common.doctor'); }, get short() { return t('common.doctor'); }, icon: 'stethoscope', home: '#/doctor', get note() { return t('account.seeReportNoChanges'); } },
  pharmacist: { get label() { return t('common.pharmacist'); }, get short() { return t('common.pharmacist'); }, icon: 'box', home: '#/pharmacist', get note() { return t('account.seeStockExpiryNoChanges'); } },
  admin: { get label() { return t('common.admin'); }, get short() { return t('common.admin'); }, icon: 'shield', home: '#/admin', get note() { return t('account.everythingTeamSettings'); } },
};
export const ROLE_ORDER = ['helper', 'patient', 'doctor', 'pharmacist', 'admin'];

export const ACCOUNTS = [
  { email: "muhammadumera104@gmail.com", role: "admin", name: "ایڈمن", hash: "4baf35153ef9ba92d60b813c6be902f5c38299377cc61d95ada0e09f9f2233c9" },
  { email: "helper1@gmail.com", role: "helper", name: "مددگار 1", hash: "9b82693cec4f5657be5e3a93cd9c90c68df5b28918f18c6e765d656395697770" },
  { email: "helper2@gmail.com", role: "helper", name: "مددگار 2", hash: "a67aca6dbcf3908d255f32f271b155bd8df24c25f66988f6d1aa5cff4d7fcc0e" },
  { email: "helper3@gmail.com", role: "helper", name: "مددگار 3", hash: "9e3e3f4e20ba875a452e4f9d854d38af24acb770a9fbf958610145175682b018" },
  { email: "helper4@gmail.com", role: "helper", name: "مددگار 4", hash: "df5278211f1da5e674aed1b42df4467007b9ce890223e7f7a20b95ae194cce21" },
  { email: "helper5@gmail.com", role: "helper", name: "مددگار 5", hash: "73a17cef7842ce395d3508970b30797661bee7f45f558853c693d8d47a01868d" },
  { email: "patient1@gmail.com", role: "patient", name: "مریض 1", hash: "e93a92223b567684aa069abc2e9e438f5cbe9199d642bdccb573e131b6041678" },
  { email: "patient2@gmail.com", role: "patient", name: "مریض 2", hash: "9b06321a65346a2fbb395c08b1348e6974696f031e455101f1ac32ca198b7adc" },
  { email: "patient3@gmail.com", role: "patient", name: "مریض 3", hash: "1622cadd6f8e694a3ab375dc3f84b69e59fb5cc2f5d81c1f725bc5a54e90a066" },
  { email: "patient4@gmail.com", role: "patient", name: "مریض 4", hash: "be7c8a2d488915bf7806030db4eacdd4945cdd5930a49f06fd59b31756ffa620" },
  { email: "patient5@gmail.com", role: "patient", name: "مریض 5", hash: "adbfe37d489742fbf089d6add57cc2cbdf53f9ab16a73c1db1a3ed98b38bf672" },
  { email: "doctor1@gmail.com", role: "doctor", name: "ڈاکٹر 1", hash: "207dbbae0edf93311b3892aef085ccc1106b506cf40808be9c7b0be67a6188e2" },
  { email: "doctor2@gmail.com", role: "doctor", name: "ڈاکٹر 2", hash: "29ab16a576f110850805b9f29fc081906a24a241aa766de716fece2ca93151d1" },
  { email: "doctor3@gmail.com", role: "doctor", name: "ڈاکٹر 3", hash: "c56391d5c9fb9cec14cc3047e234455e08f1ef34b3cf1885f96012f0358ff198" },
  { email: "doctor4@gmail.com", role: "doctor", name: "ڈاکٹر 4", hash: "2b11a59c511213b5fbe6da6cb17e089a5a6d69519fa97b84e885b2b6dc975a02" },
  { email: "doctor5@gmail.com", role: "doctor", name: "ڈاکٹر 5", hash: "90c1cabe203a82f4c8c5e6d9c754cffd5c0f732cf9f1ec740f31366343e78642" },
  { email: "pharmacist1@gmail.com", role: "pharmacist", name: "فارماسسٹ 1", hash: "ee705b6af6495b650405731ecb877600cf4b2202b2c249a9e464415288a2af3a" },
  { email: "pharmacist2@gmail.com", role: "pharmacist", name: "فارماسسٹ 2", hash: "3a7943927355a9f873aea0864190260457afb9ab8a5de1461ab9c90244d444df" },
  { email: "pharmacist3@gmail.com", role: "pharmacist", name: "فارماسسٹ 3", hash: "c84782dfeba5fadcdd66b0cc2a8e23cc0994a350f7a18fce400375e96fb9e075" },
  { email: "pharmacist4@gmail.com", role: "pharmacist", name: "فارماسسٹ 4", hash: "1f8def762fc617cf28ea41f8f32557ea035a581a172125a9b9fb828d26778357" },
  { email: "pharmacist5@gmail.com", role: "pharmacist", name: "فارماسسٹ 5", hash: "32907caba7ff219473874f12d9b7283263969ae672b41f28172e2e28aff3f006" },
];

/** An account's own name is saved in Urdu with every record and shown in the chosen language. A typed name is never changed. */
export const personName = (n) => (ACCOUNTS.some((a) => a.name === n) ? n.replace(/^(\D+?)( \d+)?$/, (_, who, no = '') => stored(who) + no) : n);

const SALT = 'dawai-card';

export async function verifyLogin(email, password) {
  const e = String(email || '').trim().toLowerCase();
  const acc = ACCOUNTS.find((a) => a.email === e);
  if (!acc) return null;
  const h = await sha256Hex(`${SALT}|${e}|${password}`);
  return h === acc.hash ? acc : null;
}

export async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text);
  if (globalThis.crypto?.subtle) {
    try {
      const d = await crypto.subtle.digest('SHA-256', bytes);
      return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
    } catch { /* fall back below (non-secure origin) */ }
  }
  return sha256Fallback(bytes);
}

// Compact SHA-256 for pages opened over plain http on a local network (crypto.subtle is missing there).
function sha256Fallback(msg) {
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
    0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
    0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
    0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
  const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const len = msg.length;
  const total = ((len + 9 + 63) >> 6) << 6;
  const buf = new Uint8Array(total);
  buf.set(msg);
  buf[len] = 0x80;
  const bits = len * 8;
  const dv = new DataView(buf.buffer);
  dv.setUint32(total - 4, bits >>> 0);
  dv.setUint32(total - 8, Math.floor(bits / 0x100000000));
  const W = new Uint32Array(64);
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));
  for (let off = 0; off < total; off += 64) {
    for (let i = 0; i < 16; i++) W[i] = dv.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
      const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    H[0] += a; H[1] += b; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h;
  }
  return [...H].map((x) => x.toString(16).padStart(8, '0')).join('');
}
