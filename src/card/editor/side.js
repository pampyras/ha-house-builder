/* House Builder — Editor: the right-hand panel – overview, forms for every element, field changes and button actions.
 * Methods of HouseBuilderCard (mixed into its prototype in house-builder-card.js). */
import { tr, setLang, languages } from '../../hb-i18n.js';
import { TAG, esc, r2, clone, icoFor, polyArea, centroid, DEG } from '../../card/util.js';

export class EditorSide {
  _edSide(mode) {
    const E = this._ed,
      S = this._edEls.side,
      m = E.model,
      HB = this._L.cat.HB;
    const el = this._edGet(E.sel);
    let h = '';
    if (mode === 'catalog' || (E.tool === 'object' && !el)) {
      h += `<h3><ha-icon icon="mdi:sofa-outline"></ha-icon>${tr('Object catalogue')}</h3><div class="muted">${tr('Pick an object, then click a place on the plan. Extensions can add more objects.')}</div>`;
      for (const [cat, cn] of Object.entries(HB.categories)) {
        const L = HB.objects.list((o) => o.cat === cat);
        if (!L.length) continue;
        h += `<h4>${esc(tr(cn))}</h4><div class="cat">${L.map((o) => `<div class="ed-item ${E.objType === o.id ? 'on' : ''}" data-obj="${o.id}" style="${E.objType === o.id ? 'background:rgba(255,170,80,.25)' : ''}"><ha-icon icon="${esc(o.icon || 'mdi:cube-outline')}"></ha-icon>${esc(tr(o.name))}</div>`).join('')}</div>`;
      }
    } else if (!el) h += this._edOverview();
    else h += this._edForm(E.sel.kind, el);
    if (mode !== 'catalog') {
      const [top, bottom] = this._edNav(el);
      h = top + h + bottom;
    }
    S.innerHTML = h;
    S.onclick = (e) => this._edSideClick(e);
    S.onchange = (e) => this._edSideChange(e);
  }
  // Back to the previously selected element; a room lists its objects, an object links to its room
  _edBackTarget() {
    const H = this._ed.hist || [];
    for (let i = H.length - 1; i >= 0; i--) if (this._edGet(H[i])) return { i, s: H[i] };
    return null;
  }
  _edLabel(s) {
    const x = this._edGet(s),
      HB = this._L.cat.HB;
    if (s.kind === 'site') return tr('Site boundary');
    return x?.name || (s.kind === 'object' ? tr(HB.objects.get(x?.type)?.name || '') : '') || s.kind;
  }
  _edNav(el) {
    const E = this._ed,
      m = E.model,
      HB = this._L.cat.HB,
      { pip } = this._L.bld,
      bk = this._edBackTarget();
    let top = bk
        ? `<button class="btn" data-a="back" style="margin-bottom:8px;max-width:100%;overflow:hidden"><ha-icon icon="mdi:arrow-left"></ha-icon>${tr('Go back')}: ${esc(this._edLabel(bk.s))}</button>`
        : '',
      bottom = '';
    if (el && E.sel.kind === 'object') {
      const r = m.rooms.find((r) => r.level === el.level && r.pts?.length > 2 && pip([el.x, el.z], r.pts));
      if (r)
        top += `<div class="ed-item" data-sel="room" data-id="${r.id}" style="margin-bottom:6px;background:rgba(255,255,255,.04)"><ha-icon icon="mdi:floor-plan"></ha-icon>${tr('Room')}: ${esc(r.name)}</div>`;
    }
    if (el && E.sel.kind === 'room') {
      const os = m.objects.filter((o) => o.level === el.level && pip([o.x, o.z], el.pts));
      if (os.length)
        bottom = `<h4>${tr('In this room')}</h4><div class="ed-list">${os
          .map((o) => {
            const d = HB.objects.get(o.type);
            return `<div class="ed-item" data-sel="object" data-id="${o.id}"><ha-icon icon="${esc(d?.icon || 'mdi:cube-outline')}"></ha-icon>${esc(o.name || tr(d?.name || o.type))}${o.entity ? `<small>${esc(o.entity)}</small>` : ''}</div>`;
          })
          .join('')}</div>`;
    }
    return [top, bottom];
  }
  _edOverview() {
    const m = this._ed.model,
      HB = this._L.cat.HB;
    const item = (kind, x, icon, extra = '') =>
      `<div class="ed-item" data-sel="${kind}" data-id="${x.id}"><ha-icon icon="${icon}"></ha-icon>${esc(x.name || tr(HB.objects.get(x.type)?.name) || x.id)}<small>${extra}</small></div>`;
    let h = `<h3><ha-icon icon="mdi:home-edit-outline"></ha-icon>${tr('House model')}</h3><div class="muted">${tr('Click an element on the plan or in the 3D view. Drag to move it; drag corners to resize. Scroll to zoom, drag empty space to pan. Ctrl+Z – undo, Delete – remove, Ctrl+D – duplicate.')}</div>`;
    if (this._hbOK) {
      const E = this._ed,
        fs = [...new Set([...(E.files || []), ...(E.file ? [E.file] : [])])].sort();
      h +=
        `<h4>${tr('Saving')}</h4><label>${tr('Model file')}</label><select data-a="mfile">${fs.map((f) => `<option value="${esc(f)}" ${f === E.file ? 'selected' : ''}>${esc(f)}${(E.files || []).includes(f) ? '' : ' ' + tr('(new)')}</option>`).join('')}<option value="__new">${tr('New file…')}</option><option value="" ${E.file ? '' : 'selected'}>${tr('In the card configuration')}</option></select>` +
        `<div class="muted" style="margin-top:4px">${E.file ? `/config/house_builder/<b>${esc(E.file)}</b>.yaml – ${tr('the card will use this file')}` : tr("The model is kept inside this card's configuration.")}</div>`;
    } else
      h += `<h4>${tr('Saving')}</h4><div class="muted">${tr("The model is kept inside this card's configuration. Install the House Builder integration to keep models in YAML files and choose one per card.")}</div>`;
    h += `<h4>${tr('Site')}</h4><div class="g2"><div><label>${tr('Ground cover')}</label>${this._edMatSel('site.ground', m.site.ground, ['ground'])}</div><div><label>${tr('North direction, °')}</label><input type="number" step="1" data-p="north" value="${Math.round((Math.atan2(m.north[0], -m.north[1]) * 180) / Math.PI)}"></div></div>
      <button class="btn" data-a="sel-site" style="margin-top:6px"><ha-icon icon="mdi:vector-polygon"></ha-icon>${tr('Edit site boundary')}</button>`;
    h += `<label>${tr('Weather effects')}</label><select data-p="site.fx">${[
      ['auto', tr('Follow HA weather')],
      ['off', tr('Do not show')],
      ['rain', tr('Always rain')],
      ['snow', tr('Always snow')],
      ['storm', tr('Always thunderstorm')],
      ['fog', tr('Always fog')],
    ]
      .map(([k, n]) => `<option value="${k}" ${(m.site.fx || 'auto') === k ? 'selected' : ''}>${n}</option>`)
      .join('')}</select>`;
    h += `<div class="g2"><div><label>${tr('Night brightness')}</label><select data-p="site.night" data-t="n">${[
      [0, tr('Dark')],
      [25, tr('Dim')],
      [50, tr('Medium')],
      [75, tr('Light')],
      [100, tr('Very light')],
    ]
      .map(([k, n]) => `<option value="${k}" ${(m.site.night ?? 50) === k ? 'selected' : ''}>${n}</option>`)
      .join('')}</select></div><div><label>${tr('Sun, moon, stars and clouds')}</label><select data-p="site.sky">${[
      ['on', tr('Show')],
      ['off', tr('Do not show')],
    ]
      .map(([k, n]) => `<option value="${k}" ${(m.site.sky || 'on') === k ? 'selected' : ''}>${n}</option>`)
      .join('')}</select></div></div><div class="muted">${tr('The card settings in the dashboard can override these.')}</div>`;
    {
      const free = m.levels.map((l, i) => [l, i]).filter(([l]) => !m.buildings.some((b) => b.levels?.includes(l.id)));
      h +=
        `<h4>${tr('Floors')}</h4><div class="muted">${tr('Floors are set in each building: select a building on the plan or in the list below.')}</div>` +
        (free.length
          ? `<label>${tr('Floors not used by any building')}</label>` +
            free
              .map(
                ([l, i]) =>
                  `<div class="ed-item">${esc(l.name)}<span class="muted" style="margin-left:auto">${r2(l.y)} m</span><button class="btn sq danger" data-a="del-level" data-i="${i}" title="${tr('Remove')}"><ha-icon icon="mdi:close"></ha-icon></button></div>`,
              )
              .join('')
          : '');
    }
    h += `<h4>${tr('Buildings')}</h4><div class="ed-list">${m.buildings.map((x) => item('building', x, 'mdi:home-outline', `${r2(x.w)}×${r2(x.d)}`)).join('') || `<div class="muted">${tr('None – use the Building or Wall tool.')}</div>`}</div>`;
    h += `<h4>${tr('Surfaces')}</h4><div class="ed-list">${m.surfaces.map((x) => item('surface', x, 'mdi:texture-box', `${r2(polyArea(x.pts))} m²`)).join('')}</div>`;
    h += `<h4>${tr('Fences')}</h4><div class="ed-list">${m.fences.map((x) => item('fence', x, 'mdi:fence', (x.gates || []).length ? tr('with gate') : '')).join('')}</div>`;
    h += `<h4>${tr('Rooms')}</h4><div class="ed-list">${m.rooms.map((x) => item('room', x, 'mdi:floor-plan', m.levels.find((l) => l.id === x.level)?.name || '')).join('')}</div>`;
    if (m.walls.length)
      h += `<h4>${tr('Interior walls')}</h4><div class="ed-list">${m.walls.map((x) => item('wall', x, 'mdi:wall', m.levels.find((l) => l.id === x.level)?.name || tr('All floors'))).join('')}</div>`;
    h += `<h4>${tr('Objects')}</h4><div class="ed-list">${m.objects.map((x) => item('object', x, HB.objects.get(x.type)?.icon || 'mdi:cube-outline', x.entity ? '💡' : '')).join('')}</div>`;
    h += `<h4>${tr('Custom textures')}</h4><div class="muted">${tr('Upload a photo (e.g. of your brick or roof) – it is scaled down and stored in the model. Or enter an address, e.g. /local/texture.jpg.')}</div>
      ${m.materials
        .map(
          (
            x,
            i,
          ) => `<div class="ed-card"><div class="hd"><span style="display:flex;gap:6px;align-items:center"><img src="${esc(x.url)}" style="width:28px;height:28px;border-radius:5px;object-fit:cover">${esc(x.name)}</span><button class="btn sq danger" data-a="del-mat" data-i="${i}"><ha-icon icon="mdi:close"></ha-icon></button></div>
        <div class="g3"><div><label>${tr('Name')}</label><input data-p="materials.${i}.name" value="${esc(x.name)}"></div><div><label>${tr('Size, m')}</label><input type="number" step="0.05" data-p="materials.${i}.size" data-t="n" value="${x.size ?? 1}"></div><div><label>${tr('Used for')}</label><select data-p="materials.${i}.kinds" data-t="kinds">${['wall', 'roof', 'ground', 'fence'].map((k) => `<option value="${k}" ${x.kinds?.[0] === k ? 'selected' : ''}>${{ wall: tr('Wall'), roof: tr('Roof'), ground: tr('Surface'), fence: tr('Fence') }[k]}</option>`).join('')}</select></div></div></div>`,
        )
        .join('')}
      <div style="display:flex;gap:6px;margin-top:6px"><button class="btn" data-a="add-mat-file"><ha-icon icon="mdi:image-plus"></ha-icon>${tr('Upload photo')}</button><button class="btn" data-a="add-mat-url"><ha-icon icon="mdi:link-variant"></ha-icon>${tr('By address')}</button></div>`;
    return h;
  }
  _edMatSel(path, val, kinds, allowColor = true) {
    const HB = this._L.cat.HB,
      m = this._ed.model,
      opts = [
        ...HB.materials.list((x) => (!x.hidden || x.id === val) && (!kinds || x.kinds?.some((k) => kinds.includes(k)))),
        ...m.materials.filter((x) => !kinds || x.kinds?.some((k) => kinds.includes(k))),
      ];
    const isCol = val?.[0] === '#';
    return `<select data-p="${path}" data-t="mat">${opts.map((o) => `<option value="${esc(o.id)}" ${o.id === val ? 'selected' : ''}>${esc(m.materials.includes(o) ? o.name : tr(o.name))}</option>`).join('')}${allowColor ? `<option value="#color" ${isCol ? 'selected' : ''}>${tr('Solid colour…')}</option>` : ''}</select>${isCol ? `<input type="color" data-p="${path}" value="${val}" style="margin-top:4px">` : ''}`;
  }
  _edEntityInput(path, val, domain) {
    const ids = Object.keys(this._hass.states)
      .filter((id) => !domain || domain.split('|').some((d) => id.startsWith(d + '.')))
      .sort();
    const lid = 'dl' + (domain || 'all').replace(/\W/g, '');
    if (!this._edEls.side.querySelector('#' + lid))
      this._dlists =
        (this._dlists || '') +
        `<datalist id="${lid}">${ids.map((i) => `<option value="${i}">${esc(this._hass.states[i].attributes.friendly_name || '')}</option>`).join('')}</datalist>`;
    return `<input list="${lid}" data-p="${path}" value="${esc(val || '')}" placeholder="${tr('e.g. switch.terrace')}">`;
  }
  _edEntities(path, list) {
    list ||= [];
    return `<div class="ents">${list.map((x, i) => `<div class="ent">${this._edEntityInput(`${path}.${i}.entity`, x.entity)}<input data-p="${path}.${i}.name" value="${esc(x.name || '')}" placeholder="${tr('Name')}"><button class="btn sq danger" data-a="del-ent" data-path="${path}" data-i="${i}"><ha-icon icon="mdi:close"></ha-icon></button></div>`).join('')}
      <button class="btn" data-a="add-ent" data-path="${path}"><ha-icon icon="mdi:plus"></ha-icon>${tr('Add')}</button></div>`;
  }
  _edParam(path, prm, val) {
    const v = val ?? prm.d;
    if (prm.t === 'num')
      return `<div><label>${esc(tr(prm.l))}</label><input type="number" step="${prm.step ?? 0.05}" ${prm.min != null ? `min="${prm.min}"` : ''} ${prm.max != null ? `max="${prm.max}"` : ''} data-p="${path}" data-t="n" value="${v ?? ''}"></div>`;
    if (prm.t === 'color')
      return `<div><label>${esc(tr(prm.l))}</label><input type="color" data-p="${path}" value="${v || '#888888'}"></div>`;
    if (prm.t === 'bool')
      return `<div><label>${esc(tr(prm.l))}</label><select data-p="${path}" data-t="b"><option value="0" ${!v ? 'selected' : ''}>${tr('No')}</option><option value="1" ${v ? 'selected' : ''}>${tr('Yes')}</option></select></div>`;
    if (prm.t === 'select')
      return `<div><label>${esc(tr(prm.l))}</label><select data-p="${path}">${prm.opts.map(([k, n]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${esc(tr(n))}</option>`).join('')}</select></div>`;
    if (prm.t === 'mat') return `<div><label>${esc(tr(prm.l))}</label>${this._edMatSel(path, v, prm.kinds)}</div>`;
    if (prm.t === 'entity')
      return `<div style="grid-column:1/-1"><label>${esc(tr(prm.l))}</label>${this._edEntityInput(path, v, prm.domain)}</div>`;
    if (prm.t === 'entities') return `<div style="grid-column:1/-1"><label>${esc(tr(prm.l))}</label>${this._edEntities(path, v)}</div>`;
    return `<div><label>${esc(tr(prm.l))}</label><input data-p="${path}" value="${esc(v ?? '')}"></div>`;
  }
  _edForm(kind, el) {
    const HB = this._L.cat.HB,
      m = this._ed.model;
    this._dlists = '';
    const N = (p, l, v, step = 0.05) =>
      `<div><label>${l}</label><input type="number" step="${step}" data-p="${p}" data-t="n" value="${v ?? ''}"></div>`;
    const Tx = (p, l, v) => `<div><label>${l}</label><input data-p="${p}" value="${esc(v ?? '')}"></div>`;
    const sel = (p, l, v, opts) =>
      `<div><label>${l}</label><select data-p="${p}">${opts.map(([k, n]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>`;
    const actions = `<div style="display:flex;gap:6px;margin-top:12px"><button class="btn" data-a="dup"><ha-icon icon="mdi:content-copy"></ha-icon>${tr('Duplicate')}</button><button class="btn danger" data-a="del"><ha-icon icon="mdi:delete-outline"></ha-icon>${tr('Delete')}</button><span style="flex:1"></span><button class="btn" data-a="desel">${tr('Close')}</button></div>`;
    const sides =
      el.pts && kind === 'building'
        ? el.pts.map((_, i) => ['e' + i, tr('Wall') + ' ' + (i + 1)])
        : [
            ['front', tr('Front')],
            ['back', tr('Back')],
            ['left', tr('Left')],
            ['right', tr('Right')],
          ];
    const low = [
      ['front', tr('Front')],
      ['back', tr('Back')],
      ['left', tr('Left')],
      ['right', tr('Right')],
    ];
    const roomOpts = [['', '—'], ...m.rooms.map((r) => [r.id, `${r.name} (${m.levels.find((l) => l.id === r.level)?.name || ''})`])];
    let h = '';
    if (kind === 'building') {
      const b = el,
        R = b.roof;
      h += `<h3><ha-icon icon="mdi:home-outline"></ha-icon>${esc(b.name)}</h3>`;
      h += `<div class="g2">${Tx('name', tr('Name'), b.name)}${N('rot', tr('Rotation, °'), b.rot, 1)}${N('x', tr('Centre x'), b.x)}${N('z', tr('Centre z'), b.z)}${b.pts ? '' : N('w', tr('Length (width), m'), b.w) + N('d', tr('Depth, m'), b.d)}${N('h', tr('Wall (eaves) height'), b.h)}${b.base ? N('base', tr('Wall base above ground'), b.base) : ''}${N('t', tr('Wall thickness'), b.t, 0.01)}${b.basement > 0 && !m.levels.some((l) => b.levels?.includes(l.id) && l.y < -0.5) ? N('basement', tr('Basement depth (0 – none)'), b.basement) : ''}${N('plinth', tr('Plinth height'), b.plinth)}</div>`;
      h += `<div class="g2"><div><label>${tr('Wall finish')}</label>${this._edMatSel('wall', b.wall, ['wall'])}</div><div><label>${tr('Plinth colour')}</label><input type="color" data-p="plinthColor" value="${b.plinthColor || '#2c2f34'}"></div></div>`;
      if (b.group || b.levels?.length > 1)
        h +=
          `<h4>${tr('Floor shapes')}</h4>` +
          (b.group
            ? `<div class="muted">${tr('Each floor has its own exterior walls. Choose the floor at the top; outlines of other floors are dotted on the plan.')}</div><button class="btn" data-a="merge-floors" style="margin-top:6px"><ha-icon icon="mdi:layers"></ha-icon>${tr('Make all floors match this one')}</button>`
            : `<div class="muted">${tr('All floors are the same.')}</div><button class="btn" data-a="split-floors" style="margin-top:6px"><ha-icon icon="mdi:layers-edit"></ha-icon>${tr('Different shape per floor')}</button>`);
      h +=
        `<h4>${tr('Wall shape')}</h4>` +
        (b.pts
          ? `<div class="muted">${tr("Free shape. Drag a corner or a wall's middle point. Double-click a wall point to add a corner, double-click a corner to remove it.")}</div><div class="val" style="padding:6px 0">${r2(polyArea(b.pts))} m²</div><button class="btn" data-a="to-rect"><ha-icon icon="mdi:rectangle-outline"></ha-icon>${tr('Back to rectangle')}</button>`
          : `<div class="muted">${tr('Rectangle. A free shape lets you add corners and drag each wall separately.')}</div><button class="btn" data-a="to-free" style="margin-top:6px"><ha-icon icon="mdi:vector-polygon"></ha-icon>${tr('Free shape')}</button>`);
      h += `<button class="btn" data-a="add-part" style="margin-top:6px"><ha-icon icon="mdi:vector-polyline-plus"></ha-icon>${tr('Add a part')}</button><div class="muted" style="margin-top:4px">${tr('Start on a wall of the building, draw the new part and return to a wall – it is joined on. A line inside the building cuts a part out.')}</div>`;
      if (!b.pts)
        h += `<div class="chk" style="margin-top:10px"><label><input type="checkbox" data-a="bauto" ${b.auto ? 'checked' : ''}>${tr('Size follows rooms')}</label></div>${b.auto ? `<div class="muted">${tr("The outline follows the building's rooms. Change it by dragging room walls. Rooms:")} ${this._ed.model.rooms.filter((r) => r.building === b.id).length}</div>` : ''}`;
      h += `<label>${tr('Walls left out (adjoins another building)')}</label><div class="chk">${sides.map(([k, n]) => `<label><input type="checkbox" data-a="skip" data-v="${k}" ${b.skip?.includes(k) ? 'checked' : ''}>${n}</label>`).join('')}</div>`;
      {
        const B = this._L.bld,
          parts = B.partsOf(m, b),
          mine = B.unitLevels(m, parts).sort((x, c) => c.y - x.y),
          G = mine.find((l) => !B.isUnder(l)) ? [...mine].reverse().find((l) => !B.isUnder(l)) : mine[0],
          def = G?.id || '',
          ix = (l) => m.levels.indexOf(l);
        const shared = (l) => m.buildings.filter((x) => !parts.includes(x) && x.levels?.includes(l.id)).map((x) => x.groupName || x.name);
        h += `<h4>${tr('Floors')}</h4><div class="muted">${tr('Floors are stacked: enter the ground floor level and the height of each floor, the rest is calculated. Floors below the ground floor are basements.')}</div>`;
        h +=
          mine
            .map(
              (l) =>
                `<div class="g3" style="grid-template-columns:1.4fr 1fr 1fr auto;align-items:end"><div><label>${tr('Name')}</label><input data-p="levels.${ix(l)}.name" value="${esc(l.name)}"></div>` +
                (l === G
                  ? `<div><label>${tr('Floor above ground')}</label><input type="number" step="0.05" data-p="levels.${ix(l)}.y" data-t="n" value="${l.y}"></div>`
                  : `<div><label>${tr('Floor level')}</label><div class="val" style="padding:7px 0">${r2(l.y)} m</div></div>`) +
                `<div><label>${tr('Height')}</label><input type="number" step="0.05" data-p="levels.${ix(l)}.h" data-t="n" value="${l.h}"></div><div style="display:flex;gap:3px">${mine.length > 1 && !B.isUnder(l) ? `<button class="btn sq ${b.group && b.levels.includes(l.id) ? 'on' : ''}" data-a="floor-shape" data-v="${esc(l.id)}" title="${tr('Own shape for this floor')}"><ha-icon icon="mdi:vector-polygon"></ha-icon></button>` : ''}<button class="btn sq danger" data-a="bfloor-del" data-v="${esc(l.id)}" title="${tr('Remove floor')}"><ha-icon icon="mdi:close"></ha-icon></button></div></div>` +
                (shared(l).length
                  ? `<div class="muted" style="margin:-2px 0 4px">${tr('Shared with:')} ${esc(shared(l).join(', '))}</div>`
                  : ''),
            )
            .join('') || `<div class="muted">${tr('No floors yet.')}</div>`;
        h +=
          `<div class="g2"><div><label>${tr('Slab thickness')}</label><input type="number" step="0.01" data-p="slab" data-t="n" value="${B.slabOf(m)}"></div><div><label>${tr('New floor copies')}</label><select data-a="fcopy"><option value="">${tr('Nothing (empty floor)')}</option>${mine.map((l) => `<option value="${esc(l.id)}" ${l.id === def ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select></div></div>` +
          `<div class="row" style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px"><button class="btn" data-a="floor-up"><ha-icon icon="mdi:home-plus-outline"></ha-icon>${tr('Add floor above')}</button><button class="btn" data-a="floor-down"><ha-icon icon="mdi:home-floor-negative-1"></ha-icon>${tr('Add basement')}</button></div>` +
          `<div class="muted" style="margin-top:4px">${tr('Rooms, interior walls, doors and windows of the chosen floor are copied. Furniture and lights are not. The basement is added empty unless a floor is chosen and you confirm.')}</div>`;
        const other = m.levels.filter((l) => !mine.includes(l));
        if (other.length && !b.group)
          h += `<label>${tr('Share a floor of another building (same floor tab)')}</label><div class="chk">${other.map((l) => `<label><input type="checkbox" data-a="blevel" data-v="${esc(l.id)}">${esc(l.name)}</label>`).join('')}</div>`;
      }
      h += `<h4>${tr('Roof')}</h4><div class="g2">${sel('roof.type', tr('Type'), R.type, [
        ['gable', tr('Gable')],
        ['hip', tr('Hip')],
        ['shed', tr('Shed')],
        ['flat', tr('Flat')],
        ['deck', tr('Slab / terrace')],
        ['none', tr('No roof')],
      ])}`;
      if (R.type === 'gable')
        h += sel('roof.dir', tr('Ridge along'), R.dir, [
          ['x', tr('Length (x)')],
          ['z', tr('Depth (z)')],
        ]);
      if (R.type === 'gable' && !b.pts) {
        const [s1, s2] = R.dir === 'z' ? [tr('Right'), tr('Left')] : [tr('Front'), tr('Back')];
        h +=
          N('h', `${tr('Wall height under the slope')}: ${s1}`, b.h) +
          N('roof.h2', `${tr('Wall height under the slope')}: ${s2}`, Number.isFinite(R.h2) ? R.h2 : b.h);
      }
      if (R.type === 'shed') h += sel('roof.low', tr('Low side'), R.low, low);
      if (!['flat', 'none', 'deck'].includes(R.type)) h += N('roof.pitch', tr('Pitch, °'), R.pitch, 1);
      h += `${R.type === 'deck' ? '' : N('roof.over', tr('Eaves overhang'), R.over)}${['gable', 'shed'].includes(R.type) ? N('roof.overG', tr('Gable overhang'), R.overG) : ''}<div><label>${tr('Roofing')}</label>${this._edMatSel('roof.mat', R.mat, R.type === 'deck' ? ['ground', 'roof'] : ['roof'])}</div><div><label>${tr('Trim')}</label>${this._edMatSel('roof.trim', R.trim, ['frame', 'roof'])}</div></div>`;
      if (R.type !== 'none') {
        const faces =
          R.type === 'gable'
            ? R.dir === 'z'
              ? ['right', 'left']
              : ['front', 'back']
            : R.type === 'hip'
              ? b.pts
                ? this._L.bld.roofPlanes(b).map((x) => x.name)
                : ['front', 'back', 'left', 'right']
              : R.type === 'shed'
                ? [R.low]
                : ['top'];
        const fn = { front: tr('Front slope'), back: tr('Back slope'), left: tr('Left slope'), right: tr('Right slope'), top: tr('Top') };
        h += `<h4>${tr('Roof features')}</h4>`;
        (R.features || []).forEach((f, i) => {
          const d = HB.roofFeatures.get(f.type);
          if (!d) return;
          h += `<div class="ed-card"><div class="hd">${esc(tr(d.name))}<button class="btn sq danger" data-a="del-feat" data-i="${i}"><ha-icon icon="mdi:close"></ha-icon></button></div><div class="g3">`;
          h += d.vertical
            ? `${N(`roof.features.${i}.x`, tr('x (local)'), f.x)}${N(`roof.features.${i}.z`, tr('z (local)'), f.z)}`
            : `${sel(
                `roof.features.${i}.face`,
                tr('Slope'),
                f.face,
                faces.map((k) => [k, fn[k] || tr('Wall') + ' ' + (+k.slice(1) + 1)]),
              )}${N(`roof.features.${i}.u`, tr('Along, from centre'), f.u)}${N(`roof.features.${i}.s`, tr('Up from eaves'), f.s)}`;
          h += (d.params || []).map((p) => this._edParam(`roof.features.${i}.${p.k}`, p, f[p.k])).join('') + `</div></div>`;
        });
        h += `<div style="display:flex;gap:6px;flex-wrap:wrap">${HB.roofFeatures
          .list()
          .map(
            (d) => `<button class="btn" data-a="add-feat" data-v="${d.id}"><ha-icon icon="mdi:plus"></ha-icon>${esc(tr(d.name))}</button>`,
          )
          .join('')}</div>`;
      }
      h += `<h4>${tr('Windows and doors')}</h4>`;
      (b.openings || []).forEach((o, i) => {
        const d = HB.openings.get(o.type) || HB.openings.get('window');
        h +=
          `<div class="ed-card"><div class="hd">${esc(tr(d.name))} · ${esc(sides.find((s) => s[0] === o.side)?.[1] || o.side)}<button class="btn sq danger" data-a="del-op" data-i="${i}"><ha-icon icon="mdi:close"></ha-icon></button></div><div class="g3">` +
          sel(`openings.${i}.side`, tr('Wall'), o.side, sides) +
          sel(
            `openings.${i}.type`,
            tr('Type'),
            o.type,
            HB.openings.list().map((x) => [x.id, tr(x.name)]),
          ) +
          N(`openings.${i}.at`, tr('From centre, m'), o.at) +
          N(`openings.${i}.w`, tr('Width'), o.w) +
          N(`openings.${i}.h`, tr('Height'), o.h) +
          N(`openings.${i}.sill`, tr('Above ground'), o.sill) +
          `<div style="grid-column:1/-1">${sel(`openings.${i}.room`, tr('Glows at night when lit in room'), o.room || '', roomOpts)}</div>` +
          (d.params || []).map((p) => this._edParam(`openings.${i}.${p.k}`, p, o[p.k])).join('') +
          `</div></div>`;
      });
      h += `<div style="display:flex;gap:6px;flex-wrap:wrap">${HB.openings
        .list()
        .map((d) => `<button class="btn" data-a="add-op" data-v="${d.id}"><ha-icon icon="mdi:plus"></ha-icon>${esc(tr(d.name))}</button>`)
        .join('')}</div>`;
      if (this._res.warn?.some((w) => w.startsWith(b.name)))
        h += `<div class="muted" style="color:#ffb27a;margin-top:6px">${this._res.warn
          .filter((w) => w.startsWith(b.name))
          .map(esc)
          .join('<br>')}</div>`;
    }
    if (kind === 'surface') {
      h += `<h3><ha-icon icon="mdi:texture-box"></ha-icon>${esc(el.name || tr('Surface'))}</h3><div class="g2">${Tx('name', tr('Name'), el.name)}<div><label>${tr('Material')}</label>${this._edMatSel('mat', el.mat, ['ground'])}</div>${N('h', tr('Raised (for decks), m'), el.h, 0.01)}<div><label>${tr('Area')}</label><div class="val" style="padding:6px 0">${r2(polyArea(el.pts))} m²</div></div></div>`;
      h += `<div class="muted" style="margin-top:8px">${tr('Drag corners; press the point in the middle of an edge to add a corner.')} ${el.pts.length > 3 ? `<button class="btn" data-a="del-vertex">${tr('Remove last corner')}</button>` : ''}</div>`;
    }
    if (kind === 'site')
      h += `<h3><ha-icon icon="mdi:vector-polygon"></ha-icon>${tr('Site boundary')}</h3><div class="muted">${tr('Drag corners; press the middle of an edge to add a corner. Nothing is shown outside the boundary.')}</div>${el.pts.length > 3 ? `<button class="btn" data-a="del-vertex" style="margin-top:8px">${tr('Remove last corner')}</button>` : ''}<div style="margin-top:12px"><button class="btn" data-a="desel">${tr('Close')}</button></div>`;
    if (kind === 'fence') {
      const fd = HB.fences.get(el.type) || HB.fences.get('slat');
      h += `<h3><ha-icon icon="mdi:fence"></ha-icon>${esc(el.name || tr('Fence'))}</h3><div class="g2">${Tx('name', tr('Name'), el.name)}${sel(
        'type',
        tr('Type'),
        el.type,
        HB.fences.list().map((x) => [x.id, tr(x.name)]),
      )}${N('h', tr('Height'), el.h ?? fd.d.h)}<div><label>${tr('Infill')}</label>${this._edMatSel('mat', el.mat || fd.d.mat, ['fence', 'wall'])}</div><div><label>${tr('Post colour')}</label><input type="color" data-p="post" value="${el.post || fd.d.post}"></div><div><label>${tr('Length')}</label><div class="val" style="padding:6px 0">${r2(el.pts.reduce((a, p, i) => (i ? a + Math.hypot(p[0] - el.pts[i - 1][0], p[1] - el.pts[i - 1][1]) : 0), 0))} m</div></div></div>`;
      h += `<h4>${tr('Gates')}</h4>`;
      (el.gates || []).forEach((g, i) => {
        h +=
          `<div class="ed-card"><div class="hd">${tr('Gate')} ${i + 1}<button class="btn sq danger" data-a="del-gate" data-i="${i}"><ha-icon icon="mdi:close"></ha-icon></button></div><div class="g3">` +
          N(`gates.${i}.at`, tr('Position (from start)'), g.at) +
          N(`gates.${i}.w`, tr('Width'), g.w) +
          sel(`gates.${i}.type`, tr('Type'), g.type, [
            ['swing2', tr('Double swing')],
            ['swing1', tr('Single swing')],
            ['slide', tr('Sliding')],
          ]) +
          sel(`gates.${i}.open`, tr('Opens to'), g.open || 'left', [
            ['left', tr('Left side')],
            ['right', tr('Right side')],
          ]) +
          sel(`gates.${i}.mode`, tr('State from'), g.mode || 'pulse', [
            ['pulse', tr('Pulse (relay)')],
            ['state', tr('State (on/open)')],
          ]) +
          N(`gates.${i}.auto_close`, tr('Closes after, s'), g.auto_close || 0, 1) +
          `<div style="grid-column:1/-1"><label>${tr('Device')}</label>${this._edEntityInput(`gates.${i}.entity`, g.entity, 'switch|cover|binary_sensor|button')}</div></div></div>`;
      });
      h += `<button class="btn" data-a="add-gate"><ha-icon icon="mdi:plus"></ha-icon>${tr('Add gate')}</button><div class="muted" style="margin-top:6px">${tr('You can drag gates along the fence on the plan.')}</div>`;
    }
    if (kind === 'room') {
      const areas = Object.values(this._hass.areas || {}).map((a) => [a.area_id, a.name]);
      h += `<h3><ha-icon icon="mdi:floor-plan"></ha-icon>${esc(el.name)}</h3><div class="g2">${Tx('name', tr('Name'), el.name)}${sel(
        'level',
        tr('Floor'),
        el.level,
        m.levels.map((l) => [l.id, l.name]),
      )}${sel('building', tr('Building'), el.building || '', [['', '—'], ...m.buildings.map((b) => [b.id, b.name])])}${sel('area', tr('HA area (uses its devices)'), el.area || '', [['', '—'], ...areas])}<div><label>${tr('Area')}</label><div class="val" style="padding:6px 0">${r2(polyArea(el.pts))} m²</div></div></div>`;
      h += `<div class="muted" style="margin-top:8px">${tr("Drag a wall's middle point to move the whole wall together with neighbouring rooms (double-click the point to add a corner). An exterior wall also changes the building.")}</div>`;
      h += `<h4>${tr('Lights')}</h4>${this._edEntities('lights', el.lights)}<h4>${tr('Other devices')}</h4>${this._edEntities('items', el.items)}`;
      h += `<div class="g2">${['temp|Temperature|sensor', 'hum|Humidity|sensor', 'motion|Motion|binary_sensor', 'camera|Camera|camera']
        .map((s) => {
          const [k, l, d] = s.split('|');
          return `<div><label>${tr(l)}</label>${this._edEntityInput(k, el[k], d)}</div>`;
        })
        .join('')}</div>`;
    }
    if (kind === 'wall') {
      const len = el.pts.reduce((a, p, i) => (i ? a + Math.hypot(p[0] - el.pts[i - 1][0], p[1] - el.pts[i - 1][1]) : 0), 0);
      h += `<h3><ha-icon icon="mdi:wall"></ha-icon>${esc(el.name || tr('Interior wall'))}</h3><div class="g2">${Tx('name', tr('Name'), el.name)}${sel('level', tr('Floor'), el.level || '', [['', tr('All floors')], ...m.levels.map((l) => [l.id, l.name])])}${N('t', tr('Wall thickness'), el.t ?? 0.12, 0.01)}<div><label>${tr('Finish')}</label>${this._edMatSel('mat', el.mat || '#efede8', ['wall'])}</div><div><label>${tr('Length')}</label><div class="val" style="padding:6px 0">${r2(len)} m</div></div></div>`;
      h += `<div class="muted" style="margin-top:8px">${tr('Drag points; drag the middle of a segment to add a bend, double-click a bend to remove it. Insert doors with the “Door / opening” tool.')}</div>`;
      if (el.pts.length > 2)
        h += `<button class="btn" data-a="wall-ext" style="margin-top:8px"><ha-icon icon="mdi:home-plus-outline"></ha-icon>${tr('Make exterior walls')}</button>`;
    }
    if (kind === 'door') {
      h +=
        `<h3><ha-icon icon="mdi:door-open"></ha-icon>${el.type === 'opening' ? tr('Opening') : tr('Door')}</h3><div class="g2">${sel(
          'type',
          tr('Type'),
          el.type || 'door',
          [
            ['door', tr('Door')],
            ['opening', tr('Opening without door')],
          ],
        )}${sel(
          'level',
          tr('Floor'),
          el.level,
          m.levels.map((l) => [l.id, l.name]),
        )}${N('w', tr('Width'), el.w ?? 0.9)}${N('h', tr('Height'), el.h ?? 2.05)}` +
        (el.type !== 'opening'
          ? `${sel('swing', tr('Hinges'), el.swing || 'left', [
              ['left', tr('On the left')],
              ['right', tr('On the right')],
            ])}${sel('flip', tr('Opens to'), el.flip ? '1' : '', [
              ['', tr('One side')],
              ['1', tr('Other side')],
            ])}<div><label>${tr('Door colour')}</label><input type="color" data-p="color" value="${el.color || '#e8e4dc'}"></div><div><label>${tr('Door frame colour')}</label><input type="color" data-p="frame" value="${el.frame || '#f4f4f2'}"></div>`
          : '') +
        `</div><div class="muted" style="margin-top:8px">${tr('Drag the door on the plan – it slides along the wall. Open doors and openings let light into the next room.')}</div>`;
    }
    if (kind === 'object') {
      const def = HB.objects.get(el.type) || { name: el.type, params: [] };
      h += `<h3><ha-icon icon="${esc(def.icon || 'mdi:cube-outline')}"></ha-icon>${esc(el.name || tr(def.name))}</h3><div class="g2">${Tx('name', tr('Name'), el.name)}${sel(
        'type',
        tr('Type'),
        el.type,
        HB.objects.list().map((x) => [x.id, tr(x.name)]),
      )}${N('x', 'x', el.x)}${N('z', 'z', el.z)}${N('y', tr('Height above ground'), el.y ?? def.y ?? 0)}${N('rot', tr('Rotation, °'), el.rot, 1)}</div>`;
      if (!def.marker)
        h +=
          `<h4>${tr('HA devices')}</h4><label>${def.light ? tr('Device (glows when on)') : def.screen ? tr('Device (shows a picture when on)') : tr('Main device')}</label>${this._edEntityInput('entity', el.entity, def.light ? 'light|switch' : def.domain)}` +
          (def.light || def.screen
            ? `<div class="chk" style="margin-top:6px"><label><input type="checkbox" data-a="auto" ${el.auto ? 'checked' : ''}>${def.screen ? tr('No device – always on') : tr('No device – glows at night')}</label></div>`
            : '') +
          (def.light
            ? (() => {
                const B = this._B,
                  r = B?.roomAt(el),
                  same = m.objects.filter((o) => o !== el && o.type === el.type && (B?.roomAt(o)?.id || null) === (r?.id || null));
                return same.length
                  ? `<button class="btn" data-a="link-lights" style="margin-top:6px"><ha-icon icon="mdi:link-variant"></ha-icon>${tr('Same device for all similar lights here')} (${same.length + 1})</button><div class="muted" style="margin-top:4px">${r ? tr('All lights of this kind in this room get this device: one switch turns them all on and they share one button.') : tr('All lights of this kind outside get this device: one switch turns them all on and they share one button.')}</div>`
                  : '';
              })()
            : '') +
          `<h4>${tr('Show only when')}</h4><div class="g2"><div style="grid-column:1/-1"><label>${tr('Entity (e.g. device_tracker.car)')}</label>${this._edEntityInput('show.entity', el.show?.entity)}</div>` +
          `<div><label>${tr('State')}</label><input data-p="show.state" value="${esc(el.show?.state || '')}" placeholder="${tr('home, on, >20; empty = on')}"></div>${sel(
            'show.not',
            tr('When the state is'),
            el.show?.not ? '1' : '',
            [
              ['', tr('This – show')],
              ['1', tr('This – hide')],
            ],
          )}</div>` +
          `<label>${tr('Other devices')}</label>${this._edEntities('items', el.items)}<div class="chk" style="margin-top:6px"><label><input type="checkbox" data-a="ochip" ${el.chip ? 'checked' : ''}>${tr('Show a label with its state')}</label></div>`;
      const gErr = el.p?.url && this._L.bld.glbErrors.get(el.p.url);
      if (def.params?.length)
        h += `<h4>${tr('Properties')}</h4>${gErr ? `<div class="muted" style="color:#ffb27a">${tr('Could not load the 3D model')}: ${esc(gErr)}</div>` : ''}<div class="g2">${def.params.map((p) => this._edParam('p.' + p.k, p, el.p?.[p.k])).join('')}</div>`;
    }
    return h + (kind === 'site' ? '' : actions) + (this._dlists || '');
  }
  _edPath(obj, path, val) {
    const ks = path.split('.');
    let o = obj;
    for (let i = 0; i < ks.length - 1; i++) {
      const k = ks[i];
      if (o[k] == null) o[k] = /^\d+$/.test(ks[i + 1]) ? [] : {};
      o = o[k];
    }
    if (val === undefined) delete o[ks[ks.length - 1]];
    else o[ks[ks.length - 1]] = val;
  }
  _edSideChange(e) {
    const t = e.target,
      E = this._ed,
      p = t.dataset.p;
    if (t.dataset.a === 'skip' || t.dataset.a === 'blevel') {
      const el = this._edGet(E.sel),
        arr = t.dataset.a === 'skip' ? (el.skip ||= []) : (el.levels ||= []),
        v = t.dataset.v;
      if (t.checked && !arr.includes(v)) arr.push(v);
      if (!t.checked) arr.splice(arr.indexOf(v), 1);
      if (t.dataset.a === 'blevel') this._L.bld.syncBasement(E.model, el, true);
      return this._edCommit('chk');
    }
    if (t.dataset.a === 'fcopy') return;
    if (t.dataset.a === 'mfile') {
      let v = t.value;
      if (v === '__new') {
        const n = prompt(tr('File name (letters, digits, - and _):'), 'house');
        v = n
          ? n
              .normalize('NFD')
              .replace(/[\u0300-\u036f]/g, '')
              .toLowerCase()
              .replace(/[^a-z0-9_-]+/g, '-')
              .replace(/^[-_]+|-+$/g, '')
              .slice(0, 64)
          : E.file;
      }
      E.file = v || '';
      return this._edSide();
    }
    if (t.dataset.a === 'ochip') {
      this._edGet(E.sel).chip = t.checked;
      return this._edCommit('ochip');
    }
    if (t.dataset.a === 'auto') {
      this._edGet(E.sel).auto = t.checked;
      return this._edCommit('auto');
    }
    if (t.dataset.a === 'bauto') {
      this._edGet(E.sel).auto = t.checked;
      return this._edCommit('bauto');
    }
    if (!p) return;
    let v = t.value;
    if (t.dataset.t === 'n') {
      v = t.value === '' ? undefined : parseFloat(String(t.value).replace(',', '.'));
      if (Number.isNaN(v)) return;
    }
    if (t.dataset.t === 'b') v = t.value === '1';
    if (t.dataset.t === 'kinds') v = [v];
    if (t.dataset.t === 'mat' && v === '#color') v = '#888888';
    if (p === 'north') {
      const a = (parseFloat(v) || 0) * DEG;
      E.model.north = [r2(Math.sin(a) * 1000) / 1000, r2(-Math.cos(a) * 1000) / 1000];
      return this._edCommit('north');
    }
    const root =
      !E.sel || p.startsWith('site.') || p.startsWith('levels.') || p === 'slab' || p.startsWith('materials.')
        ? E.model
        : this._edGet(E.sel);
    if (
      p.endsWith('.entity') ||
      ['entity', 'temp', 'hum', 'motion', 'camera', 'building'].includes(p.split('.').pop()) ||
      (p === 'level' && E.sel?.kind === 'wall')
    )
      v = v.trim() || null;
    const stack = (/^levels\.\d+\.[yh]$/.test(p) || p === 'slab') && v !== undefined,
      before = stack && new Map(E.model.levels.map((l) => [l.id, l.y]));
    if (stack && (!isFinite(v) || (p.endsWith('.h') && v < 1.5) || (p === 'slab' && (v < 0 || v > 1)))) return this._edSide();
    if (stack && p !== 'slab') E.model.slab = this._L.bld.slabOf(E.model); // storis – iš aukštų prieš pakeitimą
    this._edPath(root, p, v);
    if (stack) this._L.bld.restack(E.model, before, p === 'slab' ? this._edGet(E.sel)?.levels?.[0] : E.model.levels[+p.split('.')[1]]?.id);
    if (this._edGet(E.sel)?.pts && p === 'roof.type') {
      const b = this._edGet(E.sel),
        f = this._L.bld.roofPlanes(b);
      for (const x of b.roof.features) if (x.face && !f.some((q) => q.name === x.face)) x.face = f[0]?.name || 'top';
    }
    const structural = /type$|^roof\.type|^roof\.dir|level$|^levels\.|^slab$/.test(p) || t.dataset.t === 'mat';
    if (p.startsWith('levels.') || p === 'slab') {
      this._edTop();
    }
    this._edCommit('field', { keepSide: !structural });
  }
  _edSideClick(e) {
    const t = e.target.closest('[data-a],[data-sel],[data-obj]');
    if (!t) return;
    const E = this._ed,
      m = E.model,
      el = this._edGet(E.sel),
      HB = this._L.cat.HB;
    if (t.dataset.obj) {
      E.tool = 'object';
      E.objType = t.dataset.obj;
      this._edTop();
      this._edSide('catalog');
      this._edRender();
      return;
    }
    if (t.dataset.sel) return this._edSelect(t.dataset.sel, t.dataset.id);
    const a = t.dataset.a;
    if (a === 'back') {
      const bk = this._edBackTarget();
      if (!bk) return;
      E.hist.splice(bk.i);
      return this._edSelect(bk.s.kind, bk.s.id, true);
    }
    if (['skip', 'blevel', 'auto', 'bauto', 'ochip', 'mfile', 'fcopy'].includes(a)) return;
    if (a === 'desel') return this._edSelect(null);
    if (a === 'del') return this._edDelete();
    if (a === 'dup') return this._edDuplicate();
    if (a === 'sel-site') return this._edSelect('site', 'site');
    if (a === 'add-level') {
      const n = m.levels.length,
        top = m.levels.length ? Math.max(...m.levels.map((l) => l.y + l.h)) + this._L.bld.slabOf(m) : 0.15;
      m.levels.push({ id: this._uid('l'), name: tr('Floor {n}').replace('{n}', n + 1), y: r2(top), h: 2.5 });
      this._edTop();
      return this._edCommit('lvl');
    }
    if (a === 'del-level') {
      const l = m.levels[+t.dataset.i];
      if (m.rooms.some((r) => r.level === l.id) && !confirm(tr('This floor has rooms – they will be removed too. Continue?'))) return;
      for (const k of ['rooms', 'walls', 'doors']) m[k] = m[k].filter((r) => r.level !== l.id);
      const before = new Map(m.levels.map((x) => [x.id, x.y]));
      for (const b of m.buildings) {
        const had = b.levels?.includes(l.id);
        b.levels = (b.levels || []).filter((x) => x !== l.id);
        if (had) this._L.bld.syncBasement(m, b, true);
      }
      m.buildings = m.buildings.filter((b) => !b.group || b.levels.length);
      m.levels.splice(+t.dataset.i, 1);
      this._L.bld.restack(m, before);
      this._edTop();
      return this._edCommit('lvl');
    }
    if (a === 'link-lights') {
      const B = this._B,
        r = B?.roomAt(el),
        same = m.objects.filter((o) => o !== el && o.type === el.type && (B?.roomAt(o)?.id || null) === (r?.id || null));
      if (!el.entity) return this._toast(tr('Choose the device first'));
      for (const o of same) {
        o.entity = el.entity;
        delete o.auto;
      }
      this._toast(`${tr('Linked lights:')} ${same.length + 1}`);
      return this._edCommit('link');
    }
    if (a === 'floor-shape') {
      const id = t.dataset.v,
        P = el.group ? this._L.bld.partsOf(m, el) : this._L.bld.splitFloors(m, el),
        part = P.find((x) => x.levels.includes(id)) || el;
      E.level = id;
      this._focus(id);
      this._edTop();
      this._edSelect('building', part.id);
      this._toast(
        `${m.levels.find((l) => l.id === id)?.name || ''}: ${tr('drag the corners and walls of this floor; the other floors stay as they are')}`,
      );
      return this._edCommit('floors');
    }
    if (a === 'bfloor-del') {
      const id = t.dataset.v,
        L = m.levels.find((l) => l.id === id),
        alone = !m.buildings.some((x) => !this._L.bld.partsOf(m, el).includes(x) && x.levels?.includes(id));
      if (
        alone &&
        [...m.rooms, ...m.objects].some((r) => r.level === id) &&
        !confirm(tr('This floor has rooms – they will be removed too. Continue?'))
      )
        return;
      this._L.bld.removeFloor(m, el, id);
      const nb = m.buildings.find((x) => x.id === el.id) || m.buildings.find((x) => el.group && x.group === el.group);
      if (E.level === id) E.level = null;
      this._edTop();
      this._toast(`${tr('Floor removed:')} ${L?.name || ''}`);
      if (nb) E.sel = { kind: 'building', id: nb.id };
      else E.sel = null;
      return this._edCommit('lvl');
    }
    if (a === 'floor-up' || a === 'floor-down') {
      const below = a === 'floor-down',
        B = this._L.bld,
        own = new Set(B.partsOf(m, el).flatMap((p) => p.levels || [])),
        cnt = m.levels.filter((l) => own.has(l.id) && (below ? l.y < -0.5 : l.y >= -0.5)).length;
      let src = this._edEls.side.querySelector('[data-a=fcopy]')?.value || null;
      if (below && src && !confirm(tr('Copy the chosen floor into the basement too?'))) src = null;
      const n = cnt + 1,
        L = B.addFloor(m, el, {
          below,
          copyFrom: src,
          name: below
            ? cnt
              ? `${tr('Basement')} ${n}`
              : tr('Basement')
            : tr('Floor {n}').replace('{n}', m.levels.filter((l) => own.has(l.id) && l.y >= -0.5).length + 1),
          icon: below ? 'mdi:home-floor-negative-1' : n <= 3 ? `mdi:home-floor-${n}` : 'mdi:home-floor-a',
        });
      E.level = L.id;
      this._focus(L.id);
      this._edTop();
      this._toast(`${tr('Floor added:')} ${L.name}`);
      return this._edCommit('lvl');
    }
    if (a === 'to-free') {
      this._L.bld.toFree(el);
      return this._edCommit('shape');
    }
    if (a === 'split-floors') {
      const P = this._L.bld.splitFloors(m, el),
        b = P.find((x) => x.levels.includes(E.level)) || P.find((x) => x.h > 0.05) || P[0];
      this._edSelect('building', b.id);
      return this._edCommit('floors');
    }
    if (a === 'merge-floors') {
      const b = this._L.bld.mergeFloors(m, el);
      this._edSelect('building', b.id);
      return this._edCommit('floors');
    }
    if (a === 'add-part') {
      E.wallType = el.group ? 'extLvl' : 'ext';
      E.sel = null;
      this._edSetTool('wall');
      return this._edSide();
    }
    if (a === 'to-rect') {
      this._L.bld.toRect(el);
      return this._edCommit('shape');
    }
    if (a === 'wall-ext') {
      const pts = this._L.bld.dedupe(el.pts, true);
      if (!this._L.bld.isSimple(pts)) return this._toast(tr('Walls cannot cross each other'));
      m.walls.splice(m.walls.indexOf(el), 1);
      E.sel = this._edAddOutline(pts);
      return this._edCommit('shape');
    }
    if (a === 'add-feat') {
      const d = HB.roofFeatures.get(t.dataset.v),
        R = el.roof,
        f = {
          id: this._uid('f'),
          type: d.id,
          ...Object.fromEntries((d.params || []).filter((p) => p.d !== undefined && p.d !== '').map((p) => [p.k, p.d])),
        };
      if (d.vertical) Object.assign(f, { x: 0, z: 0 });
      else
        Object.assign(f, {
          face:
            R.type === 'gable'
              ? R.dir === 'z'
                ? 'right'
                : 'front'
              : R.type === 'shed'
                ? R.low
                : ['flat', 'deck'].includes(R.type)
                  ? 'top'
                  : el.pts
                    ? this._L.bld.roofPlanes(el)[0].name
                    : 'front',
          u: 0,
          s: 1.5,
        });
      R.features.push(f);
      return this._edCommit('feat');
    }
    if (a === 'del-feat') {
      el.roof.features.splice(+t.dataset.i, 1);
      return this._edCommit('feat');
    }
    if (a === 'add-op') {
      const d = HB.openings.get(t.dataset.v);
      el.openings.push({ id: this._uid('o'), side: el.pts ? 'e0' : 'front', type: d.id, at: 0, ...d.d });
      return this._edCommit('op');
    }
    if (a === 'del-op') {
      el.openings.splice(+t.dataset.i, 1);
      return this._edCommit('op');
    }
    if (a === 'add-gate') {
      const L = el.pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - el.pts[i - 1][0], p[1] - el.pts[i - 1][1]) : 0), 0);
      (el.gates ||= []).push({
        id: this._uid('g'),
        at: r2(L / 2),
        w: Math.min(4, r2(L * 0.6)),
        type: 'swing2',
        open: 'left',
        mode: 'pulse',
        entity: null,
      });
      return this._edCommit('gate');
    }
    if (a === 'del-gate') {
      el.gates.splice(+t.dataset.i, 1);
      return this._edCommit('gate');
    }
    if (a === 'add-ent' || a === 'del-ent') {
      const path = t.dataset.path,
        ks = path.split('.');
      let arr = el;
      for (const k of ks) arr = arr[k] ??= [];
      if (a === 'add-ent') arr.push({ entity: '', name: '' });
      else arr.splice(+t.dataset.i, 1);
      return this._edCommit('ent');
    }
    if (a === 'del-vertex') {
      if (el.pts.length > 3) {
        el.pts.pop();
        this._edCommit('v');
      }
      return;
    }
    if (a === 'del-mat') {
      m.materials.splice(+t.dataset.i, 1);
      return this._edCommit('mat');
    }
    if (a === 'add-mat-url') {
      const url = prompt(tr('Texture address (e.g. /local/textures/brick.jpg):'));
      if (!url) return;
      m.materials.push({
        id: this._uid('m'),
        name: url.split('/').pop().split('.')[0] || tr('Texture'),
        url,
        size: 1,
        kinds: ['wall'],
        plan: '#999999',
      });
      return this._edCommit('mat');
    }
    if (a === 'add-mat-file') return this._edPickImage();
  }
  _edPickImage() {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/*';
    inp.onchange = async () => {
      const f = inp.files?.[0];
      if (!f) return;
      const img = await createImageBitmap(f),
        S = 512,
        k = Math.min(1, S / Math.max(img.width, img.height)),
        c = document.createElement('canvas');
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      const g = c.getContext('2d');
      g.drawImage(img, 0, 0, c.width, c.height);
      const px = g.getImageData(0, 0, c.width, c.height).data;
      let rr = 0,
        gg = 0,
        bb = 0;
      for (let i = 0; i < px.length; i += 400) {
        rr += px[i];
        gg += px[i + 1];
        bb += px[i + 2];
      }
      const n = px.length / 400;
      const plan =
        '#' +
        [rr, gg, bb]
          .map((v) =>
            Math.round(v / n)
              .toString(16)
              .padStart(2, '0'),
          )
          .join('');
      this._ed.model.materials.push({
        id: this._uid('m'),
        name: f.name.replace(/\.[^.]+$/, ''),
        url: c.toDataURL('image/jpeg', 0.82),
        size: 1,
        kinds: ['wall'],
        plan,
      });
      this._edCommit('mat');
      this._toast(tr('Texture added – set its size in metres and what it is used for.'));
    };
    inp.click();
  }
}
