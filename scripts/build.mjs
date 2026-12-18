// node scripts/build.mjs          → dist/house-builder-card.js (viskas viename faile, su three.js)
// node scripts/build.mjs --serve  → kūrimo serveris su netikru hass ir automatiniu perkrovimu
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const root = fileURLToPath(new URL('..', import.meta.url));
const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const serve = process.argv.includes('--serve');

const options = {
  absWorkingDir: root,
  entryPoints: ['src/house-builder-card.js'],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  charset: 'utf8',
  legalComments: 'inline', // three.js MIT licencijos antraštė turi likti
  define: { __VERSION__: JSON.stringify(serve ? `${version}-dev` : version) },
  logLevel: 'info',
};

if (serve) {
  // Rezultatas laikomas atmintyje ir pateikiamas kaip /house-builder-card.js; dist/ neliečiamas.
  const ctx = await esbuild.context({
    ...options,
    entryPoints: [
      { in: 'src/house-builder-card.js', out: 'house-builder-card' },
      { in: 'dev/icons.mjs', out: 'ha-icon' },
    ],
    outdir: 'dev',
    write: false,
    sourcemap: 'inline',
  });
  await ctx.watch();
  await ctx.serve({
    servedir: 'dev',
    host: process.env.HOST || '127.0.0.1',
    port: Number(process.env.PORT) || 8765,
    cors: { origin: process.env.HA_URL ? [process.env.HA_URL.replace(/\/+$/, '')] : [] },
  });
} else {
  await esbuild.build({ ...options, outdir: 'dist', minify: true });
  // the House Builder integration serves the same card file; its version follows package.json
  copyFileSync(
    new URL('../dist/house-builder-card.js', import.meta.url),
    new URL('../custom_components/house_builder/frontend/house-builder-card.js', import.meta.url),
  );
  const mf = new URL('../custom_components/house_builder/manifest.json', import.meta.url),
    man = JSON.parse(readFileSync(mf, 'utf8'));
  if (man.version !== version) {
    man.version = version;
    writeFileSync(mf, JSON.stringify(man, null, 2) + '\n');
  }
}
