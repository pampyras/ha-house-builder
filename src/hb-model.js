/* House Builder — modelio schema, numatytosios reikšmės ir pradinis modelis.
 * Koordinatės metrais. Plane: x – į dešinę, z – žemyn (gatvės pusė). y – aukštis.
 * Pastatas: centras (x,z), plotis w (išilgai vietinės x), gylis d (išilgai vietinės z), posūkis rot (°).
 * Sienos: front(+z) back(−z) left(−x) right(+x). Angos `at` – poslinkis nuo sienos vidurio, žiūrint iš lauko (+ į dešinę).
 *   Laisva forma: pts – kontūro taškai vietinėmis koordinatėmis (bendras visiems aukštams), kraštinės vadinamos e0, e1, …
 * Nubrėžtos vidinės sienos: walls [{id, level (null – visi aukštai), pts, t, mat}] – pasaulio koordinatėmis.
 * Stogo plokštumos: gable/hip su kraigu išilgai `dir` ('x'|'z'); shed – žemoji pusė `low` (front/back/left/right).
 * Stogo detalės: {type, face, u, s} – face: stogo plokštuma (front/back/left/right/top), u – išilgai karnizo nuo vidurio, s – nuo sienos linijos aukštyn šlaitu.
 *   Vertikalios (kaminas): {type, x, z} – vietinės pastato koordinatės. */
import { orient } from './hb-geom.js';

export const MODEL_VERSION = 3;

const roofDefaults = {
  type: 'gable',
  dir: 'x',
  low: 'back',
  pitch: 40,
  over: 0.4,
  overG: 0.3,
  mat: 'roof_tiles',
  trim: 'trim_dark',
  features: [],
};
export const BUILDING_DEFAULTS = {
  name: 'Building',
  x: 0,
  z: 0,
  w: 8,
  d: 6,
  rot: 0,
  h: 2.8,
  t: 0.3,
  basement: 0,
  wall: 'brick',
  plinth: 0.3,
  plinthColor: '#2c2f34',
  skip: [],
  openings: [],
  levels: [],
  roof: roofDefaults,
};

export function normalize(m) {
  m = JSON.parse(JSON.stringify(m || {}));
  m.v ||= 1;
  m.north ||= [0, -1];
  m.site ||= {
    pts: [
      [-15, -15],
      [15, -15],
      [15, 15],
      [-15, 15],
    ],
    ground: 'grass',
  };
  m.site.ground ||= 'grass';
  m.levels ||= [{ id: 'f1', name: 'Ground floor', y: 0.3, h: 2.55 }];
  for (const k of ['buildings', 'surfaces', 'fences', 'objects', 'rooms', 'materials', 'doors', 'walls']) m[k] ||= [];
  m.buildings = m.buildings.map((b) => ({
    ...BUILDING_DEFAULTS,
    ...b,
    roof: { ...roofDefaults, ...(b.roof || {}), features: [...(b.roof?.features || [])] },
    openings: [...(b.openings || [])],
    skip: [...(b.skip || [])],
    levels: [...(b.levels || [])],
    ...(b.pts?.length >= 3 ? { pts: orient(b.pts), auto: false } : {}),
  }));
  // rūsio gylis – pagal žemiausią požeminį pastato aukštą
  for (const b of m.buildings) {
    const u = (m.levels || []).filter((l) => b.levels.includes(l.id) && l.y < -0.5);
    if (u.length) b.basement = Math.round((-Math.min(...u.map((l) => l.y)) + 0.2) * 100) / 100;
  }
  m.walls = m.walls.filter((w) => w.pts?.length >= 2).map((w) => ({ level: null, t: 0.12, ...w }));
  m.surfaces = m.surfaces.map((s) => ({ mat: 'paver', h: 0, ...s }));
  m.fences = m.fences.map((f) => ({ type: 'slat', gates: [], ...f }));
  m.objects = m.objects.map((o) => ({ x: 0, z: 0, rot: 0, p: {}, ...o }));
  m.rooms = m.rooms.map((r) => ({ lights: [], items: [], ...r }));
  // seni modeliai: pagrindinis namas su kambariais – dydis pagal kambarius
  if (m.v < 3 && !m.doors.length && m.buildings.some((b) => b.id === 'namas')) m.doors = JSON.parse(JSON.stringify(LEGACY_DOORS));
  if (m.v === 1) {
    m.v = 2;
    const nb = m.buildings.find((b) => b.id === 'namas');
    if (nb && nb.auto === undefined) nb.auto = true;
  }
  if (m.v === 2) m.v = 3;
  return m;
}

// v<3 modeliuose durų nebuvo – pirmojo pavyzdinio namo durys
const LEGACY_DOORS = [
  { id: 'dr1', level: 'f1', x: -0.6, z: 0.95, w: 0.9, h: 2.05, type: 'door' },
  { id: 'dr2', level: 'f1', x: 4.2, z: 0.95, w: 0.9, h: 2.05, type: 'door', swing: 'right' },
  { id: 'dr3', level: 'f1', x: 2, z: 2.7, w: 0.9, h: 2.05, type: 'opening' },
  { id: 'dr4', level: 'f1', x: -2, z: 1.8, w: 0.8, h: 2.05, type: 'door' },
  { id: 'dr5', level: 'f1', x: 1, z: -1.6, w: 1.6, h: 2.2, type: 'opening' },
  { id: 'dr6', level: 'f2', x: -3.2, z: 0.95, w: 0.9, h: 2.05, type: 'door' },
  { id: 'dr7', level: 'f2', x: 3.4, z: 0.95, w: 0.9, h: 2.05, type: 'door', swing: 'right' },
  { id: 'dr8', level: 'basement', x: -3.5, z: 0, w: 0.8, h: 2.0, type: 'door' },
  { id: 'dr9', level: 'basement', x: 2.5, z: 0, w: 0.9, h: 2.0, type: 'door' },
];
const rect = (x1, z1, x2, z2) => [
  [x1, z1],
  [x2, z1],
  [x2, z2],
  [x1, z2],
];

// paprastas dviejų aukštų namas be HA įrenginių – nuo jo pradedama
export const DEFAULT_MODEL = {
  v: 3,
  north: [0, -1],
  site: { pts: rect(-12, -10, 12, 10), ground: 'grass' },
  levels: [
    { id: 'f1', name: 'Ground floor', icon: 'mdi:home-floor-1', y: 0.15, h: 2.6 },
    { id: 'f2', name: 'Upper floor', icon: 'mdi:home-floor-2', y: 3, h: 2.5 },
  ],
  buildings: [
    {
      id: 'house',
      name: 'House',
      auto: true,
      x: 0,
      z: 0,
      w: 10,
      d: 8,
      rot: 0,
      h: 5.7,
      t: 0.3,
      basement: 0,
      plinth: 0.15,
      wall: 'plaster',
      levels: ['f1', 'f2'],
      roof: {
        type: 'gable',
        dir: 'x',
        pitch: 30,
        over: 0.5,
        overG: 0.4,
        mat: 'roof_proc',
        trim: 'trim_dark',
        features: [{ id: 'ch1', type: 'chimney', x: -2, z: -0.8 }],
      },
      openings: [
        { id: 'd1', side: 'front', type: 'door', at: 2, sill: 0.15, w: 0.95, h: 2.1 },
        { id: 'o1', side: 'front', type: 'window', at: -2.2, sill: 0.95, w: 2.0, h: 1.4, room: 'living' },
        { id: 'o2', side: 'back', type: 'patio', at: 2.2, sill: 0.17, w: 2.6, h: 2.2, room: 'living' },
        { id: 'o3', side: 'back', type: 'window', at: -3, sill: 1.15, w: 1.6, h: 1.2, room: 'kitchen' },
        { id: 'o4', side: 'right', type: 'window', at: 2, sill: 1.15, w: 1.2, h: 1.2, room: 'kitchen' },
        { id: 'o5', side: 'front', type: 'window', at: -2.5, sill: 3.9, w: 1.6, h: 1.3, room: 'bedroom' },
        { id: 'o6', side: 'front', type: 'window', at: 2.5, sill: 3.9, w: 1.2, h: 1.3, room: 'landing' },
        { id: 'o7', side: 'back', type: 'window', at: 2.5, sill: 3.9, w: 1.6, h: 1.3, room: 'bedroom' },
        { id: 'o8', side: 'back', type: 'window', at: -2.5, sill: 4.3, w: 0.9, h: 0.8, room: 'bath' },
      ],
    },
  ],
  surfaces: [
    { id: 's1', name: 'Path', mat: 'paver', pts: rect(1.3, 4, 2.7, 10) },
    { id: 's2', name: 'Deck', mat: 'deck', h: 0.12, pts: rect(-4.6, -7, 0.4, -4) },
  ],
  fences: [],
  materials: [],
  walls: [],
  objects: [
    {
      id: 'stairs',
      type: 'stairs_u',
      name: 'Stairs',
      level: 'f1',
      x: 3.6,
      z: 1.5,
      y: 0.15,
      rot: 0,
      p: { w: 0.9, len: 2.6, h: 2.85, n: 16 },
    },
    { id: 'tv', type: 'tv', name: 'TV', level: 'f1', x: 0.9, z: 0.4, y: 0.15, rot: 90 },
    { id: 'sofa', type: 'sofa', name: 'Sofa', level: 'f1', x: -2, z: 0.4, y: 0.15, rot: 270 },
    { id: 'led', type: 'led_strip', name: 'LED strip', level: 'f1', x: -2.5, z: 2.5, y: 0.15, auto: true },
    { id: 'lamp1', type: 'downlight', name: 'Kitchen light', level: 'f1', x: 3.1, z: -2, y: 2.7, auto: true },
    { id: 'lamp2', type: 'downlight', name: 'Bedroom light', level: 'f2', x: -2.5, z: 0, y: 5.4, auto: true },
    { id: 'table', type: 'table_set', level: 'f1', x: 3.1, z: -2, y: 0.15 },
    { id: 't1', type: 'tree', x: -9, z: 6 },
    { id: 't2', type: 'tree', x: 9, z: -6.5 },
    { id: 't3', type: 'conifer', x: 8.5, z: 7 },
  ],
  rooms: [
    { id: 'living', level: 'f1', name: 'Living room', pts: rect(-5, -4, 1.2, 4) },
    { id: 'kitchen', level: 'f1', name: 'Kitchen', pts: rect(1.2, -4, 5, 0) },
    { id: 'hall', level: 'f1', name: 'Entrance', pts: rect(1.2, 0, 5, 4) },
    { id: 'bedroom', level: 'f2', name: 'Bedroom', pts: rect(-5, -4, 0, 4) },
    { id: 'bath', level: 'f2', name: 'Bathroom', pts: rect(0, -4, 5, 0) },
    { id: 'landing', level: 'f2', name: 'Landing', pts: rect(0, 0, 5, 4) },
  ],
  doors: [
    { id: 'dr1', level: 'f1', x: 1.2, z: 2.9, w: 0.9, h: 2.05, type: 'door' },
    { id: 'dr2', level: 'f1', x: 1.2, z: -2.2, w: 1.8, h: 2.2, type: 'opening' },
    { id: 'dr3', level: 'f2', x: 0, z: 3.2, w: 0.9, h: 2.05, type: 'door' },
    { id: 'dr4', level: 'f2', x: 1, z: 0, w: 0.8, h: 2.05, type: 'door' },
  ],
};
