/* House Builder — plano geometrija: pastato kontūras (stačiakampis arba laisvas daugiakampis), sienų kraštinės.
 * Pastato kontūras vienas visiems aukštams: b.pts – vietinės koordinatės apie (b.x, b.z); be b.pts – stačiakampis w × d.
 * Laisvo kontūro kraštinės vadinamos e0, e1, … (stačiakampio – front, right, back, left). */
const DEG = Math.PI / 180;
export const R3 = (v) => Math.round(v * 1000) / 1000;
export const toWorld = (o, lx, lz) => {
  const r = (o.rot || 0) * DEG,
    c = Math.cos(r),
    s = Math.sin(r);
  return [o.x + lx * c - lz * s, o.z + lx * s + lz * c];
};
export const toLocal = (o, x, z) => {
  const r = (o.rot || 0) * DEG,
    c = Math.cos(r),
    s = Math.sin(r),
    dx = x - o.x,
    dz = z - o.z;
  return [dx * c + dz * s, -dx * s + dz * c];
};
export const pip = (p, poly) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i],
      [xj, zj] = poly[j];
    if (zi > p[1] !== zj > p[1] && p[0] < ((xj - xi) * (p[1] - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
};

const area2 = (P) =>
  P.reduce((a, [x, z], i) => {
    const [x2, z2] = P[(i + 1) % P.length];
    return a + x * z2 - x2 * z;
  }, 0);
// kryptis, kai kraštinės išorinė normalė yra (−dz, dx)
export const orient = (P) => (area2(P) > 0 ? [...P].reverse() : [...P]);
export const dedupe = (P, closed, eps = 0.02) => {
  const out = P.filter((p, i) => !i || Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) > eps);
  while (closed && out.length > 1 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) <= eps) out.pop();
  return out;
};
export function isSimple(P) {
  const n = P.length;
  if (n < 3 || Math.abs(area2(P)) < 0.2) return false;
  const o = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let i = 0; i < n; i++) {
    const a = P[i],
      b = P[(i + 1) % n],
      c = P[(i + 2) % n];
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.05) return false;
    if (Math.abs(o(a, b, c)) < 1e-6 && (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]) < 0) return false; // kraštinė grįžta atgal
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const c2 = P[j],
        d = P[(j + 1) % n];
      if (o(a, b, c2) * o(a, b, d) < 0 && o(c2, d, a) * o(c2, d, b) < 0) return false;
      if (Math.min(segDist(a, c2, d).d, segDist(b, c2, d).d, segDist(c2, a, b).d, segDist(d, a, b).d) < 0.02) return false;
    }
  }
  return true;
}
export const isConvex = (P) => {
  const n = P.length;
  return P.every((a, i) => {
    const b = P[(i + 1) % n],
      c = P[(i + 2) % n];
    return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) <= 1e-6;
  });
}; // orient() tvarka
export function segDist(p, a, b) {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    L2 = dx * dx + dz * dz || 1,
    t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L2)),
    q = [a[0] + dx * t, a[1] + dz * t];
  return { d: Math.hypot(q[0] - p[0], q[1] - p[1]), t, q };
}
// poslinkis į išorę (d > 0) arba vidų (d < 0); P – orient() tvarka
export function offsetPoly(P, d) {
  const n = P.length,
    N = P.map((a, i) => {
      const b = P[(i + 1) % n],
        L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [-(b[1] - a[1]) / L, (b[0] - a[0]) / L];
    });
  return P.map((p, i) => {
    const a = N[(i + n - 1) % n],
      b = N[i],
      k = d / Math.max(0.15, 1 + a[0] * b[0] + a[1] * b[1]);
    return [p[0] + (a[0] + b[0]) * k, p[1] + (a[1] + b[1]) * k];
  });
}
// daugiakampio dalis, kur f(p) ≥ 0 (f tiesinė)
export function clipHalf(P, f) {
  const out = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[i],
      b = P[(i + 1) % P.length],
      fa = f(...a),
      fb = f(...b);
    if (fa >= -1e-9) out.push(a);
    if ((fa > 1e-9 && fb < -1e-9) || (fa < -1e-9 && fb > 1e-9)) {
      const t = fa / (fa - fb);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

// nereikalingi taškai tiesėje pašalinami
const straighten = (P) =>
  P.filter((b, i) => {
    const a = P[(i + P.length - 1) % P.length],
      c = P[(i + 1) % P.length];
    return segDist(b, a, c).d > 0.004;
  });
const onRing = (p, P) =>
  P.reduce(
    (best, a, i) => {
      const h = segDist(p, a, P[(i + 1) % P.length]);
      return h.d < best.d ? { ...h, i } : best;
    },
    { d: 1e9 },
  );
export const ringDist = (p, P) => onRing(p, P).d;
// atvira linija, kurios abu galai ant kontūro W: prijungia dalį (linija išorėje) arba iškerpa (linija viduje)
export function joinPath(W, path) {
  const n = W.length,
    s = onRing(path[0], W),
    e = onRing(path[path.length - 1], W),
    mid = path.slice(1, -1);
  const arc = (a, b) => {
    let k = (b.i - a.i + n) % n;
    if (!k && b.t < a.t) k = n;
    return Array.from({ length: k }, (_, j) => W[(a.i + 1 + j) % n]);
  };
  const C = [
    [s.q, ...mid, e.q, ...arc(e, s)],
    [e.q, ...[...mid].reverse(), s.q, ...arc(s, e)],
  ]
    .map((P) => straighten(dedupe(P, true)))
    .filter(isSimple);
  return C.sort((a, b) => Math.abs(area2(b)) - Math.abs(area2(a)))[0] || null;
}
// dviejų kontūrų sąjunga; null – nesiliečia arba rezultatas nėra vientisas kontūras
export function unionPoly(A0, B0) {
  const A = orient(A0),
    B = orient(
      dedupe(
        B0.map((p) => {
          const h = onRing(p, A);
          return h.d < 0.05 ? h.q : p;
        }),
        true,
      ),
    ),
    tol = 0.01;
  const split = (P, Q) =>
    P.flatMap((a, i) => {
      const b = P[(i + 1) % P.length],
        ts = [0, 1],
        dx = b[0] - a[0],
        dz = b[1] - a[1];
      Q.forEach((c, j) => {
        const d = Q[(j + 1) % Q.length],
          h = segDist(c, a, b);
        if (h.d < tol) ts.push(h.t);
        const ex = d[0] - c[0],
          ez = d[1] - c[1],
          D = dx * ez - dz * ex;
        if (Math.abs(D) < 1e-9) return;
        const t = ((c[0] - a[0]) * ez - (c[1] - a[1]) * ex) / D,
          u = ((c[0] - a[0]) * dz - (c[1] - a[1]) * dx) / D;
        if (t > 0 && t < 1 && u >= 0 && u <= 1) ts.push(t);
      });
      const pt = ts
        .sort((x, y) => x - y)
        .map((t) => [a[0] + dx * t, a[1] + dz * t])
        .filter((p, k, L) => !k || Math.hypot(p[0] - L[k - 1][0], p[1] - L[k - 1][1]) > tol);
      return pt.slice(1).map((q, k) => [pt[k], q]);
    });
  const keep = (S, Q, first) =>
    S.filter(([a, b]) => {
      const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
        h = onRing(m, Q);
      if (h.d >= tol) return !pip(m, Q);
      const c = Q[h.i],
        d = Q[(h.i + 1) % Q.length];
      return first && (b[0] - a[0]) * (d[0] - c[0]) + (b[1] - a[1]) * (d[1] - c[1]) > 0;
    });
  const E = [...keep(split(A, B), B, true), ...keep(split(B, A), A, false)],
    loops = [];
  while (E.length) {
    const L = [E.shift()];
    for (;;) {
      const end = L[L.length - 1][1],
        k = E.findIndex(([a]) => Math.hypot(a[0] - end[0], a[1] - end[1]) < 0.03);
      if (k < 0) break;
      L.push(E.splice(k, 1)[0]);
      if (Math.hypot(L[L.length - 1][1][0] - L[0][0][0], L[L.length - 1][1][1] - L[0][0][1]) < 0.03) break;
    }
    loops.push(L.map(([a]) => a));
  }
  loops.sort((a, b) => Math.abs(area2(b)) - Math.abs(area2(a)));
  const out = loops[0];
  if (!out || loops.slice(1).some((l) => !l.some((p) => pip(p, out)))) return null;
  const R = straighten(dedupe(out, true));
  return isSimple(R) ? R : null;
}

const RECT = ['front', 'right', 'back', 'left'];
export const outline = (b) =>
  b.pts?.length >= 3
    ? b.pts
    : [
        [-b.w / 2, b.d / 2],
        [b.w / 2, b.d / 2],
        [b.w / 2, -b.d / 2],
        [-b.w / 2, -b.d / 2],
      ];
export const outlineWorld = (b) => outline(b).map((p) => toWorld(b, ...p));
export const sidesOf = (b) => (b.pts?.length >= 3 ? b.pts.map((_, i) => 'e' + i) : RECT);
export const insideB = (b, lx, lz, tol = 0) => {
  const P = outline(b),
    near = Math.min(...P.map((a, i) => segDist([lx, lz], a, P[(i + 1) % P.length]).d)),
    inn = pip([lx, lz], P);
  return tol >= 0 ? inn || near <= tol : inn && near >= -tol;
};
export const sideInfo = (b, side) => {
  // outer line centre, outward normal, u direction (local), wall length
  const { w, d, t } = b;
  if (side?.[0] === 'e' && b.pts?.length) {
    const P = b.pts,
      i = (+side.slice(1) || 0) % P.length,
      a = P[i],
      c = P[(i + 1) % P.length],
      L = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1e-3,
      u = [(c[0] - a[0]) / L, (c[1] - a[1]) / L];
    return { c: [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], n: [-u[1], u[0]], u, len: L };
  }
  switch (side) {
    case 'front':
      return { c: [0, d / 2], n: [0, 1], u: [1, 0], len: w };
    case 'back':
      return { c: [0, -d / 2], n: [0, -1], u: [-1, 0], len: w };
    case 'right':
      return { c: [w / 2, 0], n: [1, 0], u: [0, -1], len: d - 2 * t };
    default:
      return { c: [-w / 2, 0], n: [-1, 0], u: [0, 1], len: d - 2 * t };
  }
};
// stačiakampis → laisvas kontūras (angos, praleistos sienos lieka vietoje)
export function toFree(b) {
  if (b.pts) return b;
  const map = (s) => (RECT.includes(s) ? 'e' + RECT.indexOf(s) : s);
  b.pts = outline(b).map((p) => p.map(R3));
  b.auto = false;
  for (const o of b.openings || []) o.side = map(o.side);
  b.skip = (b.skip || []).map(map);
  return b;
}
// laisvas kontūras → jį gaubiantis stačiakampis
export function toRect(b) {
  if (!b.pts) return b;
  const { w, d } = b,
    skip = (b.skip || []).map((s) => {
      const n = sideInfo(b, s).n;
      return RECT.reduce((a, r) => {
        const f = (x) => {
          const m = sideInfo({ w, d, t: 0 }, x).n;
          return m[0] * n[0] + m[1] * n[1];
        };
        return f(r) > f(a) ? r : a;
      });
    });
  setOutline(
    b,
    outline({ w, d }).map((p) => toWorld(b, ...p)),
    false,
  );
  delete b.pts;
  b.skip = [...new Set(skip)];
  for (const o of b.openings || []) o.side = RECT[+o.side.slice(1)] || 'front';
  return b;
}
const shiftRoof = (b, cx, cz) => {
  for (const f of b.roof?.features || []) {
    if (f.x !== undefined && f.face === undefined) {
      f.x = R3(f.x - cx);
      f.z = R3((f.z || 0) - cz);
    } else f.u = R3((f.u || 0) + ({ front: -cx, top: -cx, back: cx, right: cz, left: -cz }[f.face] || 0));
  }
};
// naujas kontūras pasaulio koordinatėmis; langai ir durys lieka savo vietoje. keep – kraštinių numeriai nesikeitė
export function setOutline(b, W, keep = true) {
  const old = (b.openings || []).map((o) => {
    const si = sideInfo(b, o.side);
    return [si.c[0] + si.u[0] * o.at, si.c[1] + si.u[1] * o.at];
  });
  const was = keep ? null : sidesOf(b).map((s) => ({ s, c: sideInfo(b, s).c.slice(), skip: !!b.skip?.includes(s) })),
    P0 = outline(b);
  const P = orient(W.map((p) => toLocal(b, ...p))),
    xs = P.map((p) => p[0]),
    zs = P.map((p) => p[1]);
  const x1 = Math.min(...xs),
    x2 = Math.max(...xs),
    z1 = Math.min(...zs),
    z2 = Math.max(...zs),
    cx = (x1 + x2) / 2,
    cz = (z1 + z2) / 2;
  b.pts = P.map(([x, z]) => [R3(x - cx), R3(z - cz)]);
  b.w = R3(x2 - x1);
  b.d = R3(z2 - z1);
  b.auto = false;
  (b.openings || []).forEach((o, k) => {
    const q = [old[k][0] - cx, old[k][1] - cz];
    let i = +String(o.side).slice(1) || 0;
    if (!keep)
      i = b.pts.reduce(
        (best, a, j) => {
          const d = segDist(q, a, b.pts[(j + 1) % b.pts.length]).d;
          return d < best[0] - 1e-6 ? [d, j] : best;
        },
        [1e9, 0],
      )[1];
    o.side = 'e' + i;
    const si = sideInfo(b, o.side),
      lim = Math.max(0, si.len / 2 - (o.w ?? 1) / 2 - 0.05);
    o.at = R3(Math.max(-lim, Math.min(lim, (q[0] - si.c[0]) * si.u[0] + (q[1] - si.c[1]) * si.u[1])));
  });
  if (was) {
    // kraštinių numeriai pasikeitė: praleistos sienos ir stogo šlaitai lieka savo vietoje
    const ring = P0.map(([x, z]) => [x - cx, z - cz]);
    b.skip = b.pts
      .map((a, i) => {
        const c = b.pts[(i + 1) % b.pts.length],
          h = onRing([(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], ring);
        return h.d < 0.03 && was[h.i]?.skip ? 'e' + i : null;
      })
      .filter(Boolean);
    for (const f of b.roof?.features || []) {
      const o = was.find((x) => x.s === f.face && x.s[0] === 'e');
      if (o) f.face = 'e' + onRing([o.c[0] - cx, o.c[1] - cz], b.pts).i;
    }
  }
  shiftRoof(b, cx, cz);
  const [nx, nz] = toWorld(b, cx, cz);
  b.x = R3(nx);
  b.z = R3(nz);
  return b;
}

/* ---------- stogas virš laisvo kontūro ----------
 * Kiekviena plokštuma: aukštis = h + tg(nuolydis) · f(x, z); stogas – žemiausia iš plokštumų. */
export function roofPlanes(b) {
  const R = b.roof,
    hw = b.w / 2,
    hd = b.d / 2;
  const S = {
    front: { f: (x, z) => hd - z, outN: [0, 1] },
    back: { f: (x, z) => hd + z, outN: [0, -1] },
    right: { f: (x) => hw - x, outN: [1, 0] },
    left: { f: (x) => hw + x, outN: [-1, 0] },
  };
  const pick = (...k) => k.map((name) => ({ name, ...S[name] }));
  if (R.type === 'gable') return R.dir === 'z' ? pick('right', 'left') : pick('front', 'back');
  if (R.type === 'shed') return pick(R.low || 'back');
  if (R.type === 'hip')
    return isConvex(b.pts)
      ? sidesOf(b).map((name) => {
          const { c, n } = sideInfo(b, name);
          return { name, outN: n, f: (x, z) => -((x - c[0]) * n[0] + (z - c[1]) * n[1]) };
        })
      : pick('front', 'back', 'left', 'right');
  return [];
}
// sienos vietos u, kuriose keičiasi stogo plokštuma
export function roofBreaks(b, si) {
  const P = roofPlanes(b),
    L = si.len / 2,
    out = [],
    at = (f, u) => f(si.c[0] + si.u[0] * u, si.c[1] + si.u[1] * u);
  for (let i = 0; i < P.length; i++)
    for (let j = i + 1; j < P.length; j++) {
      const a = at(P[i].f, -L) - at(P[j].f, -L),
        c = at(P[i].f, L) - at(P[j].f, L);
      if (a * c < -1e-9) out.push(-L + (2 * L * a) / (a - c));
    }
  return [...new Set(out.map((u) => Math.round(u * 1e4) / 1e4))].filter((u) => Math.abs(u) < L - 0.01).sort((a, c) => a - c);
}
