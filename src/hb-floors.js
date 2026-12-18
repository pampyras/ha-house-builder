/* House Builder — skirtinga lauko sienų forma pagal aukštus.
 * Pastatas padalijamas į dalis (po vieną aukštui) su bendru `group`. Dalies sienos eina nuo `base` iki `h` (nuo žemės),
 * apatinių dalių viršus – `roof.type: 'deck'` (perdanga / terasa), tikras stogas lieka viršutinei. */
import { uid } from './hb-catalog.js';
import { toFree, setOutline, outlineWorld, insideB, toLocal } from './hb-geom.js';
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

// naujas aukštas pastatui: virš viršutinio (below=false) arba rūsys po apatiniu. Jei nurodytas copyFrom – nukopijuojami
// to aukšto kambariai, vidinės sienos, durys ir langai. name – naujo aukšto pavadinimas. Grąžina naują (ar panaudotą) aukštą.
export function addFloor(m, b, { below = false, copyFrom = null, name = 'Floor', icon } = {}) {
  const parts = partsOf(m, b), ids = new Set(parts.flatMap((p) => p.levels || [])), r2 = (v) => Math.round(v * 100) / 100;
  const lv = m.levels.filter((l) => ids.has(l.id)).sort((p, q) => p.y - q.y), up = lv.filter((l) => l.y >= -0.5), under = lv.filter((l) => l.y < -0.5);
  const gap = up.length > 1 ? Math.min(0.6, Math.max(0.15, up[1].y - up[0].y - up[0].h)) : 0.3, topPart = parts.reduce((a, p) => (p.h > a.h ? p : a), parts[0]);
  let y, h;
  if (below) { h = 2.4; y = r2((under[0] ? under[0].y : 0) - h - gap); }
  else if (up.length) { const T = up[up.length - 1]; h = T.h; y = r2(T.y + T.h + gap); }
  else { h = 2.6; y = r2(Math.max(b.base || 0, b.plinth ?? 0.15)); }
  // aukštas tokiame aukštyje jau yra (kitas pastatas) – naudojamas tas pats
  let L = m.levels.find((l) => !ids.has(l.id) && Math.abs(l.y - y) < 0.3);
  if (L) { y = L.y; h = L.h; } else { L = { id: uid('l'), name, ...(icon ? { icon } : {}), y, h }; m.levels.push(L); m.levels.sort((p, q) => p.y - q.y); }
  const extra = Math.min(1, Math.max(0.1, up.length ? topPart.h - (up[up.length - 1].y + up[up.length - 1].h) : 0.2));
  let owner = b;
  if (below) { owner = parts.find((p) => p.h < 0.05) || parts.reduce((a, p) => ((p.base || 0) < (a.base || 0) ? p : a), parts[0]);
    owner.levels.push(L.id); owner.basement = r2(Math.max(owner.basement || 0, -y + 0.2)); }
  else if (b.group && up.length) { // atskiros formos aukštai: nauja dalis ant viršutinės
    owner = { ...copy(topPart), id: uid('b'), name: `${b.groupName || b.name} · ${L.name}`, levels: [L.id], base: y, h: r2(y + h + extra), plinth: 0, basement: 0, openings: [] };
    topPart.roof = deckRoof(); topPart.h = y; m.buildings.splice(m.buildings.indexOf(topPart) + 1, 0, owner); }
  else { b.levels.push(L.id); b.h = r2(Math.max(b.h, y + h + extra)); }
  const S = copyFrom && m.levels.find((l) => l.id === copyFrom);
  if (S && S !== L) copyFloor(m, parts, S, L, owner);
  return L;
}
// aukšto S turinys (pastato ribose) į aukštą L: kambariai, vidinės sienos, durys, langai (pastatui `owner`)
export function copyFloor(m, parts, S, L, owner) {
  const dy = L.y - S.y, ins = (x, z) => parts.some((p) => insideB(p, ...toLocal(p, x, z), 0.2)), mid = (pts) => pts.reduce((a, q) => [a[0] + q[0] / pts.length, a[1] + q[1] / pts.length], [0, 0]);
  const map = {}, pIds = parts.map((p) => p.id);
  for (const r of m.rooms.filter((r) => r.level === S.id && (r.building ? pIds.includes(r.building) : ins(...mid(r.pts))))) {
    const n = { ...copy(r), id: uid('r'), level: L.id }; if (r.building) n.building = owner.id; map[r.id] = n.id; m.rooms.push(n); }
  for (const w of m.walls.filter((w) => w.level === S.id && w.pts.every((q) => ins(...q)))) m.walls.push({ ...copy(w), id: uid('w'), level: L.id });
  for (const d of m.doors.filter((d) => d.level === S.id && ins(d.x, d.z))) m.doors.push({ ...copy(d), id: uid('d'), level: L.id });
  const src = parts.find((p) => p.levels?.includes(S.id)) || owner, top = S.y + S.h + 0.2;
  for (const o of (src.openings || []).filter((o) => o.type === 'window' && (o.sill ?? 1) + (o.h ?? 1.2) / 2 >= S.y - 0.1 && (o.sill ?? 1) + (o.h ?? 1.2) / 2 < top)) {
    const n = { ...copy(o), id: uid('o'), sill: Math.round(((o.sill ?? 1) + dy) * 100) / 100 }; if (o.room) { if (map[o.room]) n.room = map[o.room]; else delete n.room; }
    (owner.openings ||= []).push(n); }
}
