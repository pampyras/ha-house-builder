/* House Builder — Editor: the SVG plan – drawing, dragging, handles, outlines, wall tools.
 * Methods of HouseBuilderCard (mixed into its prototype in house-builder-card.js). */
import { tr, setLang, languages } from '../../hb-i18n.js';
import { TAG, esc, r2, clone, icoFor, polyArea, centroid, DEG } from '../../card/util.js';

export class EditorPlan {
  _edRender() {
    const ed = this._ed,
      m = ed.model,
      svg = this._edEls.svg,
      vb = this._edVB(),
      sc = ed.view.sc,
      HB = this._L.cat.HB,
      { bld } = this._L;
    const px = (n) => n / sc,
      sel = ed.sel,
      fs = px(11);
    const matCol = (id) => (id?.[0] === '#' ? id : m.materials.find((x) => x.id === id)?.plan || HB.materials.get(id)?.plan || '#777');
    const P = (pts) => pts.map((p) => p.join(',')).join(' ');
    let s = `<defs><pattern id="g1" width="1" height="1" patternUnits="userSpaceOnUse"><path d="M1 0H0V1" fill="none" stroke="#1a2540" stroke-width="${px(1)}"/></pattern>
      <pattern id="g5" width="5" height="5" patternUnits="userSpaceOnUse"><rect width="5" height="5" fill="url(#g1)"/><path d="M5 0H0V5" fill="none" stroke="#24345a" stroke-width="${px(1)}"/></pattern></defs>`;
    s += `<rect x="${vb.x}" y="${vb.z}" width="${vb.w}" height="${vb.h}" fill="url(#g5)" data-bg="1"/>`;
    const isSel = (k, id) => sel && sel.kind === k && sel.id === id;
    s += `<polygon points="${P(m.site.pts)}" fill="${matCol(m.site.ground)}" fill-opacity=".35" stroke="${isSel('site', 'site') ? '#ffa040' : '#7f9a6a'}" stroke-width="${px(isSel('site', 'site') ? 2.5 : 1.5)}" data-k="site" data-id="site"/>`;
    m.surfaces.forEach((x) => {
      s += `<polygon points="${P(x.pts)}" fill="${matCol(x.mat)}" fill-opacity="${x.h > 0 ? 0.95 : 0.8}" stroke="${isSel('surface', x.id) ? '#ffa040' : 'rgba(255,255,255,.25)'}" stroke-width="${px(isSel('surface', x.id) ? 2.5 : 1)}" data-k="surface" data-id="${x.id}"/>`;
    });
    let hs = ''; // pažymėto pastato taškai – virš visų kitų elementų
    const low = (b) => b.base || (b.h > 0.05 ? 0 : -1);
    for (const b of [...m.buildings].sort((p, q) => low(p) - low(q))) {
      if (ed.level && !bld.onLevel(b, ed.level)) {
        s += `<polygon points="${P(bld.outlineWorld(b))}" fill="none" stroke="#9fb0cf" stroke-opacity=".7" stroke-width="${px(1.2)}" stroke-dasharray="${px(3)} ${px(4)}" pointer-events="none"/>`;
        continue;
      } // kitas aukštas
      const corners = b.pts
          ? bld.outlineWorld(b)
          : [
              [-1, -1],
              [1, -1],
              [1, 1],
              [-1, 1],
            ].map(([a, c]) => bld.toWorld(b, (a * b.w) / 2, (c * b.d) / 2)),
        on = isSel('building', b.id);
      s += `<polygon points="${P(corners)}" fill="${matCol(b.roof?.mat)}" fill-opacity=".92" stroke="${on ? '#ffa040' : '#cfd9ee'}" stroke-width="${px(on ? 2.5 : 1.4)}" data-k="building" data-id="${b.id}"/>`;
      const R = b.pts ? {} : b.roof || {};
      const ridge =
        R.type === 'gable'
          ? R.dir === 'z'
            ? [
                [0, -b.d / 2],
                [0, b.d / 2],
              ]
            : [
                [-b.w / 2, 0],
                [b.w / 2, 0],
              ]
          : R.type === 'hip'
            ? b.w >= b.d
              ? [
                  [-(b.w - b.d) / 2, 0],
                  [(b.w - b.d) / 2, 0],
                ]
              : [
                  [0, -(b.d - b.w) / 2],
                  [0, (b.d - b.w) / 2],
                ]
            : null;
      if (ridge) {
        const [a, c] = ridge.map(([x, z]) => bld.toWorld(b, x, z));
        s += `<line x1="${a[0]}" y1="${a[1]}" x2="${c[0]}" y2="${c[1]}" stroke="#e6eefc" stroke-opacity=".55" stroke-width="${px(1.2)}" stroke-dasharray="${px(5)} ${px(4)}" pointer-events="none"/>`;
      }
      if (R.type === 'hip') {
        const rr = ridge.map(([x, z]) => [x, z]);
        for (const [sx, sz] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ]) {
          const cc = bld.toWorld(b, (sx * b.w) / 2, (sz * b.d) / 2),
            near = rr.reduce((a, q) =>
              Math.hypot(q[0] - (sx * b.w) / 2, q[1] - (sz * b.d) / 2) < Math.hypot(a[0] - (sx * b.w) / 2, a[1] - (sz * b.d) / 2) ? q : a,
            ),
            nw = bld.toWorld(b, ...near);
          s += `<line x1="${cc[0]}" y1="${cc[1]}" x2="${nw[0]}" y2="${nw[1]}" stroke="#e6eefc" stroke-opacity=".35" stroke-width="${px(1)}" pointer-events="none"/>`;
        }
      }
      for (const o of b.openings || []) {
        const si = bld.sideInfo(b, o.side),
          w = o.w ?? 1,
          a = [si.c[0] + si.u[0] * (o.at - w / 2), si.c[1] + si.u[1] * (o.at - w / 2)],
          c = [si.c[0] + si.u[0] * (o.at + w / 2), si.c[1] + si.u[1] * (o.at + w / 2)];
        const A = bld.toWorld(b, ...a),
          C = bld.toWorld(b, ...c),
          col = { door: '#ff9d5c', garage: '#6fa8ff', patio: '#8ff5ff' }[o.type] || '#bfe8ff';
        s += `<line x1="${A[0]}" y1="${A[1]}" x2="${C[0]}" y2="${C[1]}" stroke="${col}" stroke-width="${px(on ? 6 : 4)}" stroke-linecap="butt" ${on ? `data-h="op" data-id="${o.id}" style="cursor:ew-resize"` : 'pointer-events="none"'}/>`;
      }
      if (on) {
        const cen = [b.x, b.z];
        hs += `<text x="${cen[0]}" y="${cen[1]}" font-size="${fs * 1.1}" fill="#fff" text-anchor="middle" dominant-baseline="middle" pointer-events="none" style="paint-order:stroke" stroke="#0c1322" stroke-width="${px(3)}">${r2(b.w)} × ${r2(b.d)} m</text>`;
        if (b.pts)
          corners.forEach((p, i) => {
            const q = corners[(i + 1) % corners.length],
              mx = (p[0] + q[0]) / 2,
              mz = (p[1] + q[1]) / 2,
              n = bld.sideInfo(b, 'e' + i).n,
              o = bld.toWorld({ x: 0, z: 0, rot: b.rot }, ...n);
            hs += `<text x="${mx + o[0] * px(18)}" y="${mz + o[1] * px(18)}" font-size="${fs * 0.95}" fill="#ffe0b8" text-anchor="middle" dominant-baseline="middle" pointer-events="none" style="paint-order:stroke" stroke="#0c1322" stroke-width="${px(3)}">${i + 1}: ${r2(Math.hypot(q[0] - p[0], q[1] - p[1]))} m</text>`;
            hs += `<circle cx="${mx}" cy="${mz}" r="${px(5)}" fill="#0c1322" stroke="#ffa040" stroke-width="${px(1.5)}" data-h="bwall" data-i="${i}" style="cursor:move"/>${this._edHandle(p, 'bv', i, px(6))}`;
          });
        else if (!b.auto)
          corners.forEach((p, i) => {
            hs += this._edHandle(p, 'corner', i, px(6));
          });
        const rp = bld.toWorld(b, 0, -b.d / 2 - px(26));
        const tp = bld.toWorld(b, 0, -b.d / 2);
        hs += `<line x1="${tp[0]}" y1="${tp[1]}" x2="${rp[0]}" y2="${rp[1]}" stroke="#ffa040" stroke-width="${px(1)}"/><circle cx="${rp[0]}" cy="${rp[1]}" r="${px(6)}" fill="#ffa040" data-h="rot" style="cursor:grab"/>`;
      } else
        s += `<text x="${b.x}" y="${b.z}" font-size="${fs}" fill="#0c1322" fill-opacity=".8" text-anchor="middle" dominant-baseline="middle" pointer-events="none">${esc(b.name || '')}</text>`;
    }
    for (const f of m.fences) {
      const on = isSel('fence', f.id),
        col = matCol(HB.fences.get(f.type)?.d.mat || f.mat);
      s += `<polyline points="${P(f.pts)}" fill="none" stroke="transparent" stroke-width="${px(12)}" data-k="fence" data-id="${f.id}"/>`;
      s += `<polyline points="${P(f.pts)}" fill="none" stroke="${on ? '#ffa040' : col === '#3c434b' ? '#9aa7bb' : col}" stroke-width="${px(on ? 4 : 3)}" pointer-events="none"/>`;
      for (const g of f.gates || []) {
        const seg = this._edAlong(f.pts, g.at - g.w / 2, g.at + g.w / 2);
        if (seg)
          s += `<polyline points="${P(seg)}" fill="none" stroke="#ffc16e" stroke-width="${px(5)}" ${on ? `data-h="gate" data-id="${g.id}" style="cursor:ew-resize"` : 'pointer-events="none"'}/>`;
      }
    }
    if (ed.level)
      for (const r of m.rooms.filter((x) => x.level === ed.level)) {
        const on = isSel('room', r.id),
          c = centroid(r.pts);
        s += `<polygon points="${P(r.pts)}" fill="#ffd27a" fill-opacity="${on ? 0.25 : 0.1}" stroke="${on ? '#ffa040' : '#ffd27a'}" stroke-width="${px(on ? 2.5 : 1.3)}" stroke-dasharray="${px(6)} ${px(3)}" data-k="room" data-id="${r.id}"/>`;
        s += `<text x="${c[0]}" y="${c[1]}" font-size="${fs}" fill="#ffe2a8" text-anchor="middle" dominant-baseline="middle" pointer-events="none" style="paint-order:stroke" stroke="#0c1322" stroke-width="${px(3)}">${esc(r.name)} · ${r2(polyArea(r.pts))} m²</text>`;
      }
    for (const w of m.walls) {
      if (w.level && w.level !== ed.level) continue;
      const on = isSel('wall', w.id);
      s += `<polyline points="${P(w.pts)}" fill="none" stroke="transparent" stroke-width="${px(12)}" data-k="wall" data-id="${w.id}"/><polyline points="${P(w.pts)}" fill="none" stroke="${on ? '#ffa040' : w.level ? '#f2efe6' : '#b9f0c8'}" stroke-width="${Math.max(w.t || 0.12, px(3))}" stroke-linejoin="miter" pointer-events="none"/>`;
    }
    // objects above rooms and walls: a click on furniture selects the furniture; smaller ones on top of bigger ones (a lamp above the table)
    const pArea = (o) => {
      const d = HB.objects.get(o.type)?.plan || {};
      return d.w ? d.w * d.d : Math.PI * (d.r || 0.3) ** 2;
    };
    for (const o of [...m.objects].sort((a, c) => pArea(c) - pArea(a))) {
      const def = HB.objects.get(o.type) || { plan: { r: 0.3 } },
        on = isSel('object', o.id),
        p = { ...Object.fromEntries((def.params || []).filter((x) => x.d !== undefined).map((x) => [x.k, x.d])), ...(o.p || {}) };
      const fp = def.footprint?.(p) || (def.plan?.w ? [p.w ?? p.len ?? def.plan.w, p.d ?? def.plan.d] : null);
      const stroke = on ? '#ffa040' : o.entity ? '#ffd27a' : 'rgba(230,238,252,.75)',
        fill = def.light ? '#ffe2a8' : def.cat === 'plant' ? '#4f8a45' : def.marker ? '#4fa8ff' : '#c8cfdb';
      if (fp) {
        const [w, d] = fp,
          pts = [
            [-w / 2, -d / 2],
            [w / 2, -d / 2],
            [w / 2, d / 2],
            [-w / 2, d / 2],
          ].map(([x, z]) => bld.toWorld(o, x, z));
        s += `<polygon points="${P(pts)}" fill="${fill}" fill-opacity=".45" stroke="${stroke}" stroke-width="${px(on ? 2.5 : 1.2)}" data-k="object" data-id="${o.id}"/>`;
      } else {
        const r = Math.max(p.crown ?? p.r ?? def.plan?.r ?? 0.3, px(5));
        s += `<circle cx="${o.x}" cy="${o.z}" r="${r}" fill="${fill}" fill-opacity="${def.cat === 'plant' ? 0.35 : 0.6}" stroke="${stroke}" stroke-width="${px(on ? 2.5 : 1.2)}" data-k="object" data-id="${o.id}" ${def.marker ? `stroke-dasharray="${px(3)} ${px(2)}"` : ''}/>`;
      }
      if (on) {
        const hp = bld.toWorld(o, 0, -Math.max(0.6, (fp?.[1] ?? 0.6) / 2 + px(18)));
        s += `<circle cx="${hp[0]}" cy="${hp[1]}" r="${px(5)}" fill="#ffa040" data-h="orot" style="cursor:grab"/>`;
      }
    }
    if (ed.level)
      for (const d of m.doors.filter((x) => x.level === ed.level)) {
        const sn = this._edNearestEdge([d.x, d.z], ed.level),
          a = sn ? sn.ang : 0,
          w = d.w || 0.9,
          ca = (Math.cos(a) * w) / 2,
          sa = (Math.sin(a) * w) / 2,
          on = isSel('door', d.id);
        s += `<line x1="${d.x - ca}" y1="${d.z - sa}" x2="${d.x + ca}" y2="${d.z + sa}" stroke="${on ? '#ffa040' : d.type === 'opening' ? '#8ff5ff' : '#ff9d5c'}" stroke-width="${px(on ? 9 : 7)}" data-k="door" data-id="${d.id}" style="cursor:ew-resize"/>`;
      }
    s += hs;
    // vertex handles + lengths for selected polygon
    const sp = sel && ['surface', 'fence', 'room', 'wall', 'site'].includes(sel.kind) ? this._edGet(sel)?.pts : null;
    if (sp) {
      const closed = !['fence', 'wall'].includes(sel.kind),
        n = sp.length;
      for (let i = 0; i < (closed ? n : n - 1); i++) {
        const a = sp[i],
          b = sp[(i + 1) % n],
          mx = (a[0] + b[0]) / 2,
          mz = (a[1] + b[1]) / 2,
          L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        s += `<text x="${mx}" y="${mz - px(8)}" font-size="${fs * 0.95}" fill="#ffe0b8" text-anchor="middle" pointer-events="none" style="paint-order:stroke" stroke="#0c1322" stroke-width="${px(3)}">${r2(L)} m</text>`;
        s += `<circle cx="${mx}" cy="${mz}" r="${px(4)}" fill="#0c1322" stroke="#ffa040" stroke-width="${px(1.2)}" data-h="mid" data-i="${i}" style="cursor:copy"/>`;
      }
      sp.forEach((p, i) => {
        s += this._edHandle(p, 'v', i, px(6));
      });
    }
    // drawing preview
    const d = ed.drawing;
    if (d?.pts?.length) {
      const pts = [...d.pts, d.cur].filter(Boolean);
      s += `<polyline points="${P(pts)}" fill="${d.kind === 'fence' || (d.kind === 'wall' && !ed.wallType.startsWith('ext')) ? 'none' : 'rgba(255,160,64,.15)'}" stroke="#ffa040" stroke-width="${px(2)}" stroke-dasharray="${px(5)} ${px(3)}" pointer-events="none"/>`;
      d.pts.forEach((p) => {
        s += `<circle cx="${p[0]}" cy="${p[1]}" r="${px(4)}" fill="#ffa040" pointer-events="none"/>`;
      });
      if (d.cur) {
        const a = d.pts[d.pts.length - 1];
        s += `<text x="${d.cur[0] + px(10)}" y="${d.cur[1] - px(10)}" font-size="${fs}" fill="#fff" pointer-events="none" style="paint-order:stroke" stroke="#0c1322" stroke-width="${px(3)}">${r2(Math.hypot(d.cur[0] - a[0], d.cur[1] - a[1]))} m</text>`;
      }
    }
    if (d?.rect) {
      const [a, c] = d.rect;
      s += `<rect x="${Math.min(a[0], c[0])}" y="${Math.min(a[1], c[1])}" width="${Math.abs(c[0] - a[0])}" height="${Math.abs(c[1] - a[1])}" fill="rgba(255,160,64,.2)" stroke="#ffa040" stroke-width="${px(2)}" pointer-events="none"/>
      <text x="${(a[0] + c[0]) / 2}" y="${(a[1] + c[1]) / 2}" font-size="${fs * 1.1}" fill="#fff" text-anchor="middle" pointer-events="none">${r2(Math.abs(c[0] - a[0]))} × ${r2(Math.abs(c[1] - a[1]))} m</text>`;
    }
    // north arrow
    const [nx, nz] = m.north,
      na = (Math.atan2(nz, nx) * 180) / Math.PI + 90,
      ax = vb.x + vb.w - px(34),
      az = vb.z + vb.h - px(40);
    s += `<g transform="translate(${ax} ${az}) rotate(${na}) scale(${px(1)})" pointer-events="none"><circle r="16" fill="rgba(7,11,21,.7)"/><path d="M0 -12 L6 8 L0 4 L-6 8Z" fill="#ff8a3d"/><text y="-17" font-size="11" fill="#fff" text-anchor="middle" transform="rotate(${-na} 0 -21)">${tr('N')}</text></g>`;
    svg.setAttribute('viewBox', `${vb.x} ${vb.z} ${vb.w} ${vb.h}`);
    svg.className.baseVal = ed.tool !== 'select' ? 'draw' : '';
    svg.innerHTML = s;
    this._edEls.help.textContent = this._edHelp();
  }
  _edHandle(p, h, i, r) {
    return `<rect x="${p[0] - r}" y="${p[1] - r}" width="${2 * r}" height="${2 * r}" fill="#0c1322" stroke="#ffa040" stroke-width="${r / 3}" data-h="${h}" data-i="${i}" style="cursor:move"/>`;
  }
  _edAlong(pts, a, b) {
    // sub-polyline between distances a..b
    const out = [];
    let cum = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, z1] = pts[i],
        [x2, z2] = pts[i + 1],
        L = Math.hypot(x2 - x1, z2 - z1);
      const s1 = Math.max(a, cum),
        s2 = Math.min(b, cum + L);
      if (s2 > s1) {
        const t1 = (s1 - cum) / L,
          t2 = (s2 - cum) / L;
        if (!out.length) out.push([x1 + (x2 - x1) * t1, z1 + (z2 - z1) * t1]);
        out.push([x1 + (x2 - x1) * t2, z1 + (z2 - z1) * t2]);
      }
      cum += L;
    }
    return out.length > 1 ? out : null;
  }
  _edProjAlong(pts, p) {
    let best = null,
      cum = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, z1] = pts[i],
        [x2, z2] = pts[i + 1],
        dx = x2 - x1,
        dz = z2 - z1,
        L = Math.hypot(dx, dz) || 1;
      const t = Math.max(0, Math.min(1, ((p[0] - x1) * dx + (p[1] - z1) * dz) / (L * L))),
        d = Math.hypot(x1 + dx * t - p[0], z1 + dz * t - p[1]);
      if (!best || d < best.d) best = { d, s: cum + t * L };
      cum += L;
    }
    return best?.s ?? 0;
  }

  _edBind() {
    const svg = this._edEls.svg,
      ed = () => this._ed;
    svg.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const v = ed().view,
          p = this._edPt(e),
          k = Math.exp(-e.deltaY * 0.0015);
        v.sc = Math.max(3, Math.min(400, v.sc * k));
        const p2 = this._edPt(e);
        v.cx += p[0] - p2[0];
        v.cz += p[1] - p2[1];
        this._edRender();
      },
      { passive: false },
    );
    new ResizeObserver(() => this._ed && this._edRender()).observe(this._edEls.plan);
    let drag = null;
    svg.addEventListener('pointerdown', (e) => {
      const E = ed();
      if (e.button === 1 || e.button === 2) {
        drag = { pan: true, x: e.clientX, y: e.clientY };
        svg.setPointerCapture(e.pointerId);
        return;
      }
      const p = this._edPt(e),
        t = e.target,
        h = t.dataset?.h,
        k = t.dataset?.k;
      if (E.tool !== 'select') {
        this._edToolDown(p, e);
        if (E.drawing?.rect) {
          drag = { rect: true };
          svg.setPointerCapture(e.pointerId);
        }
        return;
      }
      if (h) {
        drag = { h, i: +t.dataset.i, id: t.dataset.id, start: p, base: clone(this._edGet(E.sel)) };
        svg.setPointerCapture(e.pointerId);
        if (h === 'bwall' && e.altKey) {
          this._edAddCorner(p, drag.i);
          drag = null;
          return;
        }
        if (h === 'mid' && E.sel.kind === 'room' && !e.altKey) {
          drag.h = 'wall';
          return;
        }
        if (h === 'mid') {
          const pts = this._edGet(E.sel).pts;
          pts.splice(drag.i + 1, 0, this._edSnapPt(p, null, { edges: E.sel.kind === 'wall' }));
          drag.h = 'v';
          drag.i += 1;
          drag.base = clone(this._edGet(E.sel));
          this._edRender();
        }
        return;
      }
      if (k) {
        if (k === 'room' && E.sel?.kind === 'room' && E.sel.id === t.dataset.id) {
          /* keep */
        }
        if (!(E.sel && E.sel.kind === k && E.sel.id === t.dataset.id)) this._edSelect(k, t.dataset.id);
        if (k !== 'site') {
          drag = { move: true, start: p, base: clone(this._edGet(E.sel)) };
          svg.setPointerCapture(e.pointerId);
        }
        return;
      }
      if (E.sel) this._edSelect(null);
      drag = { pan: true, x: e.clientX, y: e.clientY };
      svg.setPointerCapture(e.pointerId);
      svg.classList.add('pan');
    });
    svg.addEventListener('pointermove', (e) => {
      const E = ed();
      if (!E) return;
      const p = this._edPt(e);
      this._edEls.stat.textContent = `x ${r2(p[0])}  z ${r2(p[1])} m`;
      if (!drag) {
        if (E.drawing && !E.drawing.rect) {
          E.drawing.cur = this._edDrawPt(p, e);
          this._edRender();
        }
        return;
      }
      if (drag.pan) {
        const v = E.view;
        v.cx -= (e.clientX - drag.x) / v.sc;
        v.cz -= (e.clientY - drag.y) / v.sc;
        drag.x = e.clientX;
        drag.y = e.clientY;
        this._edRender();
        return;
      }
      if (drag.rect) {
        E.drawing.rect[1] = this._edSnapPt(p);
        this._edRender();
        return;
      }
      this._edDrag(drag, p, e);
      this._L.bld.syncAutoBuildings(E.model);
      drag.moved = true;
      this._edRender();
      this._edRebuild(true);
    });
    const up = () => {
      const E = ed();
      if (!E || !drag) return;
      svg.classList.remove('pan');
      if (drag.rect) this._edToolUp();
      else if (drag.moved) this._edCommit('drag', { keepSide: false });
      drag = null;
    };
    svg.addEventListener('pointerup', up);
    svg.addEventListener('pointercancel', up);
    svg.addEventListener('dblclick', (e) => {
      const E = ed();
      if (performance.now() - (E.finT || 0) < 600) return;
      if (E.drawing?.pts) {
        e.preventDefault();
        this._edFinishDraw();
        return;
      }
      // dukart ant krašto taško – naujas kampas, ant kampo – kampas pašalinamas
      const t = svg.getRootNode().elementFromPoint?.(e.clientX, e.clientY),
        h = t?.dataset?.h,
        i = +t?.dataset?.i,
        el = this._edGet(E.sel);
      if (!h || !el) return;
      if (h === 'bwall') return this._edAddCorner(this._edPt(e), i);
      if (h === 'bv') return this._edDelCorner(i);
      if (h === 'mid' && E.sel.kind === 'room') {
        el.pts.splice(i + 1, 0, this._edSnapPt(this._edPt(e), null, { edges: true }));
        return this._edCommit('v');
      }
      if (h === 'v' && el.pts.length > (['fence', 'wall'].includes(E.sel.kind) ? 2 : 3)) {
        el.pts.splice(i, 1);
        this._edCommit('v');
      }
    });
    svg.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  _edDrag(drag, p, e) {
    const E = this._ed,
      el = this._edGet(E.sel),
      b0 = drag.base,
      { bld } = this._L;
    const sn = (v) => (E.snap ? Math.round(v / E.snap) * E.snap : v);
    const isB = E.sel.kind === 'building',
      parts = isB ? bld.partsOf(E.model, el) : [],
      rb = isB
        ? (drag.rb ||= [
            ...new Map(
              parts
                .flatMap((b) => [...this._edInside(b), ...(b === el ? [] : [{ o: b, q: [b.x, b.z], rot: b.rot || 0 }])])
                .map((x) => [x.o, x]),
            ).values(),
          ])
        : null;
    const moveRooms = (fn) => {
      if (!rb) return;
      for (const { o, q } of rb) {
        if (Array.isArray(q[0])) o.pts = q.map((x) => fn(x).map(R3));
        else [o.x, o.z] = fn(q).map(R3);
      }
    };
    const R3 = bld.R3;
    if (drag.move) {
      const dx = sn(p[0] - drag.start[0]),
        dz = sn(p[1] - drag.start[1]);
      if (E.sel.kind === 'door') {
        const sn = this._edNearestEdge([b0.x + (p[0] - drag.start[0]), b0.z + (p[1] - drag.start[1])], el.level);
        if (sn && !sn.ext && sn.d < 2) {
          el.x = sn.p[0];
          el.z = sn.p[1];
        }
        return;
      }
      if ('x' in b0) {
        el.x = r2(b0.x + dx);
        el.z = r2(b0.z + dz);
        moveRooms(([x, z]) => [x + dx, z + dz]);
      } else if (b0.pts) el.pts = b0.pts.map(([x, z]) => [r2(x + dx), r2(z + dz)]);
      return;
    }
    if (drag.h === 'bv' || drag.h === 'bwall') return this._edOutlineDrag(drag, el, drag.h === 'bv' ? 'v' : 'wall', drag.i, p, sn);
    if (E.sel.kind === 'room' && (drag.h === 'v' || drag.h === 'wall')) {
      // lauko siena laisvo kontūro pastate: tempiamas visas kontūras
      if (drag.ext === undefined) {
        const b = E.model.buildings.find((x) => x.id === el.building && x.pts),
          W = b && bld.outlineWorld(b),
          a = b0.pts[drag.i],
          c = b0.pts[(drag.i + 1) % b0.pts.length];
        const k = !b
          ? -1
          : drag.h === 'v'
            ? W.findIndex((q) => Math.hypot(q[0] - a[0], q[1] - a[1]) < 0.05)
            : W.findIndex((q, i) => [a, c].every((z) => bld.segDist(z, q, W[(i + 1) % W.length]).d < 0.05));
        drag.ext = k < 0 ? null : { b, k };
      }
      if (drag.ext) return this._edOutlineDrag(drag, drag.ext.b, drag.h, drag.ext.k, p, sn);
    }
    if (drag.h === 'v') {
      const P0 = b0.pts[drag.i],
        np = this._edSnapPt(p, el, { edges: E.sel.kind === 'wall' });
      if (E.sel.kind !== 'room') {
        el.pts[drag.i] = np;
        return;
      }
      drag.links ||= this._edRoomLinks(el, [P0], (q) => Math.hypot(q[0] - P0[0], q[1] - P0[1]) < 0.02);
      for (const { r, i } of drag.links) r.pts[i] = [...np];
      el.pts[drag.i] = np;
      return;
    }
    if (drag.h === 'wall') {
      const a = b0.pts[drag.i],
        c = b0.pts[(drag.i + 1) % b0.pts.length],
        L = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1,
        n = [-(c[1] - a[1]) / L, (c[0] - a[0]) / L];
      const on = (q) => {
        const t = ((q[0] - a[0]) * (c[0] - a[0]) + (q[1] - a[1]) * (c[1] - a[1])) / (L * L),
          dd = Math.abs((q[0] - a[0]) * n[0] + (q[1] - a[1]) * n[1]);
        return dd < 0.02 && t > -0.01 && t < 1.01;
      };
      if (!drag.links) {
        drag.links = this._edRoomLinks(el, [a, c], on, (q) => Math.abs((q[0] - a[0]) * n[0] + (q[1] - a[1]) * n[1]) < 0.02);
        drag.lb = drag.links.map(({ r, i }) => [...r.pts[i]]);
      }
      const dl = sn((p[0] - drag.start[0]) * n[0] + (p[1] - drag.start[1]) * n[1]);
      drag.links.forEach(({ r, i }, k) => {
        r.pts[i] = [r2(drag.lb[k][0] + n[0] * dl), r2(drag.lb[k][1] + n[1] * dl)];
      });
      el.pts[drag.i] = [r2(a[0] + n[0] * dl), r2(a[1] + n[1] * dl)];
      el.pts[(drag.i + 1) % el.pts.length] = [r2(c[0] + n[0] * dl), r2(c[1] + n[1] * dl)];
      this._edEls.stat.textContent = `${tr('Wall moved')} ${dl >= 0 ? '+' : ''}${r2(dl)} m`;
      return;
    }
    if (drag.h === 'corner') {
      if (b0.auto) return;
      const [sx, sz] = [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ][drag.i],
        q = [(-sx * b0.w) / 2, (-sz * b0.d) / 2];
      const sp = this._edSnapPt(p, null),
        lp = bld.toLocal(b0, ...sp),
        w = Math.max(0.5, Math.abs(lp[0] - q[0])),
        d = Math.max(0.5, Math.abs(lp[1] - q[1]));
      const nc = [q[0] + (sx * w) / 2, q[1] + (sz * d) / 2],
        wc = bld.toWorld(b0, ...nc);
      el.w = r2(w);
      el.d = r2(d);
      el.x = r2(wc[0]);
      el.z = r2(wc[1]);
      return;
    }
    if (drag.h === 'rot' || drag.h === 'orot') {
      let a = (Math.atan2(p[1] - b0.z, p[0] - b0.x) * 180) / Math.PI + 90;
      if (!e.shiftKey) a = Math.round(a / 5) * 5;
      el.rot = ((Math.round(a) % 360) + 360) % 360;
      const da = (el.rot - (b0.rot || 0)) * DEG,
        ca = Math.cos(da),
        sa = Math.sin(da);
      for (const x of rb || []) if (x.rot !== undefined) x.o.rot = (((x.rot + el.rot - (b0.rot || 0)) % 360) + 360) % 360;
      moveRooms(([x, z]) => [b0.x + (x - b0.x) * ca - (z - b0.z) * sa, b0.z + (x - b0.x) * sa + (z - b0.z) * ca]);
      return;
    }
    if (drag.h === 'op') {
      const o = el.openings.find((x) => x.id === drag.id);
      if (!o) return;
      const si = bld.sideInfo(el, o.side),
        lp = bld.toLocal(el, ...p);
      const u = (lp[0] - si.c[0]) * si.u[0] + (lp[1] - si.c[1]) * si.u[1],
        lim = si.len / 2 - (o.w ?? 1) / 2 - 0.05;
      o.at = r2(Math.max(-lim, Math.min(lim, sn(u))));
      return;
    }
    if (drag.h === 'gate') {
      const g = el.gates.find((x) => x.id === drag.id);
      if (g) g.at = r2(sn(this._edProjAlong(el.pts, p)));
    }
  }
  // kas yra pastate ir juda kartu su juo: kambariai, nubrėžtos sienos, vidinės durys
  _edInside(b) {
    const m = this._ed.model,
      { bld } = this._L,
      on = (o) => !o.level || bld.onLevel(b, o.level),
      inn = (q) => bld.insideB(b, ...bld.toLocal(b, ...q), 0.05),
      rooms = m.rooms.filter((r) => r.building === b.id);
    return [
      ...rooms.map((o) => ({ o, q: clone(o.pts) })),
      ...m.walls
        .filter((w) => on(w) && inn([(w.pts[0][0] + w.pts[1][0]) / 2, (w.pts[0][1] + w.pts[1][1]) / 2]))
        .map((o) => ({ o, q: clone(o.pts) })),
      ...m.doors.filter((d) => on(d) && inn([d.x, d.z])).map((o) => ({ o, q: [o.x, o.z] })),
    ];
  }
  // kontūro kampo ('v') arba sienos ('wall') tempimas. Visų aukštų kambariai ir vidinės sienos, prijungti prie kontūro, juda kartu.
  _edOutlineDrag(drag, b, mode, i, p, sn) {
    const { bld } = this._L,
      D = (drag.od ||= { W: bld.outlineWorld(b), b0: clone(b), inn: this._edInside(b) }),
      W = D.W,
      n = W.length,
      j = (i + 1) % n,
      W2 = W.map((q) => [...q]);
    let mv = null;
    if (mode === 'v') {
      const cur = bld.outlineWorld(b)[i];
      W2[i] = this._edSnapPt(p, null, { skip: (q) => Math.hypot(q[0] - cur[0], q[1] - cur[1]) < 0.02 });
    } else {
      const a = W[i],
        c = W[j],
        L = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1,
        nn = [-(c[1] - a[1]) / L, (c[0] - a[0]) / L],
        dl = sn((p[0] - drag.start[0]) * nn[0] + (p[1] - drag.start[1]) * nn[1]);
      mv = [nn[0] * dl, nn[1] * dl];
      for (const k of [i, j]) W2[k] = [W[k][0] + mv[0], W[k][1] + mv[1]];
      this._edEls.stat.textContent = `${tr('Wall moved')} ${dl >= 0 ? '+' : ''}${r2(dl)} m`;
    }
    if (!bld.isSimple(W2) || bld.orient(W2)[0] !== W2[0]) return;
    for (const k of Object.keys(b)) delete b[k];
    Object.assign(b, clone(D.b0));
    bld.setOutline(b, W2);
    const map = (q) => {
      const v = W.findIndex((w) => Math.hypot(w[0] - q[0], w[1] - q[1]) < 0.03);
      if (v >= 0) return W2[v];
      if (bld.segDist(q, W[i], W[j]).d < 0.03 && mv) return [q[0] + mv[0], q[1] + mv[1]];
      for (const k of mode === 'v' ? [i, (i + n - 1) % n] : [(i + n - 1) % n, j])
        if (bld.segDist(q, W[k], W[(k + 1) % n]).d < 0.03) return bld.segDist(q, W2[k], W2[(k + 1) % n]).q;
      return q;
    };
    for (const { o, q } of D.inn) if (Array.isArray(q[0])) o.pts = q.map((x) => map(x).map(bld.R3));
  }
  _edAddCorner(p, i) {
    const E = this._ed,
      b = this._edGet(E.sel),
      { bld } = this._L;
    if (!b) return;
    bld.toFree(b);
    const W = bld.outlineWorld(b),
      a = W[i],
      c = W[(i + 1) % W.length];
    let h = bld.segDist(p, a, c);
    if (h.t < 0.05 || h.t > 0.95) h = { q: [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2] };
    const q = h.q.map(bld.R3);
    W.splice(i + 1, 0, q);
    // tas pats kampas atsiranda ir visų aukštų kambariuose, kurie remiasi į šią sieną
    for (const r of E.model.rooms.filter((x) => x.building === b.id)) {
      const k = r.pts.findIndex((x, n) => {
        const y = r.pts[(n + 1) % r.pts.length],
          s = bld.segDist(q, x, y);
        return s.d < 0.03 && s.t > 0.01 && s.t < 0.99;
      });
      if (k >= 0) r.pts.splice(k + 1, 0, [...q]);
    }
    bld.setOutline(b, W, false);
    this._edCommit('v');
  }
  _edDelCorner(i) {
    const E = this._ed,
      b = this._edGet(E.sel),
      { bld } = this._L,
      W = bld.outlineWorld(b);
    if (W.length <= 3) return;
    const [q] = W.splice(i, 1);
    if (!bld.isSimple(W)) {
      this._toast(tr('Walls cannot cross each other'));
      return;
    }
    for (const r of E.model.rooms.filter((x) => x.building === b.id)) {
      const k = r.pts.findIndex((x) => Math.hypot(x[0] - q[0], x[1] - q[1]) < 0.03);
      if (k >= 0 && r.pts.length > 3) r.pts.splice(k, 1);
    }
    bld.setOutline(b, W, false);
    this._edCommit('v');
  }
  // pastatas, prie kurio sienos prasideda brėžiama linija
  _edHost(p) {
    const { bld } = this._L,
      E = this._ed,
      lv = E.wallType === 'extLvl' ? E.level : null;
    return E.model.buildings.find((b) => bld.onLevel(b, lv) && bld.ringDist(p, bld.outlineWorld(b)) < 0.05) || null;
  }
  // linija išėjo iš pastato sienos ir į ją grįžo → [pastatas, linija be taškų, einančių pačia siena]
  _edAttach(pts) {
    const { bld } = this._L,
      b = pts.length > 2 && this._edHost(pts[0]);
    if (!b) return null;
    const W = bld.outlineWorld(b),
      on = pts.map((p) => bld.ringDist(p, W) < 0.05),
      n = pts.length;
    if (!on[n - 1]) return null;
    const i = on.indexOf(false);
    if (i < 1) return null;
    let j = n - 1;
    while (on[j - 1]) j--;
    return j > i ? { b, path: pts.slice(i - 1, j + 1) } : null;
  }
  _edReshape(b, W) {
    const { bld } = this._L,
      A0 = polyArea(bld.outlineWorld(b));
    bld.toFree(b);
    // langai ir durys sienoje, kurios nebelieka, pašalinami
    b.openings = b.openings.filter((o) => {
      const s = bld.sideInfo(b, o.side);
      return bld.ringDist(bld.toWorld(b, s.c[0] + s.u[0] * o.at, s.c[1] + s.u[1] * o.at), W) < 0.05;
    });
    bld.setOutline(b, W, false);
    for (const r of this._ed.model.rooms) if (!r.building) delete r.building;
    this._toast(`${polyArea(W) >= A0 ? tr('Part added to building:') : tr('Part cut from building:')} ${b.name || ''}`);
    return { kind: 'building', id: b.id };
  }
  // lauko sienų kontūras → pastatas su visais antžeminiais aukštais
  _edAddOutline(pts, lvl) {
    const E = this._ed,
      m = E.model,
      { bld, mdl } = this._L,
      L = lvl && m.levels.find((l) => l.id === lvl),
      up = L
        ? [L]
        : (() => {
            if (!m.levels.some((l) => l.y >= -0.5))
              m.levels.push({ id: this._uid('l'), name: tr('Floor {n}').replace('{n}', 1), icon: 'mdi:home-floor-1', y: 0.15, h: 2.6 });
            return m.levels.filter((l) => l.y >= -0.5);
          })(),
      next = L && m.levels.filter((l) => l.y > L.y + 0.5).sort((a, c) => a.y - c.y)[0],
      h = L && L.y < -0.5 ? 0 : next ? next.y : up.length ? Math.max(...up.map((l) => l.y + l.h)) + 0.1 : 2.8;
    const b = mdl.normalize({
      buildings: [
        {
          id: this._uid('b'),
          name: tr('Building') + ' ' + (m.buildings.length + 1),
          x: 0,
          z: 0,
          rot: 0,
          h: r2(h),
          levels: up.map((l) => l.id),
        },
      ],
    }).buildings[0];
    bld.setOutline(b, pts);
    b.roof.type = bld.isConvex(b.pts) ? 'hip' : 'flat';
    if (b.roof.type === 'flat') {
      b.roof.mat = 'membrane';
      b.roof.over = 0.15;
    } else b.roof.pitch = 30;
    if (L) {
      b.base = L.y > 0.5 ? L.y : 0;
      if (b.base) b.plinth = 0;
      if (h === 0) Object.assign(b, { basement: r2(-L.y + 0.2), plinth: 0 });
      if (h === 0) b.roof.type = 'none';
      else if (
        next &&
        m.buildings.some(
          (x) =>
            Math.abs((x.base || 0) - next.y) < 0.3 &&
            (bld.outlineWorld(b).some((q) => bld.insideB(x, ...bld.toLocal(x, ...q), 0.05)) ||
              bld.outlineWorld(x).some((q) => bld.insideB(b, ...bld.toLocal(b, ...q), 0.05))),
        )
      )
        b.roof = bld.deckRoof();
    }
    m.buildings.push(b);
    for (const r of m.rooms) if (!r.building) delete r.building;
    return { kind: 'building', id: b.id };
  }
  // kiti kambariai, kurių kampai sutampa su tempiamu (bendros sienos). Jei siena išorinė – visuose pastato aukštuose.
  _edRoomLinks(room, ends, match, matchExt) {
    const m = this._ed.model,
      b = m.buildings.find((x) => x.id === room.building),
      { bld } = this._L,
      out = [];
    let ext = false;
    if (b) {
      const L = ends.map((q) => bld.toLocal(b, ...q)),
        e = 0.04;
      ext = [
        [0, b.w / 2],
        [0, -b.w / 2],
        [1, b.d / 2],
        [1, -b.d / 2],
      ].some(([ax, v]) => L.every((q) => Math.abs(q[ax] - v) < e));
    }
    for (const r of m.rooms) {
      if (r === room) continue;
      if (!(r.level === room.level || (ext && b && r.building === b.id))) continue;
      const f = ext && matchExt ? matchExt : match;
      r.pts.forEach((q, i) => {
        if (f(q)) out.push({ r, i });
      });
    }
    if (ext && matchExt)
      room.pts.forEach((q, i) => {
        if (matchExt(q) && !ends.some((e) => Math.hypot(e[0] - q[0], e[1] - q[1]) < 1e-3)) out.push({ r: room, i });
      });
    return out;
  }
  _edNearestEdge(p, level) {
    const m = this._ed.model,
      { bld } = this._L;
    let best = null;
    const test = (a, c, x) => {
      const dx = c[0] - a[0],
        dz = c[1] - a[1],
        L2 = dx * dx + dz * dz || 1;
      const t = Math.max(0.05, Math.min(0.95, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L2)),
        q = [a[0] + dx * t, a[1] + dz * t],
        d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (!best || d < best.d - 0.02) best = { d, p: q.map(bld.R3), ang: Math.atan2(dz, dx), ...x };
    };
    // pirmiausia lauko sienos: jei kambario kraštas sutampa su fasadu, durys bus lauko
    for (const b of m.buildings) {
      if (!bld.onLevel(b, level)) continue;
      const W = bld.outlineWorld(b);
      bld.sidesOf(b).forEach((side, i) => test(W[i], W[(i + 1) % W.length], { ext: true, b, side }));
    }
    for (const r of m.rooms.filter((x) => x.level === level))
      r.pts.forEach((a, i) => test(a, r.pts[(i + 1) % r.pts.length], { building: r.building }));
    for (const w of m.walls.filter((x) => !x.level || x.level === level))
      for (let i = 0; i < w.pts.length - 1; i++) test(w.pts[i], w.pts[i + 1], {});
    return best;
  }
  _edToolDown(p, e) {
    const E = this._ed,
      sp = this._edDrawPt(p, e),
      m = E.model;
    if (E.tool === 'building') {
      E.drawing = { rect: [sp, sp] };
      return;
    }
    if (E.tool === 'door') {
      const sn = this._edNearestEdge(sp, E.level);
      if (!sn || sn.d > 1) {
        this._toast(tr('Click closer to a wall'));
        return;
      }
      if (sn.ext) {
        const b = sn.b,
          { bld } = this._L,
          lp = bld.toLocal(b, ...sn.p),
          si = bld.sideInfo(b, sn.side),
          L = m.levels.find((l) => l.id === E.level);
        const o = {
          id: this._uid('o'),
          side: sn.side,
          type: 'door',
          at: r2((lp[0] - si.c[0]) * si.u[0] + (lp[1] - si.c[1]) * si.u[1]),
          w: 0.9,
          h: 2.1,
          sill: r2(Math.max(0, L?.y ?? 0)),
        };
        b.openings.push(o);
        E.sel = { kind: 'building', id: b.id };
      } else {
        const d = {
          id: this._uid('d'),
          level: E.level,
          x: sn.p[0],
          z: sn.p[1],
          w: 0.9,
          h: 2.05,
          type: 'door',
          building: sn.building || null,
        };
        m.doors.push(d);
        E.sel = { kind: 'door', id: d.id };
      }
      E.tool = 'select';
      this._edCommit('add');
      return;
    }
    if (E.tool === 'object') {
      if (!E.objType) return;
      const def = this._L.cat.HB.objects.get(E.objType);
      const o = { id: this._uid('o'), type: E.objType, x: sp[0], z: sp[1], rot: 0, p: {} };
      if (def.y) o.y = def.y;
      {
        const { bld } = this._L,
          L = this._model.levels.find((l) => l.id === E.level) || (def.room && this._model.levels.find((l) => l.y >= -0.5)); // patalpoje – ant to aukšto grindų
        if (L && this._model.buildings.some((b) => bld.insideB(b, ...bld.toLocal(b, ...sp)))) {
          o.level = L.id;
          o.y = bld.R3(L.y + (def.y || 0));
        }
      }
      m.objects.push(o);
      E.sel = { kind: 'object', id: o.id };
      E.tool = 'select';
      E.objType = null;
      this._edCommit('add');
      return;
    }
    // polygon tools
    const kind = E.tool;
    E.drawing ||= { kind, pts: [] };
    const d = E.drawing;
    if (
      d.pts.length >= 3 &&
      kind === 'wall' &&
      !E.wallType.startsWith('ext') &&
      Math.hypot(p[0] - d.pts[0][0], p[1] - d.pts[0][1]) < 12 / E.view.sc
    ) {
      d.pts.push([...d.pts[0]]);
      return this._edFinishDraw();
    }
    if (
      d.pts.length >= 3 &&
      kind !== 'fence' &&
      (kind !== 'wall' || E.wallType.startsWith('ext')) &&
      Math.hypot(sp[0] - d.pts[0][0], sp[1] - d.pts[0][1]) < 12 / E.view.sc
    )
      return this._edFinishDraw();
    d.pts.push(sp);
    if (kind === 'wall' && E.wallType.startsWith('ext') && this._edAttach(d.pts)) return this._edFinishDraw(); // linija grįžo į pastato sieną
    this._edRender();
  }
  _edToolUp() {
    const E = this._ed,
      d = E.drawing;
    if (!d?.rect) return;
    const [a, c] = d.rect;
    E.drawing = null;
    const w = Math.abs(c[0] - a[0]),
      dd = Math.abs(c[1] - a[1]);
    if (w < 0.5 || dd < 0.5) {
      this._edRender();
      return;
    }
    const b = {
      id: this._uid('b'),
      name: tr('Building') + ' ' + (E.model.buildings.length + 1),
      x: r2((a[0] + c[0]) / 2),
      z: r2((a[1] + c[1]) / 2),
      w: r2(w),
      d: r2(dd),
      rot: 0,
      h: 2.8,
      t: 0.3,
      wall: 'brick',
      levels: [],
      roof: {
        type: 'gable',
        dir: w >= dd ? 'x' : 'z',
        pitch: 35,
        over: 0.4,
        overG: 0.3,
        mat: 'roof_tiles',
        trim: 'trim_dark',
        features: [],
      },
      openings: [],
      skip: [],
    };
    E.model.buildings.push(this._L.mdl.normalize({ buildings: [b] }).buildings[0]);
    E.sel = { kind: 'building', id: b.id };
    E.tool = 'select';
    this._edCommit('add');
  }
  _edFinishDraw() {
    const E = this._ed,
      d = E.drawing,
      { bld } = this._L;
    if (!d?.pts) return;
    const ext = d.kind === 'wall' && E.wallType.startsWith('ext'),
      lvl = ext && E.wallType === 'extLvl' ? E.level : null,
      open = d.kind === 'fence' || (d.kind === 'wall' && !ext),
      pts = bld.dedupe(d.pts, !open);
    const att = ext && this._edAttach(pts),
      host = att?.b;
    let W = att && bld.joinPath(bld.outlineWorld(host), att.path),
      to = W ? host : null;
    if (ext && !W && pts.length >= 3 && bld.isSimple(pts))
      for (const b of E.model.buildings) {
        if (!bld.onLevel(b, lvl)) continue;
        const A = bld.outlineWorld(b),
          U = bld.unionPoly(A, pts);
        if (!U) continue;
        if (Math.abs(polyArea(U) - polyArea(A)) < 0.05) {
          if (lvl) {
            W = pts;
            to = b;
            break;
          }
          this._toast(tr('This part is already inside the building'));
          E.drawing = null;
          this._edRender();
          return;
        }
        W = U;
        to = b;
        break;
      }
    if (ext && !W && pts.length >= 3 && !bld.isSimple(pts)) {
      this._toast(tr('Walls cannot cross each other'));
      d.pts.pop();
      this._edRender();
      return;
    }
    E.drawing = null;
    E.finT = performance.now();
    const min = open ? 2 : 3;
    if (pts.length < min) {
      this._edRender();
      return;
    }
    const m = E.model;
    let sel;
    if (ext) {
      if (W && lvl && to.levels?.length > 1) to = bld.splitFloors(m, to).find((b) => b.levels.includes(lvl));
      // visi aukštai: ta pati dalis pridedama prie kiekvieno pastato aukšto
      if (W && !lvl && to.group) {
        const grow = polyArea(W) >= polyArea(bld.outlineWorld(to)),
          add = att ? bld.dedupe(att.path, true) : pts;
        for (const b of bld.partsOf(m, to)) {
          if (b === to) continue;
          const A = bld.outlineWorld(b),
            same = att && [att.path[0], att.path[att.path.length - 1]].every((p) => bld.ringDist(p, A) < 0.05),
            w2 = (same && bld.joinPath(A, att.path)) || (grow && bld.isSimple(add) ? bld.unionPoly(A, add) : null);
          if (w2) this._edReshape(b, w2);
        }
      }
      sel = W ? this._edReshape(to, W) : this._edAddOutline(pts, lvl);
    } else if (d.kind === 'wall') {
      const w = {
        id: this._uid('w'),
        name: tr('Interior wall'),
        level: E.wallType === 'intAll' ? null : E.level,
        pts,
        t: 0.12,
        mat: '#efede8',
      };
      m.walls.push(w);
      sel = { kind: 'wall', id: w.id };
    }
    if (d.kind === 'surface') {
      const s = { id: this._uid('s'), name: tr('Surface'), mat: 'paver', h: 0, pts };
      m.surfaces.push(s);
      sel = { kind: 'surface', id: s.id };
    }
    if (d.kind === 'fence') {
      const f = { id: this._uid('f'), name: tr('Fence'), type: 'slat', h: 1.9, pts, gates: [] };
      m.fences.push(f);
      sel = { kind: 'fence', id: f.id };
    }
    if (d.kind === 'room') {
      const r = { id: this._uid('r'), name: tr('Room'), level: E.level || m.levels[0]?.id, pts, lights: [], items: [] };
      m.rooms.push(r);
      sel = { kind: 'room', id: r.id };
    }
    E.sel = sel;
    E.tool = 'select';
    this._edCommit('add');
  }
}
