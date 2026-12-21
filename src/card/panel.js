/* House Builder — Side panel of the view: room / object / entity details and light controls; toasts.
 * Methods of HouseBuilderCard (mixed into its prototype in house-builder-card.js). */
import { tr, setLang, languages } from '../hb-i18n.js';
import { TAG, esc, r2, clone, icoFor, polyArea, centroid, DEG } from '../card/util.js';

export class Panel {
  _roomLights(d) {
    const listed = (d.lights || []).filter((x) => x.entity);
    for (const x of this._roomObjs?.[d.id] || []) if (!listed.some((l) => l.entity === x.entity)) listed.push(x);
    const extra = (this._byArea[d.area] || [])
      .filter((id) => /^light\./.test(id) && !listed.some((l) => l.entity === id) && !/_leds$|background_brightness|led$/.test(id))
      .map((id) => ({ entity: id }));
    return [...listed, ...extra];
  }

  /* ================= panel ================= */
  _clickPick(pk) {
    if (!pk) return this._closePanel();
    if (pk.kind === 'room') return this._openPanel(pk);
    if (pk.kind === 'object') {
      const o = this._model.objects.find((x) => x.id === pk.id);
      if (!o) return;
      if (o.type === 'hotspot') return this._openPanel(pk);
      if (o.entity || o.items?.some((x) => x.entity)) return this._openPanel(pk);
    }
    if (pk.kind === 'gate') {
      const g = this._model.fences.flatMap((f) => f.gates || []).find((x) => x.id === pk.id);
      if (g?.entity) return this._openPanel({ kind: 'entity', id: g.entity, name: tr('Gate'), confirm: true });
    }
    this._closePanel();
  }
  _openPanel(ref, back) {
    const cur = this._panelRef;
    // opened from another panel: the Back button returns to it
    if (!back && cur && JSON.stringify(cur) !== JSON.stringify(ref)) (this._panelHist ||= []).push(cur);
    this._panelRef = ref;
    this._panelSig = null;
    this.$('.panel').classList.remove('hidden');
    this._renderPanel();
  }
  _closePanel() {
    this._panelRef = null;
    this._panelHist = [];
    this.$('.panel')?.classList.add('hidden');
  }
  _panelDef() {
    const ref = this._panelRef,
      m = this._model;
    if (ref.kind === 'room') {
      const d = m.rooms.find((r) => r.id === ref.id);
      if (!d) return null;
      return {
        name: d.name,
        sub: m.levels.find((l) => l.id === d.level)?.name || '',
        lights: this._roomLights(d),
        items: d.items || [],
        temp: d.temp,
        hum: d.hum,
        motion: d.motion,
        camera: d.camera,
        area: d.area,
      };
    }
    if (ref.kind === 'object') {
      const o = m.objects.find((x) => x.id === ref.id);
      if (!o) return null;
      const p = o.p || {};
      if (o.type !== 'hotspot') {
        const all = [...(o.entity ? [{ entity: o.entity }] : []), ...(o.items || []).filter((x) => x.entity)],
          isL = (x) => /^light\./.test(x.entity),
          isC = (x) => /^camera\./.test(x.entity),
          r = this._B.roomAt(o);
        return {
          name: o.name || tr(this._L.cat.HB.objects.get(o.type)?.name || o.type),
          sub: r?.name || tr('Yard'),
          lights: all.filter(isL),
          items: all.filter((x) => !isL(x) && !isC(x)),
          camera: all.find(isC)?.entity,
        };
      }
      return {
        name: p.title || o.name || tr('Marker'),
        sub: tr('Yard'),
        lights: (p.lights || []).filter((x) => x.entity),
        items: (p.items || []).filter((x) => x.entity),
        motion: p.motion,
        camera: p.camera,
      };
    }
    if (ref.kind === 'entity')
      return {
        name: ref.name || this._st(ref.id)?.attributes.friendly_name || ref.id,
        sub: '',
        lights: /^(light|switch)\./.test(ref.id) && !ref.confirm ? [{ entity: ref.id }] : [],
        items: /^(light|switch)\./.test(ref.id) && !ref.confirm ? [] : [{ entity: ref.id, confirm: ref.confirm }],
      };
    return null;
  }
  _renderPanel() {
    const d = this._panelDef(),
      P = this.$('.panel');
    if (!d) return this._closePanel();
    if (this._panelBusy || this.shadowRoot.activeElement?.matches?.('.panel select, .panel input')) return; // do not redraw under the finger
    const extra = (this._byArea[d.area] || []).filter(
      (id) =>
        !d.lights.some((l) => l.entity === id) &&
        !d.items.some((l) => l.entity === id) &&
        id !== d.temp &&
        id !== d.hum &&
        !/^light\./.test(id),
    );
    const rows = [...d.lights.map((l) => ({ ...l, light: true })), ...d.items, ...extra.map((id) => ({ entity: id }))];
    const ids = [d.temp, d.hum, d.motion, d.camera, ...rows.map((x) => x.entity)].filter(Boolean);
    const sig =
      ids
        .map((i) => {
          const s = this._st(i);
          const A = s?.attributes || {};
          return s
            ? s.state +
                (A.temperature ?? '') +
                (A.current_temperature ?? '') +
                '/' +
                [A.brightness, A.rgb_color, A.color_temp_kelvin, A.effect].join()
            : '-';
        })
        .join('|') +
      JSON.stringify(this._panelRef) +
      (this._panelHist?.length || 0);
    if (sig === this._panelSig) return;
    this._panelSig = sig;
    const temp = this._num(d.temp),
      hum = this._num(d.hum, 0);
    const back = this._panelHist?.length
      ? `<button class="x" data-a="back" title="${tr('Go back')}"><ha-icon icon="mdi:arrow-left" style="--mdc-icon-size:18px"></ha-icon></button>`
      : '';
    let h = `<div class="ph">${back}<div style="flex:1;min-width:0"><h2>${esc(d.name)}</h2><small>${esc(d.sub)}</small></div><button class="x" data-a="close"><ha-icon icon="mdi:close" style="--mdc-icon-size:18px"></ha-icon></button></div><div class="chips">`;
    if (temp) h += `<div class="chip"><ha-icon icon="mdi:thermometer"></ha-icon>${temp}°C</div>`;
    if (hum) h += `<div class="chip"><ha-icon icon="mdi:water-percent"></ha-icon>${hum}%</div>`;
    if (d.motion && this._st(d.motion))
      h += `<div class="chip ${this._isOn(d.motion) ? 'act' : ''}"><ha-icon icon="mdi:motion-sensor"></ha-icon>${this._isOn(d.motion) ? tr('Motion') : tr('Clear')}</div>`;
    h += `</div>`;
    if (d.camera && this._st(d.camera)?.attributes.entity_picture)
      h += `<img class="cam" src="${this._st(d.camera).attributes.entity_picture}&t=${Date.now() >> 14}">`;
    const row = (x) => {
      const s = this._st(x.entity);
      if (!s) return '';
      const dom = x.entity.split('.')[0],
        name = x.name || s.attributes.friendly_name,
        on = this._active(x.entity),
        na = s.state === 'unavailable',
        st = this._hass.formatEntityState?.(s) ?? s.state;
      let ctl = '',
        sub = '';
      if (['light', 'switch', 'fan', 'media_player', 'input_boolean', 'humidifier', 'siren'].includes(dom))
        ctl = x.confirm
          ? `<button class="btn" data-a="arm-toggle" data-e="${x.entity}" ${na ? 'disabled' : ''}>${on ? tr('Turn off') : tr('Turn on')}</button>`
          : `<button class="tg ${on ? 'on' : ''}" data-a="toggle" data-e="${x.entity}" ${na ? 'disabled' : ''}></button>`;
      else if (['script', 'scene', 'button', 'input_button', 'vacuum'].includes(dom))
        ctl = `<button class="btn" data-a="run" data-e="${x.entity}" ${na ? 'disabled' : ''}>${tr('Run')}</button>`;
      else if (dom === 'lock')
        ctl = `<button class="btn" data-a="arm-lock" data-e="${x.entity}">${s.state === 'locked' ? tr('Unlock') : tr('Lock')}</button>`;
      else if (dom === 'cover')
        ctl = `<button class="btn" data-a="arm-cover" data-e="${x.entity}">${s.state === 'open' ? tr('Close') : tr('Open')}</button>`;
      else if (dom === 'climate' || dom === 'water_heater') {
        const cur = s.attributes.current_temperature,
          tgt = s.attributes.temperature;
        ctl = `<div class="clim">${tgt != null ? `<button class="btn sq" data-a="t-" data-e="${x.entity}">−</button><span class="val">${tgt}°</span><button class="btn sq" data-a="t+" data-e="${x.entity}">+</button>` : `<span class="val">${esc(st)}</span>`}</div>`;
        sub = `${cur != null ? `${tr('now')} ${cur}° · ` : ''}${st}`;
      } else if (dom === 'binary_sensor') ctl = `<span class="val">${on ? tr('Active') : tr('Clear')}</span>`;
      else {
        const v = parseFloat(s.state);
        ctl = `<span class="val">${isNaN(v) ? esc(st) : +v.toFixed(1)} ${esc(s.attributes.unit_of_measurement || '')}</span>`;
      }
      return `<div class="row ${on ? 'on' : ''}"><ha-icon icon="${esc(x.icon || (x.light ? icoFor('light', on) : s.attributes.icon || icoFor(x.entity, s.state === 'locked' || on)))}"></ha-icon><div class="n">${esc(name)}<small>${na ? tr('unavailable') : esc(sub || x.entity)}</small></div>${ctl}</div>`;
    };
    const L = rows.filter((x) => x.light),
      O = rows.filter((x) => !x.light);
    if (L.length) h += `<div class="sec">${tr('Lighting')}</div>` + L.map((x) => row(x) + this._lightCtl(x.entity)).join('');
    if (O.length) h += `<div class="sec">${tr('Devices')}</div>` + O.map(row).join('');
    if (this._panelRef.kind === 'room') {
      // things in this room that have devices: open them (Back returns to the room)
      const HB = this._L.cat.HB,
        objs = this._model.objects.filter(
          (o) =>
            (o.entity || o.items?.some((x) => x.entity)) && !HB.objects.get(o.type)?.light && this._B.roomAt(o)?.id === this._panelRef.id,
        );
      if (objs.length)
        h +=
          `<div class="sec">${tr('In this room')}</div>` +
          objs
            .map((o) => {
              const d = HB.objects.get(o.type),
                s = this._st(o.entity);
              return `<div class="row lnk" data-a="obj" data-e="${esc(o.id)}"><ha-icon icon="${esc(d?.icon || 'mdi:cube-outline')}"></ha-icon><div class="n">${esc(o.name || tr(d?.name || o.type))}<small>${s ? esc(this._hass.formatEntityState?.(s) ?? s.state) : ''}</small></div><ha-icon icon="mdi:chevron-right"></ha-icon></div>`;
            })
            .join('');
    }
    if (!L.length && !O.length) h += `<div class="empty">${tr('No devices assigned. You can add them in the editor.')}</div>`;
    P.innerHTML = h;
    P.onpointerdown = (e) => {
      if (!e.target.matches('input[type=range]')) return;
      this._panelBusy = true;
      addEventListener(
        'pointerup',
        () =>
          setTimeout(() => {
            this._panelBusy = false;
            this._panelSig = null;
            this._renderPanel();
          }, 600),
        { once: true },
      );
    };
    P.onchange = (e) => {
      const t = e.target.closest('[data-a]');
      if (!t) return;
      const id = t.dataset.e,
        a = t.dataset.a,
        v = t.value,
        data = { entity_id: id };
      if (a === 'bri') data.brightness_pct = +v;
      else if (a === 'ct') data.color_temp_kelvin = +v;
      else if (a === 'rgbp') data.rgb_color = [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16));
      else if (a === 'fx') data.effect = v;
      else return;
      t.blur();
      this._hass.callService('light', 'turn_on', data).catch((er) => console.warn(TAG, er));
    };
    P.onclick = (e) => {
      const b = e.target.closest('[data-a]');
      if (!b) return;
      const a = b.dataset.a,
        id = b.dataset.e;
      if (a === 'close') return this._closePanel();
      if (a === 'back') return this._openPanel(this._panelHist.pop(), true);
      if (a === 'obj') return this._openPanel({ kind: 'object', id });
      if (a === 'toggle') return this._toggle(id, b);
      if (a === 'rgb')
        return this._hass
          .callService('light', 'turn_on', { entity_id: id, rgb_color: b.dataset.v.split(',').map(Number) })
          .catch((er) => console.warn(TAG, er));
      if (a === 'run') {
        const dm = id.split('.')[0];
        return this._hass.callService(dm, { script: 'turn_on', scene: 'turn_on', vacuum: 'start' }[dm] || 'press', { entity_id: id });
      }
      if (a === 'arm-toggle') return this._armed(b, () => this._toggle(id));
      if (a === 'arm-lock')
        return this._armed(b, () => this._hass.callService('lock', this._st(id).state === 'locked' ? 'unlock' : 'lock', { entity_id: id }));
      if (a === 'arm-cover') return this._armed(b, () => this._hass.callService('cover', 'toggle', { entity_id: id }));
      if (a === 't-' || a === 't+') {
        const s = this._st(id),
          st = s.attributes.target_temp_step || (id.startsWith('water_heater') ? 1 : 0.5);
        this._hass.callService(id.split('.')[0], 'set_temperature', {
          entity_id: id,
          temperature: +s.attributes.temperature + (a === 't+' ? st : -st),
        });
      }
    };
  }
  // brightness, colour temperature, colour and effect of a light that is on – only what the device supports
  _lightCtl(id) {
    const s = this._st(id);
    if (!id?.startsWith('light.') || s?.state !== 'on') return '';
    const A = s.attributes,
      M = A.supported_color_modes || [],
      col = M.some((m) => ['hs', 'xy', 'rgb', 'rgbw', 'rgbww'].includes(m)),
      ct = M.includes('color_temp'),
      bri = M.some((m) => m !== 'onoff') || A.brightness != null;
    let h = '';
    if (bri)
      h += `<label><ha-icon icon="mdi:brightness-6"></ha-icon><input type="range" min="1" max="100" value="${Math.max(1, Math.round(((A.brightness ?? 255) / 255) * 100))}" data-a="bri" data-e="${id}" title="${tr('Brightness')}"></label>`;
    if (ct) {
      const lo = A.min_color_temp_kelvin || 2000,
        hi = A.max_color_temp_kelvin || 6500;
      h += `<label><ha-icon icon="mdi:thermometer"></ha-icon><input class="ct" type="range" min="${lo}" max="${hi}" step="50" value="${A.color_temp_kelvin || Math.round((lo + hi) / 2)}" data-a="ct" data-e="${id}" title="${tr('Colour temperature')}"></label>`;
    }
    if (col) {
      const c = A.rgb_color || [255, 255, 255],
        hex = '#' + c.map((x) => (+x).toString(16).padStart(2, '0')).join('');
      h += `<div class="sw">${['255,170,90', '255,220,170', '255,255,255', '255,60,60', '255,150,0', '80,220,90', '60,140,255', '170,90,255', '255,80,200'].map((v) => `<button data-a="rgb" data-e="${id}" data-v="${v}" style="background:rgb(${v})" title="rgb(${v})"></button>`).join('')}<input type="color" value="${hex}" data-a="rgbp" data-e="${id}" title="${tr('Colour')}"></div>`;
    }
    if (A.effect_list?.length)
      h += `<label><ha-icon icon="mdi:auto-fix"></ha-icon><select data-a="fx" data-e="${id}" title="${tr('Effect')}">${A.effect && A.effect_list.includes(A.effect) ? '' : `<option value="" selected disabled>${tr('Effect')}</option>`}${A.effect_list.map((x) => `<option ${x === A.effect ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>`;
    return h ? `<div class="lc">${h}</div>` : '';
  }
  _armed(btn, fn) {
    if (btn.dataset.armed) {
      clearTimeout(this._armT);
      delete btn.dataset.armed;
      btn.classList.remove('armed');
      fn();
      return;
    }
    btn.dataset.armed = 1;
    btn.dataset.txt = btn.innerHTML;
    btn.classList.add('armed');
    btn.textContent = tr('Press again');
    this._armT = setTimeout(() => {
      delete btn.dataset.armed;
      btn.classList.remove('armed');
      btn.innerHTML = btn.dataset.txt;
    }, 3000);
  }
  _toggle(id, btn) {
    const s = this._st(id);
    if (!s || s.state === 'unavailable') return;
    btn?.classList.add('tg-pending');
    this._hass.callService(id.split('.')[0], 'toggle', { entity_id: id }).catch((e) => console.warn(TAG, e));
  }
  _toast(msg, ms = 2600) {
    let t = this.$('.toast');
    if (!t) {
      t = document.createElement('div');
      t.className = 'toast glass';
      this.$('.wrap').appendChild(t);
    }
    t.textContent = msg;
    t.style.opacity = 1;
    clearTimeout(this._toastT);
    this._toastT = setTimeout(() => (t.style.opacity = 0), ms);
  }

  /* ================= editor ================= */
}
