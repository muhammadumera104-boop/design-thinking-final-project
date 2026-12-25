// Writes the offline file list and a content hash into sw.js. Run before every commit/deploy:
//   node tools/stamp-sw.mjs
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const INCLUDE = ['index.html', 'style.css', 'app.js', 'manifest.json', 'js', 'libraries', 'assets', 'icons', 'audio'];
const SKIP = /(^|\/)(\.|README|.*\.md$)/;
const files = [];
function walk(p) {
  const st = statSync(p);
  if (st.isDirectory()) { for (const f of readdirSync(p).sort()) walk(join(p, f)); return; }
  const rel = relative(ROOT, p).split(sep).join('/');
  if (!SKIP.test(rel)) files.push(rel);
}
for (const i of INCLUDE) walk(join(ROOT, i));
const hash = createHash('sha256');
for (const f of files) { hash.update(f); hash.update(readFileSync(join(ROOT, f))); }
const version = hash.digest('hex').slice(0, 12);
const swPath = join(ROOT, 'sw.js');
const sw = readFileSync(swPath, 'utf8');
const block = `// @stamp-start\nconst VERSION = '${version}';\nconst SHELL = ${JSON.stringify(['./', ...files], null, 2)};\n// @stamp-end`;
const next = sw.replace(/\/\/ @stamp-start[\s\S]*?\/\/ @stamp-end/, block);
if (next === sw && !sw.includes(version)) throw new Error('stamp markers not found in sw.js');
writeFileSync(swPath, next);
console.log(`sw.js stamped: version ${version}, ${files.length + 1} files`);
