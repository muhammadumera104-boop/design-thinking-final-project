// Minimal ZIP writer (stored, not compressed): lets the team's recordings leave the phone as one file, without a library.
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
  return c;
});
function crc32(bytes) {
  let c = 0xffffffff;
  for (const b of bytes) c = TABLE[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
/** Little-endian fields: [value, size in bytes] … */
function fields(list) {
  const out = new Uint8Array(list.reduce((n, [, s]) => n + s, 0));
  let i = 0;
  for (const [v, s] of list) for (let k = 0; k < s; k++) out[i++] = (v >>> (8 * k)) & 255;
  return out;
}

/** files: [{ name, data: Uint8Array }] → Blob */
export function zipFiles(files, when = new Date()) {
  const time = (when.getHours() << 11) | (when.getMinutes() << 5) | (when.getSeconds() >> 1);
  const date = ((when.getFullYear() - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate();
  const body = [], dir = [];
  let offset = 0;
  for (const f of files) {
    const name = new TextEncoder().encode(f.name);
    const size = f.data.length;
    // version, flags (UTF-8 names), method (stored), time, date, checksum, packed size, size, name length, extra length
    const common = [[20, 2], [0x0800, 2], [0, 2], [time, 2], [date, 2], [crc32(f.data), 4], [size, 4], [size, 4], [name.length, 2], [0, 2]];
    const head = fields([[0x04034b50, 4], ...common]);
    body.push(head, name, f.data);
    dir.push(fields([[0x02014b50, 4], [20, 2], ...common, [0, 2], [0, 2], [0, 2], [0, 4], [offset, 4]]), name);
    offset += head.length + name.length + size;
  }
  const dirSize = dir.reduce((n, d) => n + d.length, 0);
  const end = fields([[0x06054b50, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2], [dirSize, 4], [offset, 4], [0, 2]]);
  return new Blob([...body, ...dir, end], { type: 'application/zip' });
}
