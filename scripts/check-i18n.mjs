// Checks that every English UI text has a Lithuanian translation: node scripts/check-i18n.mjs
// Looks at tr('…') calls and the catalog's name / l (label) fields; reports missing and duplicate keys.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const read = (f) => readFileSync(join(root, f), 'utf8');
const unq = (s) => s.replace(/\\(['"\\])/g, '$1');
// a string literal in '…' or "…" (prettier uses "…" when the text has an apostrophe)
const STR = String.raw`(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")`,
  val = (m, i = 1) => unq(m[i] ?? m[i + 1]);
const i18n = read('src/hb-i18n.js'),
  lt = i18n.slice(i18n.indexOf("addLanguage('lt'"));
const keys = [...lt.matchAll(new RegExp(String.raw`^\s*(?:${STR}|([A-Za-z_$][\w$]*)):`, 'gm'))].map((m) => m[3] ?? val(m));
const have = new Set(keys),
  dups = keys.filter((k, i) => keys.indexOf(k) !== i);
const files = ['src', 'src/card', 'src/card/editor'].flatMap((d) =>
  readdirSync(join(root, d))
    .filter((f) => f.endsWith('.js'))
    .map((f) => `${d}/${f}`),
);
const missing = new Map();
for (const f of files) {
  if (f.endsWith('hb-i18n.js')) continue;
  const t = read(f),
    add = (s) => !have.has(s) && missing.set(s, f);
  for (const m of t.matchAll(new RegExp(String.raw`\btr\(\s*${STR},?\s*\)`, 'g'))) add(val(m));
  if (f.endsWith('hb-catalog.js')) for (const m of t.matchAll(new RegExp(String.raw`\b(?:name|l):\s*${STR}`, 'g'))) add(val(m));
}
for (const [s, f] of missing) console.log(`missing LT: ${JSON.stringify(s)}  (${f})`);
for (const d of new Set(dups)) console.log(`duplicate key: ${JSON.stringify(d)}`);
console.log(
  missing.size || dups.length ? `\n${missing.size} missing, ${new Set(dups).size} duplicate` : `i18n ok: ${have.size} Lithuanian texts`,
);
process.exit(missing.size || dups.length ? 1 : 0);
