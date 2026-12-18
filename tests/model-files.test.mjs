import { spawn } from 'node:child_process';
import p from 'puppeteer-core';
import { R0, CHROME, PORT, OUT } from './lib.mjs';
const R = R0,
  d = spawn(process.execPath, [R + '/scripts/build.mjs', '--serve'], { cwd: R, env: { ...process.env, PORT }, stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
await wait(1500);
const b = await p.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  defaultViewport: { width: 1100, height: 700 },
});
const ok = (n, v, x = '') => console.log(v ? 'ok  ' : 'FAIL', n, v ? '' : x);
const open = async (q) => {
  const g = await b.newPage();
  g.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  g.on('dialog', (x) => (x.type() === 'prompt' ? x.accept('Mano Sodyba!') : x.dismiss()));
  await g.evaluateOnNewDocument(() => {
    window.EventSource = class {
      addEventListener() {}
    };
  });
  await g.goto('http://127.0.0.1:' + PORT + '/?el=40&weather=sunny&' + q, { waitUntil: 'domcontentloaded' });
  await g.waitForFunction(() => window.card?._ready, { timeout: 60000 });
  await wait(800);
  return g;
};
try {
  let g = await open('lang=en');
  let E = (f, ...a) => g.evaluate(f, ...a);
  await E(() => localStorage.removeItem('hb-mock-files'));
  await g.reload({ waitUntil: 'domcontentloaded' });
  await g.waitForFunction(() => window.card?._ready, { timeout: 60000 });
  await wait(1500);
  ok('integration detected', await E(() => card._hbOK === true));
  await E(() => card._openEditor());
  await wait(800);
  let t = await E(() => card._edEls.side.innerText);
  ok(
    'overview offers file "house (new)"',
    /Model file/.test(t) && /house \(new\)/.test(t) && /house_builder\/house\.yaml/.test(t),
    t.slice(0, 600),
  );
  const nObj = await E(() => card._ed.model.objects.length);
  await E(() => card._edEls.top.querySelector('[data-a=save]').click());
  await wait(1500);
  ok('saved into file', await E((n) => __mockFiles.house?.objects.length === n, nObj));
  ok(
    'card config switched to model_file, model removed',
    await E(() => {
      const c = __savedConfig.views[0].cards[0];
      return c.model_file === 'house' && !c.model && c.type === 'custom:house-builder-card' && c.height === '100vh';
    }),
    await E(() => JSON.stringify(__savedConfig.views[0].cards[0]).slice(0, 200)),
  );
  ok('editor closed', await E(() => !card._ed));
  // reopen with the file: same model
  await g.goto('http://127.0.0.1:' + PORT + '/?el=40&weather=sunny&lang=en&file=house', { waitUntil: 'domcontentloaded' });
  await g.waitForFunction(() => window.card?._ready, { timeout: 60000 });
  await wait(1000);
  ok(
    'loads model from file',
    await E((n) => card._model.objects.length === n && card._model.objects.some((o) => o.entity === 'media_player.tv'), nObj),
  );
  // saved elsewhere → card reloads
  await E(() => {
    const m = JSON.parse(JSON.stringify(__mockFiles.house));
    m.objects = m.objects.filter((o) => o.type !== 'tree');
    return card._hass.callWS({ type: 'house_builder/model/save', model_id: 'house', model: m });
  });
  await wait(2500);
  ok('reloads after save elsewhere', await E(() => !card._model.objects.some((o) => o.type === 'tree')));
  // editor: choose a new file via prompt
  await E(() => card._openEditor());
  await wait(800);
  await E(() => {
    const s = card._edEls.side.querySelector('[data-a=mfile]');
    s.value = '__new';
    s.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await wait(400);
  ok('new file name from prompt is cleaned', await E(() => card._ed.file === 'mano-sodyba'), await E(() => card._ed.file));
  await E(() => card._edEls.top.querySelector('[data-a=save]').click());
  await wait(1500);
  ok(
    'saved as second file, card switched',
    await E(() => !!__mockFiles['mano-sodyba'] && card._config.model_file === 'mano-sodyba' && Object.keys(__mockFiles).length === 2),
  );
  // two cards on the dashboard: only this one changes
  await E(() => {
    const other = { type: 'custom:house-builder-card', model_file: 'house', height: '50vh' };
    const cs = card._hass.callWS;
    card._hass.callWS = async (m) => {
      if (m.type === 'lovelace/config')
        return { views: [{ cards: [other, { type: 'vertical-stack', cards: [JSON.parse(JSON.stringify(card._raw))] }] }] };
      if (m.type === 'lovelace/config/save') {
        window.__two = m.config;
        return null;
      }
      return cs(m);
    };
  });
  await E(() => card._openEditor());
  await wait(800);
  await E(() => {
    const s = card._edEls.side.querySelector('[data-a=mfile]');
    s.value = '';
    s.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await wait(300);
  await E(() => card._edEls.top.querySelector('[data-a=save]').click());
  await wait(1200);
  ok(
    'only the edited card changed',
    await E(() => {
      const v = __two.views[0].cards;
      return v[0].model_file === 'house' && !v[0].model && v[1].cards[0].model && !v[1].cards[0].model_file;
    }),
    await E(() => JSON.stringify(window.__two || null).slice(0, 300)),
  );
  await g.close();
  // missing file
  g = await open('lang=en&file=nera');
  E = (f, ...a) => g.evaluate(f, ...a);
  await wait(500);
  ok(
    'missing file: starting house + message',
    await E(
      () =>
        card._model.buildings.length === 1 &&
        /Model file not found: nera.yaml/.test(card.shadowRoot.querySelector('.toast')?.textContent || ''),
    ),
  );
  await g.close();
  // no integration
  g = await open('lang=en&nointegration');
  E = (f, ...a) => g.evaluate(f, ...a);
  await E(() => card._openEditor());
  await wait(800);
  t = await E(() => card._edEls.side.innerText);
  ok('no integration: note shown', /Install the House Builder integration/.test(t) && !/Model file/.test(t), t.slice(0, 500));
  await E(() => card._edEls.top.querySelector('[data-a=save]').click());
  await wait(1200);
  ok(
    'no integration: model kept in card config',
    await E(() => {
      const c = __savedConfig.views[0].cards[0];
      return !!c.model && !c.model_file;
    }),
  );
  // dashboard card editor
  const r = await E(async () => {
    const el = document.createElement('house-builder-card-editor');
    document.body.appendChild(el);
    el.hass = card._hass;
    el.setConfig({ type: 'custom:house-builder-card', model: { v: 3 } });
    await new Promise((r) => setTimeout(r, 300));
    let got = null;
    el.addEventListener('config-changed', (e) => (got = e.detail.config));
    const s = el.querySelector('[data-k=effects]');
    s.value = 'snow';
    s.dispatchEvent(new Event('change', { bubbles: true }));
    const t = el.innerText;
    el.remove();
    return { got, t };
  });
  ok(
    'card editor works without integration',
    r.got?.effects === 'snow' && !!r.got.model && /not installed/.test(r.t),
    JSON.stringify(r).slice(0, 400),
  );
  await g.close();
  g = await open('lang=lt');
  E = (f, ...a) => g.evaluate(f, ...a);
  const r2 = await E(async () => {
    const el = document.createElement('house-builder-card-editor');
    document.body.appendChild(el);
    el.hass = card._hass;
    el.setConfig({ type: 'custom:house-builder-card', model: { v: 3 } });
    await new Promise((r) => setTimeout(r, 300));
    let got = null;
    el.addEventListener('config-changed', (e) => (got = e.detail.config));
    const opts = [...el.querySelectorAll('[data-k=model_file] option')].map((o) => o.value);
    const s = el.querySelector('[data-k=model_file]');
    s.value = 'house';
    s.dispatchEvent(new Event('change', { bubbles: true }));
    const t = el.innerText;
    el.remove();
    return { got, opts, t };
  });
  ok(
    'card editor lists files and switches model',
    r2.got?.model_file === 'house' && !r2.got.model && r2.opts.includes('mano-sodyba'),
    JSON.stringify(r2).slice(0, 400),
  );
  ok('card editor in Lithuanian', /Namo modelis/.test(r2.t) && /Aukštis/.test(r2.t), r2.t.slice(0, 300));
  await E(() => localStorage.removeItem('hb-mock-files'));
} catch (e) {
  console.log('EXC', e.message);
} finally {
  await b.close();
  d.kill();
}
process.exit();
