// Išleidžia naują versiją: pakeičia versijos numerį, sukompiliuoja, įrašo commit'ą, sukuria žymą ir išsiunčia į GitHub.
// GitHub Actions pagal žymą sukuria release, o HACS jį rodo kaip naują versiją.
//
//   npm run release -- patch        0.5.0 → 0.5.1
//   npm run release -- minor        0.5.0 → 0.6.0
//   npm run release -- major        0.5.0 → 1.0.0
//   npm run release -- 0.7.2        konkreti versija
//   ... --dry                       tik parodo, ką darytų
//   ... --no-push                   viską padaro lokaliai, bet neišsiunčia
//   ... -m "Tekstas"                papildomas commit'o aprašymas (galima kelis kartus)
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2),
  dry = args.includes('--dry'),
  push = !args.includes('--no-push');
const notes = args.flatMap((a, i) => (a === '-m' && args[i + 1] ? [args[i + 1]] : []));
const want = args.find((a, i) => !a.startsWith('-') && args[i - 1] !== '-m') || 'patch';

const run = (cmd, a, opts = {}) =>
  execFileSync(cmd, a, { cwd: root, encoding: 'utf8', stdio: opts.show ? 'inherit' : 'pipe' })
    ?.toString()
    .trim();
const git = (...a) => run('git', a);
const fail = (m) => {
  console.error(`\n✖ ${m}`);
  process.exit(1);
};
const step = (m) => console.log(`• ${m}`);

// 1. versija
const pkgPath = new URL('../package.json', import.meta.url),
  pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
const cur = pkg.version.split('.').map(Number);
let next;
if (/^\d+\.\d+\.\d+$/.test(want)) next = want;
else if (want === 'major') next = `${cur[0] + 1}.0.0`;
else if (want === 'minor') next = `${cur[0]}.${cur[1] + 1}.0`;
else if (want === 'patch') next = `${cur[0]}.${cur[1]}.${cur[2] + 1}`;
else fail(`Nežinoma versija „${want}“. Naudok patch, minor, major arba pvz. 0.6.0.`);
const tag = `v${next}`;
const cmp = (a, b) => {
  const x = a.split('.').map(Number),
    y = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
};
if (cmp(next, pkg.version) <= 0 && git('tag', '-l', `v${pkg.version}`)) fail(`Versija ${next} turi būti didesnė nei ${pkg.version}.`);
console.log(`House Builder ${pkg.version} → ${next}${dry ? ' (bandymas, nieko nekeičiama)' : ''}\n`);

// 2. patikros
const branch = git('rev-parse', '--abbrev-ref', 'HEAD');
if (branch !== 'main') fail(`Esi šakoje „${branch}“. Versijos išleidžiamos iš main.`);
if (git('tag', '-l', tag)) fail(`Žyma ${tag} jau yra.`);
if (push) {
  step('Tikrinama GitHub būsena');
  git('fetch', 'origin', 'main', '--tags');
  const behind = +git('rev-list', '--count', 'HEAD..origin/main');
  if (behind) fail(`GitHub'e yra ${behind} naujų commit'ų, kurių neturi. Pirma: git pull --rebase`);
  if (git('ls-remote', '--tags', 'origin', `refs/tags/${tag}`)) fail(`Žyma ${tag} jau yra GitHub'e.`);
}
if (dry) {
  step(`Būtų: versija ${next}, build, commit „House Builder ${next}“, žyma ${tag}${push ? ', išsiuntimas' : ''}`);
  process.exit(0);
}

// 3. versijos numeris (package.json, package-lock.json; manifest.json nustato build)
step('Keičiamas versijos numeris');
pkg.version = next;
writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');
const lockPath = new URL('../package-lock.json', import.meta.url);
try {
  const lock = JSON.parse(readFileSync(lockPath, 'utf8'));
  lock.version = next;
  if (lock.packages?.['']) lock.packages[''].version = next;
  writeFileSync(lockPath, JSON.stringify(lock, null, 2) + '\n');
} catch {
  /* nėra lock failo */
}

// 4. vertimų ir formato patikra, kompiliavimas
step('Tikrinami vertimai ir formatas');
try {
  run(process.execPath, ['scripts/check-i18n.mjs'], { show: true });
  run(
    process.execPath,
    ['node_modules/prettier/bin/prettier.cjs', '--check', 'src/**/*.js', 'scripts/*.mjs', 'tests/*.mjs', 'dev/*.js', 'dev/*.mjs'],
    { show: true },
  );
} catch {
  fail('Patikra nepavyko (žr. aukščiau). Formatą sutvarko: npm run format');
}

step('Kompiliuojama');
run(process.execPath, ['scripts/build.mjs'], { show: true });
const man = JSON.parse(readFileSync(new URL('../custom_components/house_builder/manifest.json', import.meta.url), 'utf8'));
if (man.version !== next) fail(`manifest.json versija ${man.version}, o turi būti ${next}.`);
if (!readFileSync(new URL('../dist/house-builder-card.js', import.meta.url), 'utf8').includes(next))
  fail('dist faile nerasta naujos versijos.');

// 5. commit ir žyma
step('Įrašomas commit ir žyma');
git('add', '-A');
const msg = [`House Builder ${next}`, ...(notes.length ? ['', ...notes] : [])].join('\n');
run('git', ['commit', '-q', '-m', msg]);
git('tag', '-a', tag, '-m', `House Builder ${next}`);

// 6. išsiuntimas
if (!push) {
  console.log(`\n✔ Paruošta lokaliai. Išsiųsti: git push --atomic origin main ${tag}`);
  process.exit(0);
}
step('Siunčiama į GitHub');
run('git', ['push', '--atomic', 'origin', 'main', tag], { show: true });
const url = git('remote', 'get-url', 'origin').replace(/\.git$/, '');
console.log(
  `\n✔ Išleista ${tag}.\n  Release bus sukurtas po kelių minučių: ${url}/releases\n  Eiga: ${url}/actions\n  HACS'e: repozitorija → ⋮ → Update information.`,
);
