import { spawn } from 'node:child_process';
import p from 'puppeteer-core';
import { R0, CHROME, PORT, OUT } from './lib.mjs';
import fs from 'node:fs';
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
  await g.goto('http://127.0.0.1:' + PORT + '/?plain&lang=lt', { waitUntil: 'domcontentloaded' });
  await g.waitForFunction(() => window.card?._ready, { timeout: 60000 });
  await E(() => {
    localStorage.clear();
    card._openEditor();
  });
  await wait(400);
  ok('overview: no floor inputs', await E(() => !card._edEls.side.querySelector('[data-p^="levels."]')));
  const selB = (id) => E((id) => card._edSelect('building', id), id);
  const set = (path, v) =>
    E(
      ([path, v]) => {
        const i = card._edEls.side.querySelector(`[data-p="${path}"]`);
        i.value = v;
        i.dispatchEvent(new Event('change', { bubbles: true }));
      },
      [path, v],
    );
  const lvIdx = (id) => E((id) => card._ed.model.levels.findIndex((l) => l.id === id), id);
  const st = () =>
    E(() => {
      const m = card._ed.model,
        b = m.buildings.find((x) => x.id === 'house'),
        o = (id) => m.objects.find((x) => x.id === id);
      return {
        lv: m.levels.map((l) => [l.id, l.y, l.h]),
        h: b.h,
        bas: b.basement,
        o5: b.openings.find((x) => x.id === 'o5')?.sill,
        o1: b.openings.find((x) => x.id === 'o1').sill,
        lamp2: o('lamp2')?.y,
        lamp1: o('lamp1').y,
        st: [o('stairs').y, o('stairs').p.h],
        err: card._res.errors,
        basField: !!card._edEls.side.querySelector('[data-p=basement]'),
      };
    });
  await selB('house');
  ok(
    'building form: only ground has floor input',
    await E(
      () =>
        card._edEls.side.querySelectorAll('[data-p$=".y"]').length === 1 &&
        !!card._edEls.side.querySelector('[data-p=slab]') &&
        !card._edEls.side.querySelector('[data-p=basement]'),
    ),
  );
  await set(`levels.${await lvIdx('f1')}.h`, '2.8');
  let s = await st();
  ok(
    'f1 taller → f2 up',
    s.lv[1][1] === 3.2 && s.h === 5.9 && s.o5 === 4.1 && s.o1 === 0.95 && s.lamp2 === 5.6 && s.lamp1 === 2.7 && s.st[1] === 3.05,
    JSON.stringify(s),
  );
  await set(`levels.${await lvIdx('f1')}.y`, '0.3');
  s = await st();
  ok('ground up', s.lv[0][1] === 0.3 && s.lv[1][1] === 3.35 && s.st[0] === 0.3 && s.o1 === 1.1 && s.h === 6.05, JSON.stringify(s));
  await E(() => {
    card._edEls.side.querySelector('[data-a=fcopy]').value = '';
    card._edEls.side.querySelector('[data-a=floor-down]').click();
  });
  await wait(500);
  s = await st();
  ok('basement', s.lv[0][1] === -2.35 && s.bas === 2.55 && !s.basField, JSON.stringify(s));
  const bid = await E(() => card._ed.model.levels.find((l) => l.y < 0).id);
  await selB('house');
  await set(`levels.${await lvIdx(bid)}.h`, '2.6');
  s = await st();
  ok('basement taller → deeper', s.lv[0][1] === -2.55 && s.bas === 2.75 && s.lv[1][1] === 0.3, JSON.stringify(s));
  // second building with own floors
  await E(() => {
    const m = card._ed.model;
    m.buildings.push(
      card._L.mdl.normalize({ buildings: [{ id: 'gar', name: 'Garažas', x: 12, z: 0, w: 5, d: 6, h: 2.8, levels: [] }] }).buildings[0],
    );
    card._edCommit('t');
  });
  await selB('gar');
  await E(() => card._edEls.side.querySelector('[data-a=floor-up]').click());
  await wait(300);
  let g1 = await E(() => {
    const m = card._ed.model,
      b = m.buildings.find((x) => x.id === 'gar');
    return { lv: b.levels, h: b.h };
  });
  ok('garage gets ground floor shared with house f1', g1.lv.length === 1 && g1.lv[0] === 'f1', JSON.stringify(g1));
  // garage own level: unshare by making garage ground its own
  await E(() => {
    const m = card._ed.model;
    m.levels.push({ id: 'gl', name: 'Garažas', y: 0.05, h: 2.3 });
    const b = m.buildings.find((x) => x.id === 'gar');
    b.levels = ['gl'];
    card._edCommit('t');
  });
  await selB('gar');
  await set(`levels.${await lvIdx('gl')}.h`, '2.5');
  s = await st();
  ok(
    'garage floor change does not touch house',
    s.lv.find((l) => l[0] === 'f1')[1] === 0.3 && s.lv.find((l) => l[0] === 'f2')[1] === 3.35 && s.h === 6.05,
    JSON.stringify(s),
  );
  await selB('gar');
  await E(() => card._edEls.side.querySelector('[data-a=floor-up]').click());
  await wait(300);
  g1 = await E(() => {
    const m = card._ed.model,
      b = m.buildings.find((x) => x.id === 'gar');
    return { lv: b.levels.map((id) => m.levels.find((l) => l.id === id)).map((l) => [l.id, l.y, l.h]), h: b.h };
  });
  ok('garage floor above (own stack)', g1.lv.length === 2 && g1.lv[1][1] === 2.8, JSON.stringify(g1));
  // remove house middle floor f1? remove top f2 → walls lower
  await selB('house');
  await E(() => card._edEls.side.querySelector('[data-a=bfloor-del][data-v=f2]').click());
  await wait(300);
  s = await st();
  ok(
    'remove top floor → lower walls',
    !s.lv.some((l) => l[0] === 'f2') && s.h === 3.3 && s.o5 === undefined && s.o1 === 1.1,
    JSON.stringify(s),
  );
  // remove basement from building
  await selB('house');
  await E((bid) => card._edEls.side.querySelector(`[data-a=bfloor-del][data-v="${bid}"]`).click(), bid);
  await wait(300);
  s = await st();
  ok('remove basement → no basement', s.bas === 0 && !s.lv.some((l) => l[0] === bid), JSON.stringify(s));
  await g.screenshot({ path: OUT + 'F4.png' });
  ok('no build errors', !(await E(() => card._res.errors)));
  if (fs.existsSync(R + '/dev/local/mano-namas.json')) {
    const um = JSON.parse(fs.readFileSync(R + '/dev/local/mano-namas.json', 'utf8'));
    const same = await E((um) => {
      const m = card._L.mdl.normalize(JSON.parse(JSON.stringify(um)));
      const a = JSON.stringify(m);
      card._L.bld.restack(m, new Map(m.levels.map((l) => [l.id, l.y])), 'f1');
      delete m.slab;
      return a === JSON.stringify(m) || [a.length, JSON.stringify(m.levels)];
    }, um);
    ok('real house: restack keeps it', same === true, JSON.stringify(same));
  }
} catch (e) {
  console.log('EXC', e.message);
} finally {
  await b.close();
  d.kill();
}
process.exit();
