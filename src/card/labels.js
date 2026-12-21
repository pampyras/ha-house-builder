/* House Builder — Labels in the 3D view: room chips, light buttons, info cards, floor tabs.
 * Methods of HouseBuilderCard (mixed into its prototype in house-builder-card.js). */
import { tr, setLang, languages } from '../hb-i18n.js';
import { TAG, esc, r2, clone, icoFor, polyArea, centroid, DEG } from '../card/util.js';

export class Labels {
  // round light button: tap – on/off, hold (or right click) – panel with brightness, colour and effect
  _lightBtn(o, rec, G = [o]) {
    const el = document.createElement('div');
    el.className = 'lb';
    el.innerHTML = '<ha-icon icon="mdi:lightbulb-outline"></ha-icon>';
    if (G.length > 1) el.dataset.n = G.length;
    const name =
        G.length > 1 ? this._st(o.entity)?.attributes.friendly_name || o.entity : o.name || tr(this._L.cat.HB.objects.get(o.type)?.name),
      more = () => {
        el.classList.remove('hold');
        this._openPanel({ kind: 'entity', id: o.entity, name });
      };
    let t = null,
      long = false,
      at = null,
      t0 = 0;
    el.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (e.button > 0) return;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* */
      }
      long = false;
      at = [e.clientX, e.clientY];
      t0 = e.timeStamp;
      el.classList.add('hold');
      t = setTimeout(() => {
        long = true;
        more();
      }, 480);
    });
    el.addEventListener('pointermove', (e) => {
      if (at && Math.hypot(e.clientX - at[0], e.clientY - at[1]) > 8) {
        clearTimeout(t);
        el.classList.remove('hold');
        at = null;
      }
    });
    el.addEventListener('pointerup', (e) => {
      e.stopPropagation();
      clearTimeout(t);
      el.classList.remove('hold');
      if (!at || this._ed) return;
      at = null;
      // the real press time decides; on a busy device the timer may fire before a short tap is handled
      if (e.timeStamp - t0 < 450) {
        if (long && this._panelRef?.id === o.entity) this._closePanel();
        this._toggle(o.entity);
      } else if (!long) more();
    });
    el.addEventListener('pointercancel', () => {
      clearTimeout(t);
      el.classList.remove('hold');
      at = null;
    });
    el.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      clearTimeout(t);
      if (!long) more();
    });
    el.addEventListener('click', (e) => e.stopPropagation());
    el.title = name;
    rec.group.updateMatrixWorld(true);
    const bb = new this._L.THREE.Box3().setFromObject(rec.group),
      y = (o.y ?? 0) + 3;
    // keli šviestuvai viename kambaryje – mygtukas jų viduryje, kitaip – prie pirmojo
    const rm = G.length > 1 && this._B.roomAt(o),
      mid =
        rm && G.every((x) => this._B.roomAt(x) === rm)
          ? [G.reduce((a, x) => a + x.x, 0) / G.length, G.reduce((a, x) => a + x.z, 0) / G.length]
          : [o.x, o.z];
    const obj = new this._L.CSS2DObject(el);
    obj.position.set(mid[0], Math.min(isFinite(bb.max.y) ? bb.max.y : y, y) + 0.3, mid[1]);
    this._res.root.add(obj);
    this._labels.push(obj);
    el._obj = obj;
    return { o, el, obj, level: rec.inside ? this._B.roomAt(o)?.level || o.level || null : null };
  }
  // informacinė kortelė 3D vaizde: pavadinimas ir pasirinktų įrenginių būsenos
  _infoCard(mk) {
    const el = this._chip(
      tr(mk.p.title || 'Info'),
      mk.p.icon || 'mdi:information-outline',
      () => this._openPanel({ kind: 'object', id: mk.obj.id }),
      mk.pos,
    );
    el.classList.add('info');
    el.insertAdjacentHTML('beforeend', '<div class="rows"></div>');
    return el;
  }
  _infoRows(mk) {
    const R = mk.chip.querySelector('.rows'),
      h = (mk.p.items || [])
        .filter((x) => x.entity)
        .map((x) => {
          const s = this._st(x.entity);
          const v = !s ? '—' : (this._hass.formatEntityState?.(s) ?? `${s.state} ${s.attributes.unit_of_measurement || ''}`.trim()),
            n = x.name || s?.attributes.friendly_name || x.entity;
          return `<div class="r ${s && this._isOn(x.entity) ? 'on' : ''}"><span>${esc(n)}</span><i>${esc(v)}</i></div>`;
        })
        .join('');
    if (R.innerHTML !== h) R.innerHTML = h;
  }
  // button "Show values": every room and marker label lists its devices with their states
  _valsBtn() {
    const b = document.createElement('button'),
      key = 'house-builder-values';
    b.className = 'btn glass valbtn';
    this._vals = localStorage[key] ? localStorage[key] === '1' : this._config.show_values === true;
    const upd = (this._valsUpd = () => {
      b.classList.toggle('on', !!this._vals);
      b.innerHTML = `<ha-icon icon="${this._vals ? 'mdi:card-text' : 'mdi:card-text-outline'}"></ha-icon><span>${tr(this._vals ? 'Hide values' : 'Show values')}</span>`;
      b.title = tr(this._vals ? 'Hide values' : 'Show values');
    });
    b.onclick = (e) => {
      e.stopPropagation();
      this._vals = !this._vals;
      localStorage[key] = this._vals ? '1' : '0';
      upd();
      this._sync();
    };
    upd();
    this.$('.wrap').appendChild(b);
  }
  // rows "name – state" under a label; empty list removes them
  _valRows(chip, items, strip = '') {
    let R = chip.querySelector('.rows');
    if (!items.length) {
      R?.remove();
      chip.classList.remove('vals');
      return;
    }
    if (!R) {
      R = document.createElement('div');
      R.className = 'rows';
      chip.appendChild(R);
    }
    chip.classList.add('vals');
    const pre = strip.toLowerCase(),
      h = items
        .map((x) => {
          const s = this._st(x.entity);
          let n = x.name || s?.attributes.friendly_name || x.entity;
          if (pre && n.toLowerCase().startsWith(pre + ' ')) n = n.slice(pre.length + 1);
          const v = !s ? '—' : (this._hass.formatEntityState?.(s) ?? `${s.state} ${s.attributes.unit_of_measurement || ''}`.trim());
          return `<div class="r ${s && this._isOn(x.entity) ? 'on' : ''}"><span>${esc(n)}</span><i>${esc(v)}</i></div>`;
        })
        .join('');
    if (R.innerHTML !== h) R.innerHTML = h;
  }
  _chip(name, icon, onClick, pos, parent) {
    const el = document.createElement('div');
    el.className = 'room';
    el.innerHTML = `<b>${icon ? `<ha-icon icon="${esc(icon)}"></ha-icon>` : ''}${esc(name)}</b><div class="m"></div>`;
    el.addEventListener('pointerdown', (e) => e.stopPropagation());
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!this._ed) onClick();
    });
    const o = new this._L.CSS2DObject(el);
    o.position.set(...pos);
    (parent || this._res.root).add(o);
    this._labels.push(o);
    el._obj = o;
    return el;
  }

  _buildTabs() {
    const T = this.$('.tabs');
    if (!T) return;
    const m = this._model,
      used = new Set([
        ...m.buildings.flatMap((b) => b.levels || []),
        ...m.rooms.map((r) => r.level),
        ...m.walls.map((w) => w.level),
        ...m.objects.map((o) => o.level),
      ]);
    const lv = [{ id: 'yard', name: tr('Yard'), icon: 'mdi:pine-tree' }, ...m.levels.filter((l) => used.has(l.id))];
    T.style.display = lv.length > 1 ? '' : 'none';
    T.innerHTML = lv
      .map(
        (l) =>
          `<button class="tab" data-f="${esc(l.id)}"><ha-icon icon="${esc(l.icon || 'mdi:home-floor-1')}"></ha-icon><span>${esc(l.name)}</span></button>`,
      )
      .join('');
    T.onclick = (e) => {
      const b = e.target.closest('.tab');
      if (b) this._focus(b.dataset.f);
    };
    if (this._mode && !this._ed && this._res && !lv.some((l) => l.id === this._mode)) this._focus('yard', true);
    this._markTabs();
  }
  _markTabs() {
    this.$('.tabs')
      ?.querySelectorAll('.tab')
      .forEach((b) => b.classList.toggle('on', b.dataset.f === this._mode));
  }
  _setMeta(chip, parts, lit, motion) {
    const m = chip.querySelector('.m'),
      t = parts.filter(Boolean).join(' · ');
    if (m.textContent !== t) m.textContent = t;
    chip.classList.toggle('lit', !!lit);
    chip.classList.toggle('motion', !!motion);
  }
}
