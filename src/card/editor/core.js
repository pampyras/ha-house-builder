/* House Builder — Editor: open/close, toolbar, history (undo/redo), selection, plan coordinates and snapping, keyboard, delete/duplicate.
 * Methods of HouseBuilderCard (mixed into its prototype in house-builder-card.js). */
import { tr, setLang, languages } from '../../hb-i18n.js';
import { TAG, esc, r2, clone, icoFor, polyArea, centroid, DEG } from '../../card/util.js';

export class EditorCore {
  async _openEditor() {
    const { mdl } = this._L;
    let model = clone(this._model);
    try {
      const dr = JSON.parse(localStorage.getItem('hb-draft') || 'null');
      if (dr && dr.base === this._modelSig && dr.model && confirm(tr('An unsaved draft was found. Restore it?')))
        model = mdl.normalize(dr.model);
    } catch {
      /* */
    }
    this._closePanel();
    this._ed = {
      model,
      sel: null,
      tool: 'select',
      wallType: 'ext',
      level: null,
      snap: 0.1,
      undo: [],
      redo: [],
      drawing: null,
      view: null,
      dirty: false,
      lastSnap: JSON.stringify(model),
    };
    this._model = model;
    const W = this.$('.wrap');
    W.classList.add('editing');
    const top = document.createElement('div');
    top.className = 'ed-top glass';
    const plan = document.createElement('div');
    plan.className = 'ed-plan';
    plan.innerHTML = '<svg></svg><div class="ed-stat"></div><div class="ed-help"></div>';
    const side = document.createElement('div');
    side.className = 'ed-side glass';
    W.append(top, plan, side);
    this._edEls = {
      top,
      plan,
      side,
      svg: plan.querySelector('svg'),
      stat: plan.querySelector('.ed-stat'),
      help: plan.querySelector('.ed-help'),
    };
    this._ed.file = this._config.model_file || '';
    this._hbWS('models/list')
      .then((l) => {
        const E = this._ed;
        if (!E) return;
        this._hbOK = true;
        E.files = l.map((x) => x.model_id);
        if (!E.file) {
          let n = 'house',
            k = 1;
          while (E.files.includes(n)) n = `house-${++k}`;
          E.file = n;
        } // models go to files by default
        if (!E.sel) this._edSide();
      })
      .catch((e) => {
        if (e?.code === 'unknown_command') this._hbOK = false;
      });
    this._edTop();
    this._edFit();
    this._edBind();
    this._edRender();
    this._edSide();
    this._edKey = (e) => this._edKeydown(e);
    window.addEventListener('keydown', this._edKey, true);
    this._focus('yard', true);
    this._resize();
  }
  _edClose(save) {
    window.removeEventListener('keydown', this._edKey, true);
    const W = this.$('.wrap');
    W.classList.remove('editing', 'show3d');
    for (const k of ['top', 'plan', 'side']) this._edEls[k].remove();
    this._edSelBox?.removeFromParent();
    this._edSelBox = null;
    const ed = this._ed;
    this._ed = null;
    if (!save) {
      this._setModel(this._srcModel(), true);
      try {
        localStorage.removeItem('hb-draft');
      } catch {
        /* */
      }
    } else {
      this._model = ed.model;
      this._rebuild();
    }
    this._buildTabs();
    this._focus(this._mode || 'yard');
    this._resize();
  }
  _edTop() {
    const ed = this._ed,
      T = this._edEls.top;
    const tools = [
      ['select', 'mdi:cursor-default', tr('Select')],
      ['building', 'mdi:home-plus-outline', tr('Building')],
      ['wall', 'mdi:wall', tr('Wall')],
      ['surface', 'mdi:texture-box', tr('Surface')],
      ['fence', 'mdi:fence', tr('Fence')],
      ['room', 'mdi:floor-plan', tr('Room')],
      ['door', 'mdi:door-open', tr('Door / opening')],
      ['object', 'mdi:sofa-outline', tr('Object')],
    ];
    T.innerHTML =
      tools
        .map(
          ([id, ic, n]) =>
            `<button class="btn ${ed.tool === id ? 'on' : ''}" data-tool="${id}" title="${n}"><ha-icon icon="${ic}"></ha-icon>${n}</button>`,
        )
        .join('') +
      (ed.tool === 'wall'
        ? `<select data-k="wallType" title="${tr('Wall type')}">${[
            ['ext', tr('Exterior wall (all floors)')],
            ['extLvl', tr('Exterior wall (this floor)')],
            ['int', tr('Interior wall (this floor)')],
            ['intAll', tr('Interior wall (all floors)')],
          ]
            .map(([v, n]) => `<option value="${v}" ${ed.wallType === v ? 'selected' : ''}>${n}</option>`)
            .join('')}</select>`
        : '') +
      `<span class="sep"></span><select data-k="level" title="${tr('Floor (for rooms and the cut-away)')}"><option value="">${tr('Whole site')}</option>${this._model.levels.map((l) => `<option value="${esc(l.id)}" ${ed.level === l.id ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select>` +
      `<select data-k="snap" title="${tr('Snap to grid')}">${[
        [0, tr('No grid')],
        [0.05, '5 cm'],
        [0.1, '10 cm'],
        [0.25, '25 cm'],
        [0.5, '50 cm'],
        [1, '1 m'],
      ]
        .map(([v, n]) => `<option value="${v}" ${ed.snap === v ? 'selected' : ''}>${n}</option>`)
        .join('')}</select>` +
      `<button class="btn sq" data-a="undo" title="${tr('Undo (Ctrl+Z)')}" ${ed.undo.length ? '' : 'disabled'}><ha-icon icon="mdi:undo"></ha-icon></button><button class="btn sq" data-a="redo" title="${tr('Redo (Ctrl+Y)')}" ${ed.redo.length ? '' : 'disabled'}><ha-icon icon="mdi:redo"></ha-icon></button>` +
      `<button class="btn sq" data-a="fit" title="${tr('Show the whole site')}"><ha-icon icon="mdi:fit-to-screen-outline"></ha-icon></button><button class="btn sq" data-a="view3d" title="${tr('Plan / 3D (small screens)')}"><ha-icon icon="mdi:cube-outline"></ha-icon></button>` +
      `<span class="sp"></span><button class="btn" data-a="export" title="${tr('Download the model as JSON')}"><ha-icon icon="mdi:download"></ha-icon>${tr('Export')}</button><button class="btn" data-a="import"><ha-icon icon="mdi:upload"></ha-icon>${tr('Import')}</button>` +
      `<button class="btn" data-a="cancel">${tr('Cancel')}</button><button class="btn pri" data-a="save"><ha-icon icon="mdi:content-save"></ha-icon>${tr('Save')}</button>`;
    T.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.tool) return this._edSetTool(b.dataset.tool);
      const a = b.dataset.a;
      if (a === 'undo') this._edUndo();
      if (a === 'redo') this._edRedo();
      if (a === 'fit') {
        this._edFit();
        this._edRender();
      }
      if (a === 'view3d') {
        this.$('.wrap').classList.toggle('show3d');
        this._resize();
      }
      if (a === 'export') this._edExport();
      if (a === 'import') this._edImport();
      if (a === 'cancel') {
        if (!this._ed.dirty || confirm(tr('Discard all changes?'))) this._edClose(false);
      }
      if (a === 'save') this._edSave(b);
    };
    T.onchange = (e) => {
      const k = e.target.dataset.k;
      if (k === 'snap') ed.snap = +e.target.value;
      if (k === 'wallType') {
        ed.wallType = e.target.value;
        this._edSetTool('wall');
      }
      if (k === 'level') {
        ed.level = e.target.value || null;
        this._focus(ed.level || 'yard');
        this._edRender();
        this._edSide();
      }
    };
  }
  _edSetTool(t, objType) {
    const ed = this._ed;
    ed.tool = t;
    ed.objType = objType || null;
    ed.drawing = null;
    if ((t === 'room' || t === 'door' || (t === 'wall' && ed.wallType !== 'ext')) && !ed.level) {
      ed.level = this._model.levels.find((l) => l.id === 'f1')?.id || this._model.levels[0]?.id || null;
      this._focus(ed.level || 'yard');
    }
    this._edTop();
    this._edRender();
    if (t === 'object' && !objType) this._edSide('catalog');
  }
  _edHelp() {
    const ed = this._ed,
      d = ed.drawing;
    return (
      {
        building: tr('Drag a rectangle for the building. Esc – cancel.'),
        wall:
          ed.wallType === 'extLvl'
            ? tr(
                "Click the exterior wall corners of this floor – other floors stay as they are. From wall to wall, a part is added or cut out. A new outline inside the existing one replaces the floor's shape.",
              )
            : ed.wallType === 'ext'
              ? tr(
                  "Click the exterior wall corners – the shape is the same on every floor. Start and end on an existing building's wall to add a part to it. To finish, click the first point or press Enter. Shift – 45° angles.",
                )
              : tr('Click the interior wall points. To finish, double-click or press Enter. Shift – 45° angles.'),
        surface: d
          ? tr('Click points. To finish, click the first point, double-click or press Enter.')
          : tr('Click the outline points of the surface.'),
        fence: d ? tr('Click the fence corners. To finish, double-click or press Enter.') : tr('Click where the fence starts.'),
        room: d
          ? tr('Click the room corners. To finish, click the first point or press Enter.')
          : tr('Click the room corners. Floor:') + ' ' + (this._model.levels.find((l) => l.id === ed.level)?.name || ''),
        door: tr('Click a wall to insert a door (on an exterior wall – an outside door). Esc – finish.'),
        object: ed.objType
          ? `${tr('Click a place for:')} ${tr(this._L.cat.HB.objects.get(ed.objType)?.name)}. ${tr('Esc – finish.')}`
          : tr('Pick an object on the right.'),
        select: '',
      }[ed.tool] || ''
    );
  }

  /* --- model mutation & history --- */
  _edCommit(label, opts = {}) {
    const ed = this._ed;
    this._L.bld.syncAutoBuildings(ed.model);
    ed.undo.push(ed.lastSnap);
    if (ed.undo.length > 100) ed.undo.shift();
    ed.redo = [];
    ed.lastSnap = JSON.stringify(ed.model);
    ed.dirty = true;
    try {
      localStorage.setItem('hb-draft', JSON.stringify({ base: this._modelSig, model: ed.model }));
    } catch {
      /* */
    }
    this._edTop();
    this._edRender();
    if (!opts.keepSide) this._edSide();
    this._edRebuild();
  }
  _edRebuild(soon) {
    clearTimeout(this._edRbT);
    const go = () => {
      this._model = this._ed.model;
      this._rebuild();
      this._edHighlight();
    };
    if (soon) this._edRbT = setTimeout(go, Math.max(120, (this._lastBuildMs || 50) * 1.5));
    else go();
  }
  _edUndo() {
    const ed = this._ed;
    if (!ed.undo.length) return;
    ed.redo.push(JSON.stringify(ed.model));
    ed.model = JSON.parse(ed.undo.pop());
    ed.lastSnap = JSON.stringify(ed.model);
    this._edAfterHist();
  }
  _edRedo() {
    const ed = this._ed;
    if (!ed.redo.length) return;
    ed.undo.push(JSON.stringify(ed.model));
    ed.model = JSON.parse(ed.redo.pop());
    ed.lastSnap = JSON.stringify(ed.model);
    this._edAfterHist();
  }
  _edAfterHist() {
    const ed = this._ed;
    if (ed.sel && !this._edGet(ed.sel)) ed.sel = null;
    ed.dirty = true;
    this._edTop();
    this._edRender();
    this._edSide();
    this._edRebuild();
  }
  _edGet(sel) {
    if (!sel) return null;
    const m = this._ed.model;
    return (
      { building: m.buildings, surface: m.surfaces, fence: m.fences, object: m.objects, room: m.rooms, door: m.doors, wall: m.walls }[
        sel.kind
      ]?.find((x) => x.id === sel.id) || (sel.kind === 'site' ? m.site : null)
    );
  }
  _edSelect(kind, id, back) {
    const prev = this._ed.sel;
    // remember where we came from: the Back button returns there
    if (!back && prev && !(kind && prev.kind === kind && prev.id === id)) {
      const H = (this._ed.hist ||= []);
      H.push(prev);
      if (H.length > 30) H.shift();
    }
    this._ed.sel = kind ? { kind, id } : null;
    const E = this._ed,
      b = kind === 'building' && this._edGet(E.sel);
    if (b?.group && !(E.level && b.levels.includes(E.level))) {
      E.level = b.levels[0];
      this._focus(E.level);
      this._edTop();
    } // aukšto dalis rodoma jos aukšte
    this._edRender();
    this._edSide();
    this._edHighlight();
  }
  _edHighlight() {
    const { THREE } = this._L;
    this._edSelBox?.removeFromParent();
    this._edSelBox = null;
    const s = this._ed?.sel;
    if (!s) return;
    const obj = s.kind === 'building' ? this._res.buildings[s.id] : s.kind === 'object' ? this._res.objects[s.id]?.group : null;
    if (obj) {
      this._edSelBox = new THREE.BoxHelper(obj, 0xffa040);
      this._scene.add(this._edSelBox);
    }
  }
  _uid(p) {
    return this._L.cat.uid(p);
  }

  /* --- plan view --- */
  _edFit() {
    const el = this._edEls.plan,
      b = this._bounds,
      W = el.clientWidth || 600,
      H = el.clientHeight || 500,
      pad = 2;
    const sw = b.x2 - b.x1 + pad * 2,
      sh = b.z2 - b.z1 + pad * 2,
      sc = Math.min(W / sw, H / sh);
    this._ed.view = { cx: (b.x1 + b.x2) / 2, cz: (b.z1 + b.z2) / 2, sc };
  }
  _edVB() {
    const el = this._edEls.plan,
      v = this._ed.view,
      W = el.clientWidth || 600,
      H = el.clientHeight || 500;
    return { x: v.cx - W / 2 / v.sc, z: v.cz - H / 2 / v.sc, w: W / v.sc, h: H / v.sc, W, H };
  }
  _edPt(e) {
    const vb = this._edVB(),
      r = this._edEls.svg.getBoundingClientRect();
    return [vb.x + (e.clientX - r.left) / this._ed.view.sc, vb.z + (e.clientY - r.top) / this._ed.view.sc];
  }
  _edSnapPt(p, exclude, o = {}) {
    const ed = this._ed,
      tol = 10 / ed.view.sc;
    let best = null,
      bd = tol;
    for (const q of this._edSnapCands(exclude, o.edges)) {
      if (o.skip?.(q)) continue;
      const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (d < bd) {
        bd = d;
        best = q;
      }
    }
    if (best) return [r2(best[0]), r2(best[1])];
    const s = ed.snap,
      g = s ? [Math.round(p[0] / s) * s, Math.round(p[1] / s) * s] : p;
    if (o.edges) {
      // prie sienos linijos (kad vidinė siena tiksliai susijungtų)
      let e = null;
      for (const [a, c] of this._edWallEdges()) {
        const h = this._L.bld.segDist(p, a, c);
        if (h.d < tol * 0.8 && (!e || h.d < e.d)) e = { d: h.d, q: this._L.bld.segDist(g, a, c).q };
      }
      if (e) return e.q.map((v) => Math.round(v * 1000) / 1000);
    }
    return [r2(g[0]), r2(g[1])];
  }
  // brėžiant: Shift laiko 45° kampus nuo paskutinio taško
  _edDrawPt(p, e) {
    const d = this._ed.drawing,
      walls = ['wall', 'room'].includes(this._ed.tool),
      a = d?.pts?.[d.pts.length - 1];
    if (e?.shiftKey && a) {
      const s = this._ed.snap || 0.01,
        L = Math.hypot(p[0] - a[0], p[1] - a[1]),
        k = Math.round(Math.atan2(p[1] - a[1], p[0] - a[0]) / (Math.PI / 4)) * (Math.PI / 4),
        l = Math.round(L / s) * s;
      return [r2(a[0] + Math.cos(k) * l), r2(a[1] + Math.sin(k) * l)];
    }
    return this._edSnapPt(p, null, { edges: walls });
  }
  _edWallEdges() {
    const { model: m, level } = this._ed,
      { bld } = this._L,
      out = [],
      ring = (P, closed) => {
        for (let i = 0; i < P.length - (closed ? 0 : 1); i++) out.push([P[i], P[(i + 1) % P.length]]);
      };
    for (const b of m.buildings) ring(bld.outlineWorld(b), true);
    for (const r of m.rooms) if (r.level === level) ring(r.pts, true);
    for (const w of m.walls) if (!w.level || w.level === level) ring(w.pts, false);
    return out;
  }
  _edSnapCands(exclude, walls) {
    const { model: m, level } = this._ed,
      out = [],
      { bld } = this._L;
    for (const b of m.buildings) out.push(...bld.outlineWorld(b));
    for (const arr of [...(walls ? [] : [m.surfaces, m.fences]), m.rooms, m.walls.filter((w) => !w.level || w.level === level), [m.site]])
      for (const s of arr) if (s !== exclude) for (const p of s.pts || []) out.push(p);
    return out;
  }
  _edKeydown(e) {
    if (!this._ed) return;
    const path = e.composedPath(),
      tag = (path[0]?.tagName || '').toLowerCase();
    if (['input', 'textarea', 'select'].includes(tag)) return;
    const E = this._ed;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      e.stopPropagation();
      e.shiftKey ? this._edRedo() : this._edUndo();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      e.stopPropagation();
      this._edRedo();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
      e.preventDefault();
      e.stopPropagation();
      this._edDuplicate();
      return;
    }
    if (e.key === 'Escape') {
      e.stopPropagation();
      if (E.drawing) {
        E.drawing = null;
        this._edRender();
      } else if (E.tool !== 'select') this._edSetTool('select');
      else this._edSelect(null);
    }
    if (e.key === 'Enter' && E.drawing?.pts) {
      e.stopPropagation();
      this._edFinishDraw();
    }
    if ((e.key === 'Delete' || e.key === 'Backspace') && E.sel && E.sel.kind !== 'site') {
      e.preventDefault();
      e.stopPropagation();
      this._edDelete();
    }
  }
  _edList(kind) {
    const m = this._ed.model;
    return { building: m.buildings, surface: m.surfaces, fence: m.fences, object: m.objects, room: m.rooms, door: m.doors, wall: m.walls }[
      kind
    ];
  }
  _edDelete() {
    const E = this._ed,
      L = this._edList(E.sel.kind);
    const i = L.findIndex((x) => x.id === E.sel.id);
    if (i >= 0) L.splice(i, 1);
    E.sel = null;
    this._edCommit('del');
  }
  _edDuplicate() {
    const E = this._ed;
    if (!E.sel || E.sel.kind === 'site') return;
    const L = this._edList(E.sel.kind),
      src = this._edGet(E.sel),
      c = clone(src);
    c.id = this._uid(E.sel.kind[0]);
    if ('x' in c) {
      c.x = r2(c.x + 1);
      c.z = r2(c.z + 1);
    } else if (c.pts) c.pts = c.pts.map(([x, z]) => [r2(x + 1), r2(z + 1)]);
    delete c.group;
    delete c.groupName;
    if (c.name) c.name += ` (${tr('copy')})`;
    L.push(c);
    E.sel = { kind: E.sel.kind, id: c.id };
    this._edCommit('dup');
  }

  /* --- side panel (properties) --- */
}
