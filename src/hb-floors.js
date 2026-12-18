/* House Builder — skirtinga lauko sienų forma pagal aukštus.
 * Pastatas padalijamas į dalis (po vieną aukštui) su bendru `group`. Dalies sienos eina nuo `base` iki `h` (nuo žemės),
 * apatinių dalių viršus – `roof.type: 'deck'` (perdanga / terasa), tikras stogas lieka viršutinei. */
import { uid } from './hb-catalog.js';
import { toFree, setOutline, outlineWorld } from './hb-geom.js';
const copy = (o) => JSON.parse(JSON.stringify(o));
export const onLevel = (b, id) => !id || !b.levels?.length || b.levels.includes(id);
export const partsOf = (m, b) => (b.group ? m.buildings.filter((x) => x.group === b.group) : [b]);
export const deckRoof = () => ({ type: 'deck', dir: 'x', low: 'back', pitch: 0, over: 0, overG: 0, mat: 'concrete', trim: 'trim_dark', features: [] });

export function splitFloors(m, b) {
  const lv = m.levels.filter((l) => b.levels?.includes(l.id)).sort((p, q) => p.y - q.y), under = lv.filter((l) => l.y < -0.5), up = lv.filter((l) => l.y >= -0.5);
  if (up.length + (under.length ? 1 : 0) < 2) return [b];
  toFree(b); const group = b.group || uid('g'), name = b.groupName || b.name, parts = [];
  if (under.length) parts.push({ ...copy(b), id: up.length ? uid('b') : b.id, name: `${name} · ${under.map((l) => l.name).join(', ')}`, levels: under.map((l) => l.id), base: 0, h: 0, plinth: 0, basement: b.basement || -under[0].y + 0.2, openings: [], roof: { ...deckRoof(), type: 'none' } });
  up.forEach((L, i) => { const next = up[i + 1], first = i === 0, mid = (o) => (o.sill ?? 1) + (o.h ?? 1.2) / 2;
    parts.push({ ...copy(b), id: first ? b.id : uid('b'), name: `${name} · ${L.name}`, levels: [L.id], base: first ? b.base || 0 : L.y, h: next ? next.y : first ? b.h : Math.max(b.h, L.y + 0.3), basement: first && !under.length ? b.basement : 0, plinth: first ? b.plinth : 0,
      openings: copy(b.openings || []).filter((o) => (first || mid(o) >= L.y) && (!next || mid(o) < next.y)), roof: next ? deckRoof() : copy(b.roof) }); });
  for (const p of parts) { p.group = group; p.groupName = name; for (const r of m.rooms) if (r.building === b.id && p.levels.includes(r.level) && p.id !== b.id) r._nb = p.id; }
  for (const r of m.rooms) if (r._nb) { r.building = r._nb; delete r._nb; }
  m.buildings.splice(m.buildings.indexOf(b), 1, ...parts); return parts;
}
// visi aukštai vėl vienodi – pagal dalies b kontūrą
export function mergeFloors(m, b) {
  const W = outlineWorld(b), parts = [...partsOf(m, b)].sort((p, q) => (p.h || 0) - (q.h || 0)), top = parts[parts.length - 1], low = parts.find((p) => p.h > 0.05) || top;
  for (const p of parts) setOutline(p, W, false);
  const res = { ...copy(low), name: b.groupName || low.name, x: b.x, z: b.z, rot: b.rot, pts: copy(b.pts), w: b.w, d: b.d, h: top.h, roof: copy(top.roof), basement: Math.max(...parts.map((p) => p.basement || 0)), levels: parts.flatMap((p) => p.levels), openings: [] };
  for (const p of parts) for (const o of p.openings) res.openings.push(o); // kontūras tas pats, kraštinių numeriai sutampa
  delete res.group; delete res.groupName; const ids = parts.map((p) => p.id); for (const r of m.rooms) if (ids.includes(r.building)) r.building = res.id;
  m.buildings.splice(m.buildings.indexOf(parts.find((p) => m.buildings.indexOf(p) === Math.min(...parts.map((q) => m.buildings.indexOf(q))))), 1, res);
  m.buildings = m.buildings.filter((x) => x === res || !parts.includes(x)); return res;
}
// pasikeitė aukšto grindų aukštis: dalys, kurios ties juo prasideda ar baigiasi, pasislenka kartu
export function moveLevel(m, from, to) { for (const b of m.buildings) if (b.group || b.base) { if (Math.abs((b.base || 0) - from) < 0.01 && b.base) b.base = to; if (b.roof?.type === 'deck' && Math.abs(b.h - from) < 0.01) b.h = to; } }
