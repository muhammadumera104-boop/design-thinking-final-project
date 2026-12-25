// Draws the Dawai Card logo into PNG icons with no dependencies.
// Run: node tools/make-icons.mjs
// The same shapes are used in icons/favicon.svg and in js/icons.js (logo).
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'icons');
mkdirSync(out, { recursive: true });

const hex = (h, a = 1) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), a];

// Shapes in a 0..1 square. Morning sits on the right because the app reads right to left.
function shapes({ maskable }) {
  const s = [];
  if (maskable) s.push({ t: 'rect', x0: 0, y0: 0, x1: 1, y1: 1, r: 0, c: hex('#0B6B4F') });
  else s.push({ t: 'rect', x0: 0, y0: 0, x1: 1, y1: 1, r: 0.22, c: hex('#0B6B4F') });
  const k = maskable ? 0.78 : 1; // keep the art inside the maskable safe zone
  const T = (v) => 0.5 + (v - 0.5) * k;
  s.push({ t: 'rect', x0: T(0.16), y0: T(0.22), x1: T(0.84), y1: T(0.78), r: 0.085 * k, c: hex('#FFFFFF') });
  const dots = [['#FFC93C', 0.705], ['#FF8C2B', 0.565], ['#B02E74', 0.425], ['#1D2B64', 0.285]];
  for (const [c, x] of dots) s.push({ t: 'circle', cx: T(x), cy: T(0.37), r: 0.058 * k, c: hex(c) });
  s.push({ t: 'cap', ax: T(0.47), ay: T(0.535), bx: T(0.705), by: T(0.535), r: 0.024 * k, c: hex('#14231C') });
  s.push({ t: 'cap', ax: T(0.55), ay: T(0.64), bx: T(0.705), by: T(0.64), r: 0.024 * k, c: hex('#8DA79A') });
  s.push({ t: 'circle', cx: T(0.325), cy: T(0.6), r: 0.085 * k, c: hex('#0B6B4F') });
  s.push({ t: 'cap', ax: T(0.285), ay: T(0.6), bx: T(0.315), by: T(0.632), r: 0.016 * k, c: hex('#FFFFFF') });
  s.push({ t: 'cap', ax: T(0.315), ay: T(0.632), bx: T(0.37), by: T(0.568), r: 0.016 * k, c: hex('#FFFFFF') });
  return s;
}

function inside(sh, x, y) {
  switch (sh.t) {
    case 'rect': {
      if (x < sh.x0 || x > sh.x1 || y < sh.y0 || y > sh.y1) return false;
      const r = sh.r;
      if (!r) return true;
      const cx = Math.min(Math.max(x, sh.x0 + r), sh.x1 - r);
      const cy = Math.min(Math.max(y, sh.y0 + r), sh.y1 - r);
      return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
    }
    case 'circle':
      return (x - sh.cx) ** 2 + (y - sh.cy) ** 2 <= sh.r * sh.r;
    case 'cap': {
      const dx = sh.bx - sh.ax, dy = sh.by - sh.ay;
      const t = Math.max(0, Math.min(1, ((x - sh.ax) * dx + (y - sh.ay) * dy) / (dx * dx + dy * dy)));
      const px = sh.ax + t * dx, py = sh.ay + t * dy;
      return (x - px) ** 2 + (y - py) ** 2 <= sh.r * sh.r;
    }
  }
  return false;
}

function render(size, opts) {
  const list = shapes(opts);
  const buf = Buffer.alloc(size * size * 4);
  const N = 4; // 4x4 supersampling
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < N; sy++) for (let sx = 0; sx < N; sx++) {
        const x = (px + (sx + 0.5) / N) / size, y = (py + (sy + 0.5) / N) / size;
        let cr = 0, cg = 0, cb = 0, ca = 0;
        for (const sh of list) {
          if (!inside(sh, x, y)) continue;
          const [sr, sg, sb, sa] = sh.c;
          cr = sr * sa + cr * (1 - sa); cg = sg * sa + cg * (1 - sa); cb = sb * sa + cb * (1 - sa);
          ca = sa + ca * (1 - sa);
        }
        r += cr; g += cg; b += cb; a += ca;
      }
      const n = N * N, i = (py * size + px) * 4;
      const alpha = a / n;
      buf[i] = alpha ? Math.round(r / n / alpha) : 0;
      buf[i + 1] = alpha ? Math.round(g / n / alpha) : 0;
      buf[i + 2] = alpha ? Math.round(b / n / alpha) : 0;
      buf[i + 3] = Math.round(alpha * 255);
    }
  }
  return buf;
}

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(b) {
  let c = 0xffffffff;
  for (const x of b) c = CRC[(c ^ x) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]);
}

const jobs = [
  ['icon-192.png', 192, { maskable: false }],
  ['icon-512.png', 512, { maskable: false }],
  ['icon-maskable-512.png', 512, { maskable: true }],
  ['icon-maskable-192.png', 192, { maskable: true }],
  ['apple-touch-icon.png', 180, { maskable: true }],
  ['icon-32.png', 32, { maskable: false }],
  ['badge-96.png', 96, { maskable: false }],
];
for (const [name, size, opts] of jobs) {
  writeFileSync(join(out, name), png(size, render(size, opts)));
  console.log('wrote', name);
}
