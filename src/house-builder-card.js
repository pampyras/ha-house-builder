/* House Builder card for Home Assistant — namo modelis, kurį galima susibraižyti pačiam.
 * Kortelė: type: custom:house-builder-card
 *   model_file:   house model file /config/house_builder/<name>.yaml (needs the House Builder integration)
 *   model:        the model inside the card configuration (without the integration)
 *   height:       '80vh'
 *   quality:      'high' | 'low'
 *   extensions:   ['/local/mano-objektai.js']  – plėtiniai (žr. hb-catalog.js)
 *   language:     'lt' | 'en' (numatyta – HA kalba)
 *   effects:      'auto' | 'off' | 'rain' | 'snow' | 'storm' | 'fog' – oro efektai (numatyta – pagal HA orus)
 *   light_icons:  true – round light buttons in the view (tap – on/off, hold – brightness, colour, effect)
 *   min_distance: 8 – kiek arčiausiai galima priartinti (m)
 *   start_level:  'yard' | aukšto id
 *   night_brightness: 0…100 – how light the night is (0 – dark, default 50)
 *   sky:          false – no sun, moon, stars and clouds in the sky
 */
import * as THREE from '../three/three.module.min.js';
import { OrbitControls } from '../three/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from '../three/CSS2DRenderer.js';
import * as cat from './hb-catalog.js';
import * as mdl from './hb-model.js';
import * as bld from './hb-builder.js';
import { tr, setLang, languages } from './hb-i18n.js';
import { Weather, fxOf } from './hb-weather.js';
import { Sky } from './hb-sky.js';
import { drawScreen } from './hb-screen.js';
import { TAG, esc, r2, clone, icoFor, polyArea, centroid, DEG } from './card/util.js';
import { CSS } from './card/styles.js';
import { Labels } from './card/labels.js';
import { Panel } from './card/panel.js';
import { EditorCore } from './card/editor/core.js';
import { EditorPlan } from './card/editor/plan.js';
import { EditorSide } from './card/editor/side.js';
import { EditorIO } from './card/editor/io.js';
import { HouseBuilderCardEditor } from './card/config-editor.js';

const VERSION = __VERSION__; // įrašo scripts/build.mjs iš package.json

const CORE = { THREE, OrbitControls, CSS2DRenderer, CSS2DObject, cat, mdl, bld };

class HouseBuilderCard extends HTMLElement {
  setConfig(config) {
    this._config = config || {};
    this._raw = config;
    if (this._hass && this._setLang() && this._ready && !this._ed) this._relabel();
    if (this._ready && !this._ed) {
      if (this._config.model_file) {
        if (this._config.model_file !== this._fileId) this._loadFile();
      } else {
        this._fileId = null;
        if (JSON.stringify(this._config.model || null) !== this._modelSig) this._setModel(this._config.model, true);
      }
    }
    if (this.shadowRoot) this.shadowRoot.querySelector('.wrap')?.style.setProperty('--hb-h', this._config.height || '80vh');
    if (this._ready) this._sync(); // night brightness, sky, effects
  }
  static getStubConfig() {
    return {};
  }
  static getConfigElement() {
    return document.createElement(TAG + '-editor');
  }
  // the model shown: from the file (model_file) or from the card configuration (model)
  _srcModel() {
    return this._config.model_file ? this._fileModel : this._config.model;
  }
  _hbWS(cmd, data = {}) {
    return this._hass?.callWS ? this._hass.callWS({ type: 'house_builder/' + cmd, ...data }) : Promise.reject({ code: 'unknown_command' });
  }
  async _loadFile(keepView = true) {
    const id = this._config.model_file;
    this._fileId = id;
    if (!id) return;
    let m = null;
    try {
      m = (await this._hbWS('model/get', { model_id: id })).model;
      this._hbOK = true;
    } catch (e) {
      if (this._fileId !== id) return;
      if (e?.code === 'unknown_command') {
        this._hbOK = false;
        this._toast(tr('The House Builder integration is not installed, so model_file cannot be read.'), 10000);
      } else if (e?.code === 'not_found') {
        this._hbOK = true;
        this._toast(
          `${tr('Model file not found:')} ${id}.yaml. ${tr('The starting house is shown; Save in the editor creates the file.')}`,
          8000,
        );
      } else this._toast(`${tr('Could not read the model file')} ${id}.yaml: ${e?.message || e?.code || e}`, 12000);
    }
    if (this._fileId !== id) return;
    this._fileModel = m;
    if (this._ready && !this._ed && JSON.stringify(m || null) !== this._modelSig) this._setModel(m, keepView);
  }
  // reload when the file is saved from another browser or edited by hand and saved through the card
  async _hbSubscribe() {
    if (this._unsub || !this._hass?.connection?.subscribeMessage) return;
    try {
      this._unsub = await this._hass.connection.subscribeMessage(
        (ev) => {
          if (ev.model_id === this._config.model_file && !this._ed) this._loadFile(true);
        },
        { type: 'house_builder/subscribe' },
      );
      this._hbOK = true;
    } catch (e) {
      if (e?.code === 'unknown_command') this._hbOK = false;
    }
  }
  getCardSize() {
    return 12;
  }
  getGridOptions() {
    return { columns: 'full', rows: 12, min_rows: 8 };
  }
  _setLang() {
    // English unless Home Assistant (or the card's `language`) uses a language that has a translation
    const l = setLang(this._config?.language || this._hass?.locale?.language || this._hass?.language || 'en');
    const ch = this._lang && this._lang !== l;
    this._lang = l;
    return ch;
  }
  _relabel() {
    // pasikeitė kalba
    this.$('.hint').textContent = tr('Drag to rotate · Scroll to zoom · Click a room, light or marker');
    const b = this.$('.edbtn');
    if (b) b.lastChild.textContent = tr('Edit house');
    this._valsUpd?.();
    this._panelSig = null;
    if (!this._srcModel()) this._setModel(null, false);
    else this._buildTabs();
    if (this._ed) {
      this._edTop();
      this._edRender();
      this._edSide();
    }
  }
  set hass(h) {
    const prev = this._hass;
    this._hass = h;
    if (this._setLang() && this._ready && !this._ed) this._relabel();
    if (!this._started) {
      this._started = true;
      this._init();
      return;
    }
    if (this._ready && prev !== h) this._sync();
  }
  get hass() {
    return this._hass;
  }
  connectedCallback() {
    if (this._ready) {
      this._loop();
      this._hbSubscribe();
    }
  }
  disconnectedCallback() {
    cancelAnimationFrame(this._raf);
    this._raf = null;
    const u = this._unsub;
    this._unsub = null;
    Promise.resolve(u)
      .then((f) => f?.())
      .catch(() => {});
  }

  async _init() {
    if (!this._config) this.setConfig({});
    const root = this.shadowRoot || this.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>${CSS}</style><ha-card><div class="wrap" style="--hb-h:${this._config.height || '80vh'}">
      <div class="stage"></div><div class="loading">${tr('Loading the house model…')}</div>
      <div class="tabs glass"></div><div class="panel glass hidden"></div>
      <div class="hint">${tr('Drag to rotate · Scroll to zoom · Click a room, light or marker')}</div></div></ha-card>`;
    this.$ = (s) => root.querySelector(s);
    this._L = CORE;
    for (const u of this._config.extensions || []) {
      try {
        const m = await import(u);
        await m.default?.(this._L.cat.HB);
      } catch (e) {
        console.warn('house-builder: extension', u, e);
      }
    }
    window.HouseBuilder = this._L.cat.HB;
    this._L.bld.useRegistry(this._L.cat.HB);
    this._areaIndex();
    this._buildScene();
    if (this._config.model_file) await this._loadFile(false);
    this._setModel(this._srcModel(), false);
    this.$('.loading').remove();
    this._ready = true;
    this._focus(this._config.start_level || 'yard', true);
    this._sync();
    this._loop();
    this._hbSubscribe();
    this._valsBtn();
    if (this._isAdmin()) {
      const b = document.createElement('button');
      b.className = 'btn glass edbtn';
      b.innerHTML = `<ha-icon icon="mdi:pencil-ruler"></ha-icon>${tr('Edit house')}`;
      b.onclick = () => this._openEditor();
      this.$('.wrap').appendChild(b);
    }
  }
  _isAdmin() {
    return !!this._hass?.user?.is_admin;
  }
  _st(id) {
    return id ? this._hass?.states[id] : null;
  }
  _isOn(id) {
    const s = this._st(id);
    return !!s && ['on', 'open', 'home', 'detected'].includes(s.state);
  }
  _num(id, d = 1) {
    const s = this._st(id);
    const v = s ? parseFloat(s.state) : NaN;
    return isNaN(v) ? null : v.toFixed(d);
  }

  _areaIndex() {
    const h = this._hass,
      idx = {},
      doms = /^(light|switch|climate|lock|cover|fan|water_heater|camera|binary_sensor|sensor)\./;
    for (const id in h.states) {
      if (!doms.test(id)) continue;
      const reg = h.entities?.[id];
      if (!reg || reg.hidden || reg.entity_category) continue;
      const area = reg.area_id || h.devices?.[reg.device_id]?.area_id;
      if (!area) continue;
      const dc = h.states[id].attributes.device_class;
      if (id.startsWith('sensor.') && !['temperature', 'humidity', 'power', 'carbon_dioxide'].includes(dc)) continue;
      if (id.startsWith('binary_sensor.') && !['motion', 'occupancy', 'presence', 'door', 'window', 'opening'].includes(dc)) continue;
      (idx[area] ||= []).push(id);
    }
    this._byArea = idx;
  }

  /* ================= scene ================= */
  _buildScene() {
    const { THREE, OrbitControls, CSS2DRenderer } = this._L,
      stage = this.$('.stage'),
      low = this._config.quality === 'low';
    const scene = (this._scene = new THREE.Scene()),
      cam = (this._cam = new THREE.PerspectiveCamera(38, 1, 0.1, 600));
    cam.position.set(30, 30, 45);
    const r = (this._r = new THREE.WebGLRenderer({ antialias: true }));
    r.setPixelRatio(Math.min(devicePixelRatio, low ? 1 : 1.25));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.25;
    r.localClippingEnabled = true;
    r.shadowMap.enabled = !low;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    stage.appendChild(r.domElement);
    const lr = (this._lr = new CSS2DRenderer());
    lr.domElement.className = 'lbl';
    stage.appendChild(lr.domElement);
    const c = (this._ctl = new OrbitControls(cam, r.domElement));
    c.enableDamping = true;
    c.dampingFactor = 0.08;
    c.minDistance = this._config.min_distance ?? 8;
    c.addEventListener('change', () => this._wake());
    c.maxDistance = 160;
    c.maxPolarAngle = Math.PI * 0.49;
    this._pmrem = new THREE.PMREMGenerator(r);
    this._clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e4);
    this._cutT = 1e4;
    this._hemi = new THREE.HemisphereLight(0xcfe0ff, 0x4a4a3a, 0.8);
    scene.add(this._hemi);
    const sun = (this._sunL = new THREE.DirectionalLight(0xfff1dc, 2.2));
    sun.castShadow = !low;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    scene.add(sun, sun.target);
    this._moon = new THREE.DirectionalLight(0x9fb4ff, 0);
    this._moon.position.set(-20, 40, 15);
    scene.add(this._moon, this._moon.target);
    this._B = new this._L.bld.Builder(THREE, r, { clip: this._clip, maxLights: low ? 10 : 28, onTexture: () => this._wake() });
    this._wx = new Weather(THREE, scene, low);
    this._sky = new Sky(THREE, scene);
    new ResizeObserver(() => this._resize()).observe(stage);
    this._resize();
    const ray = new THREE.Raycaster(),
      v = new THREE.Vector2();
    let down = null;
    r.domElement.addEventListener('pointerdown', (e) => {
      down = [e.clientX, e.clientY];
      this._wake();
    });
    r.domElement.addEventListener('pointerup', (e) => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
      const b = r.domElement.getBoundingClientRect();
      v.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
      ray.setFromCamera(v, cam);
      const hits = ray
        .intersectObjects(this._res.root.children, true)
        .filter(
          (h) => h.object.visible && this._visibleChain(h.object) && (this._clip.constant > 1e3 || h.point.y <= this._clip.constant + 0.01),
        );
      const pk = hits.map((h) => this._pickOf(h.object)).find(Boolean);
      if (this._ed) {
        if (pk && pk.kind === 'door') {
          this._edSelect('door', pk.id);
          return;
        }
        if (pk && pk.kind !== 'room')
          this._edSelect(pk.kind === 'gate' ? 'fence' : pk.kind, pk.kind === 'gate' ? this._fenceOfGate(pk.id) : pk.id);
        else if (pk) this._edSelect('room', pk.id);
        return;
      }
      this._clickPick(pk);
    });
  }
  _visibleChain(o) {
    for (let p = o; p; p = p.parent) if (!p.visible) return false;
    return true;
  }
  _pickOf(o) {
    for (let p = o; p; p = p.parent) if (p.userData.pick) return p.userData.pick;
    return null;
  }
  _fenceOfGate(gid) {
    return this._model.fences.find((f) => (f.gates || []).some((g) => g.id === gid))?.id;
  }

  _setModel(m, keepView) {
    const { mdl } = this._L;
    this._model = this._L.bld.syncAutoBuildings(mdl.normalize(m && m.buildings ? m : this._demo()));
    this._modelSig = JSON.stringify(m || null);
    this._rebuild();
    if (!keepView) this._buildTabs();
  }
  // pradinio modelio pavadinimai – kortelės kalba
  _demo() {
    const walk = (o) => {
      if (o && typeof o === 'object')
        for (const k in o) {
          if ((k === 'name' || k === 'title') && typeof o[k] === 'string') o[k] = tr(o[k]);
          else walk(o[k]);
        }
      return o;
    };
    return walk(clone(this._L.mdl.DEFAULT_MODEL));
  }
  _rebuild() {
    this._wake();
    const t0 = performance.now();
    for (const l of this._labels || []) l.removeFromParent();
    this._labels = [];
    const res = (this._res = this._B.build(this._model));
    this._scene.add(res.root);
    // shadow camera fits the site
    const pts = this._model.site.pts,
      xs = pts.map((p) => p[0]),
      zs = pts.map((p) => p[1]);
    this._bounds = { x1: Math.min(...xs), x2: Math.max(...xs), z1: Math.min(...zs), z2: Math.max(...zs) };
    const R = Math.max(this._bounds.x2 - this._bounds.x1, this._bounds.z2 - this._bounds.z1) * 0.62 + 4,
      sc = this._sunL.shadow.camera;
    Object.assign(sc, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 260 });
    sc.updateProjectionMatrix();
    this._sunCenter = [(this._bounds.x1 + this._bounds.x2) / 2, (this._bounds.z1 + this._bounds.z2) / 2];
    this._wx.rebuild(this._bounds, (x, z) => this._roofTop(x, z));
    // šviestuvai, pastatyti kambaryje, įskaičiuojami į to kambario šviesą
    this._roomObjs = {};
    this._roomObjsAll = {}; // devices of other things in a room (shown with "Show values")
    this._chipEnts = new Set(
      this._model.objects.filter((o) => o.chip).flatMap((o) => [o.entity, ...(o.items || []).map((x) => x.entity)].filter(Boolean)),
    );
    for (const o of this._model.objects) {
      if (o.chip || this._L.cat.HB.objects.get(o.type)?.light) continue; // a thing with its own label shows its devices there
      const ents = [...(o.entity ? [{ entity: o.entity, name: o.name }] : []), ...(o.items || []).filter((x) => x.entity)];
      const r = ents.length && this._B.roomAt(o);
      if (r) (this._roomObjsAll[r.id] ||= []).push(...ents);
    }
    for (const o of this._model.objects) {
      if (!o.entity || !this._L.cat.HB.objects.get(o.type)?.light) continue;
      const r = this._B.roomAt(o);
      if (r) (this._roomObjs[r.id] ||= []).push({ entity: o.entity, ...(o.name ? { name: o.name } : {}) });
    }
    // labels: rooms + markers
    this._rooms = res.rooms.map((rm) => ({
      ...rm,
      chip: this._chip(
        rm.def.name,
        rm.def.icon,
        () => this._openPanel({ kind: 'room', id: rm.def.id }),
        rm.center,
        res.levelGroups[rm.def.level],
      ),
    }));
    // šviestuvai su tuo pačiu įrenginiu tame pačiame aukšte (ar kieme) – vienas mygtukas
    const lg = new Map();
    for (const o of this._model.objects) {
      const rec = res.objects[o.id];
      if (
        this._config.light_icons === false ||
        !/^(light|switch)\./.test(o.entity || '') ||
        !this._L.cat.HB.objects.get(o.type)?.light ||
        !rec
      )
        continue;
      const k = `${o.entity}|${rec.inside ? this._B.roomAt(o)?.level || o.level || '' : ''}`;
      if (!lg.has(k)) lg.set(k, []);
      lg.get(k).push(o);
    }
    this._lightBtns = [...lg.values()].map((G) => this._lightBtn(G[0], res.objects[G[0].id], G));
    this._markers = res.markers.map((mk) => ({
      ...mk,
      chip: mk.info
        ? this._infoCard(mk)
        : this._chip(
            mk.obj.p?.title || mk.obj.chip ? mk.p.title : tr('Marker'),
            mk.p.icon,
            () => this._openPanel({ kind: 'object', id: mk.obj.id }),
            mk.pos,
          ),
    }));
    this._emitKey = null;
    this._envKey = null;
    this._applyMode();
    if (this._ready) this._sync();
    this._lastBuildMs = performance.now() - t0;
  }
  // aukštis, iki kurio krinta lietus, ir ar taškas virš pastato
  _roofTop(x, z) {
    const { bld } = this._L;
    let h = 0,
      inn = false;
    for (const b of this._model.buildings) {
      if (!(b.h > 0.05)) continue;
      const l = bld.toLocal(b, x, z);
      if (!bld.insideB(b, ...l, 0.45)) continue;
      inn = true;
      if (b.roof.type !== 'none') h = Math.max(h, bld.roofY(b, ...l) + 0.2);
    }
    return [h, inn];
  }
  _applyMode() {
    const L = this._model.levels.find((l) => l.id === this._mode);
    this._cutT = L ? L.y + L.h : 1e4;
    this._wake();
    const top = Math.max(8, ...this._model.buildings.map((b) => this._L.bld.ridgeY(b) + 2));
    if (!L) this._clip.constant = 1e4;
    else if (this._clip.constant > top) this._clip.constant = top;
    for (const [id, g] of Object.entries(this._res.levelGroups)) g.visible = id === this._mode;
    for (const c of this._res.caps || []) c.group.visible = c.level === this._mode;
    for (const r of this._res.roofs || []) r.group.visible = !(L && r.levels.includes(L.id));
    for (const c of this._res.cutHide || []) c.obj.visible = !L || this._cutT >= c.top;
    for (const mk of [...(this._markers || []), ...(this._lightBtns || [])])
      (mk.chip || mk.el)._obj.visible = !mk.hidden && !this._ed && (mk.level ? L?.id === mk.level : !L);
  }
  _focus(id, instant) {
    const { THREE } = this._L;
    if (!['yard', ...this._model.levels.map((l) => l.id)].includes(id)) id = 'yard';
    this._mode = id;
    this._applyMode();
    this._markTabs();
    this._closePanel();
    this._sync();
    const L = this._model.levels.find((l) => l.id === id),
      b = this._bounds;
    let tgt, pos;
    if (!L) {
      const cx = (b.x1 + b.x2) / 2,
        cz = (b.z1 + b.z2) / 2,
        R = Math.max(b.x2 - b.x1, b.z2 - b.z1);
      tgt = new THREE.Vector3(cx, 0, cz);
      pos = new THREE.Vector3(cx + R * 0.55, R * 0.95, cz + R * 1.05);
    } else {
      const bs = this._model.buildings.filter((x) => x.levels?.includes(id));
      const s = bs.length ? bs : this._model.buildings;
      const cx = s.reduce((a, x) => a + x.x, 0) / Math.max(1, s.length),
        cz = s.reduce((a, x) => a + x.z, 0) / Math.max(1, s.length),
        R = Math.max(8, ...s.map((x) => Math.max(x.w, x.d)));
      tgt = new THREE.Vector3(cx, L.y, cz);
      pos = new THREE.Vector3(cx + R * 0.35, L.y + R * 1.25, cz + R * 1.05);
    }
    if (instant) {
      this._ctl.target.copy(tgt);
      this._cam.position.copy(pos);
      this._clip.constant = this._cutT;
      this._ctl.update();
    } else
      this._tween = {
        t0: performance.now(),
        dur: 900,
        fromT: this._ctl.target.clone(),
        toT: tgt,
        fromP: this._cam.position.clone(),
        toP: pos,
      };
  }
  // vaizdas perpiešiamas tik kai kas nors keičiasi; ms – kiek dar piešti po pakeitimo (šviesų perėjimai)
  _wake(ms = 3500) {
    this._awake = Math.max(this._awake || 0, performance.now() + ms);
  }
  _resize() {
    this._wake();
    const s = this.$('.stage');
    const w = s.clientWidth,
      h = s.clientHeight;
    if (!w || !h) return;
    this._r.setSize(w, h, false);
    this._lr.setSize(w, h);
    this._cam.aspect = w / h;
    this._cam.fov = w < h ? 58 : 38;
    this._cam.updateProjectionMatrix();
  }

  // kas krinta iš dangaus: kortelės nustatymas → modelio nustatymas → HA orai
  _fxState(w) {
    const m = this._config.effects || this._model.site.fx || 'auto';
    return m === 'off'
      ? {}
      : m === 'rain'
        ? { rain: 0.7 }
        : m === 'snow'
          ? { snow: 0.7 }
          : m === 'storm'
            ? fxOf('lightning-rainy')
            : m === 'fog'
              ? { fog: true }
              : fxOf(w?.state);
  }
  // how light the night is: 0 – dark, 1 – bright (card option night_brightness, 0…100, default 50)
  _nightK() {
    const v = parseFloat(this._config.night_brightness ?? this._model?.site?.night);
    return Number.isFinite(v) ? Math.min(1, Math.max(0, v / 100)) : 0.5;
  }
  // sun, moon, stars and clouds: card option sky, else the model's site setting
  _skyOn() {
    return this._config.sky ?? this._model?.site?.sky !== 'off';
  }
  _setEnv(day, overcast) {
    const { THREE } = this._L,
      fog = !!this._fx?.fog,
      nk = this._nightK(),
      sky = this._skyOn(),
      key = `${Math.round(day * 20)}|${overcast}|${fog}|${nk}|${sky}`;
    if (key === this._envKey) return;
    this._envKey = key;
    const lerp = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);
    const zen = lerp(lerp('#03060d', '#1d2f55', nk), overcast ? '#8c99a8' : '#4f86cf', day),
      hor = lerp(lerp('#131c30', '#3a4a6c', nk), overcast ? '#cfd5db' : '#dce8f2', day),
      gnd = lerp(lerp('#0b0f18', '#232c3d', nk), overcast ? '#b4bbc2' : '#c2ccd6', day);
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 256;
    const g = c.getContext('2d'),
      gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#' + zen.getHexString());
    gr.addColorStop(0.47, '#' + hor.getHexString());
    gr.addColorStop(0.5, '#' + hor.getHexString());
    gr.addColorStop(0.53, '#' + gnd.getHexString());
    gr.addColorStop(1, '#' + gnd.getHexString());
    g.fillStyle = gr;
    g.fillRect(0, 0, 16, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    this._scene.background?.dispose?.();
    // with the sky: a gradient across the view (blue above the horizon line), otherwise the surroundings
    this._scene.background = sky ? Sky.background(THREE, ...[zen, hor, gnd].map((x) => '#' + x.getHexString())) : tex;
    this._envRT?.dispose();
    this._envRT = this._pmrem.fromEquirectangular(tex);
    if (sky) tex.dispose();
    this._scene.environment = this._envRT.texture;
    this._scene.environmentIntensity = 0.06 + 0.4 * nk + (0.94 - 0.4 * nk) * day;
    this._scene.fog = new THREE.Fog(hor, fog ? 12 : 90, fog ? 75 : 260);
  }
  _updateSun() {
    const { THREE } = this._L,
      s = this._st('sun.sun'),
      w = this._config.weather
        ? this._st(this._config.weather)
        : Object.values(this._hass.states).find((x) => x.entity_id.startsWith('weather.'));
    let elev, az;
    if (s && s.attributes.elevation != null) {
      elev = +s.attributes.elevation;
      az = +s.attributes.azimuth;
    } else {
      const h = new Date().getHours() + new Date().getMinutes() / 60;
      elev = 40 * Math.sin(((h - 6) / 12) * Math.PI);
      az = 90 + ((h - 6) / 12) * 180;
    }
    if (window.__HB_SUN) [elev, az] = window.__HB_SUN;
    const day = Math.min(1, Math.max(0, (elev + 4) / 14));
    const fx = (this._fx = this._fxState(w));
    this._wx.want = { rain: fx.rain || 0, snow: fx.snow || 0 };
    this._snowT = fx.snow ? Math.min(1, fx.snow * 1.3) : 0;
    const overcast =
      !!(fx.rain || fx.snow) ||
      !w ||
      ['cloudy', 'fog', 'rainy', 'pouring', 'snowy', 'snowy-rainy', 'hail', 'lightning-rainy', 'exceptional'].includes(w.state);
    this._day = day;
    const [nx, nz] = this._model.north,
      N = new THREE.Vector3(nx, 0, nz).normalize(),
      Ev = new THREE.Vector3(-N.z, 0, N.x),
      // direction to a point in the sky (elevation, azimuth from north, degrees)
      dirOf = (el, azm) => {
        const e = el * DEG,
          a = azm * DEG;
        const v = N.clone()
          .multiplyScalar(Math.cos(a))
          .add(Ev.clone().multiplyScalar(Math.sin(a)))
          .multiplyScalar(Math.cos(e));
        v.y = Math.sin(e);
        return v;
      };
    const dir = dirOf(Math.max(elev, 3), az),
      nk = this._nightK(),
      night = 1 - day;
    const [cx, cz] = this._sunCenter || [0, 0];
    this._sunL.position.copy(dir.multiplyScalar(90)).add(new THREE.Vector3(cx, 0, cz));
    this._sunL.target.position.set(cx, 0, cz);
    this._sunL.intensity = day * (overcast ? 1.5 : 3.0);
    this._sunL.color.set(elev < 10 ? 0xffd6a8 : 0xfff3e2);
    this._sunL.shadow.radius = overcast ? 6 : 2;
    this._hemiI = this._hemi.intensity = 0.05 + night * 0.75 * nk + day * (overcast ? 2.0 : 1.3);
    // the moon stands roughly opposite the sun, high enough to light the house
    const moonEl = Math.max(28, Math.min(60, 25 - elev)),
      moonDir = dirOf(moonEl, az + 180);
    this._moon.position
      .copy(moonDir)
      .multiplyScalar(60)
      .add(new THREE.Vector3(cx, 0, cz));
    this._moon.target.position.set(cx, 0, cz);
    this._moon.intensity = night * (0.22 + 1.1 * nk);
    this._setEnv(day, overcast);
    // sky: how cloudy (0…1) from the weather entity
    const ws = w?.state,
      clouds = !w
        ? 0.3
        : ['sunny', 'clear-night'].includes(ws)
          ? 0
          : ['partlycloudy', 'windy', 'windy-variant'].includes(ws)
            ? 0.5
            : overcast
              ? 1
              : 0.3;
    this._sky.update({
      on: this._skyOn(),
      day,
      sun: [elev, dirOf(0, az)],
      moon: [moonEl, dirOf(0, az + 180)],
      low: elev < 10,
      clouds,
      overcast: clouds >= 1,
      fog: !!fx.fog,
    });
  }

  _loop() {
    if (this._raf) return;
    const step = (now) => {
      this._raf = requestAnimationFrame(step);
      if (!this.isConnected || !this._res) return;
      const dt = Math.min(0.1, (now - (this._last || now)) / 1000);
      this._last = now;
      const a = 1 - Math.exp(-dt * 6),
        tw = this._tween;
      if (tw) {
        const k = Math.min(1, (now - tw.t0) / tw.dur),
          e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        this._ctl.target.lerpVectors(tw.fromT, tw.toT, e);
        this._cam.position.lerpVectors(tw.fromP, tw.toP, e);
        if (k >= 1) this._tween = null;
      }
      const c = this._clip;
      if (Math.abs(c.constant - this._cutT) > 0.005) c.constant += (this._cutT - c.constant) * Math.min(1, a * 1.4);
      const night = 1 - (this._day ?? 1);
      this._wx.update(dt, 1 - night, this._cutT < 1e3, this._r.domElement.height / (2 * Math.tan((this._cam.fov * DEG) / 2)));
      this._B.snow.value += ((this._snowT || 0) - this._B.snow.value) * (1 - Math.exp(-dt * 0.5));
      if (this._hemiI !== undefined) {
        let f = 0; // žaibas – dvigubas blyksnis
        if (this._fx?.flash) {
          if (!this._flashAt) this._flashAt = now + 3000;
          if (now > this._flashAt) {
            this._flashT = now;
            this._flashAt = now + 4000 + Math.random() * 9000;
          }
          const q = now - (this._flashT ?? -1e9);
          if (q < 90 || (q > 160 && q < 260)) f = 5;
        }
        this._hemi.intensity = this._hemiI + f;
      }
      for (const r of this._rooms || []) {
        r.pl.intensity += ((r.plT || 0) - r.pl.intensity) * a;
        const gm = this._res.glass[r.def.id];
        if (gm) {
          const t = r.onFrac && night > 0.3 ? 2.0 * night * (0.4 + 0.6 * r.onFrac) : 0;
          gm.emissiveIntensity += (t - gm.emissiveIntensity) * a;
          if (gm.userData.clear) gm.opacity = 0.22 + 0.12 * Math.min(1, gm.emissiveIntensity);
        }
      }
      for (const em of this._res.emitters) {
        const want = em.want ? (now - (em.t0 || 0) > (em.order || 0) * 110 ? 1 : 0) : 0;
        em.k += (want - em.k) * Math.min(1, a * 2);
        const q = em.k * (em.bright ?? 1);
        if (em.mat) em.mat.emissiveIntensity = em.screen ? em.k : q * (0.9 + 1.8 * night);
        if (em.halo) em.halo.opacity = q * (0.3 + 0.35 * night);
        for (const l of em.lights) l.intensity = q * (1.2 + 3.5 * night) * (em.lightK ?? 1);
        if (em.screen && em.k > 0.02 && now - (em.drawn || 0) > 90) {
          em.drawn = now;
          this._drawTv(em, now / 1000);
        }
      }
      for (const mk of this._markers || [])
        if (mk.rec.ring) mk.rec.ring.material.emissiveIntensity = mk.motion ? 1.4 + Math.sin(now / 180) * 0.9 : 0.7;
      for (const g of this._res.gates) {
        const open = !!this._gateOpen?.[g.def.id],
          tgt = open ? 1 : 0,
          sp = 0.2 * dt;
        g.a = Math.abs(tgt - g.a) <= sp ? tgt : g.a + Math.sign(tgt - g.a) * sp;
        const e = 0.5 - 0.5 * Math.cos(Math.PI * g.a);
        for (const lf of g.leaves) {
          if (g.slide) lf.pv.position.x = (lf.x0 ??= lf.pv.position.x) + e * g.slide.to;
          else lf.pv.rotation.y = -lf.side * lf.dir * e * 1.6;
        }
      }
      this._ctl.update();
      // nuolat juda tik lietus ir sniegas (~30 kadrų/s), įjungtas televizorius ir judesio žiedai (~12 kadrų/s)
      const busy =
        now < (this._awake || 0) ||
        tw ||
        Math.abs(c.constant - this._cutT) > 0.005 ||
        Math.abs((this._snowT || 0) - this._B.snow.value) > 0.003 ||
        this._res.gates.some((g) => g.a !== (this._gateOpen?.[g.def.id] ? 1 : 0)) ||
        this._edSelBox;
      const live =
        this._wx.rain?.visible || this._wx.snow?.visible || this._fx?.flash
          ? 30
          : this._res.emitters.some((em) => em.screen && em.k > 0.02) || (this._markers || []).some((mk) => mk.motion && mk.rec.ring)
            ? 85
            : 0;
      if (!busy && !(live && now - (this._drawn || 0) > live)) return;
      this._drawn = now;
      this._sky.follow(this._cam);
      this._r.render(this._scene, this._cam);
      this._lr.render(this._scene, this._cam);
      if (this._edSelBox) this._edSelBox.update?.();
    };
    this._raf = requestAnimationFrame(step);
  }

  // ar sąlyga „rodyti tik kai“ tenkinama. state: 'home, on' – bet kuri iš jų; '>20', '<5' – skaičiai; tuščia – įjungtas / namie / atidarytas
  _cond(c) {
    const s = this._st(c.entity);
    if (!s) return true; // nėra tokio objekto – daiktas nepaslepiamas
    const v = String(s.state),
      want = String(c.state === true ? 'on' : c.state === false ? 'off' : (c.state ?? ''))
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);
    const ok = want.length
      ? want.some((w) => (/^[<>]/.test(w) ? (w[0] === '>' ? +v > +w.slice(1) : +v < +w.slice(1)) : w.toLowerCase() === v.toLowerCase()))
      : !['off', 'not_home', 'away', 'closed', 'unavailable', 'unknown', 'standby', 'idle', 'locked', '0', 'false', ''].includes(v);
    return c.not ? !ok : ok;
  }
  _showSync() {
    let L;
    for (const o of this._model.objects) {
      const rec = this._res.objects[o.id];
      if (!rec) continue;
      const vis = !o.show?.entity || !!this._ed || this._cond(o.show);
      if (rec.group.visible === vis) continue;
      rec.group.visible = vis;
      L ??= this._model.levels.find((l) => l.id === this._mode) || null;
      for (const mk of [...(this._markers || []), ...(this._lightBtns || [])])
        if ((mk.obj || mk.o) === o) {
          mk.hidden = !vis;
          (mk.chip || mk.el)._obj.visible = vis && !this._ed && (mk.level ? L?.id === mk.level : !L);
        }
    }
  }
  _active(id) {
    const s = this._st(id)?.state;
    return id?.startsWith('media_player.') ? !!s && !['off', 'standby', 'unavailable', 'unknown'].includes(s) : s === 'on';
  }
  _drawTv(em, t) {
    const p = em.obj.p || {},
      show = p.show || 'auto',
      s = this._st(em.entity),
      A = (em.entity?.startsWith('media_player.') && s?.attributes) || {},
      cam = p.camera && this._st(p.camera)?.attributes.entity_picture,
      media = show === 'auto' && !cam,
      S = em.screen;
    let url =
      (cam
        ? `${cam}${cam.includes('?') ? '&' : '?'}_t=${Math.floor(t / 10)}`
        : show === 'image'
          ? p.url
          : media
            ? A.entity_picture
            : null) || null;
    if (url?.startsWith('/') && this._hass.hassUrl) url = this._hass.hassUrl(url);
    if (url !== S.url) {
      S.url = url; // kol naujas kraunasi – rodomas senas kadras; nepavykus – animacija
      if (!url) S.img = null;
      else {
        const im = new Image();
        im.crossOrigin = 'anonymous';
        im.onload = () => {
          if (S.url === url) S.img = im;
        };
        im.onerror = () => {
          if (S.url === url) S.img = null;
        };
        im.src = url;
      }
    }
    let pos = -1;
    if (media && A.media_duration && A.media_position != null)
      pos =
        (A.media_position +
          (s.state === 'playing' && A.media_position_updated_at ? (Date.now() - new Date(A.media_position_updated_at)) / 1000 : 0)) /
        A.media_duration;
    const d = new Date(),
      two = (n) => String(n).padStart(2, '0');
    drawScreen(S.c, t, {
      img: S.img,
      clock: show === 'clock' && !cam && `${two(d.getHours())}:${two(d.getMinutes())}`,
      title: media ? String(A.media_title || A.app_name || A.source || '') : '',
      sub: String(A.media_artist || A.media_series_title || A.app_name || ''),
      progress: pos,
    });
    S.tx.needsUpdate = true;
  }
  _gateSync() {
    this._gateOpen ||= {};
    this._gateKey ||= {};
    for (const f of this._model.fences)
      for (const g of f.gates || []) {
        if (!g.entity) continue;
        const s = this._st(g.entity);
        if (!s) continue;
        if (g.mode === 'state' || /^(cover|binary_sensor)\./.test(g.entity)) {
          this._gateOpen[g.id] = ['on', 'open', 'opening'].includes(s.state);
          continue;
        }
        if (this._gateKey[g.id] === undefined) {
          this._gateKey[g.id] = s.last_changed;
          this._gateOpen[g.id] = false;
          continue;
        }
        if (s.last_changed !== this._gateKey[g.id]) {
          this._gateKey[g.id] = s.last_changed;
          if (s.state === 'on') {
            this._gateOpen[g.id] = !this._gateOpen[g.id];
            clearTimeout(this._gateTO?.[g.id]);
            if (this._gateOpen[g.id] && g.auto_close)
              (this._gateTO ||= {})[g.id] = setTimeout(() => {
                this._gateOpen[g.id] = false;
              }, g.auto_close * 1000);
          }
        }
      }
  }
  _sync() {
    if (!this._res || !this._hass) return;
    this._wake();
    this._updateSun();
    this._gateSync();
    const night = 1 - (this._day ?? 1),
      now = performance.now();
    // emitters: grouped by entity → wave
    const byEnt = {};
    this._showSync();
    for (const lb of this._lightBtns || []) {
      const s = this._st(lb.o.entity),
        on = this._active(lb.o.entity),
        c = s?.attributes.rgb_color;
      lb.el.classList.toggle('on', on);
      lb.el.style.setProperty('--c', on && c ? `rgb(${c.join(',')})` : '');
      const ic = on ? 'mdi:lightbulb-on' : s?.state === 'unavailable' ? 'mdi:lightbulb-off-outline' : 'mdi:lightbulb-outline';
      if (lb.ic !== ic) {
        lb.ic = ic;
        lb.el.firstChild.setAttribute('icon', ic);
      }
    }
    for (const em of this._res.emitters) {
      const on = em.entity ? this._active(em.entity) : em.auto ? !!em.screen || night > 0.5 : false;
      const key = em.entity || (em.auto ? '_auto' : '_none');
      const i = (byEnt[key] = (byEnt[key] ?? -1) + 1);
      if (on !== em.want) {
        em.want = on;
        em.t0 = now;
      }
      em.order = i;
      if (em.screen || !em.entity) continue;
      const at = this._st(em.entity)?.attributes || {},
        c = at.rgb_color;
      em.bright = at.brightness ? 0.25 + (0.75 * at.brightness) / 255 : 1; // spalva ir ryškumas iš HA
      for (const x of [em.mat?.emissive, em.halo?.color, ...em.lights.map((l) => l.color)])
        if (x) {
          x._b ??= x.getHex();
          if (c) x.setRGB(c[0] / 255, c[1] / 255, c[2] / 255, 'srgb');
          else x.setHex(x._b);
        }
    }
    for (const r of this._rooms || []) {
      const d = r.def,
        lights = this._roomLights(d);
      let on = 0,
        tot = 0;
      for (const L of lights) {
        const s = this._st(L.entity);
        if (s) tot++;
        if (s?.state === 'on') on++;
      }
      r.onFrac = tot ? on / tot : 0;
      const cs = lights
          .map((x) => this._st(x.entity))
          .filter((s) => s?.state === 'on')
          .map((s) => s.attributes.rgb_color),
        pc = r.pl.color;
      pc._b ??= pc.getHex();
      pc.setHex(pc._b);
      if (cs.some(Boolean)) {
        const w = cs.map((c) => c || [255, 208, 148]);
        pc.setRGB(...[0, 1, 2].map((k) => w.reduce((a, c) => a + c[k], 0) / w.length / 255), 'srgb');
      }
      const act = this._model.levels.find((l) => l.id === this._mode);
      r.want = on > 0 && (!act || r.level.y <= act.y + 0.01);
      r.floorM.emissiveIntensity = r.onFrac * 0.18;
      const extra = this._byArea[d.area] || [];
      r.motion = [
        d.motion,
        ...extra.filter(
          (x) => /^binary_sensor\./.test(x) && ['motion', 'occupancy', 'presence'].includes(this._st(x)?.attributes.device_class),
        ),
      ].some((x) => this._isOn(x));
      const temp = this._num(d.temp || extra.find((x) => this._st(x)?.attributes.device_class === 'temperature'));
      const hum = this._num(d.hum || extra.find((x) => this._st(x)?.attributes.device_class === 'humidity'), 0);
      this._setMeta(r.chip, [temp && `🌡 ${temp}°`, hum && `💧 ${hum}%`, tot && `💡 ${on}/${tot}`], on > 0, r.motion);
      if (this._vals) {
        const shown = new Set([d.temp, d.hum].filter(Boolean)),
          skip = /^(light|camera|scene|script|button|input_button)\./,
          ids = [
            ...(d.items || []).filter((x) => x.entity),
            ...extra.filter((x) => !(d.items || []).some((y) => y.entity === x)).map((entity) => ({ entity })),
            ...(this._roomObjsAll?.[d.id] || []),
          ].filter(
            (x, i, a) =>
              !skip.test(x.entity) &&
              !this._chipEnts.has(x.entity) &&
              !shown.has(x.entity) &&
              a.findIndex((y) => y.entity === x.entity) === i,
          );
        // the temperature and humidity already in the label line are not repeated
        if (temp) shown.add(extra.find((x) => this._st(x)?.attributes.device_class === 'temperature'));
        if (hum) shown.add(extra.find((x) => this._st(x)?.attributes.device_class === 'humidity'));
        this._valRows(r.chip, ids.filter((x) => !shown.has(x.entity)).slice(0, 8), d.name);
      } else this._valRows(r.chip, []);
    }
    // kambarių šviesos meta šešėlius – šviesa išeina tik pro langus, duris ir angas
    let budget = this._config.quality === 'low' ? 0 : (this._config.room_shadows ?? 6);
    for (const r of [...(this._rooms || [])].sort((a, c) => c.want - a.want || c.onFrac - a.onFrac)) {
      const sh = r.want && budget-- > 0;
      r.plT = sh ? 7 + 9 * r.onFrac : 0;
      if (r.pl.castShadow !== sh) r.pl.castShadow = sh;
    }
    for (const mk of this._markers || []) {
      if (mk.info) {
        this._infoRows(mk);
        continue;
      }
      const p = mk.p,
        lights = (p.lights || []).filter((x) => x.entity),
        on = lights.filter((x) => this._isOn(x.entity)).length;
      mk.motion = this._isOn(p.motion);
      const lock = (p.items || []).find((x) => x.entity?.startsWith('lock.'));
      this._valRows(
        mk.chip,
        this._vals ? (p.items || []).filter((x) => x.entity && !/^(camera|scene|script|button)\./.test(x.entity)).slice(0, 8) : [],
      );
      const gate = this._model.fences.flatMap((f) => f.gates || []).find((g) => (p.items || []).some((x) => x.entity === g.entity));
      this._setMeta(
        mk.chip,
        [
          gate && (this._gateOpen?.[gate.id] ? tr('◀▶ open') : tr('▶◀ closed')),
          lights.length && `💡 ${on}/${lights.length}`,
          lock && (this._st(lock.entity)?.state === 'locked' ? '🔒' : '🔓'),
          ...(mk.obj.chip && !this._vals
            ? (p.items || [])
                .filter((x) => !/^(lock|camera|scene|script|button|input_button)\./.test(x.entity || '') && this._st(x.entity))
                .slice(0, 2)
                .map((x) => {
                  const s = this._st(x.entity);
                  return this._hass.formatEntityState?.(s) ?? `${s.state} ${s.attributes.unit_of_measurement || ''}`.trim();
                })
            : []),
        ],
        on > 0,
        mk.motion,
      );
    }
    if (this._panelRef) this._renderPanel();
  }
}

// the card's methods live in several modules (src/card/); they are copied onto the class here
for (const M of [Labels, Panel, EditorCore, EditorPlan, EditorSide, EditorIO]) {
  for (const k of Object.getOwnPropertyNames(M.prototype))
    if (k !== 'constructor') Object.defineProperty(HouseBuilderCard.prototype, k, Object.getOwnPropertyDescriptor(M.prototype, k));
}

if (!customElements.get(TAG + '-editor')) customElements.define(TAG + '-editor', HouseBuilderCardEditor);

if (!customElements.get(TAG)) {
  setLang(document.querySelector('home-assistant')?.hass?.language || document.documentElement.lang || 'en');
  customElements.define(TAG, HouseBuilderCard);
  (window.customCards ||= []).push({
    type: TAG,
    name: tr('House Builder'),
    description: tr('A 3D house model you draw yourself: buildings, roofs, windows, surfaces, fences, lights, furniture'),
    preview: false,
  });
  console.info(`%c HOUSE BUILDER %c v${VERSION} `, 'background:#4fa8ff;color:#000;font-weight:700', 'background:#1d2b4b;color:#fff');
}
