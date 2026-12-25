// node tools/check-lang.mjs : compares the three dictionaries with each other and with the code. Exit code 1 when something is wrong.
import { readFileSync, readdirSync } from 'node:fs';
const root = new URL('..', import.meta.url);
const flat = (o, p = '', out = {}) => { for (const [k, v] of Object.entries(o)) { if (typeof v === 'string') out[p + k] = v; else flat(v, `${p}${k}.`, out); } return out; };
const D = {};
for (const l of ['en', 'ur', 'ro']) D[l] = flat((await import(new URL(`js/lang/${l}.js`, root))).default);
const files = ['app.js', ...readdirSync(new URL('js/', root)).filter((f) => f.endsWith('.js')).map((f) => `js/${f}`), ...readdirSync(new URL('js/views/', root)).map((f) => `js/views/${f}`)];
const code = Object.fromEntries(files.map((f) => [f, readFileSync(new URL(f, root), 'utf8')]));
const all = Object.values(code).join('\n');
const problems = [];
const slots = (s) => [...new Set([...s.matchAll(/\{(\w+)/g)].map((m) => m[1]))].sort().join();
const tags = (s) => [...s.matchAll(/<\/?\w+/g)].map((m) => m[0]).sort().join();
for (const k of new Set(Object.values(D).flatMap(Object.keys))) {
  for (const l of ['en', 'ur', 'ro']) {
    if (D[l][k] === undefined) problems.push(`missing in ${l}: ${k}`);
    else if (!D[l][k].trim()) problems.push(`empty in ${l}: ${k}`);
    else if (D.en[k] !== undefined && slots(D[l][k]) !== slots(D.en[k])) problems.push(`other values in ${l}: ${k}`);
    else if (D.en[k] !== undefined && tags(D[l][k]) !== tags(D.en[k])) problems.push(`other tags in ${l}: ${k}`);
  }
  if (/[\u0600-\u06FF]/.test((D.en[k] || '') + (D.ro[k] || ''))) problems.push(`Urdu letters in en/ro: ${k}`);
}
let used = 0;
for (const f of files) for (const m of code[f].matchAll(/\b(?:t|rich)\('([\w.]+)'/g)) { used++; if (D.en[m[1]] === undefined) problems.push(`${f} asks for ${m[1]}, which does not exist`); }
const quoted = new Set([...all.matchAll(/'([\w]+(?:\.[\w]+)+)'/g)].map((m) => m[1]));
const dynamic = [...all.matchAll(/`([\w.]+)\.\$\{/g)].map((m) => m[1] + '.');
const unused = Object.keys(D.en).filter((k) => !quoted.has(k) && !dynamic.some((d) => k.startsWith(d)));
const ALLOWED = /js\/(i18n|util|time|model|accounts|demo|canvas|audio|ui)\.js/; // words saved in records, number words the helper may type
for (const f of files) if (!ALLOWED.test(f)) code[f].split('\n').forEach((line, i) => { if (/['`>][^'`<]*[\u0600-\u06FF]/.test(line.replace(/\/\/.*$|\/\*.*\*\/|^\s*\*.*/g, ''))) problems.push(`${f}:${i + 1} text in the code: ${line.trim().slice(0, 90)}`); });
console.log(`${Object.keys(D.en).length} keys × 3 languages, ${used} uses in ${files.length} files, ${unused.length} not used`);
if (process.argv.includes('--unused')) console.log(unused.join('\n'));
console.log(problems.length ? problems.join('\n') : 'No problems.');
process.exit(problems.length ? 1 : 0);
