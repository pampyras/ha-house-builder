// Runs the browser tests one after another: node tests/run.mjs [name …]   (npm test, npm test -- floors)
// Each test starts its own dev server and a headless Chrome; screenshots go to tests/out/.
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('.', import.meta.url));
const want = process.argv.slice(2);
const files = readdirSync(dir)
  .filter((f) => f.endsWith('.test.mjs') && (!want.length || want.some((w) => f.includes(w))))
  .sort();
let bad = 0;
for (const f of files) {
  const t0 = Date.now(),
    r = spawnSync(process.execPath, [dir + f], { encoding: 'utf8', timeout: 600000 });
  const out = (r.stdout || '') + (r.stderr || ''),
    lines = out.split('\n');
  const fails = lines.filter((l) => /^(FAIL|EXC|PAGEERROR)/.test(l)),
    oks = lines.filter((l) => /^ok/.test(l)).length;
  if (fails.length || !oks) bad++;
  console.log(
    `${fails.length || !oks ? '✖' : '✔'} ${f.padEnd(26)} ${oks} ok${fails.length ? `, ${fails.length} failed` : ''}  (${Math.round((Date.now() - t0) / 1000)} s)`,
  );
  for (const l of fails.length ? fails : oks ? [] : lines.slice(-5)) console.log('    ' + l.slice(0, 300));
}
console.log(bad ? `\n${bad} of ${files.length} test files failed` : `\nall ${files.length} test files passed`);
process.exit(bad ? 1 : 0);
