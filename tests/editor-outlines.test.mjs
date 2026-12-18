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
  g.on('dialog', (x) => x.dismiss());
  const E = (f, ...a) => g.evaluate(f, ...a);
  await g.goto('http://127.0.0.1:' + PORT + '/?el=40&lang=lt', { waitUntil: 'domcontentloaded' });
  await g.waitForFunction(() => window.card?._ready, { timeout: 60000 });
  await E(() => {
    localStorage.clear();
    card._openEditor();
    Object.assign(card._ed.model, { rooms: [], doors: [], objects: [], walls: [], surfaces: [], fences: [], buildings: [] });
    card._edCommit('t');
  });
  await wait(400);
  const scr = (x, z) =>
    E(
      (x, z) => {
        const vb = card._edVB(),
          r = card._edEls.svg.getBoundingClientRect(),
          s = card._ed.view.sc;
        return [r.left + (x - vb.x) * s, r.top + (z - vb.z) * s];
      },
      x,
      z,
    );
  const draw = async (pts, enter, type = 'ext') => {
    await E((t) => {
      card._ed.wallType = t;
      card._edSelect(null);
      card._edSetTool('wall');
    }, type);
    for (const q of pts) {
      const a = await scr(...q);
      await g.mouse.move(...a);
      await g.mouse.click(...a);
      await wait(30);
    }
    if (enter) await g.keyboard.press('Enter');
    await wait(500);
  };
  const st = () =>
    E(() => ({
      n: card._ed.model.buildings.length,
      drawing: !!card._ed.drawing,
      b: card._ed.model.buildings.map((b) => ({
        a: +(
          Math.abs(
            card._L.bld.outlineWorld(b).reduce((s, [x, z], i, P) => {
              const q = P[(i + 1) % P.length];
              return s + x * q[1] - q[0] * z;
            }, 0),
          ) / 2
        ).toFixed(2),
        k: card._L.bld.outlineWorld(b).length,
        op: b.openings.length,
        skip: b.skip,
      })),
      err: card._res.errors,
      warn: card._res.warn,
    }));
  const is = (n, s, cnt, area, k) =>
    ok(n, s.n === cnt && !s.drawing && Math.abs(s.b[0].a - area) < 0.3 && s.b[0].k === k && !s.err, JSON.stringify(s));
  // square made with the Building tool
  await E(() => card._edSetTool('building'));
  let a = await scr(-6, -4),
    c = await scr(0, 2);
  await g.mouse.move(...a);
  await g.mouse.down();
  await g.mouse.move(...c, { steps: 4 });
  await g.mouse.up();
  await wait(500);
  is('square', await st(), 1, 36, 4);
  await E(() => {
    const b = card._ed.model.buildings[0];
    b.openings.push(
      { id: 'a', side: 'right', type: 'window', at: 0, w: 1, h: 1, sill: 1 },
      { id: 'l', side: 'left', type: 'window', at: 0, w: 1, h: 1, sill: 1 },
    );
    b.skip = ['back'];
    card._edCommit('t');
  });
  await draw([
    [0, -3],
    [4, -3],
    [4, 1],
    [0, 1],
  ]);
  let s = await st();
  is('open path joins, auto-finishes', s, 1, 52, 8);
  ok('swallowed window removed, other kept', s.b[0].op === 1);
  ok('skipped wall kept', s.b[0].skip.length === 1, JSON.stringify(s.b[0].skip));
  await g.screenshot({ path: OUT + 'J1.png' });
  await draw([
    [-6, 2],
    [-6, 6],
    [-2, 6],
    [-2, 2],
    [-6, 2],
  ]);
  is('closed outline flush with corner joins', await st(), 1, 68, 10);
  await draw([
    [2, 0],
    [7, 0],
    [7, 4],
    [2, 4],
    [2, 0],
  ]);
  is('overlapping outline joins', await st(), 1, 68 + 20 - 2, 14);
  await draw([
    [-6, -2],
    [-4, -2],
    [-4, 0],
    [-6, 0],
  ]);
  is('inside path cuts', await st(), 1, 82, 18);
  await draw([
    [-5, 3],
    [-3, 3],
    [-3, 5],
    [-5, 5],
    [-5, 3],
  ]);
  ok('outline inside ignored', (await st()).n === 1);
  await draw([
    [-14, -12],
    [-11, -12],
    [-11, -9],
    [-14, -9],
    [-14, -12],
  ]);
  ok('detached stays separate', (await st()).n === 2, JSON.stringify(await st()));
  await draw(
    [
      [0, -3],
      [0, 1],
    ],
    true,
    'intAll',
  );
  await draw(
    [
      [0, -1],
      [2, -1],
    ],
    true,
    'intAll',
  );
  await draw(
    [
      [2, -1],
      [4, -1],
    ],
    true,
    'intAll',
  );
  ok('interior walls continue', (await E(() => card._ed.model.walls.length)) === 3);
  await E(() => {
    card._ed.model.buildings[0].levels = ['f1'];
    card._edSelect('building', card._ed.model.buildings[0].id);
    card._edCommit('t');
  });
  await wait(1500);
  await g.screenshot({ path: OUT + 'J2.png' });
  console.log(JSON.stringify((await st()).warn));
} catch (e) {
  console.log('EXC', e.message);
} finally {
  await b.close();
  d.kill();
}
process.exit();
