import { spawn } from 'node:child_process';
import p from 'puppeteer-core';
import { R0, CHROME, PORT, OUT } from './lib.mjs';
const R = R0,
  d = spawn(process.execPath, [R + '/scripts/build.mjs', '--serve'], { cwd: R, env: { ...process.env, PORT }, stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
await wait(2000);
const b = await p.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  defaultViewport: { width: 1300, height: 750 },
});
const ok = (n, v, x = '') => console.log(v ? 'ok  ' : 'FAIL', n, x);
try {
  const g = await b.newPage();
  g.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  g.on('dialog', (x) => x.accept());
  const E = (f, ...a) => g.evaluate(f, ...a);
  await g.evaluateOnNewDocument(() => {
    window.EventSource = class {
      close() {}
      addEventListener() {}
    };
  });
  await g.goto('http://127.0.0.1:' + PORT + '/?lang=lt', { waitUntil: 'domcontentloaded' });
  await g.waitForFunction(() => window.card?._ready, { timeout: 60000 });
  await wait(800);
  await E(() => {
    localStorage.clear();
    card._openEditor();
  });
  await wait(400);
  const set = (path, v) =>
    E(
      ([path, v]) => {
        const i = card._edEls.side.querySelector(`[data-p="${path}"]`);
        i.value = v;
        i.dispatchEvent(new Event('change', { bubbles: true }));
      },
      [path, v],
    );
  // roof
  await E(() => card._edSelect('building', 'house'));
  await set('roof.h2', '4.5');
  const r = await E(() => {
    const b = card._ed.model.buildings[0],
      B = card._L.bld;
    return {
      h2: b.roof.h2,
      front: B.roofY(b, 0, 4),
      back: B.roofY(b, 0, -4),
      ridge: +B.ridgeY(b).toFixed(2),
      err: card._res.errors,
      warn: card._res.warn,
    };
  });
  ok(
    'asymmetric gable',
    r.h2 === 4.5 && Math.abs(r.front - 5.7) < 1e-6 && Math.abs(r.back - 4.5) < 1e-6 && r.ridge === 7.41 && !r.err,
    JSON.stringify(r),
  );
  await E(() => {
    card._edEls.top.querySelector?.('[data-a=show3d]');
  });
  await g.screenshot({ path: OUT + 'F7-roof.png' });
  // floor shape button
  await E(() => card._edSelect('building', 'house'));
  await E(() => card._edEls.side.querySelector('[data-a=floor-shape][data-v=f1]').click());
  await wait(500);
  const fs = await E(() => ({
    n: card._ed.model.buildings.filter((b) => b.group).length,
    sel: card._ed.sel,
    lv: card._edGet(card._ed.sel).levels,
    level: card._ed.level,
    h2: card._ed.model.buildings.map((b) => [b.levels, b.roof.type, b.roof.h2]),
  }));
  ok('own floor shape splits and selects f1', fs.n === 2 && fs.lv.join() === 'f1' && fs.level === 'f1', JSON.stringify(fs));
  await E(() => card._edClose(false));
  await wait(300);
  // link lights
  await E(() => {
    localStorage.clear();
    card._openEditor();
  });
  await wait(300);
  await E(() => {
    const m = card._ed.model;
    m.objects.push({ id: 'lamp3', type: 'downlight', level: 'f1', x: 4.2, z: -3, y: 2.7 });
    m.objects.find((o) => o.id === 'lamp1').entity = 'light.kitchen';
    card._edCommit('t');
  });
  await wait(300);
  await E(() => card._edSelect('object', 'lamp1'));
  await wait(200);
  ok('link button shown', await E(() => !!card._edEls.side.querySelector('[data-a=link-lights]')));
  await E(() => card._edEls.side.querySelector('[data-a=link-lights]').click());
  await wait(300);
  ok('lamp3 linked', await E(() => card._ed.model.objects.find((o) => o.id === 'lamp3').entity === 'light.kitchen'));
  await E(() => card._edClose(true));
  await wait(800);
  await E(() => card._focus('f1', true));
  // the buttons enter the page with the next drawn frame (slow with software WebGL)
  await g.waitForFunction(() => card.shadowRoot.querySelectorAll('.lb').length > 0, { timeout: 8000 }).catch(() => {});
  await wait(300);
  const lb = await E(() => [...card.shadowRoot.querySelectorAll('.lb')].map((x) => x.dataset.n || '1'));
  ok('one shared button with count 2', lb.filter((n) => n === '2').length === 1, JSON.stringify(lb));
  ok(
    'light button: no transform transition',
    await E(() => {
      const l = card.shadowRoot.querySelector('.lb');
      return l && getComputedStyle(l).transitionProperty;
    }).then((v) => v && !/transform/.test(v)),
    '',
  );
  // hovering a light button must not move it
  const ctr = () =>
    E(() => {
      const r = card.shadowRoot.querySelector('.lb').getBoundingClientRect();
      return [r.x + r.width / 2, r.y + r.height / 2];
    });
  const c0 = await ctr();
  await g.mouse.move(c0[0], c0[1]);
  await wait(400);
  const c1 = await ctr();
  ok('hover keeps the light button in place', Math.hypot(c1[0] - c0[0], c1[1] - c0[1]) < 1, JSON.stringify([c0, c1]));
  await g.screenshot({ path: OUT + 'F7-lights.png' });
} catch (e) {
  console.log('EXC', e.message);
} finally {
  await b.close();
  d.kill();
}
process.exit();
