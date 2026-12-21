/* House Builder — katalogas (medžiagos, objektai, angos, stogo detalės, tvoros).
 * Plėtimas: bet kuris modulis gali kviesti HouseBuilder.register('objects', {...}) arba
 * kortelės konfigūracijoje nurodyti `extensions: ['/local/mano-baldai.js']` — modulio default eksportas
 * gauna HB objektą: export default (HB) => { HB.register('objects', {...}); HB.register('materials', {...}); }
 */
export class Registry {
  constructor(kind) {
    this.kind = kind;
    this.map = new Map();
  }
  add(def) {
    if (!def || !def.id) throw new Error(`${this.kind}: id is missing`);
    this.map.set(def.id, def);
    return def;
  }
  get(id) {
    return this.map.get(id);
  }
  list(f) {
    const a = [...this.map.values()];
    return f ? a.filter(f) : a;
  }
}

export const HB = {
  materials: new Registry('materials'),
  objects: new Registry('objects'),
  openings: new Registry('openings'),
  roofFeatures: new Registry('roofFeatures'),
  fences: new Registry('fences'),
  categories: {
    light: 'Lights',
    interior: 'Indoor furniture',
    kitchen: 'Kitchen and bathroom',
    furniture: 'Garden furniture',
    plant: 'Plants',
    structure: 'Structures and equipment',
    marker: 'Markers',
  },
  register(kind, def) {
    const r = this[kind];
    if (!(r instanceof Registry)) throw new Error('unknown registry: ' + kind);
    return r.add(def);
  },
};

/* ---------------- medžiagos ----------------
 * { id, name, kinds:[wall|roof|ground|fence|frame|any], tex|url|color, size (m vienai tekstūrai), rough, metal, bump, plan (spalva plane) }
 * Spalva '#rrggbb' tinka kaip medžiaga visur. */
const M = (d) => HB.register('materials', d);
M({ id: 'brick', name: 'Brick (grey)', kinds: ['wall'], tex: 'brick', bump: 'brickBump', size: 1, rough: 0.9, plan: '#7e8185' });
// older ids of the same materials (models made before 0.8 use them); not offered in the lists
M({
  id: 'brick_proc',
  name: 'Brick (grey)',
  kinds: ['wall'],
  tex: 'brick',
  bump: 'brickBump',
  size: 1,
  rough: 0.9,
  plan: '#7e8185',
  hidden: true,
});
M({ id: 'brick_red', name: 'Brick (red)', kinds: ['wall'], tex: 'brick_red', bump: 'brickBump', size: 1, rough: 0.9, plan: '#9a5440' });
M({ id: 'plaster', name: 'Plaster (white)', kinds: ['wall'], color: '#ecebe6', rough: 0.95, plan: '#ecebe6' });
M({ id: 'plaster_gray', name: 'Plaster (grey)', kinds: ['wall'], color: '#a9abad', rough: 0.95, plan: '#a9abad' });
M({ id: 'wood_clad', name: 'Wood cladding', kinds: ['wall', 'fence'], tex: 'wood', size: 1.2, rough: 0.8, plan: '#c4a274' });
M({
  id: 'dark_clad',
  name: 'Dark slat cladding',
  kinds: ['wall', 'fence'],
  tex: 'slat',
  size: 1.6,
  rough: 0.6,
  metal: 0.3,
  plan: '#3c434b',
});
M({ id: 'concrete', name: 'Concrete', kinds: ['wall', 'ground'], color: '#8c8c88', rough: 0.95, plan: '#8c8c88' });
M({
  id: 'roof_tiles',
  name: 'Metal roof tiles',
  kinds: ['roof'],
  tex: 'roof',
  bump: 'roofBump',
  size: 1.05,
  rough: 0.45,
  metal: 0.35,
  plan: '#5a6570',
});
M({
  id: 'roof_proc',
  name: 'Metal roof tiles',
  hidden: true,
  kinds: ['roof'],
  tex: 'roof',
  bump: 'roofBump',
  size: 1.05,
  rough: 0.45,
  metal: 0.35,
  plan: '#5a6570',
});
M({
  id: 'roof_red',
  name: 'Red roof tiles',
  kinds: ['roof'],
  tex: 'roof_red',
  bump: 'roofBump',
  size: 1.05,
  rough: 0.6,
  metal: 0.1,
  plan: '#8a3b2b',
});
M({ id: 'roof_metal', name: 'Flat metal (dark)', kinds: ['roof'], color: '#2f3338', rough: 0.4, metal: 0.5, plan: '#2f3338' });
M({ id: 'membrane', name: 'Flat roof membrane', kinds: ['roof'], color: '#2b2d30', rough: 0.9, plan: '#2b2d30' });
M({ id: 'grass', name: 'Lawn', kinds: ['ground'], tex: 'grass', size: 2, rough: 1, plan: '#5f8a45' });
M({ id: 'paver', name: 'Pavers', kinds: ['ground'], tex: 'paver', bump: 'paverBump', size: 1.6, rough: 0.85, plan: '#6d7177' });
M({ id: 'gravel', name: 'White gravel', kinds: ['ground'], tex: 'gravel', size: 1, rough: 0.9, plan: '#d9d6cf' });
M({ id: 'deck', name: 'Deck boards', kinds: ['ground'], tex: 'deck', size: 1.2, rough: 0.8, plan: '#6d655b' });
M({ id: 'sand', name: 'Sand', kinds: ['ground'], tex: 'sand', size: 1.5, rough: 1, plan: '#9d8d74' });
M({ id: 'soil', name: 'Soil', kinds: ['ground'], color: '#4a3f33', rough: 1, plan: '#4a3f33' });
M({ id: 'asphalt', name: 'Asphalt', kinds: ['ground'], color: '#3a3c3f', rough: 0.95, plan: '#3a3c3f' });
M({ id: 'water', name: 'Water', kinds: ['ground'], color: '#2f6f8f', rough: 0.05, metal: 0.2, plan: '#2f6f8f' });
M({ id: 'slat', name: 'Slat fence (dark)', kinds: ['fence'], tex: 'slat', size: 1.6, rough: 0.6, metal: 0.3, plan: '#3c434b' });
M({ id: 'concrete_fence', name: 'Concrete fence', kinds: ['fence'], tex: 'concrete', size: 2, rough: 0.95, plan: '#c3c3bd' });
M({ id: 'trim_dark', name: 'Dark metal trim', kinds: ['frame', 'roof'], color: '#353b43', rough: 0.5, metal: 0.4, plan: '#353b43' });
M({ id: 'garage_door', name: 'Garage door', kinds: ['frame'], tex: 'garage', size: 0.75, rough: 0.45, metal: 0.3, plan: '#6189b0' });
M({ id: 'solar', name: 'Solar panel', kinds: ['roof'], tex: 'solar', size: 1, rough: 0.25, metal: 0.6, plan: '#0c1324' });

/* ---------------- angos (langai, durys) ----------------
 * build(ctx, o, w, h, t) — wall local: x išilgai sienos (centras), y nuo angos apačios, z: 0 = išorinis paviršius, −t = vidinis */
const frameBars = (ctx, w, h, f, d, z, m) =>
  [
    ctx.box(-w / 2, 0, z - d, w / 2, f, z),
    ctx.box(-w / 2, h - f, z - d, w / 2, h, z),
    ctx.box(-w / 2, 0, z - d, -w / 2 + f, h, z),
    ctx.box(w / 2 - f, 0, z - d, w / 2, h, z),
  ].forEach((g) => ctx.add(g, m));
HB.register('openings', {
  id: 'window',
  name: 'Window',
  d: { w: 1.2, h: 1.2, sill: 1.0 },
  params: [
    { k: 'frame', l: 'Frame colour', t: 'color', d: '#f4f4f2' },
    { k: 'split', l: 'Number of sashes', t: 'num', d: 0, min: 0, max: 6, step: 1 },
  ],
  build(ctx, o, w, h, t) {
    const fm = ctx.mat(o.frame || '#f4f4f2', { clip: true }),
      f = 0.07,
      z = -0.08;
    frameBars(ctx, w, h, f, 0.09, z, fm);
    ctx.add(ctx.box(-w / 2 + f, f, z - 0.05, w / 2 - f, h - f, z - 0.04), ctx.glass(o.room));
    const n = o.split || (w > 0.95 ? 2 : 1);
    for (let i = 1; i < n; i++) {
      const x = -w / 2 + (w * i) / n;
      ctx.add(ctx.box(x - 0.035, 0, z - 0.09, x + 0.035, h, z + 0.01), fm);
    }
    ctx.add(ctx.box(-w / 2 - 0.06, -0.05, -0.02, w / 2 + 0.06, 0, 0.12), ctx.mat('#3a3f46', { clip: true }));
    ctx.add(ctx.box(-w / 2, 0, -t, w / 2, 0.03, -t + 0.18), ctx.mat('#f1f0ec', { clip: true }));
  },
});
HB.register('openings', {
  id: 'patio',
  name: 'Patio door / glazing',
  d: { w: 2.3, h: 2.15, sill: 0.05 },
  params: [
    { k: 'frame', l: 'Frame colour', t: 'color', d: '#f4f4f2' },
    { k: 'split', l: 'Number of sections', t: 'num', d: 2, min: 1, max: 8, step: 1 },
  ],
  build(ctx, o, w, h, t) {
    const fm = ctx.mat(o.frame || '#f4f4f2', { clip: true }),
      f = 0.08,
      z = -0.08;
    frameBars(ctx, w, h, f, 0.1, z, fm);
    ctx.add(ctx.box(-w / 2 + f, f, z - 0.05, w / 2 - f, h - f, z - 0.04), ctx.glass(o.room));
    const n = Math.max(1, o.split || 2);
    for (let i = 1; i < n; i++) {
      const x = -w / 2 + (w * i) / n;
      ctx.add(ctx.box(x - 0.045, 0, z - 0.1, x + 0.045, h, z + 0.01), fm);
    }
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + (w * (i + 0.5)) / n + (i % 2 ? -0.3 : 0.3) * (w / n / 2);
      ctx.add(ctx.box(x - 0.015, h * 0.45, z, x + 0.015, h * 0.55, z + 0.04), ctx.mat('#9aa0a8', { clip: true }));
    }
  },
});
HB.register('openings', {
  id: 'door',
  name: 'Door',
  d: { w: 0.9, h: 2.1, sill: 0 },
  params: [
    { k: 'color', l: 'Door colour', t: 'color', d: '#2a2e34' },
    { k: 'frame', l: 'Door frame colour', t: 'color', d: '#2a2e34' },
    { k: 'glass', l: 'With glass', t: 'bool', d: false },
  ],
  build(ctx, o, w, h, t) {
    const fm = ctx.mat(o.frame || '#2a2e34', { clip: true }),
      dm = ctx.mat(o.color || '#2a2e34', { clip: true, rough: 0.5, metal: 0.3 }),
      f = 0.06,
      z = -0.06;
    frameBars(ctx, w, h, f, 0.1, z, fm);
    ctx.add(ctx.box(-w / 2 + f, 0, z - 0.07, w / 2 - f, h - f, z - 0.02), dm);
    if (o.glass) ctx.add(ctx.box(-w / 2 + 0.2, h * 0.35, z - 0.021, -w / 2 + 0.34, h * 0.9, z - 0.01), ctx.glass(o.room));
    ctx.add(
      ctx.box(w / 2 - 0.2, h * 0.45, z - 0.02, w / 2 - 0.17, h * 0.58, z + 0.03),
      ctx.mat('#b8bcc0', { clip: true, metal: 0.8, rough: 0.3 }),
    );
  },
});
HB.register('openings', {
  id: 'garage',
  name: 'Garage door',
  d: { w: 2.6, h: 2.25, sill: 0 },
  params: [{ k: 'mat', l: 'Door material', t: 'mat', kinds: ['frame', 'wall'], d: 'garage_door' }],
  build(ctx, o, w, h, t) {
    ctx.add(ctx.wuv(ctx.box(-w / 2, 0, -0.14, w / 2, h, -0.08), 0.75), ctx.mat(o.mat || 'garage_door', { clip: true }));
  },
});

/* ---------------- stogo detalės ----------------
 * build(ctx, f) — stogo plokštumos koordinatės: x išilgai karnizo, y statmenai stogui (0 = stogo paviršius), z = −s (aukštyn šlaitu) */
HB.register('roofFeatures', {
  id: 'solar',
  name: 'Solar panels',
  params: [
    { k: 'cols', l: 'Columns', t: 'num', d: 10, min: 1, max: 40, step: 1 },
    { k: 'rows', l: 'Rows', t: 'num', d: 1, min: 1, max: 10, step: 1 },
    { k: 'pw', l: 'Panel width', t: 'num', d: 1.1, step: 0.01 },
    { k: 'ph', l: 'Panel height', t: 'num', d: 1.72, step: 0.01 },
    { k: 'skip', l: 'Skip (no., comma-separated)', t: 'text', d: '' },
  ],
  build(ctx, f) {
    const skip = new Set(
      String(f.skip || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map(Number),
    );
    const geos = [],
      pw = f.pw || 1.1,
      ph = f.ph || 1.72,
      gap = 0.04,
      cols = f.cols || 1,
      rows = f.rows || 1;
    let k = 0;
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++, k++) {
        if (skip.has(k)) continue;
        const x = (c - (cols - 1) / 2) * (pw + gap),
          z = -(r - (rows - 1) / 2) * (ph + gap);
        geos.push(ctx.box(x - pw / 2, 0.05, z - ph / 2, x + pw / 2, 0.09, z + ph / 2));
      }
    if (geos.length) {
      const g = ctx.merge(geos);
      ctx.planarUV(g, pw, ph, gap);
      ctx.add(g, ctx.mat('solar', { clip: true }));
    }
  },
  size: (f) => [(f.cols || 1) * ((f.pw || 1.1) + 0.04), (f.rows || 1) * ((f.ph || 1.72) + 0.04)],
});
HB.register('roofFeatures', {
  id: 'skylight',
  name: 'Skylight',
  hole: true,
  params: [
    { k: 'w', l: 'Width', t: 'num', d: 0.84, step: 0.01 },
    { k: 'h', l: 'Length', t: 'num', d: 1.3, step: 0.01 },
  ],
  build(ctx, f) {
    const w = f.w || 0.84,
      h = f.h || 1.3;
    const fr = ctx.mat('trim_dark', { clip: true }),
      y = -(ctx.roofTh ?? 0.12) - 0.02,
      b = 0.07; // rėmas eina per visą stogo storį
    for (const [x1, z1, x2, z2] of [
      [-w / 2, -h / 2, w / 2, -h / 2 + b],
      [-w / 2, h / 2 - b, w / 2, h / 2],
      [-w / 2, -h / 2 + b, -w / 2 + b, h / 2 - b],
      [w / 2 - b, -h / 2 + b, w / 2, h / 2 - b],
    ])
      ctx.add(ctx.box(x1, y, z1, x2, 0.12, z2), fr);
    ctx.add(ctx.box(-w / 2 + b, 0.09, -h / 2 + b, w / 2 - b, 0.1, h / 2 - b), ctx.glass('_sky'));
  },
  size: (f) => [f.w || 0.84, f.h || 1.3],
});
HB.register('roofFeatures', {
  id: 'chimney',
  name: 'Chimney',
  params: [
    { k: 'w', l: 'Width', t: 'num', d: 0.75, step: 0.01 },
    { k: 'd', l: 'Depth', t: 'num', d: 0.6, step: 0.01 },
    { k: 'h', l: 'Height above roof', t: 'num', d: 1.2, step: 0.05 },
    { k: 'color', l: 'Colour', t: 'color', d: '#474c54' },
  ],
  vertical: true,
  build(ctx, f) {
    // vertical: y up, x/z plan (local to building), y0 = roof surface at the point
    const w = f.w || 0.75,
      d = f.d || 0.6,
      h = f.h || 1.2;
    ctx.add(ctx.wuv(ctx.box(-w / 2, -1.5, -d / 2, w / 2, h, d / 2)), ctx.mat(f.color || '#474c54', { clip: true }));
    ctx.add(ctx.box(-w / 2 - 0.05, h, -d / 2 - 0.05, w / 2 + 0.05, h + 0.12, d / 2 + 0.05), ctx.mat('trim_dark', { clip: true }));
  },
  size: (f) => [f.w || 0.75, f.d || 0.6],
});

/* ---------------- tvoros ---------------- */
HB.register('fences', { id: 'slat', name: 'Slat fence with pillars', d: { h: 1.9, mat: 'slat', post: '#5b626b' }, posts: 0.34, step: 2.6 });
HB.register('fences', {
  id: 'concrete',
  name: 'Concrete fence',
  d: { h: 1.85, mat: 'concrete_fence', post: '#a9a9a3' },
  posts: 0.12,
  step: 2.0,
});
HB.register('fences', {
  id: 'picket',
  name: 'Wooden picket fence',
  d: { h: 1.2, mat: 'wood_clad', post: '#8a6c4a' },
  posts: 0.12,
  step: 2.2,
  picket: true,
});
HB.register('fences', {
  id: 'mesh',
  name: 'Mesh fence',
  d: { h: 1.5, mat: '#3f5f3a', post: '#3f5f3a' },
  posts: 0.06,
  step: 2.5,
  mesh: true,
});

/* ---------------- objektai ----------------
 * { id, name, cat, icon, plan:{r}|{w,d} (plano žymė), params, light?:{...}, build(ctx, p) → kuria į ctx.root }
 * ctx.glow(geometry, [x,y,z], {dist,color}) – šviečiantis paviršius + taškinė šviesa, valdomi objekto `entity` */
const O = (d) => HB.register('objects', d);
const num = (k, l, d, step = 0.05, min, max) => ({ k, l, t: 'num', d, step, min, max });
const col = (k, l, d) => ({ k, l, t: 'color', d });
const mat = (k, l, d, kinds) => ({ k, l, t: 'mat', d, kinds });

O({
  id: 'bollard',
  name: 'Bollard light',
  cat: 'light',
  icon: 'mdi:outdoor-lamp',
  plan: { r: 0.12 },
  light: true,
  params: [num('h', 'Height', 0.55), col('color', 'Body', '#23262b'), num('dist', 'Light distance', 3.8, 0.1)],
  build(ctx, p) {
    const h = p.h ?? 0.55;
    ctx.add(ctx.cyl(0.05, 0.05, h - 0.05, 8).translate(0, (h - 0.05) / 2, 0), ctx.mat(p.color || '#23262b', { rough: 0.5, metal: 0.5 }));
    ctx.glow(ctx.cyl(0.055, 0.055, 0.08, 8).translate(0, h - 0.01, 0), [0, h + 0.07, 0], { dist: p.dist ?? 3.8 });
  },
});
O({
  id: 'wall_sconce',
  name: 'Wall light',
  cat: 'light',
  icon: 'mdi:wall-sconce-flat',
  plan: { w: 0.26, d: 0.12 },
  light: true,
  y: 2.0,
  params: [col('color', 'Body', '#2b2e33'), num('dist', 'Light distance', 4, 0.1)],
  build(ctx, p) {
    ctx.add(ctx.box(-0.13, -0.2, 0, 0.13, 0.2, 0.12), ctx.mat(p.color || '#2b2e33', { rough: 0.5, metal: 0.5 }));
    ctx.glow(ctx.box(-0.09, -0.15, 0.12, 0.09, 0.15, 0.14), [0, 0, 0.45], { dist: p.dist ?? 4 });
  },
});
O({
  id: 'downlight',
  name: 'Downlight (ceiling)',
  cat: 'light',
  icon: 'mdi:ceiling-light',
  plan: { r: 0.1 },
  light: true,
  y: 2.6,
  params: [num('dist', 'Light distance', 4.5, 0.1)],
  build(ctx, p) {
    ctx.glow(ctx.cyl(0.08, 0.08, 0.03, 16), [0, -0.15, 0], { dist: p.dist ?? 4.5 });
  },
});
O({
  id: 'pole_lamp',
  name: 'Lamp post',
  cat: 'light',
  icon: 'mdi:post-lamp',
  plan: { r: 0.15 },
  light: true,
  params: [num('h', 'Height', 3.0, 0.1), col('color', 'Body', '#23262b'), num('dist', 'Light distance', 8, 0.5)],
  build(ctx, p) {
    const h = p.h ?? 3,
      m = ctx.mat(p.color || '#23262b', { rough: 0.5, metal: 0.6 });
    ctx.add(ctx.cyl(0.05, 0.07, h, 8).translate(0, h / 2, 0), m);
    ctx.add(ctx.cyl(0.22, 0.12, 0.08, 12).translate(0, h + 0.3, 0), m);
    ctx.glow(ctx.cyl(0.12, 0.09, 0.26, 12).translate(0, h + 0.13, 0), [0, h, 0], { dist: p.dist ?? 8 });
  },
});
O({
  id: 'uplight',
  name: 'Uplight',
  cat: 'light',
  icon: 'mdi:spotlight-beam',
  plan: { r: 0.1 },
  light: true,
  params: [num('dist', 'Light distance', 5, 0.1)],
  build(ctx, p) {
    ctx.add(ctx.cyl(0.08, 0.08, 0.06, 12).translate(0, 0.03, 0), ctx.mat('#23262b'));
    ctx.glow(ctx.cyl(0.06, 0.06, 0.01, 12).translate(0, 0.065, 0), [0, 0.4, 0], { dist: p.dist ?? 5 });
  },
});
O({
  id: 'string_lights',
  name: 'String lights',
  cat: 'light',
  icon: 'mdi:string-lights',
  plan: { w: 4, d: 0.1 },
  light: true,
  y: 2.4,
  params: [num('len', 'Length', 4, 0.1), num('n', 'Bulbs', 9, 1), num('sag', 'Sag', 0.3, 0.05)],
  build(ctx, p) {
    const L = p.len ?? 4,
      n = Math.max(2, p.n ?? 9),
      s = p.sag ?? 0.3,
      geos = [];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1),
        x = -L / 2 + L * t,
        y = -s * 4 * t * (1 - t);
      geos.push(new ctx.THREE.SphereGeometry(0.045, 8, 6).translate(x, y - 0.06, 0));
    }
    ctx.glow(ctx.merge(geos), [0, -s, 0], { dist: Math.max(3, L * 0.8) });
  },
});

O({
  id: 'floor_lamp',
  name: 'Floor lamp',
  cat: 'light',
  icon: 'mdi:floor-lamp-outline',
  plan: { r: 0.2 },
  light: true,
  params: [
    num('h', 'Height', 1.6),
    col('color', 'Shade', '#efe9dc'),
    col('frame', 'Body', '#2b2e33'),
    num('dist', 'Light distance', 4, 0.1),
  ],
  build(ctx, p) {
    const h = p.h ?? 1.6,
      fm = ctx.mat(p.frame || '#2b2e33', { metal: 0.5, rough: 0.5 });
    ctx.add(ctx.cyl(0.16, 0.16, 0.03, 20).translate(0, 0.015, 0), fm);
    ctx.add(ctx.cyl(0.012, 0.012, h - 0.2, 8).translate(0, (h - 0.2) / 2, 0), fm);
    ctx.add(
      new ctx.THREE.CylinderGeometry(0.14, 0.22, 0.3, 24, 1, true).translate(0, h - 0.12, 0),
      ctx.mat(p.color || '#efe9dc', { side: 2 }),
    );
    ctx.glow(ctx.cyl(0.1, 0.1, 0.02, 16).translate(0, h - 0.24, 0), [0, h - 0.2, 0], { dist: p.dist ?? 4 });
  },
});
O({
  id: 'pendant',
  name: 'Pendant light',
  cat: 'light',
  icon: 'mdi:ceiling-light-multiple-outline',
  plan: { r: 0.2 },
  light: true,
  y: 2.5,
  params: [
    num('drop', 'Cord length', 0.7),
    num('r', 'Shade radius', 0.2, 0.01),
    col('color', 'Shade', '#2b2e33'),
    num('dist', 'Light distance', 4.5, 0.1),
  ],
  build(ctx, p) {
    const dr = p.drop ?? 0.7,
      r = p.r ?? 0.2,
      m = ctx.mat(p.color || '#2b2e33', { side: 2, rough: 0.5, metal: 0.3 });
    ctx.add(ctx.cyl(0.004, 0.004, dr, 6).translate(0, -dr / 2, 0), m, null, false, false);
    ctx.add(ctx.cyl(0.05, 0.05, 0.02, 12).translate(0, -0.01, 0), m);
    ctx.add(new ctx.THREE.CylinderGeometry(0.04, r, r * 0.9, 24, 1, true).translate(0, -dr - r * 0.45, 0), m);
    ctx.glow(new ctx.THREE.SphereGeometry(0.05, 12, 8).translate(0, -dr - r * 0.7, 0), [0, -dr - r, 0], { dist: p.dist ?? 4.5 });
  },
});
O({
  id: 'led_strip',
  name: 'LED strip along the ceiling',
  cat: 'light',
  icon: 'mdi:led-strip-variant',
  plan: { r: 0.2 },
  light: true,
  room: true,
  params: [
    num('drop', 'Below ceiling', 0.08, 0.01, 0),
    col('glow', 'Light colour', '#ffc27a'),
    { k: 'skip', l: 'Skip walls (no., comma-separated)', t: 'text', d: '' },
    num('len', 'Length (if not in a room)', 3, 0.1),
  ],
  build(ctx, p) {
    // eina aplink visą kambarį, kuriame padėta
    const skip = new Set(
        String(p.skip || '')
          .split(',')
          .map((s) => +s.trim())
          .filter(Boolean),
      ),
      L = p.len ?? 3,
      r = ctx.ceiling(p.drop ?? 0.08),
      P = r
        ? r.pts
        : [
            [-L / 2, 0],
            [L / 2, 0],
          ];
    for (let i = 0; i < (r ? P.length : 1); i++)
      if (!skip.has(i + 1)) ctx.strip(P[i], P[(i + 1) % P.length], r ? r.ys[i] : 2.4, p.glow || '#ffc27a');
  },
});

O({
  id: 'tv',
  name: 'TV',
  cat: 'interior',
  icon: 'mdi:television',
  plan: { w: 1.4, d: 0.4 },
  screen: true,
  domain: 'media_player|switch|remote|input_boolean',
  params: [
    num('size', 'Diagonal, inches', 55, 1, 20, 120),
    {
      k: 'mount',
      l: 'Mounting',
      t: 'select',
      d: 'stand',
      opts: [
        ['stand', 'On a cabinet'],
        ['wall', 'On the wall'],
      ],
    },
    num('hh', 'Height above floor', 1, 0.05),
    {
      k: 'show',
      l: 'What to show',
      t: 'select',
      d: 'auto',
      opts: [
        ['auto', 'What is playing (or animation)'],
        ['anim', 'Animation'],
        ['clock', 'Clock'],
        ['image', 'Own picture'],
      ],
    },
    { k: 'url', l: 'Picture address', t: 'text' },
    { k: 'camera', l: 'Show camera', t: 'entity', domain: 'camera' },
  ],
  build(ctx, p) {
    const w = (p.size ?? 55) * 0.0221,
      h = (w * 9) / 16,
      wall = p.mount === 'wall',
      y = wall ? (p.hh ?? 1) : 0.52,
      z = wall ? 0 : 0.02,
      m = ctx.mat('#101215', { rough: 0.35, metal: 0.4 });
    if (!wall) {
      const c = Math.max(1.4, w + 0.04) / 2; // spintelė ir kojelė
      ctx.add(ctx.wuv(ctx.box(-c, 0.06, -0.2, c, 0.45, 0.2)), ctx.mat('wood_clad', { rough: 0.7 }));
      ctx.add(ctx.box(-c + 0.05, 0, -0.16, c - 0.05, 0.06, 0.16), m);
      ctx.add(ctx.box(-0.22, 0.45, -0.1, 0.22, 0.47, 0.14), m);
      ctx.add(ctx.box(-0.04, 0.46, -0.02, 0.04, y + 0.05, 0.02), m);
    }
    ctx.add(ctx.box(-w / 2 - 0.015, y - 0.015, z - 0.025, w / 2 + 0.015, y + h + 0.015, z + 0.025), m);
    ctx.screen(w, h, [0, y + h / 2, z + 0.027]);
  },
});

/* ---------------- indoor furniture ----------------
 * Front of every piece faces +z (the rotation handle in the plan is at the back, −z). */
const sel = (k, l, d, opts) => ({ k, l, t: 'select', d, opts });
const flag = (k, l, d) => ({ k, l, t: 'bool', d });
const soft = (ctx, c) => ctx.mat(c, { rough: 0.95 });
const woodM = (ctx, c) => ctx.mat(c, { rough: 0.7 });
const metalM = (ctx) => ctx.mat('#b8bcc0', { metal: 0.8, rough: 0.3 });
const gapM = (ctx) => ctx.mat('#1d1f22', { rough: 0.8 });
const ceramic = (ctx, c) => ctx.mat(c || '#f4f4f2', { rough: 0.2 });
// four square legs inside a rectangle
const legs = (ctx, x1, z1, x2, z2, h, s, m, g) => {
  for (const x of [x1 + s / 2, x2 - s / 2])
    for (const z of [z1 + s / 2, z2 - s / 2]) ctx.add(ctx.box(x - s / 2, 0, z - s / 2, x + s / 2, h, z + s / 2), m, g);
};
// rounded cushion / pillow
const pillow = (ctx, x, y, z, sx, sy, sz, m, g) =>
  ctx.add(new ctx.THREE.SphereGeometry(1, 16, 10).scale(sx, sy, sz).translate(x, y, z), m, g);
// group placed at (x, z) and turned by a (radians) – for chairs around a table
const place = (ctx, x, z, a) => {
  const g = new ctx.THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = a;
  ctx.root.add(g);
  return g;
};
function chairShape(ctx, m, fm, g) {
  ctx.add(ctx.box(-0.22, 0.43, -0.21, 0.22, 0.48, 0.23), m, g);
  ctx.add(ctx.box(-0.21, 0.48, -0.22, 0.21, 0.92, -0.18), m, g);
  legs(ctx, -0.21, -0.21, 0.21, 0.21, 0.43, 0.04, fm, g);
}
function officeChair(ctx, m, g) {
  const fm = ctx.mat('#2b2e33', { metal: 0.5, rough: 0.5 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.bar([0, 0.06, 0], [Math.sin(a) * 0.3, 0.04, Math.cos(a) * 0.3], 0.03, 0.04, fm, g);
  }
  ctx.add(ctx.cyl(0.025, 0.025, 0.4, 8).translate(0, 0.25, 0), fm, g);
  ctx.add(ctx.box(-0.25, 0.45, -0.22, 0.25, 0.53, 0.25), m, g);
  ctx.add(ctx.box(-0.23, 0.6, -0.27, 0.23, 1.1, -0.2), m, g);
  ctx.add(ctx.box(-0.03, 0.45, -0.27, 0.03, 0.62, -0.22), fm, g);
}
function bedShape(ctx, p, w0, g) {
  const w = p.w ?? w0,
    L = (p.len ?? 2) + 0.06,
    z0 = -L / 2,
    zb = z0 + 0.06,
    fm = woodM(ctx, p.frame || '#8a6c4a'),
    sm = soft(ctx, p.color || '#c9d3dc'),
    wm = soft(ctx, '#f3f1ec');
  ctx.add(ctx.box(-w / 2, 0, z0, w / 2, 0.95, zb), fm, g); // headboard
  ctx.add(ctx.box(-w / 2, 0.1, zb, w / 2, 0.32, L / 2), fm, g);
  legs(ctx, -w / 2, zb, w / 2, L / 2, 0.1, 0.06, fm, g);
  ctx.add(ctx.box(-w / 2 + 0.02, 0.32, zb + 0.01, w / 2 - 0.02, 0.52, L / 2 - 0.02), wm, g); // mattress
  ctx.add(ctx.box(-w / 2 - 0.015, 0.4, zb + 0.6, w / 2 + 0.015, 0.57, L / 2 + 0.015), sm, g); // duvet
  const n = w >= 1.2 ? 2 : 1,
    pw = (w - 0.1) / n;
  for (let i = 0; i < n; i++) pillow(ctx, -w / 2 + 0.05 + pw * (i + 0.5), 0.59, zb + 0.3, pw / 2 - 0.04, 0.07, 0.2, wm, g);
}
const bedParams = (w) => [
  num('w', 'Width', w),
  num('len', 'Length', 2),
  col('color', 'Bedding', '#c9d3dc'),
  col('frame', 'Frame', '#8a6c4a'),
];
// sofa / armchair: straight, or with a chaise on the left / right
function sofaShape(ctx, p, w, d, corner) {
  const m = soft(ctx, p.color || '#7d8794'),
    cm = soft(ctx, p.color2 || p.color || '#7d8794'),
    lm = ctx.mat(p.legs || '#2b2e33', { rough: 0.6 }),
    D = corner ? Math.max(d + 0.5, p.len ?? 1.6) : d,
    z0 = -D / 2,
    arm = 0.16,
    back = 0.2,
    cw = Math.min(0.95, w / 2),
    s = corner === 'left' ? -1 : 1,
    B = (x1, y1, z1, x2, y2, z2, mm) => ctx.add(ctx.box(...(s > 0 ? [x1, y1, z1, x2, y2, z2] : [-x2, y1, z1, -x1, y2, z2])), mm);
  B(-w / 2, 0.1, z0, w / 2, 0.42, z0 + d, m);
  B(-w / 2, 0.42, z0, w / 2, 0.85, z0 + back, m);
  B(-w / 2, 0.42, z0, -w / 2 + arm, 0.64, z0 + d, m);
  if (corner) {
    B(w / 2 - cw, 0.1, z0 + d, w / 2, 0.42, D / 2, m);
    B(w / 2 - arm, 0.42, z0, w / 2, 0.64, D / 2, m);
    B(w / 2 - cw + 0.01, 0.42, z0 + d, w / 2 - arm - 0.01, 0.55, D / 2 - 0.01, cm);
  } else B(w / 2 - arm, 0.42, z0, w / 2, 0.64, z0 + d, m);
  const iw = w - 2 * arm,
    n = Math.max(1, Math.round(iw / 0.75)),
    sw = iw / n;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + arm + i * sw;
    B(x + 0.01, 0.42, z0 + back, x + sw - 0.01, 0.55, z0 + d - 0.01, cm);
    B(x + 0.02, 0.55, z0 + back, x + sw - 0.02, 0.82, z0 + back + 0.14, cm);
  }
  for (const [x, z] of [
    [-w / 2 + 0.06, z0 + 0.06],
    [w / 2 - 0.06, z0 + 0.06],
    [-w / 2 + 0.06, z0 + d - 0.06],
    [w / 2 - 0.06, (corner ? D / 2 : z0 + d) - 0.06],
  ])
    ctx.add(ctx.cyl(0.025, 0.02, 0.1, 8).translate(s * x, 0.05, z), lm);
}
// cabinet with drawers (dresser, nightstand)
function drawersShape(ctx, w, d, h, n, color) {
  const m = woodM(ctx, color),
    g = gapM(ctx),
    hm = metalM(ctx),
    y0 = 0.08;
  ctx.add(ctx.box(-w / 2, y0, -d / 2, w / 2, h, d / 2 - 0.01), m);
  legs(ctx, -w / 2 + 0.02, -d / 2 + 0.02, w / 2 - 0.02, d / 2 - 0.03, y0, 0.04, m);
  for (let i = 0; i < n; i++) {
    const a = y0 + ((h - y0) * i) / n,
      b = y0 + ((h - y0) * (i + 1)) / n;
    if (i) ctx.add(ctx.box(-w / 2, a - 0.003, d / 2 - 0.01, w / 2, a + 0.003, d / 2 - 0.006), g);
    ctx.add(
      ctx.box(-Math.min(0.1, w / 5), (a + b) / 2 - 0.008, d / 2 - 0.01, Math.min(0.1, w / 5), (a + b) / 2 + 0.008, d / 2 + 0.015),
      hm,
    );
  }
}

O({
  id: 'bed',
  name: 'Single bed',
  cat: 'interior',
  icon: 'mdi:bed-single',
  plan: { w: 0.9, d: 2.06 },
  params: bedParams(0.9),
  footprint: (p) => [p.w ?? 0.9, (p.len ?? 2) + 0.06],
  build(ctx, p) {
    bedShape(ctx, p, 0.9);
  },
});
O({
  id: 'bed_double',
  name: 'Double bed',
  cat: 'interior',
  icon: 'mdi:bed-king',
  plan: { w: 1.6, d: 2.06 },
  params: bedParams(1.6),
  footprint: (p) => [p.w ?? 1.6, (p.len ?? 2) + 0.06],
  build(ctx, p) {
    bedShape(ctx, p, 1.6);
  },
});
O({
  id: 'bunk_bed',
  name: 'Bunk bed',
  cat: 'interior',
  icon: 'mdi:bunk-bed',
  plan: { w: 0.9, d: 2.06 },
  params: bedParams(0.9),
  footprint: (p) => [p.w ?? 0.9, (p.len ?? 2) + 0.06],
  build(ctx, p) {
    const w = p.w ?? 0.9,
      L = (p.len ?? 2) + 0.06,
      fm = woodM(ctx, p.frame || '#8a6c4a');
    bedShape(ctx, p, 0.9);
    const up = place(ctx, 0, 0, 0);
    up.position.y = 1.0;
    bedShape(ctx, p, 0.9, up);
    for (const x of [-w / 2 + 0.03, w / 2 - 0.03])
      for (const z of [-L / 2 + 0.03, L / 2 - 0.03]) ctx.add(ctx.box(x - 0.03, 0, z - 0.03, x + 0.03, 1.95, z + 0.03), fm);
    ctx.add(ctx.box(w / 2 - 0.04, 1.5, -L / 2 + 0.06, w / 2, 1.57, L / 2 - 0.5), fm); // rail
    for (let i = 1; i <= 4; i++) ctx.add(ctx.box(w / 2 - 0.02, 0.25 * i, L / 2 - 0.45, w / 2 + 0.02, 0.25 * i + 0.03, L / 2 - 0.05), fm); // ladder
  },
});
O({
  id: 'nightstand',
  name: 'Nightstand',
  cat: 'interior',
  icon: 'mdi:dresser-outline',
  plan: { w: 0.45, d: 0.4 },
  params: [num('w', 'Width', 0.45), num('d', 'Depth', 0.4), num('h', 'Height', 0.5), col('color', 'Colour', '#8a6c4a')],
  build(ctx, p) {
    drawersShape(ctx, p.w ?? 0.45, p.d ?? 0.4, p.h ?? 0.5, 2, p.color || '#8a6c4a');
  },
});
O({
  id: 'dresser',
  name: 'Chest of drawers',
  cat: 'interior',
  icon: 'mdi:dresser',
  plan: { w: 1, d: 0.45 },
  params: [
    num('w', 'Width', 1),
    num('d', 'Depth', 0.45),
    num('h', 'Height', 0.85),
    num('n', 'Drawers', 4, 1, 1, 8),
    col('color', 'Colour', '#ece9e2'),
  ],
  build(ctx, p) {
    drawersShape(ctx, p.w ?? 1, p.d ?? 0.45, p.h ?? 0.85, p.n ?? 4, p.color || '#ece9e2');
  },
});
O({
  id: 'wardrobe',
  name: 'Wardrobe',
  cat: 'interior',
  icon: 'mdi:wardrobe-outline',
  plan: { w: 1.2, d: 0.6 },
  params: [num('w', 'Width', 1.2), num('d', 'Depth', 0.6), num('h', 'Height', 2.2), col('color', 'Colour', '#ece9e2')],
  build(ctx, p) {
    const w = p.w ?? 1.2,
      d = p.d ?? 0.6,
      h = p.h ?? 2.2,
      g = gapM(ctx),
      hm = metalM(ctx),
      n = Math.max(1, Math.round(w / 0.5));
    ctx.add(ctx.box(-w / 2, 0.06, -d / 2, w / 2, h, d / 2 - 0.01), woodM(ctx, p.color || '#ece9e2'));
    ctx.add(ctx.box(-w / 2 + 0.02, 0, -d / 2, w / 2 - 0.02, 0.06, d / 2 - 0.04), g);
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + (w * i) / n;
      if (i) ctx.add(ctx.box(x - 0.003, 0.06, d / 2 - 0.01, x + 0.003, h, d / 2 - 0.006), g);
      const hx = i % 2 ? x + 0.05 : x + w / n - 0.05;
      ctx.add(ctx.box(hx - 0.008, h * 0.45, d / 2 - 0.01, hx + 0.008, h * 0.45 + 0.3, d / 2 + 0.02), hm);
    }
  },
});
O({
  id: 'bookshelf',
  name: 'Bookshelf',
  cat: 'interior',
  icon: 'mdi:bookshelf',
  plan: { w: 0.9, d: 0.32 },
  params: [
    num('w', 'Width', 0.9),
    num('d', 'Depth', 0.32),
    num('h', 'Height', 2),
    num('n', 'Shelves', 5, 1, 1, 10),
    col('color', 'Colour', '#ece9e2'),
    flag('books', 'With books', true),
  ],
  build(ctx, p) {
    const w = p.w ?? 0.9,
      d = p.d ?? 0.32,
      h = p.h ?? 2,
      n = Math.max(1, p.n ?? 5),
      t = 0.02,
      m = woodM(ctx, p.color || '#ece9e2'),
      gap = (h - 0.08 - t) / n,
      rnd = ctx.rnd;
    ctx.add(ctx.box(-w / 2, 0, -d / 2, -w / 2 + t, h, d / 2), m);
    ctx.add(ctx.box(w / 2 - t, 0, -d / 2, w / 2, h, d / 2), m);
    ctx.add(ctx.box(-w / 2 + t, h - t, -d / 2, w / 2 - t, h, d / 2), m);
    ctx.add(ctx.box(-w / 2 + t, 0, -d / 2, w / 2 - t, 0.08, d / 2), m);
    ctx.add(ctx.box(-w / 2 + t, 0, -d / 2, w / 2 - t, h, -d / 2 + 0.01), m);
    for (let i = 1; i < n; i++) ctx.add(ctx.box(-w / 2 + t, 0.08 + gap * i - t / 2, -d / 2, w / 2 - t, 0.08 + gap * i + t / 2, d / 2), m);
    if (p.books === false) return;
    const pal = ['#7a2f2a', '#2f4f7a', '#3d6b47', '#c9a227', '#e4e0d8', '#4a4f56'],
      geos = pal.map(() => []);
    for (let i = 0; i < n; i++) {
      const y = 0.08 + gap * i + (i ? t / 2 : 0);
      for (let x = -w / 2 + t + 0.01; x < w / 2 - t - 0.05;) {
        if (rnd() < 0.1) {
          x += 0.05 + rnd() * 0.12;
          continue;
        }
        const bw = 0.02 + rnd() * 0.035,
          bh = Math.min(gap - 0.03, gap * (0.55 + rnd() * 0.3));
        geos[(rnd() * pal.length) | 0].push(ctx.box(x, y, -d / 2 + 0.03, x + bw, y + bh, -d / 2 + 0.03 + d * 0.75));
        x += bw + 0.003;
      }
    }
    geos.forEach((g, i) => g.length && ctx.add(ctx.merge(g), ctx.mat(pal[i], { rough: 0.8 })));
  },
});
O({
  id: 'sofa_in',
  name: 'Sofa',
  cat: 'interior',
  icon: 'mdi:sofa',
  plan: { w: 2.2, d: 0.95 },
  params: [
    num('w', 'Length', 2.2),
    num('d', 'Depth', 0.95),
    sel('shape', 'Shape', 'straight', [
      ['straight', 'Straight'],
      ['right', 'Corner, chaise on the right'],
      ['left', 'Corner, chaise on the left'],
    ]),
    num('len', 'Chaise length', 1.6),
    col('color', 'Upholstery', '#7d8794'),
    col('color2', 'Cushions', '#7d8794'),
  ],
  footprint: (p) => [p.w ?? 2.2, p.shape && p.shape !== 'straight' ? Math.max((p.d ?? 0.95) + 0.5, p.len ?? 1.6) : (p.d ?? 0.95)],
  build(ctx, p) {
    sofaShape(ctx, p, p.w ?? 2.2, p.d ?? 0.95, p.shape && p.shape !== 'straight' ? p.shape : null);
  },
});
O({
  id: 'armchair',
  name: 'Armchair',
  cat: 'interior',
  icon: 'mdi:sofa-single',
  plan: { w: 0.85, d: 0.85 },
  params: [num('w', 'Width', 0.85), num('d', 'Depth', 0.85), col('color', 'Upholstery', '#a3876a')],
  build(ctx, p) {
    sofaShape(ctx, p, p.w ?? 0.85, p.d ?? 0.85, null);
  },
});
O({
  id: 'chair',
  name: 'Chair',
  cat: 'interior',
  icon: 'mdi:chair-school',
  plan: { w: 0.45, d: 0.45 },
  params: [col('color', 'Colour', '#e4e0d8'), col('frame', 'Legs', '#8a6c4a')],
  build(ctx, p) {
    chairShape(ctx, woodM(ctx, p.color || '#e4e0d8'), woodM(ctx, p.frame || '#8a6c4a'));
  },
});
O({
  id: 'dining_table',
  name: 'Dining table with chairs',
  cat: 'interior',
  icon: 'mdi:table-furniture',
  plan: { w: 1.6, d: 1.8 },
  params: [
    num('w', 'Length', 1.6),
    num('d', 'Width', 0.9),
    num('n', 'Chairs', 6, 1, 0, 12),
    col('color', 'Table', '#8a6c4a'),
    col('chair', 'Chairs', '#e4e0d8'),
    col('frame', 'Chair legs', '#2b2e33'),
  ],
  footprint: (p) => {
    const w = p.w ?? 1.6,
      side = Math.max(1, Math.floor((w - 0.1) / 0.55)),
      n = p.n ?? 6;
    return [w + (n > 2 * side ? 0.9 : 0), (p.d ?? 0.9) + (n ? 0.9 : 0)];
  },
  build(ctx, p) {
    const w = p.w ?? 1.6,
      d = p.d ?? 0.9,
      n = Math.max(0, p.n ?? 6),
      tm = woodM(ctx, p.color || '#8a6c4a'),
      cm = woodM(ctx, p.chair || '#e4e0d8'),
      fm = ctx.mat(p.frame || '#2b2e33', { metal: 0.4, rough: 0.5 });
    ctx.add(ctx.box(-w / 2, 0.72, -d / 2, w / 2, 0.76, d / 2), tm);
    legs(ctx, -w / 2 + 0.05, -d / 2 + 0.05, w / 2 - 0.05, d / 2 - 0.05, 0.72, 0.06, tm);
    const most = Math.max(1, Math.floor((w - 0.1) / 0.55)),
      a = Math.min(most, Math.ceil(n / 2)),
      b = Math.min(most, n - a),
      ends = Math.min(2, n - a - b);
    const row = (k, z, rot) => {
      for (let i = 0; i < k; i++) chairShape(ctx, cm, fm, place(ctx, -w / 2 + (w * (i + 0.5)) / k, z, rot));
    };
    row(a, d / 2 + 0.15, Math.PI);
    row(b, -d / 2 - 0.15, 0);
    if (ends > 0) chairShape(ctx, cm, fm, place(ctx, w / 2 + 0.15, 0, -Math.PI / 2));
    if (ends > 1) chairShape(ctx, cm, fm, place(ctx, -w / 2 - 0.15, 0, Math.PI / 2));
  },
});
O({
  id: 'coffee_table',
  name: 'Coffee table',
  cat: 'interior',
  icon: 'mdi:table',
  plan: { w: 1.1, d: 0.6 },
  params: [
    num('w', 'Length', 1.1),
    num('d', 'Width', 0.6),
    num('h', 'Height', 0.42),
    sel('shape', 'Shape', 'rect', [
      ['rect', 'Rectangular'],
      ['round', 'Round'],
    ]),
    col('color', 'Colour', '#8a6c4a'),
  ],
  footprint: (p) => (p.shape === 'round' ? [p.w ?? 1.1, p.w ?? 1.1] : [p.w ?? 1.1, p.d ?? 0.6]),
  build(ctx, p) {
    const w = p.w ?? 1.1,
      d = p.d ?? 0.6,
      h = p.h ?? 0.42,
      m = woodM(ctx, p.color || '#8a6c4a');
    if (p.shape === 'round') {
      ctx.add(ctx.cyl(w / 2, w / 2, 0.04, 32).translate(0, h - 0.02, 0), m);
      ctx.add(ctx.cyl(w * 0.15, w * 0.2, h - 0.04, 16).translate(0, (h - 0.04) / 2, 0), m);
      return;
    }
    ctx.add(ctx.box(-w / 2, h - 0.04, -d / 2, w / 2, h, d / 2), m);
    ctx.add(ctx.box(-w / 2 + 0.06, 0.1, -d / 2 + 0.06, w / 2 - 0.06, 0.12, d / 2 - 0.06), m);
    legs(ctx, -w / 2 + 0.03, -d / 2 + 0.03, w / 2 - 0.03, d / 2 - 0.03, h - 0.04, 0.05, m);
  },
});
O({
  id: 'desk',
  name: 'Desk',
  cat: 'interior',
  icon: 'mdi:desk',
  plan: { w: 1.4, d: 0.7 },
  params: [
    num('w', 'Length', 1.4),
    num('d', 'Depth', 0.7),
    col('color', 'Worktop', '#ece9e2'),
    col('frame', 'Legs', '#2b2e33'),
    flag('monitor', 'Monitor', true),
    flag('chair', 'Office chair', true),
  ],
  build(ctx, p) {
    const w = p.w ?? 1.4,
      d = p.d ?? 0.7,
      fm = ctx.mat(p.frame || '#2b2e33', { metal: 0.5, rough: 0.5 }),
      dk = ctx.mat('#15171a', { rough: 0.4 });
    ctx.add(ctx.box(-w / 2, 0.72, -d / 2, w / 2, 0.75, d / 2), woodM(ctx, p.color || '#ece9e2'));
    legs(ctx, -w / 2 + 0.03, -d / 2 + 0.03, w / 2 - 0.03, d / 2 - 0.03, 0.72, 0.04, fm);
    if (p.monitor !== false) {
      ctx.add(ctx.box(-0.12, 0.75, -d / 2 + 0.06, 0.12, 0.76, -d / 2 + 0.22), dk);
      ctx.add(ctx.box(-0.03, 0.76, -d / 2 + 0.1, 0.03, 0.96, -d / 2 + 0.13), dk);
      ctx.add(ctx.box(-0.3, 0.92, -d / 2 + 0.13, 0.3, 1.27, -d / 2 + 0.15), dk);
      ctx.add(ctx.box(-0.22, 0.75, 0.0, 0.22, 0.765, 0.15), dk); // keyboard
    }
    if (p.chair !== false) officeChair(ctx, soft(ctx, '#3a3d42'), place(ctx, 0, d / 2 + 0.1, Math.PI));
  },
});
O({
  id: 'rug',
  name: 'Rug',
  cat: 'interior',
  icon: 'mdi:rug',
  plan: { w: 2, d: 1.4 },
  params: [
    num('w', 'Length', 2),
    num('d', 'Width', 1.4),
    sel('shape', 'Shape', 'rect', [
      ['rect', 'Rectangular'],
      ['round', 'Round'],
    ]),
    col('color', 'Colour', '#b9a68a'),
  ],
  footprint: (p) => (p.shape === 'round' ? [p.w ?? 2, p.w ?? 2] : [p.w ?? 2, p.d ?? 1.4]),
  build(ctx, p) {
    const w = p.w ?? 2,
      d = p.d ?? 1.4,
      m = soft(ctx, p.color || '#b9a68a');
    ctx.add(
      p.shape === 'round' ? ctx.cyl(w / 2, w / 2, 0.012, 40).translate(0, 0.006, 0) : ctx.box(-w / 2, 0, -d / 2, w / 2, 0.012, d / 2),
      m,
      null,
      false,
      true,
    );
  },
});

O({
  id: 'kitchen',
  name: 'Kitchen units',
  cat: 'kitchen',
  icon: 'mdi:countertop-outline',
  plan: { w: 3, d: 0.62 },
  params: [
    num('w', 'Length', 3),
    num('d', 'Depth', 0.62),
    col('color', 'Fronts', '#f1efea'),
    col('top', 'Worktop', '#3a3d42'),
    flag('upper', 'Wall cabinets', true),
    flag('sink', 'Sink', true),
    flag('hob', 'Hob and oven', true),
  ],
  build(ctx, p) {
    const w = p.w ?? 3,
      d = p.d ?? 0.62,
      fm = ctx.mat(p.color || '#f1efea', { rough: 0.5 }),
      g = gapM(ctx),
      hm = metalM(ctx),
      dk = ctx.mat('#15171a', { rough: 0.2, metal: 0.3 }),
      n = Math.max(1, Math.round(w / 0.6)),
      fz = d / 2 - 0.02;
    ctx.add(ctx.box(-w / 2 + 0.02, 0, -d / 2, w / 2 - 0.02, 0.1, fz - 0.04), g);
    ctx.add(ctx.box(-w / 2, 0.1, -d / 2, w / 2, 0.86, fz), fm);
    ctx.add(ctx.box(-w / 2, 0.86, -d / 2, w / 2, 0.9, d / 2), ctx.mat(p.top || '#3a3d42', { rough: 0.35 }));
    ctx.add(ctx.box(-w / 2, 0.663, fz, w / 2, 0.669, fz + 0.004), g);
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + (w * i) / n,
        xc = x + w / n / 2;
      if (i) ctx.add(ctx.box(x - 0.003, 0.1, fz, x + 0.003, 0.86, fz + 0.004), g);
      ctx.add(ctx.box(xc - 0.08, 0.76, fz, xc + 0.08, 0.775, fz + 0.025), hm);
    }
    const two = w >= 1.4,
      sx = two ? w * 0.25 : 0,
      hx = -w * 0.25;
    if (p.upper !== false) {
      const zu = -d / 2 + 0.35;
      ctx.add(ctx.box(-w / 2, 1.45, -d / 2, w / 2, 2.15, zu), fm);
      for (let i = 0; i < n; i++) {
        const x = -w / 2 + (w * i) / n;
        if (i) ctx.add(ctx.box(x - 0.003, 1.45, zu, x + 0.003, 2.15, zu + 0.004), g);
        ctx.add(ctx.box(x + w / n / 2 - 0.08, 1.48, zu, x + w / n / 2 + 0.08, 1.495, zu + 0.025), hm);
      }
    }
    if (p.sink !== false) {
      const st = ctx.mat('#c9ced6', { metal: 0.8, rough: 0.25 });
      ctx.add(ctx.box(sx - 0.27, 0.9, -0.2, sx + 0.27, 0.905, 0.2), st);
      ctx.add(ctx.box(sx - 0.23, 0.905, -0.16, sx + 0.23, 0.907, 0.16), ctx.mat('#7d838b', { metal: 0.6, rough: 0.4 }));
      ctx.add(ctx.cyl(0.015, 0.018, 0.3, 10).translate(sx, 1.05, -0.24), st);
      ctx.add(ctx.box(sx - 0.012, 1.18, -0.24, sx + 0.012, 1.2, -0.08), st);
    }
    if (p.hob !== false && (two || p.sink === false)) {
      const x = two ? hx : 0,
        rm = ctx.mat('#4a4f56', { rough: 0.5 });
      ctx.add(ctx.box(x - 0.29, 0.9, -0.25, x + 0.29, 0.906, 0.25), dk);
      for (const [a, b, r] of [
        [-0.14, -0.1, 0.09],
        [0.14, -0.1, 0.07],
        [-0.14, 0.12, 0.07],
        [0.14, 0.12, 0.09],
      ])
        ctx.add(new ctx.THREE.RingGeometry(r - 0.012, r, 28).rotateX(-Math.PI / 2).translate(x + a, 0.907, b), rm, null, false, false);
      ctx.add(ctx.box(x - 0.28, 0.16, fz, x + 0.28, 0.64, fz + 0.006), dk); // oven door
      ctx.add(ctx.box(x - 0.2, 0.58, fz, x + 0.2, 0.595, fz + 0.03), hm);
    }
  },
});
O({
  id: 'fridge',
  name: 'Fridge',
  cat: 'kitchen',
  icon: 'mdi:fridge-outline',
  plan: { w: 0.6, d: 0.65 },
  params: [num('w', 'Width', 0.6), num('h', 'Height', 1.85), col('color', 'Colour', '#e9eaec')],
  build(ctx, p) {
    const w = p.w ?? 0.6,
      h = p.h ?? 1.85,
      m = ctx.mat(p.color || '#e9eaec', { rough: 0.3, metal: 0.2 }),
      hm = metalM(ctx),
      split = h * 0.62;
    ctx.add(ctx.box(-w / 2, 0.02, -0.32, w / 2, h, 0.32), m);
    ctx.add(ctx.box(-w / 2, split - 0.004, 0.32, w / 2, split + 0.004, 0.324), gapM(ctx));
    ctx.add(ctx.box(w / 2 - 0.06, split + 0.08, 0.32, w / 2 - 0.04, split + 0.45, 0.35), hm);
    ctx.add(ctx.box(w / 2 - 0.06, split - 0.4, 0.32, w / 2 - 0.04, split - 0.08, 0.35), hm);
  },
});
O({
  id: 'washing_machine',
  name: 'Washing machine',
  cat: 'kitchen',
  icon: 'mdi:washing-machine',
  plan: { w: 0.6, d: 0.6 },
  params: [col('color', 'Colour', '#f2f2f0')],
  build(ctx, p) {
    ctx.add(ctx.box(-0.3, 0, -0.3, 0.3, 0.85, 0.29), ctx.mat(p.color || '#f2f2f0', { rough: 0.35 }));
    ctx.add(ctx.box(-0.28, 0.74, 0.29, 0.28, 0.82, 0.3), ctx.mat('#d9dcdf', { rough: 0.5 }));
    ctx.add(
      ctx
        .cyl(0.18, 0.18, 0.03, 28)
        .rotateX(Math.PI / 2)
        .translate(0, 0.45, 0.3),
      ctx.mat('#b8bcc0', { metal: 0.7, rough: 0.3 }),
    );
    ctx.add(
      ctx
        .cyl(0.13, 0.13, 0.035, 28)
        .rotateX(Math.PI / 2)
        .translate(0, 0.45, 0.305),
      ctx.mat('#2a3440', { rough: 0.1, metal: 0.4 }),
    );
  },
});
O({
  id: 'toilet',
  name: 'Toilet',
  cat: 'kitchen',
  icon: 'mdi:toilet',
  plan: { w: 0.4, d: 0.65 },
  params: [col('color', 'Colour', '#f4f4f2')],
  build(ctx, p) {
    const m = ceramic(ctx, p.color);
    ctx.add(ctx.box(-0.19, 0.38, -0.33, 0.19, 0.78, -0.17), m);
    ctx.add(ctx.cyl(0.18, 0.13, 0.4, 24).scale(1, 1, 1.3).translate(0, 0.2, 0.05), m);
    ctx.add(ctx.cyl(0.19, 0.19, 0.03, 24).scale(1, 1, 1.3).translate(0, 0.415, 0.06), m);
    ctx.add(ctx.cyl(0.12, 0.12, 0.004, 20).scale(1, 1, 1.25).translate(0, 0.432, 0.07), ctx.mat('#c9ced2', { rough: 0.2 }));
  },
});
O({
  id: 'washbasin',
  name: 'Washbasin',
  cat: 'kitchen',
  icon: 'mdi:faucet',
  plan: { w: 0.8, d: 0.48 },
  params: [
    num('w', 'Width', 0.8),
    col('color', 'Cabinet', '#8a6c4a'),
    flag('cabinet', 'With cabinet', true),
    flag('mirror', 'Mirror', true),
  ],
  build(ctx, p) {
    const w = p.w ?? 0.8,
      d = 0.48,
      m = ceramic(ctx),
      st = ctx.mat('#c9ced6', { metal: 0.8, rough: 0.25 });
    if (p.cabinet !== false) {
      ctx.add(ctx.box(-w / 2 + 0.01, 0.3, -d / 2, w / 2 - 0.01, 0.8, d / 2 - 0.02), woodM(ctx, p.color || '#8a6c4a'));
      ctx.add(ctx.box(-0.003, 0.3, d / 2 - 0.02, 0.003, 0.8, d / 2 - 0.016), gapM(ctx));
    } else ctx.add(ctx.cyl(0.08, 0.1, 0.8, 16).translate(0, 0.4, -0.08), m);
    ctx.add(ctx.box(-w / 2, 0.8, -d / 2, w / 2, 0.86, d / 2), m);
    ctx.add(
      ctx
        .cyl(1, 1, 0.004, 28)
        .scale(w / 2 - 0.1, 1, d / 2 - 0.1)
        .translate(0, 0.862, 0.03),
      ctx.mat('#d5d9dd', { rough: 0.15 }),
    );
    ctx.add(ctx.cyl(0.015, 0.018, 0.16, 10).translate(0, 0.94, -d / 2 + 0.06), st);
    ctx.add(ctx.box(-0.012, 1.0, -d / 2 + 0.06, 0.012, 1.02, -d / 2 + 0.17), st);
    if (p.mirror !== false)
      ctx.add(ctx.box(-w / 2 + 0.03, 1.1, -d / 2, w / 2 - 0.03, 1.85, -d / 2 + 0.02), ctx.mat('#dfe6ec', { metal: 1, rough: 0.04 }));
  },
});
O({
  id: 'bathtub',
  name: 'Bathtub',
  cat: 'kitchen',
  icon: 'mdi:bathtub-outline',
  plan: { w: 1.7, d: 0.75 },
  params: [num('w', 'Length', 1.7), num('d', 'Width', 0.75), col('color', 'Colour', '#f4f4f2')],
  build(ctx, p) {
    const w = p.w ?? 1.7,
      d = p.d ?? 0.75,
      h = 0.58,
      t = 0.07,
      m = ceramic(ctx, p.color),
      st = ctx.mat('#c9ced6', { metal: 0.8, rough: 0.25 });
    ctx.add(ctx.box(-w / 2, 0, -d / 2, w / 2, h, -d / 2 + t), m);
    ctx.add(ctx.box(-w / 2, 0, d / 2 - t, w / 2, h, d / 2), m);
    ctx.add(ctx.box(-w / 2, 0, -d / 2 + t, -w / 2 + t, h, d / 2 - t), m);
    ctx.add(ctx.box(w / 2 - t, 0, -d / 2 + t, w / 2, h, d / 2 - t), m);
    ctx.add(ctx.box(-w / 2 + t, 0, -d / 2 + t, w / 2 - t, 0.12, d / 2 - t), m);
    ctx.add(ctx.cyl(0.015, 0.015, 0.14, 10).translate(-w / 2 + 0.035, h + 0.07, 0), st);
    ctx.add(ctx.box(-w / 2 + 0.03, h + 0.13, -0.012, -w / 2 + 0.16, h + 0.15, 0.012), st);
  },
});
O({
  id: 'shower',
  name: 'Shower',
  cat: 'kitchen',
  icon: 'mdi:shower-head',
  plan: { w: 0.9, d: 0.9 },
  params: [num('w', 'Width', 0.9), num('d', 'Depth', 0.9), num('h', 'Glass height', 2, 0.05)],
  build(ctx, p) {
    const w = p.w ?? 0.9,
      d = p.d ?? 0.9,
      h = p.h ?? 2,
      st = ctx.mat('#c9ced6', { metal: 0.8, rough: 0.25 }),
      gm = ctx.mat('#d6e6ec', { transparent: 0.22, rough: 0.05, metal: 0.1 });
    ctx.add(ctx.box(-w / 2, 0, -d / 2, w / 2, 0.05, d / 2), ceramic(ctx));
    ctx.add(ctx.cyl(0.04, 0.04, 0.004, 16).translate(0, 0.052, 0), ctx.mat('#7d838b', { metal: 0.6 }));
    ctx.add(ctx.box(-w / 2, 0.05, d / 2 - 0.01, w / 2, h, d / 2), gm, null, false, false);
    ctx.add(ctx.box(w / 2 - 0.01, 0.05, -d / 2, w / 2, h, d / 2 - 0.01), gm, null, false, false);
    ctx.add(ctx.box(-w / 2, h - 0.02, d / 2 - 0.015, w / 2, h, d / 2 + 0.005), st);
    ctx.add(ctx.cyl(0.012, 0.012, 1.2, 8).translate(0, 1.4, -d / 2 + 0.04), st);
    ctx.add(ctx.cyl(0.1, 0.1, 0.015, 20).translate(0, 2.0, -d / 2 + 0.14), st);
    ctx.add(ctx.box(-0.01, 1.99, -d / 2 + 0.03, 0.01, 2.01, -d / 2 + 0.14), st);
  },
});

O({
  id: 'bench',
  name: 'Bench',
  cat: 'furniture',
  icon: 'mdi:bench',
  plan: { w: 1.6, d: 0.5 },
  params: [num('w', 'Length', 1.6), mat('mat', 'Material', 'wood_clad', ['wall', 'fence', 'frame'])],
  build(ctx, p) {
    const w = p.w ?? 1.6,
      m = ctx.mat(p.mat || 'wood_clad'),
      leg = ctx.mat('#2b2e33', { metal: 0.5 });
    ctx.add(ctx.wuv(ctx.box(-w / 2, 0.42, -0.22, w / 2, 0.47, 0.22)), m);
    ctx.add(ctx.wuv(ctx.box(-w / 2, 0.55, -0.25, w / 2, 0.85, -0.2)), m);
    for (const x of [-w / 2 + 0.1, w / 2 - 0.1]) ctx.add(ctx.box(x - 0.03, 0, -0.22, x + 0.03, 0.85, 0.2), leg);
  },
});
O({
  id: 'table_set',
  name: 'Table with chairs',
  cat: 'furniture',
  icon: 'mdi:table-chair',
  plan: { r: 1.1 },
  params: [
    num('r', 'Table radius', 0.5),
    num('n', 'Chairs', 4, 1, 0, 8),
    col('color', 'Colour', '#e4e0d8'),
    col('frame', 'Frame', '#2b2e33'),
  ],
  build(ctx, p) {
    const r = p.r ?? 0.5,
      n = p.n ?? 4,
      m = ctx.mat(p.color || '#e4e0d8', { rough: 0.7 }),
      fm = ctx.mat(p.frame || '#2b2e33', { metal: 0.5, rough: 0.5 });
    ctx.add(ctx.cyl(r, r, 0.04, 24).translate(0, 0.74, 0), m);
    ctx.add(ctx.cyl(0.04, 0.04, 0.72, 8).translate(0, 0.36, 0), fm);
    ctx.add(ctx.cyl(0.25, 0.25, 0.03, 16).translate(0, 0.015, 0), fm);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2,
        d = r + 0.35,
        g = new ctx.THREE.Group();
      g.position.set(Math.sin(a) * d, 0, Math.cos(a) * d);
      g.rotation.y = a;
      ctx.root.add(g);
      ctx.add(ctx.box(-0.22, 0.44, -0.22, 0.22, 0.48, 0.22), m, g);
      ctx.add(ctx.box(-0.22, 0.48, 0.18, 0.22, 0.9, 0.22), m, g);
      for (const [x, z] of [
        [-0.19, -0.19],
        [0.19, -0.19],
        [-0.19, 0.19],
        [0.19, 0.19],
      ])
        ctx.add(ctx.box(x - 0.02, 0, z - 0.02, x + 0.02, 0.44, z + 0.02), fm, g);
    }
  },
});
O({
  id: 'lounger',
  name: 'Sun lounger',
  cat: 'furniture',
  icon: 'mdi:seat-recline-extra',
  plan: { w: 0.7, d: 1.95 },
  params: [col('color', 'Cushion', '#e4e0d8'), col('frame', 'Frame', '#2b2e33')],
  build(ctx, p) {
    const fm = ctx.mat(p.frame || '#2b2e33', { metal: 0.4 }),
      m = ctx.mat(p.color || '#e4e0d8');
    ctx.add(ctx.box(-0.33, 0.25, -0.5, 0.33, 0.32, 0.95), fm);
    ctx.add(ctx.box(-0.3, 0.32, -0.45, 0.3, 0.38, 0.92), m);
    const back = ctx.add(ctx.box(-0.3, 0, -0.03, 0.3, 0.7, 0.03), m);
    back.position.set(0, 0.35, -0.5);
    back.rotation.x = -0.6;
    for (const [x, z] of [
      [-0.3, -0.45],
      [0.3, -0.45],
      [-0.3, 0.9],
      [0.3, 0.9],
    ])
      ctx.add(ctx.box(x - 0.025, 0, z - 0.025, x + 0.025, 0.25, z + 0.025), fm);
  },
});
O({
  id: 'swing_bench',
  name: 'Swing seat',
  cat: 'furniture',
  icon: 'mdi:seat',
  plan: { w: 2.1, d: 0.7 },
  params: [col('color', 'Cushions', '#e4e0d8'), col('frame', 'Frame', '#2b2e33')],
  build(ctx, p) {
    const fm = ctx.mat(p.frame || '#2b2e33', { metal: 0.5, rough: 0.6 });
    for (const x of [-1, 1]) ctx.add(ctx.box(x - 0.03, 0, -0.03, x + 0.03, 1.8, 0.03), fm);
    ctx.add(ctx.box(-1, 1.78, -0.03, 1, 1.84, 0.03), fm);
    ctx.add(ctx.box(-0.7, 0.45, 0.04, 0.7, 0.6, 0.6), ctx.mat(p.color || '#e4e0d8', { rough: 0.9 }));
    for (const x of [-0.65, 0.65]) ctx.add(ctx.box(x - 0.01, 0.6, 0.3, x + 0.01, 1.78, 0.32), fm);
  },
});
O({
  id: 'sofa',
  name: 'Outdoor sofa',
  cat: 'furniture',
  icon: 'mdi:sofa-outline',
  plan: { w: 2.0, d: 0.85 },
  params: [num('w', 'Length', 2.0), col('color', 'Cushions', '#d9d4c9'), col('frame', 'Frame', '#3a3d42')],
  build(ctx, p) {
    const w = p.w ?? 2,
      fm = ctx.mat(p.frame || '#3a3d42', { rough: 0.8 }),
      m = ctx.mat(p.color || '#d9d4c9', { rough: 0.95 });
    ctx.add(ctx.box(-w / 2, 0.05, -0.42, w / 2, 0.4, 0.42), fm);
    ctx.add(ctx.box(-w / 2, 0.4, -0.42, w / 2, 0.8, -0.24), fm);
    for (const x of [-w / 2, w / 2 - 0.15]) ctx.add(ctx.box(x, 0.4, -0.42, x + 0.15, 0.62, 0.42), fm);
    ctx.add(ctx.box(-w / 2 + 0.16, 0.4, -0.24, w / 2 - 0.16, 0.52, 0.4), m);
    ctx.add(ctx.box(-w / 2 + 0.16, 0.52, -0.24, w / 2 - 0.16, 0.85, -0.12), m);
  },
});
O({
  id: 'umbrella',
  name: 'Parasol',
  cat: 'furniture',
  icon: 'mdi:umbrella-beach-outline',
  plan: { r: 1.4 },
  params: [num('r', 'Radius', 1.4), col('color', 'Colour', '#ece6d6')],
  build(ctx, p) {
    const r = p.r ?? 1.4;
    ctx.add(ctx.cyl(0.025, 0.025, 2.4, 8).translate(0, 1.2, 0), ctx.mat('#c9c9c9', { metal: 0.6 }));
    ctx.add(new ctx.THREE.ConeGeometry(r, 0.45, 12, 1, true).translate(0, 2.25, 0), ctx.mat(p.color || '#ece6d6', { side: 2 }));
    ctx.add(ctx.cyl(0.3, 0.3, 0.06, 16).translate(0, 0.03, 0), ctx.mat('#2b2e33'));
  },
});
O({
  id: 'grill',
  name: 'Grill',
  cat: 'furniture',
  icon: 'mdi:grill-outline',
  plan: { w: 1.2, d: 0.6 },
  params: [col('color', 'Colour', '#2b2e33')],
  build(ctx, p) {
    const m = ctx.mat(p.color || '#2b2e33', { metal: 0.6, rough: 0.4 });
    ctx.add(ctx.box(-0.6, 0, -0.28, 0.6, 0.85, 0.28), m);
    ctx.add(ctx.box(-0.4, 0.85, -0.26, 0.4, 1.1, 0.26), m);
    ctx.add(ctx.box(-0.42, 1.1, -0.25, 0.42, 1.25, 0.18), ctx.mat('#4a4f56', { metal: 0.7, rough: 0.3 }));
  },
});
O({
  id: 'trampoline',
  name: 'Trampoline',
  cat: 'furniture',
  icon: 'mdi:human-handsup',
  plan: { r: 1.8 },
  params: [num('r', 'Radius', 1.8, 0.1), col('color', 'Frame', '#2f74c0')],
  build(ctx, p) {
    const r = p.r ?? 1.8,
      m = ctx.mat(p.color || '#2f74c0', { rough: 0.6 });
    ctx.add(new ctx.THREE.TorusGeometry(r, 0.07, 8, 40).rotateX(Math.PI / 2).translate(0, 0.85, 0), m);
    ctx.add(ctx.cyl(r - 0.05, r - 0.05, 0.02, 40).translate(0, 0.82, 0), ctx.mat('#111316'));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.add(ctx.cyl(0.03, 0.03, 0.85, 6).translate(Math.cos(a) * r, 0.42, Math.sin(a) * r), ctx.mat('#8e949a', { metal: 0.6 }));
    }
  },
});

O({
  id: 'tree',
  name: 'Deciduous tree',
  cat: 'plant',
  icon: 'mdi:tree',
  plan: { r: 1.8 },
  params: [
    num('h', 'Height', 6, 0.1),
    num('crown', 'Crown radius', 1.8, 0.1),
    col('color', 'Foliage', '#3f6a34'),
    { k: 'bare', l: 'Leafless (winter)', t: 'bool', d: false },
  ],
  build(ctx, p) {
    const h = p.h ?? 6,
      c = p.crown ?? 1.8,
      bark = ctx.mat('#4b3d31', { rough: 0.95 });
    if (p.bare) {
      ctx.branches(h);
      return;
    }
    ctx.add(ctx.cyl((0.08 * h) / 6, (0.14 * h) / 6, h * 0.55, 7).translate(0, h * 0.275, 0), bark);
    const geos = [],
      rnd = ctx.rnd;
    for (let i = 0; i < 7; i++) {
      const a = rnd() * 6.28,
        d = rnd() * c * 0.5;
      geos.push(
        new ctx.THREE.IcosahedronGeometry(c * (0.55 + rnd() * 0.3), 1).translate(
          Math.cos(a) * d,
          h - c * (0.8 + rnd() * 0.5),
          Math.sin(a) * d,
        ),
      );
    }
    ctx.add(ctx.merge(geos), ctx.mat(p.color || '#3f6a34', { rough: 0.95, flat: true }));
  },
});
O({
  id: 'bare_tree',
  name: 'Bare tree',
  cat: 'plant',
  icon: 'mdi:tree-outline',
  plan: { r: 1.2 },
  params: [num('h', 'Height', 5, 0.1)],
  build(ctx, p) {
    ctx.branches(p.h ?? 5);
  },
});
O({
  id: 'conifer',
  name: 'Conifer',
  cat: 'plant',
  icon: 'mdi:pine-tree',
  plan: { r: 0.45 },
  params: [num('h', 'Height', 1.6, 0.1), num('r', 'Width (radius)', 0.42, 0.02), col('color', 'Colour', '#2c4a28')],
  build(ctx, p) {
    const h = p.h ?? 1.6,
      r = p.r ?? 0.42,
      geos = [];
    for (let i = 0; i < 4; i++)
      geos.push(new ctx.THREE.ConeGeometry(r * (1 - i * 0.17), h * 0.45, 8).translate(0, h * 0.25 + i * h * 0.2, 0));
    ctx.add(ctx.merge(geos), ctx.mat(p.color || '#2c4a28', { rough: 0.95 }));
  },
});
O({
  id: 'shrub',
  name: 'Shrub',
  cat: 'plant',
  icon: 'mdi:sprout',
  plan: { r: 0.6 },
  params: [num('r', 'Size', 0.6, 0.05), col('color', 'Colour', '#476e3a')],
  build(ctx, p) {
    const r = p.r ?? 0.6,
      geos = [],
      rnd = ctx.rnd;
    for (let i = 0; i < 5; i++)
      geos.push(
        new ctx.THREE.IcosahedronGeometry(r * (0.5 + rnd() * 0.3), 1).translate(
          (rnd() - 0.5) * r,
          r * 0.55 + rnd() * r * 0.3,
          (rnd() - 0.5) * r,
        ),
      );
    ctx.add(ctx.merge(geos), ctx.mat(p.color || '#476e3a', { rough: 0.95, flat: true }));
  },
});
O({
  id: 'pot_plant',
  name: 'Potted plant',
  cat: 'plant',
  icon: 'mdi:flower-outline',
  plan: { r: 0.22 },
  params: [num('s', 'Size', 1, 0.1), col('pot', 'Pot', '#2a2c30'), col('color', 'Plant', '#3f6a34')],
  build(ctx, p) {
    const s = p.s ?? 1;
    ctx.add(ctx.cyl(0.2 * s, 0.16 * s, 0.35 * s, 12).translate(0, 0.175 * s, 0), ctx.mat(p.pot || '#2a2c30', { rough: 0.7 }));
    ctx.add(new ctx.THREE.SphereGeometry(0.22 * s, 10, 8).translate(0, 0.45 * s, 0), ctx.mat(p.color || '#3f6a34', { rough: 0.9 }));
  },
});
O({
  id: 'grass_row',
  name: 'Ornamental grass row',
  cat: 'plant',
  icon: 'mdi:grass',
  plan: { w: 5, d: 0.4 },
  params: [num('len', 'Length', 5, 0.1), num('h', 'Height', 1.1, 0.05), col('color', 'Colour', '#8f9a6a')],
  build(ctx, p) {
    const L = p.len ?? 5,
      h = p.h ?? 1.1,
      geos = [],
      rnd = ctx.rnd;
    for (let x = -L / 2; x <= L / 2 + 1e-6; x += 1.05) {
      const s = 0.9 + rnd() * 0.4;
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * Math.PI * 2,
          g = new ctx.THREE.ConeGeometry(0.05 * s, h * s, 4).translate(0, (h * s) / 2, 0);
        g.rotateZ(0.25 * Math.cos(a));
        g.rotateX(0.25 * Math.sin(a));
        g.translate(x, 0, 0);
        geos.push(g);
      }
    }
    ctx.add(ctx.merge(geos), ctx.mat(p.color || '#8f9a6a', { rough: 0.95 }));
  },
});

O({
  id: 'pergola',
  name: 'Pergola / canopy',
  cat: 'structure',
  icon: 'mdi:home-roof',
  plan: { w: 8.2, d: 3.3 },
  params: [
    num('w', 'Length', 8.2, 0.1),
    num('d', 'Depth', 3.3, 0.1),
    num('h', 'Height (front)', 2.4, 0.05),
    num('h2', 'Height (at wall)', 2.9, 0.05),
    num('posts', 'Posts', 4, 1, 2, 12),
    col('color', 'Frame', '#353a41'),
    {
      k: 'roof',
      l: 'Roof',
      t: 'select',
      d: 'glass',
      opts: [
        ['glass', 'Frosted polycarbonate'],
        ['open', 'Open (rafters only)'],
        ['solid', 'Metal sheet'],
      ],
    },
  ],
  build(ctx, p) {
    const w = p.w ?? 8.2,
      d = p.d ?? 3.3,
      h = p.h ?? 2.4,
      h2 = p.h2 ?? 2.9,
      n = Math.max(2, p.posts ?? 4),
      m = ctx.mat(p.color || '#353a41', { rough: 0.5, metal: 0.5 });
    // z+ = front (posts), z− = wall side
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + 0.1 + ((w - 0.2) * i) / (n - 1);
      ctx.add(ctx.box(x - 0.05, 0, d / 2 - 0.15, x + 0.05, h, d / 2 - 0.05), m);
    }
    ctx.add(ctx.box(-w / 2, h - 0.1, d / 2 - 0.2, w / 2, h + 0.05, d / 2), m);
    const g = new ctx.THREE.Group();
    g.position.set(0, h + 0.05, d / 2);
    g.rotation.x = -Math.atan2(h2 - h - 0.05, d);
    ctx.root.add(g);
    ctx.hideBelow?.(g, Math.max(h, h2) + 0.1);
    const L = Math.hypot(d, h2 - h);
    if (p.roof !== 'open')
      ctx.add(
        ctx.box(-w / 2, -0.02, -L, w / 2, 0.02, 0),
        p.roof === 'solid' ? ctx.mat('roof_metal') : ctx.mat('#f2f0e6', { rough: 0.35, transparent: 0.72, side: 2 }),
        g,
        true,
        false,
      );
    const k = Math.max(2, Math.round(w / 1.0));
    for (let i = 0; i <= k; i++) {
      const x = -w / 2 + (w * i) / k;
      ctx.add(ctx.box(x - 0.04, -0.06, -L, x + 0.04, 0.05, 0), m, g);
    }
  },
});
O({
  id: 'box',
  name: 'Block (free)',
  cat: 'structure',
  icon: 'mdi:cube-outline',
  plan: { w: 1, d: 1 },
  params: [
    num('w', 'Width', 1),
    num('d', 'Depth', 1),
    num('h', 'Height', 1),
    mat('mat', 'Material', 'concrete', ['wall', 'ground', 'fence', 'roof', 'frame']),
  ],
  build(ctx, p) {
    ctx.add(ctx.wuv(ctx.box(-(p.w ?? 1) / 2, 0, -(p.d ?? 1) / 2, (p.w ?? 1) / 2, p.h ?? 1, (p.d ?? 1) / 2)), ctx.mat(p.mat || 'concrete'));
  },
  footprint: (p) => [p.w ?? 1, p.d ?? 1],
});
O({
  id: 'steps',
  name: 'Outdoor steps',
  cat: 'structure',
  icon: 'mdi:stairs',
  plan: { w: 1.8, d: 1.5 },
  params: [
    num('w', 'Width', 1.8),
    num('d', 'Depth', 1.5),
    num('h', 'Height', 0.24, 0.01),
    num('n', 'Number of steps', 2, 1, 1, 12),
    mat('mat', 'Material', '#5c5f63', ['ground', 'wall']),
  ],
  build(ctx, p) {
    const w = p.w ?? 1.8,
      d = p.d ?? 1.5,
      h = p.h ?? 0.24,
      n = p.n ?? 2,
      m = ctx.mat(p.mat || '#5c5f63', { rough: 0.9 });
    for (let i = 0; i < n; i++) ctx.add(ctx.wuv(ctx.box(-w / 2, 0, -d / 2, w / 2, (h * (n - i)) / n, -d / 2 + (d * (i + 1)) / n)), m);
  },
  footprint: (p) => [p.w ?? 1.8, p.d ?? 1.5],
});
O({
  id: 'stairs',
  name: 'Stairs between floors',
  cat: 'structure',
  icon: 'mdi:stairs-up',
  plan: { w: 1, d: 3.6 },
  stairs: true,
  params: [
    num('w', 'Width', 1.0),
    num('len', 'Length (in plan)', 3.6, 0.05),
    num('h', 'Height (to next floor)', 2.8, 0.05),
    num('n', 'Number of steps', 15, 1, 3, 30),
    {
      k: 'rail',
      l: 'Railing',
      t: 'select',
      d: 'right',
      opts: [
        ['none', 'None'],
        ['left', 'On the left'],
        ['right', 'On the right'],
        ['both', 'Both'],
      ],
    },
    mat('mat', 'Treads', 'wood_clad', ['wall', 'ground', 'fence', 'frame']),
    col('frame', 'Sides / railing', '#3a3d42'),
  ],
  footprint: (p) => [p.w ?? 1, p.len ?? 3.6],
  build(ctx, p) {
    // kyla link −z (plane rodyklė rodo kilimo kryptį)
    const w = p.w ?? 1,
      L = p.len ?? 3.6,
      H = p.h ?? 2.8,
      n = Math.max(3, p.n ?? 15),
      run = L / n,
      rise = H / n,
      tm = ctx.mat(p.mat || 'wood_clad', { rough: 0.7 }),
      fm = ctx.mat(p.frame || '#3a3d42', { rough: 0.5, metal: 0.4 });
    for (let i = 0; i < n; i++) {
      const z2 = L / 2 - i * run,
        z1 = z2 - run - 0.03,
        y = (i + 1) * rise;
      ctx.add(ctx.wuv(ctx.box(-w / 2 + 0.05, y - 0.05, z1, w / 2 - 0.05, y, z2)), tm);
    }
    for (const x of [-w / 2 + 0.025, w / 2 - 0.025]) ctx.bar([x, rise * 0.4, L / 2], [x, H - rise * 0.6, -L / 2], 0.28, 0.05, fm);
    const sides = { left: [-1], right: [1], both: [-1, 1] }[p.rail] || [];
    for (const s of sides) {
      const x = s * (w / 2 - 0.03);
      ctx.bar([x, rise + 0.9, L / 2 - run / 2], [x, H + 0.9, -L / 2 + run / 2], 0.05, 0.05, fm);
      for (let k = 0; k <= 4; k++) {
        const t = k / 4,
          z = L / 2 - run / 2 - t * (L - run),
          yb = rise + t * (H - rise);
        ctx.add(ctx.box(x - 0.015, yb, z - 0.015, x + 0.015, yb + 0.9, z + 0.015), fm);
      }
    }
  },
});
O({
  id: 'stairs_u',
  name: 'U-shaped stairs',
  cat: 'structure',
  icon: 'mdi:stairs-box',
  plan: { w: 1.9, d: 2.6 },
  stairs: true,
  params: [
    num('w', 'Flight width', 0.9),
    num('len', 'Length with landing', 2.6, 0.05),
    num('gap', 'Gap between flights', 0.1, 0.01, 0),
    num('h', 'Height (to next floor)', 2.8, 0.05),
    num('n', 'Number of steps', 16, 1, 6, 30),
    {
      k: 'turn',
      l: 'Turns',
      t: 'select',
      d: 'left',
      opts: [
        ['left', 'To the left'],
        ['right', 'To the right'],
      ],
    },
    {
      k: 'rail',
      l: 'Railing',
      t: 'select',
      d: 'in',
      opts: [
        ['none', 'None'],
        ['in', 'Inner side'],
        ['both', 'Both'],
      ],
    },
    mat('mat', 'Treads', 'wood_clad', ['wall', 'ground', 'fence', 'frame']),
    col('frame', 'Sides / railing', '#3a3d42'),
  ],
  footprint: (p) => [2 * (p.w ?? 0.9) + (p.gap ?? 0.1), Math.max((p.w ?? 0.9) + 0.6, p.len ?? 2.6)],
  build(ctx, p) {
    // pirmas maršas kyla link −z, gale aikštelė, antras grįžta link +z
    const w = p.w ?? 0.9,
      gap = p.gap ?? 0.1,
      L = Math.max(w + 0.6, p.len ?? 2.6),
      H = p.h ?? 2.8,
      n = Math.max(6, Math.round(p.n ?? 16)),
      n1 = Math.floor(n / 2),
      n2 = n - n1,
      rise = H / n,
      yl = n1 * rise;
    const zl = -L / 2 + w,
      run = L - w,
      r1 = run / (n1 - 1),
      r2 = run / (n2 - 1),
      s = p.turn === 'right' ? -1 : 1,
      i1 = gap / 2,
      o1 = gap / 2 + w;
    const tm = ctx.mat(p.mat || 'wood_clad', { rough: 0.7 }),
      fm = ctx.mat(p.frame || '#3a3d42', { rough: 0.5, metal: 0.4 }),
      X = (a, b) => (s > 0 ? [a, b] : [-b, -a]);
    const tread = (x1, x2, y, z1, z2) => {
      const [a, b] = X(x1, x2);
      ctx.add(ctx.wuv(ctx.box(a, y - 0.05, z1, b, y, z2)), tm);
    };
    for (let i = 0; i < n1 - 1; i++) tread(i1 + 0.04, o1 - 0.04, (i + 1) * rise, L / 2 - (i + 1) * r1 - 0.03, L / 2 - i * r1);
    tread(-o1, o1, yl, -L / 2, zl);
    ctx.add(ctx.box(-o1, yl - 0.16, -L / 2, o1, yl - 0.05, zl), fm);
    for (let i = 0; i < n2 - 1; i++)
      tread(-o1 + 0.04, -i1 - 0.04, yl + (i + 1) * rise, zl + i * r2, zl + (i + 1) * r2 + (i < n2 - 2 ? 0.03 : 0));
    const str = (x, y1, z1, y2, z2) => ctx.bar([s * x, y1, z1], [s * x, y2, z2], 0.26, 0.04, fm);
    for (const x of [i1 + 0.02, o1 - 0.02]) {
      str(x, rise * 0.4, L / 2, yl - rise * 0.6, zl);
      str(-x, yl + rise * 0.4, zl, H - rise * 0.6, L / 2);
    }
    const rail = (x, y1, z1, y2, z2) => {
      ctx.bar([s * x, y1 + 0.9, z1], [s * x, y2 + 0.9, z2], 0.05, 0.05, fm);
      for (let k = 0; k <= 4; k++) {
        const t = k / 4,
          y = y1 + t * (y2 - y1),
          z = z1 + t * (z2 - z1);
        ctx.add(ctx.box(s * x - 0.015, y, z - 0.015, s * x + 0.015, y + 0.9, z + 0.015), fm);
      }
    };
    if (p.rail !== 'none')
      for (const x of p.rail === 'both' ? [i1 + 0.02, o1 - 0.02] : [i1 + 0.02]) {
        rail(x, rise, L / 2 - r1 / 2, yl, zl);
        rail(-x, yl, zl, H - rise, L / 2 - r2 / 2);
      }
  },
});
O({
  id: 'heat_pump',
  name: 'Heat pump (outdoor unit)',
  cat: 'structure',
  icon: 'mdi:heat-pump-outline',
  plan: { w: 0.95, d: 0.4 },
  params: [col('color', 'Colour', '#efefed')],
  build(ctx, p) {
    ctx.add(ctx.box(-0.42, 0, -0.17, 0.42, 0.15, 0.17), ctx.mat('#3a3d42'));
    ctx.add(ctx.box(-0.47, 0.15, -0.2, 0.47, 1.08, 0.2), ctx.mat(p.color || '#efefed', { rough: 0.45 }));
    ctx.add(
      ctx
        .cyl(0.3, 0.3, 0.03, 24)
        .rotateX(Math.PI / 2)
        .translate(-0.05, 0.6, 0.21),
      ctx.mat('#8e949a', { rough: 0.6 }),
    );
  },
});
O({
  id: 'ac_unit',
  name: 'Air conditioner unit',
  cat: 'structure',
  icon: 'mdi:air-conditioner',
  plan: { w: 0.85, d: 0.34 },
  params: [col('color', 'Colour', '#f2f2f0')],
  build(ctx, p) {
    ctx.add(ctx.box(-0.42, 0, -0.17, 0.42, 0.6, 0.17), ctx.mat(p.color || '#f2f2f0', { rough: 0.5 }));
    ctx.add(ctx.box(-0.32, 0.1, 0.17, 0.32, 0.5, 0.19), ctx.mat('#b8bcc0', { rough: 0.6 }));
  },
});
O({
  id: 'bins',
  name: 'Bins',
  cat: 'structure',
  icon: 'mdi:delete-outline',
  plan: { w: 1.8, d: 0.7 },
  params: [num('n', 'How many', 4, 1, 1, 8), { k: 'screen', l: 'With screen', t: 'bool', d: true }],
  build(ctx, p) {
    const n = p.n ?? 4,
      cols = [0x6b4a32, 0x2f74c0, 0x3a3d42, 0x3a6b3a, 0xc9a227, 0x8a8f96, 0x6b4a32, 0x2f74c0];
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 0.44;
      ctx.add(ctx.box(x - 0.19, 0, -0.3, x + 0.19, 1.0, 0.3), ctx.std({ color: cols[i], roughness: 0.6 }));
    }
    if (p.screen !== false) {
      const w = n * 0.44 + 0.1,
        m = ctx.mat('slat');
      ctx.add(ctx.wuv(ctx.box(-w / 2, 0.05, -0.42, w / 2, 1.3, -0.36), 1.6), m);
      ctx.add(ctx.wuv(ctx.box(w / 2 - 0.06, 0.05, -0.42, w / 2, 1.3, 0.45), 1.6), m);
    }
  },
  footprint: (p) => [(p.n ?? 4) * 0.44 + 0.1, 0.9],
});
// own 3D model (.glb / .gltf), e.g. /local/models/sofa.glb
const glb = (size, turn = 0) => [
  { k: 'url', l: '3D model address (.glb)', t: 'text', d: '' },
  num('size', 'Model size (longest side, m; 0 – as in the file)', size, 0.05, 0),
  {
    k: 'turn',
    l: 'Turn the model',
    t: 'select',
    d: String(turn),
    opts: [
      ['0', '0°'],
      ['90', '90°'],
      ['180', '180°'],
      ['270', '270°'],
    ],
  },
];
O({
  id: 'model3d',
  name: 'Own 3D model (GLB)',
  cat: 'structure',
  icon: 'mdi:cube-scan',
  plan: { w: 1, d: 1 },
  params: glb(1),
  footprint: (p) => [p.size || 1, p.size || 1],
  build(ctx, p) {
    if (p.url)
      ctx.model(p.url, {
        size: p.size ?? 1,
        turn: +p.turn || 0,
        fallback: (c) => c.add(c.box(-0.5, 0, -0.5, 0.5, 1, 0.5), c.mat('#8a93a3', { transparent: 0.35 })),
      });
    else ctx.add(ctx.box(-0.5, 0, -0.5, 0.5, 1, 0.5), ctx.mat('#8a93a3', { transparent: 0.35 }));
  },
});

O({
  id: 'car',
  name: 'Car',
  cat: 'structure',
  icon: 'mdi:car-hatchback',
  plan: { w: 1.8, d: 4.5 }, // front towards −z
  params: [
    col('color', 'Colour', '#b9c2cc'),
    {
      k: 'paint',
      l: 'Paint',
      t: 'select',
      d: 'metallic',
      opts: [
        ['metallic', 'Metallic'],
        ['gloss', 'Gloss'],
        ['matte', 'Matte'],
      ],
    },
    ...glb(4.5),
  ],
  // glTF models face +z, the built-in car faces −z
  build(ctx, p) {
    if (p.url) return ctx.model(p.url, { size: p.size || 4.5, turn: 180 + (+p.turn || 0), fallback: (c) => carShape(c, p) });
    carShape(ctx, p);
  },
});
function carShape(ctx, p) {
  // length along x (front +x), then turned so the front faces −z
  const T = ctx.THREE,
    g = new T.Group(),
    fin = p.paint || 'metallic';
  ctx.root.add(g);
  const paint = ctx.std({
    color: p.color || '#b9c2cc',
    metalness: fin === 'metallic' ? 0.55 : 0.05,
    roughness: fin === 'matte' ? 0.75 : fin === 'metallic' ? 0.28 : 0.18,
    envMapIntensity: 1.3,
  });
  const plastic = ctx.mat('#24272c', { rough: 0.8 }),
    chrome = ctx.mat('#c9ced6', { metal: 0.9, rough: 0.2 }),
    glassM = ctx.std({ color: 0x223040, roughness: 0.04, metalness: 0.7, envMapIntensity: 1.6 });
  const prof = [
    [-2.25, 0.32],
    [2.2, 0.32],
    [2.28, 0.62],
    [2.05, 0.82],
    [1.05, 0.95],
    [0.15, 1.42],
    [-1.15, 1.48],
    [-1.95, 1.18],
    [-2.28, 0.95],
  ];
  const sh = new T.Shape();
  prof.forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y)));
  const bodyG = new T.ExtrudeGeometry(sh, { depth: 1.62, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 3 });
  bodyG.translate(0, 0, -0.81);
  ctx.add(bodyG, paint, g);
  // windows: side glass a little outside the body, windscreen and rear window follow the roof line
  const ws = new T.Shape();
  [
    [1.0, 0.99],
    [0.2, 1.38],
    [-1.1, 1.44],
    [-1.85, 1.15],
    [-1.9, 0.99],
  ].forEach(([x, y], i) => (i ? ws.lineTo(x, y) : ws.moveTo(x, y)));
  const wg = new T.ExtrudeGeometry(ws, { depth: 1.77, bevelEnabled: false });
  wg.translate(0, 0, -0.885);
  ctx.add(wg, glassM, g);
  ctx.add(ctx.box(-0.42, 0.99, -0.9, -0.36, 1.42, 0.9), paint, g); // B pillar
  // bumpers, sills, grille, plates, lights, mirrors
  ctx.add(ctx.box(2.1, 0.3, -0.84, 2.34, 0.5, 0.84), plastic, g);
  ctx.add(ctx.box(-2.34, 0.3, -0.84, -2.1, 0.52, 0.84), plastic, g);
  for (const s of [-1, 1]) ctx.add(ctx.box(-1.75, 0.3, s * 0.82 - 0.05, 1.75, 0.4, s * 0.82 + 0.05), plastic, g);
  ctx.add(ctx.box(2.25, 0.5, -0.45, 2.31, 0.62, 0.45), plastic, g);
  ctx.add(ctx.box(2.33, 0.36, -0.26, 2.36, 0.48, 0.26), ctx.mat('#f2f2ee', { rough: 0.5 }), g);
  ctx.add(ctx.box(-2.37, 0.56, -0.26, -2.33, 0.68, 0.26), ctx.mat('#f2f2ee', { rough: 0.5 }), g);
  const head = ctx.std({ color: 0xf6f7f9, emissive: 0xfff1d6, emissiveIntensity: 0.5, roughness: 0.1 }),
    tail = ctx.std({ color: 0xd11a1a, emissive: 0x7a0000, roughness: 0.3 });
  for (const s of [-1, 1]) {
    ctx.add(ctx.box(2.12, 0.64, s * 0.5 - 0.17, 2.29, 0.76, s * 0.5 + 0.17).translate(0, 0, s * 0.18), head, g);
    ctx.add(ctx.box(-2.31, 0.78, s * 0.62 - 0.15, -2.22, 0.9, s * 0.62 + 0.15), tail, g);
    ctx.add(ctx.box(0.92, 0.98, s * 0.9 - 0.07, 1.1, 1.1, s * 0.9 + 0.07), paint, g);
    for (const x of [-0.95, 0.65]) ctx.add(ctx.box(x, 0.8, s * 0.87 - 0.01, x + 0.2, 0.83, s * 0.87 + 0.01), chrome, g); // door handles
  }
  for (const [x, z] of [
    [-1.45, 0.82],
    [1.45, 0.82],
    [-1.45, -0.82],
    [1.45, -0.82],
  ]) {
    ctx.add(
      ctx
        .cyl(0.34, 0.34, 0.24, 24)
        .rotateX(Math.PI / 2)
        .translate(x, 0.34, z),
      ctx.mat('#15161a', { rough: 0.9 }),
      g,
    );
    ctx.add(
      ctx
        .cyl(0.22, 0.22, 0.25, 16)
        .rotateX(Math.PI / 2)
        .translate(x, 0.34, z),
      chrome,
      g,
    );
  }
  g.rotation.y = Math.PI / 2;
}
O({
  id: 'light_well',
  name: 'Light well (basement window)',
  cat: 'structure',
  icon: 'mdi:grid',
  plan: { w: 1, d: 0.9 },
  params: [num('w', 'Width', 1), num('d', 'Depth', 0.9)],
  build(ctx, p) {
    ctx.add(
      ctx.box(-(p.w ?? 1) / 2, -0.05, -(p.d ?? 0.9) / 2, (p.w ?? 1) / 2, 0.04, (p.d ?? 0.9) / 2),
      ctx.mat('#1a1c1f', { rough: 0.6, metal: 0.6 }),
    );
  },
  footprint: (p) => [p.w ?? 1, p.d ?? 0.9],
});
O({
  id: 'hotspot',
  name: 'Marker with devices',
  cat: 'marker',
  icon: 'mdi:map-marker-radius',
  plan: { r: 0.35 },
  marker: true,
  params: [
    { k: 'title', l: 'Name', t: 'text', d: 'Marker' },
    { k: 'icon', l: 'Icon (mdi:…)', t: 'text', d: 'mdi:map-marker' },
    num('ring', 'Ring radius', 0, 0.1),
    num('ly', 'Label height', 2.2, 0.1),
    { k: 'lights', l: 'Lights', t: 'entities' },
    { k: 'items', l: 'Other devices', t: 'entities' },
    { k: 'camera', l: 'Camera', t: 'entity', domain: 'camera' },
    { k: 'motion', l: 'Motion sensor', t: 'entity', domain: 'binary_sensor' },
  ],
  build(ctx, p) {
    if (p.ring > 0) ctx.ring(p.ring);
  },
});

O({
  id: 'info_card',
  name: 'Info card',
  cat: 'marker',
  icon: 'mdi:card-text-outline',
  plan: { r: 0.3 },
  marker: true,
  info: true,
  params: [
    { k: 'title', l: 'Name', t: 'text', d: 'Info' },
    { k: 'icon', l: 'Icon (mdi:…)', t: 'text', d: 'mdi:information-outline' },
    num('ly', 'Label height', 1.6, 0.1),
    { k: 'items', l: 'Shown entities', t: 'entities' },
    { k: 'pin', l: 'Show a stand', t: 'bool', d: true },
  ],
  build(ctx, p) {
    if (p.pin === false) return;
    const h = p.ly ?? 1.6,
      m = ctx.mat('#9fb0cf', { rough: 0.5, metal: 0.4 });
    ctx.add(ctx.cyl(0.012, 0.012, h, 6).translate(0, h / 2, 0), m);
    ctx.add(ctx.cyl(0.09, 0.09, 0.02, 16).translate(0, 0.01, 0), m);
  },
});

/* ---------------- maži pagalbiniai ---------------- */
export const uid = (p = 'x') => p + Math.random().toString(36).slice(2, 8);
export const DEG = Math.PI / 180;
export const rng = (a) => () => {
  a |= 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const hashStr = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};
