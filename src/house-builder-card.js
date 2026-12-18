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
 *   lib:          aplankas su pasirenkamu house-textures.js (numatyta /local/three)
 */
import * as THREE from '../three/three.module.min.js';
import { OrbitControls } from '../three/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from '../three/CSS2DRenderer.js';
import * as cat from './hb-catalog.js';
import * as mdl from './hb-model.js';
import * as bld from './hb-builder.js';
import { tr, setLang, languages } from './hb-i18n.js';
import { Weather, fxOf } from './hb-weather.js';
import { drawScreen } from './hb-screen.js';

const VERSION = __VERSION__; // įrašo scripts/build.mjs iš package.json
const TAG = 'house-builder-card';
const DEG = Math.PI / 180;

const CORE = { THREE, OrbitControls, CSS2DRenderer, CSS2DObject, cat, mdl, bld };

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const r2 = (v) => Math.round(v * 100) / 100;
const clone = (o) => JSON.parse(JSON.stringify(o));
const icoFor = (id, on) => ({ light: on ? 'mdi:lightbulb-on' : 'mdi:lightbulb-outline', switch: on ? 'mdi:lightbulb-on' : 'mdi:lightbulb-outline', climate: 'mdi:thermostat',
  lock: on ? 'mdi:lock' : 'mdi:lock-open-variant', sensor: 'mdi:gauge', binary_sensor: 'mdi:motion-sensor', water_heater: 'mdi:water-boiler', camera: 'mdi:cctv', cover: 'mdi:window-shutter' }[id.split('.')[0]] || 'mdi:circle-small');
const polyArea = (p) => Math.abs(p.reduce((a, [x, z], i) => { const [x2, z2] = p[(i + 1) % p.length]; return a + x * z2 - x2 * z; }, 0) / 2);
const centroid = (p) => p.reduce((a, q) => [a[0] + q[0] / p.length, a[1] + q[1] / p.length], [0, 0]);

const CSS = `
:host{display:block}
ha-card{overflow:hidden;border-radius:var(--ha-card-border-radius,16px);background:#0b1120;color:#e6eefc;border:0}
.wrap{position:relative;height:var(--hb-h,80vh);min-height:440px;font-family:var(--ha-font-family-body,Roboto,system-ui,sans-serif);user-select:none;-webkit-user-select:none}
button{font-family:inherit}
.stage{position:absolute;inset:0;isolation:isolate;z-index:0;overflow:hidden}
.stage canvas{position:absolute;inset:0;width:100%;height:100%;display:block;outline:none}
.lbl{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.glass{background:rgba(13,20,38,.62);backdrop-filter:blur(16px) saturate(150%);-webkit-backdrop-filter:blur(16px) saturate(150%);border:1px solid rgba(160,190,255,.16);border-radius:18px;box-shadow:0 12px 34px rgba(0,0,0,.35)}
.tabs{position:absolute;top:16px;left:16px;display:flex;gap:3px;padding:5px;max-width:calc(100% - 32px);overflow:auto;z-index:2}
.tab{border:0;background:transparent;color:#b5c3df;font-size:13px;font-weight:500;padding:9px 13px;border-radius:13px;cursor:pointer;display:flex;align-items:center;gap:6px;white-space:nowrap}
.tab ha-icon{--mdc-icon-size:17px}.tab:hover{color:#fff;background:rgba(255,255,255,.08)}
.tab.on{background:linear-gradient(135deg,#ffc16e,#ff8a3d);color:#2a1606;box-shadow:0 4px 18px rgba(255,150,60,.38)}
.room.info{text-align:left;min-width:130px;max-width:240px;white-space:normal}.room.info b{justify-content:flex-start}.info .rows{display:grid;gap:2px;margin-top:4px}.info .r{display:flex;justify-content:space-between;gap:12px;font-size:11.5px;white-space:nowrap}.info .r span{color:#9fb0cf;overflow:hidden;text-overflow:ellipsis}.info .r i{font-style:normal;font-weight:600;color:#fff}.info .r.on i{color:#4ff0c0}.info .m:empty{display:none}
.room{pointer-events:auto;cursor:pointer;padding:6px 11px;border-radius:12px;background:rgba(9,14,28,.78);border:1px solid rgba(160,190,255,.22);backdrop-filter:blur(8px);font-size:12px;white-space:nowrap;text-align:center;position:relative;color:#e6eefc;transition:border-color .25s,box-shadow .25s,translate .2s}
.room:hover{translate:0 -2px;border-color:rgba(160,190,255,.55)}
.room b{font-weight:600;font-size:12.5px;color:#fff;display:flex;align-items:center;gap:5px;justify-content:center}.room b ha-icon{--mdc-icon-size:15px;color:#9fb6ff}
.room .m{color:#b0bdd8;font-size:11px;margin-top:2px}.room .m:empty{display:none}
.room.lit{border-color:rgba(255,185,100,.65);box-shadow:0 0 20px rgba(255,160,60,.3)}
.room.motion::after{content:'';position:absolute;top:-4px;right:-4px;width:10px;height:10px;border-radius:50%;background:#4ff0c0;box-shadow:0 0 10px #4ff0c0;animation:pulse 1.4s infinite}
@keyframes pulse{50%{opacity:.35}}
.panel{position:absolute;top:76px;left:16px;bottom:16px;width:330px;max-width:calc(100% - 32px);box-sizing:border-box;padding:18px;overflow:auto;transition:transform .35s cubic-bezier(.2,.8,.2,1),opacity .3s;z-index:3}
.panel.hidden{transform:translateX(-24px);opacity:0;pointer-events:none}
.ph{display:flex;justify-content:space-between;align-items:center;gap:10px}.ph h2{margin:0;font-size:21px;font-weight:600}.ph small{color:#8f9dbb;font-size:12px}
.x{background:rgba(255,255,255,.08);border:0;color:#c7d2ea;width:32px;height:32px;border-radius:50%;cursor:pointer;display:grid;place-items:center}
.chips{display:flex;gap:8px;margin:14px 0 8px;flex-wrap:wrap}
.chip{display:flex;align-items:center;gap:6px;padding:7px 11px;border-radius:12px;background:rgba(255,255,255,.07);font-size:13px}.chip ha-icon{--mdc-icon-size:17px;color:#8fb0ff}.chip.act{background:rgba(79,240,192,.15);color:#7ff5cf}
.sec{color:#8494b6;font-size:11px;letter-spacing:.08em;text-transform:uppercase;margin:16px 0 4px}
.row{display:flex;align-items:center;gap:10px;padding:9px 2px;border-top:1px solid rgba(255,255,255,.07)}
.row>ha-icon{--mdc-icon-size:20px;color:#8090b3}.row.on>ha-icon{color:#ffb45c}
.row .n{flex:1;font-size:13.5px;min-width:0}.row .n small{display:block;color:#8494b6;font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tg{width:44px;height:25px;border-radius:13px;background:#2a3552;border:0;position:relative;cursor:pointer;transition:.2s;flex:none}
.tg::after{content:'';position:absolute;top:3px;left:3px;width:19px;height:19px;border-radius:50%;background:#c7d2ea;transition:.2s}
.tg.on{background:#ff9d3d}.tg.on::after{left:22px;background:#fff}.tg:disabled{opacity:.35}
.btn{background:rgba(255,255,255,.09);border:1px solid rgba(255,255,255,.13);color:#e6eefc;border-radius:10px;padding:6px 11px;cursor:pointer;font-size:12.5px;font-weight:500;display:inline-flex;align-items:center;gap:5px;white-space:nowrap}
.btn:hover{background:rgba(255,255,255,.16)}.btn ha-icon{--mdc-icon-size:16px}
.btn.armed{background:#ff5d5d;border-color:#ff5d5d;color:#fff}.btn.sq{width:30px;height:30px;padding:0;justify-content:center}
.btn.pri{background:linear-gradient(135deg,#ffc16e,#ff8a3d);color:#2a1606;border:0}.btn.on{background:rgba(255,180,90,.25);border-color:rgba(255,180,90,.55)}
.btn.danger{color:#ff9d9d}.btn:disabled{opacity:.4;cursor:default}
.val{font-variant-numeric:tabular-nums;color:#dbe6ff;font-size:13.5px;white-space:nowrap}.clim{display:flex;align-items:center;gap:6px}
.lb{pointer-events:auto;cursor:pointer;width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:rgba(9,14,28,.8);border:1px solid rgba(160,190,255,.28);color:#9fb0cf;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;transition:background .2s,box-shadow .2s,scale .15s}
.lb ha-icon{--mdc-icon-size:17px;pointer-events:none}.lb[data-n]::after{content:attr(data-n);position:absolute;right:-5px;top:-5px;min-width:15px;height:15px;padding:0 3px;box-sizing:border-box;border-radius:8px;background:#2a3550;color:#dfe8ff;font-size:10px;font-weight:600;line-height:15px;text-align:center;border:1px solid rgba(160,190,255,.35)}.lb:hover{scale:1.12}.lb.hold{scale:1.25}
.lb.on{background:var(--c,#ffbf6e);color:#231705;border-color:rgba(255,255,255,.6);box-shadow:0 0 18px var(--c,#ffa64a)}
.lc{padding:0 2px 12px 32px;display:grid;gap:7px}.lc label{display:flex;align-items:center;gap:8px;font-size:11px;color:#8494b6}
.lc input[type=range]{flex:1;accent-color:#ff9d3d;min-width:0}.lc .ct{accent-color:#ffd59a}
.sw{display:flex;gap:6px;flex-wrap:wrap;align-items:center}.sw button{width:22px;height:22px;border-radius:50%;border:1px solid rgba(255,255,255,.35);cursor:pointer;padding:0}
.sw input[type=color]{width:28px;height:24px;border:0;background:none;padding:0;cursor:pointer}
.lc select{flex:1;background:#141c30;color:#e6eefc;border:1px solid rgba(255,255,255,.15);border-radius:8px;padding:4px 6px;font:inherit;font-size:12px}
.cam{width:100%;border-radius:13px;margin-top:6px;display:block;background:#000;aspect-ratio:16/9;object-fit:cover}
.empty{color:#8494b6;font-size:12.5px;padding:8px 2px}
.loading{position:absolute;inset:0;display:grid;place-items:center;color:#8aa0c8;font-size:14px;text-align:center;padding:20px}
.hint{position:absolute;left:18px;bottom:14px;color:#e6eefc;opacity:.7;font-size:11.5px;pointer-events:none;text-shadow:0 1px 3px rgba(0,0,0,.6);z-index:1}
.edbtn{position:absolute;right:16px;bottom:16px;z-index:2}
.toast{position:absolute;left:50%;bottom:20px;transform:translateX(-50%);z-index:9;padding:9px 16px;font-size:13px;border-radius:12px;pointer-events:none;transition:opacity .4s}
/* ---- editor ---- */
.wrap.editing{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr) 330px;grid-template-rows:auto minmax(0,1fr);gap:8px;padding:8px;box-sizing:border-box;background:#070b15}
.wrap.editing .tabs,.wrap.editing .panel,.wrap.editing .hint,.wrap.editing .edbtn{display:none}
.wrap.editing .stage{position:relative;inset:auto;grid-column:2;grid-row:2;border-radius:12px}
.ed-top{grid-column:1/-1;grid-row:1;display:flex;gap:6px;align-items:center;flex-wrap:wrap;padding:7px 9px}
.ed-top .sep{width:1px;height:22px;background:rgba(255,255,255,.14);margin:0 3px}
.ed-top select{background:#141d30;border:1px solid rgba(160,190,255,.22);color:#e6eefc;border-radius:9px;padding:5px 7px;font:inherit;font-size:12.5px}
.ed-top .sp{flex:1}
.ed-plan{grid-column:1;grid-row:2;position:relative;background:#0c1322;border-radius:12px;overflow:hidden}
.ed-plan svg{width:100%;height:100%;display:block;touch-action:none;cursor:default}
.ed-plan svg.pan{cursor:grabbing}.ed-plan svg.draw{cursor:crosshair}
.ed-stat{position:absolute;left:10px;bottom:8px;font-size:11.5px;color:#9fb0cf;pointer-events:none;background:rgba(7,11,21,.7);padding:3px 8px;border-radius:8px}
.ed-help{position:absolute;right:10px;top:8px;font-size:11.5px;color:#cfd9ee;pointer-events:none;background:rgba(7,11,21,.75);padding:5px 9px;border-radius:8px;max-width:60%}
.ed-help:empty{display:none}
.ed-side{grid-column:3;grid-row:2;overflow:auto;padding:12px 14px;font-size:13px}
.ed-side h3{margin:2px 0 8px;font-size:15px;display:flex;align-items:center;gap:6px}
.ed-side h4{margin:14px 0 4px;font-size:11px;color:#8494b6;letter-spacing:.07em;text-transform:uppercase;font-weight:600}
.ed-side label{display:block;color:#8f9dbb;font-size:11px;margin:8px 0 3px}
.ed-side input,.ed-side select,.ed-side textarea{width:100%;box-sizing:border-box;background:#141d30;border:1px solid rgba(160,190,255,.22);color:#e6eefc;border-radius:8px;padding:5px 7px;font:inherit;font-size:12.5px}
.ed-side input[type=color]{padding:1px 2px;height:29px}.ed-side input[type=checkbox]{width:auto}
.g2{display:grid;grid-template-columns:1fr 1fr;gap:0 8px}.g3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:0 6px}
.ed-card{border:1px solid rgba(160,190,255,.14);border-radius:10px;padding:4px 9px 9px;margin:8px 0;background:rgba(255,255,255,.025)}
.ed-card.sel{border-color:rgba(255,170,80,.6)}
.ed-card .hd{display:flex;align-items:center;gap:6px;justify-content:space-between;margin-top:4px;font-size:12.5px;font-weight:600}
.ed-list{display:flex;flex-direction:column;gap:2px}
.ed-item{display:flex;align-items:center;gap:7px;padding:5px 7px;border-radius:8px;cursor:pointer;font-size:12.5px}
.ed-item:hover{background:rgba(255,255,255,.06)}.ed-item ha-icon{--mdc-icon-size:16px;color:#8fb0ff}.ed-item small{color:#8494b6;margin-left:auto}
.cat{display:grid;grid-template-columns:repeat(2,1fr);gap:5px}
.cat .ed-item{background:rgba(255,255,255,.04)}
.chk{display:flex;gap:10px;flex-wrap:wrap;margin-top:3px}.chk label{display:flex;gap:4px;align-items:center;margin:0;color:#cfd9ee;font-size:12px}
.muted{color:#8494b6;font-size:11.5px;line-height:1.45}
.ents .ent{display:grid;grid-template-columns:1fr 1fr 26px;gap:4px;margin:3px 0}
@media (max-width:900px){.wrap.editing{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) minmax(0,42%)}
 .wrap.editing .stage{display:none}.wrap.editing.show3d .stage{display:block;grid-column:1;grid-row:2}.wrap.editing.show3d .ed-plan{display:none}
 .ed-side{grid-column:1;grid-row:3}.ed-plan{grid-column:1}}
@media (max-width:760px){.panel{left:8px;right:8px;width:auto;top:66px;bottom:8px}.tabs{left:8px;top:8px}.tab span{display:none}.hint{display:none}}
`;

class HouseBuilderCard extends HTMLElement {
  setConfig(config) {
    this._config = config || {}; this._raw = config; if (this._hass && this._setLang() && this._ready && !this._ed) this._relabel();
    if (this._ready && !this._ed) {
      if (this._config.model_file) { if (this._config.model_file !== this._fileId) this._loadFile(); }
      else { this._fileId = null; if (JSON.stringify(this._config.model || null) !== this._modelSig) this._setModel(this._config.model, true); } }
    if (this.shadowRoot) this.shadowRoot.querySelector('.wrap')?.style.setProperty('--hb-h', this._config.height || '80vh');
  }
  static getStubConfig() { return {}; }
  static getConfigElement() { return document.createElement(TAG + '-editor'); }
  // the model shown: from the file (model_file) or from the card configuration (model)
  _srcModel() { return this._config.model_file ? this._fileModel : this._config.model; }
  _hbWS(cmd, data = {}) { return this._hass?.callWS ? this._hass.callWS({ type: 'house_builder/' + cmd, ...data }) : Promise.reject({ code: 'unknown_command' }); }
  async _loadFile(keepView = true) {
    const id = this._config.model_file; this._fileId = id; if (!id) return;
    let m = null;
    try { m = (await this._hbWS('model/get', { model_id: id })).model; this._hbOK = true; }
    catch (e) { if (this._fileId !== id) return;
      if (e?.code === 'unknown_command') { this._hbOK = false; this._toast(tr('The House Builder integration is not installed, so model_file cannot be read.'), 10000); }
      else if (e?.code === 'not_found') { this._hbOK = true; this._toast(`${tr('Model file not found:')} ${id}.yaml. ${tr('The starting house is shown; Save in the editor creates the file.')}`, 8000); }
      else this._toast(`${tr('Could not read the model file')} ${id}.yaml: ${e?.message || e?.code || e}`, 12000); }
    if (this._fileId !== id) return;
    this._fileModel = m;
    if (this._ready && !this._ed && JSON.stringify(m || null) !== this._modelSig) this._setModel(m, keepView);
  }
  // reload when the file is saved from another browser or edited by hand and saved through the card
  async _hbSubscribe() {
    if (this._unsub || !this._hass?.connection?.subscribeMessage) return;
    try { this._unsub = await this._hass.connection.subscribeMessage((ev) => { if (ev.model_id === this._config.model_file && !this._ed) this._loadFile(true); }, { type: 'house_builder/subscribe' }); this._hbOK = true; }
    catch (e) { if (e?.code === 'unknown_command') this._hbOK = false; }
  }
  getCardSize() { return 12; }
  getGridOptions() { return { columns: 'full', rows: 12, min_rows: 8 }; }
  _setLang() { const l = setLang(this._config?.language || this._hass?.locale?.language || this._hass?.language || navigator.language); const ch = this._lang && this._lang !== l; this._lang = l; return ch; }
  _relabel() { // pasikeitė kalba
    this.$('.hint').textContent = tr('Drag to rotate · Scroll to zoom · Click a room, light or marker'); const b = this.$('.edbtn'); if (b) b.lastChild.textContent = tr('Edit house');
    this._panelSig = null; if (!this._srcModel()) this._setModel(null, false); else this._buildTabs(); if (this._ed) { this._edTop(); this._edRender(); this._edSide(); } }
  set hass(h) { const prev = this._hass; this._hass = h; if (this._setLang() && this._ready && !this._ed) this._relabel(); if (!this._started) { this._started = true; this._init(); return; } if (this._ready && prev !== h) this._sync(); }
  get hass() { return this._hass; }
  connectedCallback() { if (this._ready) { this._loop(); this._hbSubscribe(); } }
  disconnectedCallback() { cancelAnimationFrame(this._raf); this._raf = null; const u = this._unsub; this._unsub = null; Promise.resolve(u).then((f) => f?.()).catch(() => {}); }

  async _init() {
    if (!this._config) this.setConfig({});
    const root = this.shadowRoot || this.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>${CSS}</style><ha-card><div class="wrap" style="--hb-h:${this._config.height || '80vh'}">
      <div class="stage"></div><div class="loading">${tr('Loading the house model…')}</div>
      <div class="tabs glass"></div><div class="panel glass hidden"></div>
      <div class="hint">${tr('Drag to rotate · Scroll to zoom · Click a room, light or marker')}</div></div></ha-card>`;
    this.$ = (s) => root.querySelector(s);
    this._L = CORE;
    for (const u of this._config.extensions || []) { try { const m = await import(u); await m.default?.(this._L.cat.HB); } catch (e) { console.warn('house-builder: extension', u, e); } }
    window.HouseBuilder = this._L.cat.HB; this._L.bld.useRegistry(this._L.cat.HB);
    this._areaIndex();
    this._buildScene();
    try { const P = await import(`${this._config.lib || '/local/three'}/house-textures.js`); this._B.setPhotoTextures(P.default); } catch { /* be nuotraukų */ }
    if (this._config.model_file) await this._loadFile(false);
    this._setModel(this._srcModel(), false);
    this.$('.loading').remove();
    this._ready = true;
    this._focus(this._config.start_level || 'yard', true);
    this._sync(); this._loop(); this._hbSubscribe();
    if (this._isAdmin()) { const b = document.createElement('button'); b.className = 'btn glass edbtn'; b.innerHTML = `<ha-icon icon="mdi:pencil-ruler"></ha-icon>${tr('Edit house')}`; b.onclick = () => this._openEditor(); this.$('.wrap').appendChild(b); }
  }
  _isAdmin() { return !!this._hass?.user?.is_admin; }
  _st(id) { return id ? this._hass?.states[id] : null; }
  _isOn(id) { const s = this._st(id); return !!s && ['on', 'open', 'home', 'detected'].includes(s.state); }
  _num(id, d = 1) { const s = this._st(id); const v = s ? parseFloat(s.state) : NaN; return isNaN(v) ? null : v.toFixed(d); }

  _areaIndex() {
    const h = this._hass, idx = {}, doms = /^(light|switch|climate|lock|cover|fan|water_heater|camera|binary_sensor|sensor)\./;
    for (const id in h.states) {
      if (!doms.test(id)) continue; const reg = h.entities?.[id]; if (!reg || reg.hidden || reg.entity_category) continue;
      const area = reg.area_id || h.devices?.[reg.device_id]?.area_id; if (!area) continue;
      const dc = h.states[id].attributes.device_class;
      if (id.startsWith('sensor.') && !['temperature', 'humidity', 'power', 'carbon_dioxide'].includes(dc)) continue;
      if (id.startsWith('binary_sensor.') && !['motion', 'occupancy', 'presence', 'door', 'window', 'opening'].includes(dc)) continue;
      (idx[area] ||= []).push(id);
    }
    this._byArea = idx;
  }

  /* ================= scene ================= */
  _buildScene() {
    const { THREE, OrbitControls, CSS2DRenderer } = this._L, stage = this.$('.stage'), low = this._config.quality === 'low';
    const scene = (this._scene = new THREE.Scene()), cam = (this._cam = new THREE.PerspectiveCamera(38, 1, 0.1, 600));
    cam.position.set(30, 30, 45);
    const r = (this._r = new THREE.WebGLRenderer({ antialias: true }));
    r.setPixelRatio(Math.min(devicePixelRatio, low ? 1 : 1.25)); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.25;
    r.localClippingEnabled = true; r.shadowMap.enabled = !low; r.shadowMap.type = THREE.PCFSoftShadowMap;
    stage.appendChild(r.domElement);
    const lr = (this._lr = new CSS2DRenderer()); lr.domElement.className = 'lbl'; stage.appendChild(lr.domElement);
    const c = (this._ctl = new OrbitControls(cam, r.domElement)); c.enableDamping = true; c.dampingFactor = 0.08; c.minDistance = this._config.min_distance ?? 8; c.addEventListener('change', () => this._wake()); c.maxDistance = 160; c.maxPolarAngle = Math.PI * 0.49;
    this._pmrem = new THREE.PMREMGenerator(r);
    this._clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e4); this._cutT = 1e4;
    this._hemi = new THREE.HemisphereLight(0xcfe0ff, 0x4a4a3a, 0.8); scene.add(this._hemi);
    const sun = (this._sunL = new THREE.DirectionalLight(0xfff1dc, 2.2)); sun.castShadow = !low; sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun, sun.target);
    this._moon = new THREE.DirectionalLight(0x8fa8ff, 0); this._moon.position.set(-20, 40, 15); scene.add(this._moon);
    this._B = new this._L.bld.Builder(THREE, r, { clip: this._clip, maxLights: low ? 10 : 28, onTexture: () => this._wake() });
    this._wx = new Weather(THREE, scene, low);
    new ResizeObserver(() => this._resize()).observe(stage); this._resize();
    const ray = new THREE.Raycaster(), v = new THREE.Vector2(); let down = null;
    r.domElement.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; this._wake(); });
    r.domElement.addEventListener('pointerup', (e) => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
      const b = r.domElement.getBoundingClientRect(); v.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
      ray.setFromCamera(v, cam);
      const hits = ray.intersectObjects(this._res.root.children, true).filter((h) => h.object.visible && this._visibleChain(h.object) && (this._clip.constant > 1e3 || h.point.y <= this._clip.constant + 0.01));
      const pk = hits.map((h) => this._pickOf(h.object)).find(Boolean);
      if (this._ed) { if (pk && pk.kind === 'door') { this._edSelect('door', pk.id); return; } if (pk && pk.kind !== 'room') this._edSelect(pk.kind === 'gate' ? 'fence' : pk.kind, pk.kind === 'gate' ? this._fenceOfGate(pk.id) : pk.id); else if (pk) this._edSelect('room', pk.id); return; }
      this._clickPick(pk);
    });
  }
  _visibleChain(o) { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; }
  _pickOf(o) { for (let p = o; p; p = p.parent) if (p.userData.pick) return p.userData.pick; return null; }
  _fenceOfGate(gid) { return this._model.fences.find((f) => (f.gates || []).some((g) => g.id === gid))?.id; }

  _setModel(m, keepView) {
    const { mdl } = this._L;
    this._model = this._L.bld.syncAutoBuildings(mdl.normalize(m && m.buildings ? m : this._demo()));
    this._modelSig = JSON.stringify(m || null);
    this._rebuild(); if (!keepView) this._buildTabs();
  }
  // pradinio modelio pavadinimai – kortelės kalba
  _demo() { const walk = (o) => { if (o && typeof o === 'object') for (const k in o) { if ((k === 'name' || k === 'title') && typeof o[k] === 'string') o[k] = tr(o[k]); else walk(o[k]); } return o; }; return walk(clone(this._L.mdl.DEFAULT_MODEL)); }
  _rebuild() {
    this._wake();
    const t0 = performance.now();
    for (const l of this._labels || []) l.removeFromParent();
    this._labels = [];
    const res = (this._res = this._B.build(this._model)); this._scene.add(res.root);
    // shadow camera fits the site
    const pts = this._model.site.pts, xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
    this._bounds = { x1: Math.min(...xs), x2: Math.max(...xs), z1: Math.min(...zs), z2: Math.max(...zs) };
    const R = Math.max(this._bounds.x2 - this._bounds.x1, this._bounds.z2 - this._bounds.z1) * 0.62 + 4, sc = this._sunL.shadow.camera;
    Object.assign(sc, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 260 }); sc.updateProjectionMatrix();
    this._sunCenter = [(this._bounds.x1 + this._bounds.x2) / 2, (this._bounds.z1 + this._bounds.z2) / 2];
    this._wx.rebuild(this._bounds, (x, z) => this._roofTop(x, z));
    // šviestuvai, pastatyti kambaryje, įskaičiuojami į to kambario šviesą
    this._roomObjs = {};
    for (const o of this._model.objects) { if (!o.entity || !this._L.cat.HB.objects.get(o.type)?.light) continue; const r = this._B.roomAt(o); if (r) (this._roomObjs[r.id] ||= []).push({ entity: o.entity, ...(o.name ? { name: o.name } : {}) }); }
    // labels: rooms + markers
    this._rooms = res.rooms.map((rm) => ({ ...rm, chip: this._chip(rm.def.name, rm.def.icon, () => this._openPanel({ kind: 'room', id: rm.def.id }), rm.center, res.levelGroups[rm.def.level]) }));
    // šviestuvai su tuo pačiu įrenginiu tame pačiame aukšte (ar kieme) – vienas mygtukas
    const lg = new Map(); for (const o of this._model.objects) { const rec = res.objects[o.id]; if (this._config.light_icons === false || !/^(light|switch)\./.test(o.entity || '') || !this._L.cat.HB.objects.get(o.type)?.light || !rec) continue;
      const k = `${o.entity}|${rec.inside ? this._B.roomAt(o)?.level || o.level || '' : ''}`; if (!lg.has(k)) lg.set(k, []); lg.get(k).push(o); }
    this._lightBtns = [...lg.values()].map((G) => this._lightBtn(G[0], res.objects[G[0].id], G));
    this._markers = res.markers.map((mk) => ({ ...mk, chip: mk.info ? this._infoCard(mk) : this._chip((mk.obj.p?.title || mk.obj.chip ? mk.p.title : tr('Marker')), mk.p.icon, () => this._openPanel({ kind: 'object', id: mk.obj.id }), mk.pos) }));
    this._emitKey = null; this._envKey = null;
    this._applyMode();
    if (this._ready) this._sync();
    this._lastBuildMs = performance.now() - t0;
  }
  // aukštis, iki kurio krinta lietus, ir ar taškas virš pastato
  _roofTop(x, z) {
    const { bld } = this._L; let h = 0, inn = false;
    for (const b of this._model.buildings) { if (!(b.h > 0.05)) continue; const l = bld.toLocal(b, x, z); if (!bld.insideB(b, ...l, 0.45)) continue;
      inn = true; if (b.roof.type !== 'none') h = Math.max(h, bld.roofY(b, ...l) + 0.2); }
    return [h, inn];
  }
  // round light button: tap – on/off, hold (or right click) – panel with brightness, colour and effect
  _lightBtn(o, rec, G = [o]) {
    const el = document.createElement('div'); el.className = 'lb'; el.innerHTML = '<ha-icon icon="mdi:lightbulb-outline"></ha-icon>'; if (G.length > 1) el.dataset.n = G.length;
    const name = G.length > 1 ? this._st(o.entity)?.attributes.friendly_name || o.entity : o.name || tr(this._L.cat.HB.objects.get(o.type)?.name), more = () => { el.classList.remove('hold'); this._openPanel({ kind: 'entity', id: o.entity, name }); };
    let t = null, long = false, at = null, t0 = 0;
    el.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (e.button > 0) return; try { el.setPointerCapture(e.pointerId); } catch { /* */ } long = false; at = [e.clientX, e.clientY]; t0 = e.timeStamp; el.classList.add('hold'); t = setTimeout(() => { long = true; more(); }, 480); });
    el.addEventListener('pointermove', (e) => { if (at && Math.hypot(e.clientX - at[0], e.clientY - at[1]) > 8) { clearTimeout(t); el.classList.remove('hold'); at = null; } });
    el.addEventListener('pointerup', (e) => { e.stopPropagation(); clearTimeout(t); el.classList.remove('hold'); if (!at || this._ed) return; at = null;
      // the real press time decides; on a busy device the timer may fire before a short tap is handled
      if (e.timeStamp - t0 < 450) { if (long && this._panelRef?.id === o.entity) this._closePanel(); this._toggle(o.entity); } else if (!long) more(); });
    el.addEventListener('pointercancel', () => { clearTimeout(t); el.classList.remove('hold'); at = null; });
    el.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); clearTimeout(t); if (!long) more(); });
    el.addEventListener('click', (e) => e.stopPropagation()); el.title = name;
    rec.group.updateMatrixWorld(true); const bb = new this._L.THREE.Box3().setFromObject(rec.group), y = (o.y ?? 0) + 3;
    // keli šviestuvai viename kambaryje – mygtukas jų viduryje, kitaip – prie pirmojo
    const rm = G.length > 1 && this._B.roomAt(o), mid = rm && G.every((x) => this._B.roomAt(x) === rm) ? [G.reduce((a, x) => a + x.x, 0) / G.length, G.reduce((a, x) => a + x.z, 0) / G.length] : [o.x, o.z];
    const obj = new this._L.CSS2DObject(el); obj.position.set(mid[0], Math.min(isFinite(bb.max.y) ? bb.max.y : y, y) + 0.3, mid[1]); this._res.root.add(obj); this._labels.push(obj); el._obj = obj;
    return { o, el, obj, level: rec.inside ? this._B.roomAt(o)?.level || o.level || null : null };
  }
  // informacinė kortelė 3D vaizde: pavadinimas ir pasirinktų įrenginių būsenos
  _infoCard(mk) {
    const el = this._chip(tr(mk.p.title || 'Info'), mk.p.icon || 'mdi:information-outline', () => this._openPanel({ kind: 'object', id: mk.obj.id }), mk.pos);
    el.classList.add('info'); el.insertAdjacentHTML('beforeend', '<div class="rows"></div>'); return el;
  }
  _infoRows(mk) {
    const R = mk.chip.querySelector('.rows'), h = (mk.p.items || []).filter((x) => x.entity).map((x) => { const s = this._st(x.entity);
      const v = !s ? '—' : this._hass.formatEntityState?.(s) ?? `${s.state} ${s.attributes.unit_of_measurement || ''}`.trim(), n = x.name || s?.attributes.friendly_name || x.entity;
      return `<div class="r ${s && this._isOn(x.entity) ? 'on' : ''}"><span>${esc(n)}</span><i>${esc(v)}</i></div>`; }).join('');
    if (R.innerHTML !== h) R.innerHTML = h;
  }
  _chip(name, icon, onClick, pos, parent) {
    const el = document.createElement('div'); el.className = 'room';
    el.innerHTML = `<b>${icon ? `<ha-icon icon="${esc(icon)}"></ha-icon>` : ''}${esc(name)}</b><div class="m"></div>`;
    el.addEventListener('pointerdown', (e) => e.stopPropagation()); el.addEventListener('click', (e) => { e.stopPropagation(); if (!this._ed) onClick(); });
    const o = new this._L.CSS2DObject(el); o.position.set(...pos); (parent || this._res.root).add(o); this._labels.push(o); el._obj = o; return el;
  }

  _buildTabs() {
    const T = this.$('.tabs'); if (!T) return;
    const m = this._model, used = new Set([...m.buildings.flatMap((b) => b.levels || []), ...m.rooms.map((r) => r.level), ...m.walls.map((w) => w.level), ...m.objects.map((o) => o.level)]);
    const lv = [{ id: 'yard', name: tr('Yard'), icon: 'mdi:pine-tree' }, ...m.levels.filter((l) => used.has(l.id))];
    T.style.display = lv.length > 1 ? '' : 'none';
    T.innerHTML = lv.map((l) => `<button class="tab" data-f="${esc(l.id)}"><ha-icon icon="${esc(l.icon || 'mdi:home-floor-1')}"></ha-icon><span>${esc(l.name)}</span></button>`).join('');
    T.onclick = (e) => { const b = e.target.closest('.tab'); if (b) this._focus(b.dataset.f); };
    if (this._mode && !this._ed && this._res && !lv.some((l) => l.id === this._mode)) this._focus('yard', true);
    this._markTabs();
  }
  _markTabs() { this.$('.tabs')?.querySelectorAll('.tab').forEach((b) => b.classList.toggle('on', b.dataset.f === this._mode)); }
  _applyMode() {
    const L = this._model.levels.find((l) => l.id === this._mode);
    this._cutT = L ? L.y + L.h : 1e4; this._wake();
    const top = Math.max(8, ...this._model.buildings.map((b) => this._L.bld.ridgeY(b) + 2));
    if (!L) this._clip.constant = 1e4; else if (this._clip.constant > top) this._clip.constant = top;
    for (const [id, g] of Object.entries(this._res.levelGroups)) g.visible = id === this._mode;
    for (const c of this._res.caps || []) c.group.visible = c.level === this._mode;
    for (const r of this._res.roofs || []) r.group.visible = !(L && r.levels.includes(L.id));
    for (const mk of [...(this._markers || []), ...(this._lightBtns || [])]) (mk.chip || mk.el)._obj.visible = !mk.hidden && !this._ed && (mk.level ? L?.id === mk.level : !L);
  }
  _focus(id, instant) {
    const { THREE } = this._L;
    if (!['yard', ...this._model.levels.map((l) => l.id)].includes(id)) id = 'yard';
    this._mode = id; this._applyMode(); this._markTabs(); this._closePanel(); this._sync();
    const L = this._model.levels.find((l) => l.id === id), b = this._bounds;
    let tgt, pos;
    if (!L) { const cx = (b.x1 + b.x2) / 2, cz = (b.z1 + b.z2) / 2, R = Math.max(b.x2 - b.x1, b.z2 - b.z1); tgt = new THREE.Vector3(cx, 0, cz); pos = new THREE.Vector3(cx + R * 0.55, R * 0.95, cz + R * 1.05); }
    else { const bs = this._model.buildings.filter((x) => x.levels?.includes(id)); const s = bs.length ? bs : this._model.buildings;
      const cx = s.reduce((a, x) => a + x.x, 0) / Math.max(1, s.length), cz = s.reduce((a, x) => a + x.z, 0) / Math.max(1, s.length), R = Math.max(8, ...s.map((x) => Math.max(x.w, x.d)));
      tgt = new THREE.Vector3(cx, L.y, cz); pos = new THREE.Vector3(cx + R * 0.35, L.y + R * 1.25, cz + R * 1.05); }
    if (instant) { this._ctl.target.copy(tgt); this._cam.position.copy(pos); this._clip.constant = this._cutT; this._ctl.update(); }
    else this._tween = { t0: performance.now(), dur: 900, fromT: this._ctl.target.clone(), toT: tgt, fromP: this._cam.position.clone(), toP: pos };
  }
  // vaizdas perpiešiamas tik kai kas nors keičiasi; ms – kiek dar piešti po pakeitimo (šviesų perėjimai)
  _wake(ms = 3500) { this._awake = Math.max(this._awake || 0, performance.now() + ms); }
  _resize() {
    this._wake();
    const s = this.$('.stage'); const w = s.clientWidth, h = s.clientHeight; if (!w || !h) return;
    this._r.setSize(w, h, false); this._lr.setSize(w, h); this._cam.aspect = w / h; this._cam.fov = w < h ? 58 : 38; this._cam.updateProjectionMatrix();
  }

  // kas krinta iš dangaus: kortelės nustatymas → modelio nustatymas → HA orai
  _fxState(w) {
    const m = this._config.effects || this._model.site.fx || 'auto';
    return m === 'off' ? {} : m === 'rain' ? { rain: 0.7 } : m === 'snow' ? { snow: 0.7 } : m === 'storm' ? fxOf('lightning-rainy') : m === 'fog' ? { fog: true } : fxOf(w?.state);
  }
  _setEnv(day, overcast) {
    const { THREE } = this._L, fog = !!this._fx?.fog, key = `${Math.round(day * 20)}|${overcast}|${fog}`; if (key === this._envKey) return; this._envKey = key;
    const lerp = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);
    const zen = lerp('#03060d', overcast ? '#8c99a8' : '#4f86cf', day), hor = lerp('#131c30', overcast ? '#cfd5db' : '#dce8f2', day), gnd = lerp('#0b0f18', overcast ? '#b4bbc2' : '#c2ccd6', day);
    const c = document.createElement('canvas'); c.width = 16; c.height = 256; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#' + zen.getHexString()); gr.addColorStop(0.47, '#' + hor.getHexString()); gr.addColorStop(0.5, '#' + hor.getHexString()); gr.addColorStop(0.53, '#' + gnd.getHexString()); gr.addColorStop(1, '#' + gnd.getHexString());
    g.fillStyle = gr; g.fillRect(0, 0, 16, 256);
    const tex = new THREE.CanvasTexture(c); tex.mapping = THREE.EquirectangularReflectionMapping; tex.colorSpace = THREE.SRGBColorSpace;
    this._scene.background?.dispose?.(); this._scene.background = tex;
    this._envRT?.dispose(); this._envRT = this._pmrem.fromEquirectangular(tex); this._scene.environment = this._envRT.texture;
    this._scene.environmentIntensity = 0.06 + 0.94 * day; this._scene.fog = new THREE.Fog(hor, fog ? 12 : 90, fog ? 75 : 260);
  }
  _updateSun() {
    const { THREE } = this._L, s = this._st('sun.sun'), w = this._config.weather ? this._st(this._config.weather) : Object.values(this._hass.states).find((x) => x.entity_id.startsWith('weather.'));
    let elev, az;
    if (s && s.attributes.elevation != null) { elev = +s.attributes.elevation; az = +s.attributes.azimuth; }
    else { const h = new Date().getHours() + new Date().getMinutes() / 60; elev = 40 * Math.sin(((h - 6) / 12) * Math.PI); az = 90 + ((h - 6) / 12) * 180; }
    if (window.__HB_SUN) [elev, az] = window.__HB_SUN;
    const day = Math.min(1, Math.max(0, (elev + 4) / 14));
    const fx = (this._fx = this._fxState(w)); this._wx.want = { rain: fx.rain || 0, snow: fx.snow || 0 }; this._snowT = fx.snow ? Math.min(1, fx.snow * 1.3) : 0;
    const overcast = !!(fx.rain || fx.snow) || !w || ['cloudy', 'fog', 'rainy', 'pouring', 'snowy', 'snowy-rainy', 'hail', 'lightning-rainy', 'exceptional'].includes(w.state);
    this._day = day;
    const [nx, nz] = this._model.north, N = new THREE.Vector3(nx, 0, nz).normalize(), Ev = new THREE.Vector3(-N.z, 0, N.x), e = Math.max(elev, 3) * DEG, a = az * DEG;
    const dir = N.multiplyScalar(Math.cos(a)).add(Ev.multiplyScalar(Math.sin(a))).multiplyScalar(Math.cos(e)); dir.y = Math.sin(e);
    const [cx, cz] = this._sunCenter || [0, 0];
    this._sunL.position.copy(dir.multiplyScalar(90)).add(new THREE.Vector3(cx, 0, cz)); this._sunL.target.position.set(cx, 0, cz);
    this._sunL.intensity = day * (overcast ? 1.5 : 3.0); this._sunL.color.set(elev < 10 ? 0xffd6a8 : 0xfff3e2); this._sunL.shadow.radius = overcast ? 6 : 2;
    this._hemiI = this._hemi.intensity = 0.05 + day * (overcast ? 2.0 : 1.3); this._moon.intensity = (1 - day) * 0.22;
    this._setEnv(day, overcast);
  }

  _loop() {
    if (this._raf) return;
    const step = (now) => {
      this._raf = requestAnimationFrame(step);
      if (!this.isConnected || !this._res) return;
      const dt = Math.min(0.1, (now - (this._last || now)) / 1000); this._last = now;
      const a = 1 - Math.exp(-dt * 6), tw = this._tween;
      if (tw) { const k = Math.min(1, (now - tw.t0) / tw.dur), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        this._ctl.target.lerpVectors(tw.fromT, tw.toT, e); this._cam.position.lerpVectors(tw.fromP, tw.toP, e); if (k >= 1) this._tween = null; }
      const c = this._clip; if (Math.abs(c.constant - this._cutT) > 0.005) c.constant += (this._cutT - c.constant) * Math.min(1, a * 1.4);
      const night = 1 - (this._day ?? 1);
      this._wx.update(dt, 1 - night, this._cutT < 1e3, this._r.domElement.height / (2 * Math.tan((this._cam.fov * DEG) / 2)));
      this._B.snow.value += ((this._snowT || 0) - this._B.snow.value) * (1 - Math.exp(-dt * 0.5));
      if (this._hemiI !== undefined) { let f = 0; // žaibas – dvigubas blyksnis
        if (this._fx?.flash) { if (!this._flashAt) this._flashAt = now + 3000; if (now > this._flashAt) { this._flashT = now; this._flashAt = now + 4000 + Math.random() * 9000; } const q = now - (this._flashT ?? -1e9); if (q < 90 || (q > 160 && q < 260)) f = 5; }
        this._hemi.intensity = this._hemiI + f; }
      for (const r of this._rooms || []) { r.pl.intensity += ((r.plT || 0) - r.pl.intensity) * a;
        const gm = this._res.glass[r.def.id]; if (gm) { const t = r.onFrac && night > 0.3 ? 2.0 * night * (0.4 + 0.6 * r.onFrac) : 0; gm.emissiveIntensity += (t - gm.emissiveIntensity) * a; if (gm.userData.clear) gm.opacity = 0.22 + 0.12 * Math.min(1, gm.emissiveIntensity); } }
      for (const em of this._res.emitters) {
        const want = em.want ? (now - (em.t0 || 0) > (em.order || 0) * 110 ? 1 : 0) : 0;
        em.k += (want - em.k) * Math.min(1, a * 2);
        const q = em.k * (em.bright ?? 1);
        if (em.mat) em.mat.emissiveIntensity = em.screen ? em.k : q * (0.9 + 1.8 * night);
        if (em.halo) em.halo.opacity = q * (0.3 + 0.35 * night);
        for (const l of em.lights) l.intensity = q * (1.2 + 3.5 * night) * (em.lightK ?? 1);
        if (em.screen && em.k > 0.02 && now - (em.drawn || 0) > 90) { em.drawn = now; this._drawTv(em, now / 1000); }
      }
      for (const mk of this._markers || []) if (mk.rec.ring) mk.rec.ring.material.emissiveIntensity = mk.motion ? 1.4 + Math.sin(now / 180) * 0.9 : 0.7;
      for (const g of this._res.gates) {
        const open = !!this._gateOpen?.[g.def.id], tgt = open ? 1 : 0, sp = 0.2 * dt; g.a = Math.abs(tgt - g.a) <= sp ? tgt : g.a + Math.sign(tgt - g.a) * sp;
        const e = 0.5 - 0.5 * Math.cos(Math.PI * g.a);
        for (const lf of g.leaves) { if (g.slide) lf.pv.position.x = (lf.x0 ??= lf.pv.position.x) + e * g.slide.to; else lf.pv.rotation.y = -lf.side * lf.dir * e * 1.6; }
      }
      this._ctl.update();
      // nuolat juda tik lietus ir sniegas (~30 kadrų/s), įjungtas televizorius ir judesio žiedai (~12 kadrų/s)
      const busy = now < (this._awake || 0) || tw || Math.abs(c.constant - this._cutT) > 0.005 || Math.abs((this._snowT || 0) - this._B.snow.value) > 0.003 || this._res.gates.some((g) => g.a !== (this._gateOpen?.[g.def.id] ? 1 : 0)) || this._edSelBox;
      const live = this._wx.rain?.visible || this._wx.snow?.visible || this._fx?.flash ? 30 : this._res.emitters.some((em) => em.screen && em.k > 0.02) || (this._markers || []).some((mk) => mk.motion && mk.rec.ring) ? 85 : 0;
      if (!busy && !(live && now - (this._drawn || 0) > live)) return;
      this._drawn = now; this._r.render(this._scene, this._cam); this._lr.render(this._scene, this._cam);
      if (this._edSelBox) this._edSelBox.update?.();
    };
    this._raf = requestAnimationFrame(step);
  }

  // ar sąlyga „rodyti tik kai“ tenkinama. state: 'home, on' – bet kuri iš jų; '>20', '<5' – skaičiai; tuščia – įjungtas / namie / atidarytas
  _cond(c) {
    const s = this._st(c.entity); if (!s) return true; // nėra tokio objekto – daiktas nepaslepiamas
    const v = String(s.state), want = String(c.state === true ? 'on' : c.state === false ? 'off' : c.state ?? '').split(',').map((x) => x.trim()).filter(Boolean);
    const ok = want.length ? want.some((w) => (/^[<>]/.test(w) ? (w[0] === '>' ? +v > +w.slice(1) : +v < +w.slice(1)) : w.toLowerCase() === v.toLowerCase()))
      : !['off', 'not_home', 'away', 'closed', 'unavailable', 'unknown', 'standby', 'idle', 'locked', '0', 'false', ''].includes(v);
    return c.not ? !ok : ok;
  }
  _showSync() {
    let L; for (const o of this._model.objects) { const rec = this._res.objects[o.id]; if (!rec) continue;
      const vis = !o.show?.entity || !!this._ed || this._cond(o.show); if (rec.group.visible === vis) continue;
      rec.group.visible = vis; L ??= this._model.levels.find((l) => l.id === this._mode) || null;
      for (const mk of [...(this._markers || []), ...(this._lightBtns || [])]) if ((mk.obj || mk.o) === o) { mk.hidden = !vis; (mk.chip || mk.el)._obj.visible = vis && !this._ed && (mk.level ? L?.id === mk.level : !L); } }
  }
  _active(id) { const s = this._st(id)?.state; return id?.startsWith('media_player.') ? !!s && !['off', 'standby', 'unavailable', 'unknown'].includes(s) : s === 'on'; }
  _drawTv(em, t) {
    const p = em.obj.p || {}, show = p.show || 'auto', s = this._st(em.entity), A = (em.entity?.startsWith('media_player.') && s?.attributes) || {}, cam = p.camera && this._st(p.camera)?.attributes.entity_picture, media = show === 'auto' && !cam, S = em.screen;
    let url = (cam ? `${cam}${cam.includes('?') ? '&' : '?'}_t=${Math.floor(t / 10)}` : show === 'image' ? p.url : media ? A.entity_picture : null) || null;
    if (url?.startsWith('/') && this._hass.hassUrl) url = this._hass.hassUrl(url);
    if (url !== S.url) { S.url = url; // kol naujas kraunasi – rodomas senas kadras; nepavykus – animacija
      if (!url) S.img = null;
      else { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => { if (S.url === url) S.img = im; }; im.onerror = () => { if (S.url === url) S.img = null; }; im.src = url; } }
    let pos = -1; if (media && A.media_duration && A.media_position != null) pos = (A.media_position + (s.state === 'playing' && A.media_position_updated_at ? (Date.now() - new Date(A.media_position_updated_at)) / 1000 : 0)) / A.media_duration;
    const d = new Date(), two = (n) => String(n).padStart(2, '0');
    drawScreen(S.c, t, { img: S.img, clock: show === 'clock' && !cam && `${two(d.getHours())}:${two(d.getMinutes())}`, title: media ? String(A.media_title || A.app_name || A.source || '') : '', sub: String(A.media_artist || A.media_series_title || A.app_name || ''), progress: pos });
    S.tx.needsUpdate = true;
  }
  _gateSync() {
    this._gateOpen ||= {}; this._gateKey ||= {};
    for (const f of this._model.fences) for (const g of f.gates || []) {
      if (!g.entity) continue; const s = this._st(g.entity); if (!s) continue;
      if (g.mode === 'state' || /^(cover|binary_sensor)\./.test(g.entity)) { this._gateOpen[g.id] = ['on', 'open', 'opening'].includes(s.state); continue; }
      if (this._gateKey[g.id] === undefined) { this._gateKey[g.id] = s.last_changed; this._gateOpen[g.id] = false; continue; }
      if (s.last_changed !== this._gateKey[g.id]) { this._gateKey[g.id] = s.last_changed;
        if (s.state === 'on') { this._gateOpen[g.id] = !this._gateOpen[g.id]; clearTimeout(this._gateTO?.[g.id]);
          if (this._gateOpen[g.id] && g.auto_close) (this._gateTO ||= {})[g.id] = setTimeout(() => { this._gateOpen[g.id] = false; }, g.auto_close * 1000); } }
    }
  }
  _sync() {
    if (!this._res || !this._hass) return;
    this._wake();
    this._updateSun(); this._gateSync();
    const night = 1 - (this._day ?? 1), now = performance.now();
    // emitters: grouped by entity → wave
    const byEnt = {};
    this._showSync();
    for (const lb of this._lightBtns || []) { const s = this._st(lb.o.entity), on = this._active(lb.o.entity), c = s?.attributes.rgb_color;
      lb.el.classList.toggle('on', on); lb.el.style.setProperty('--c', on && c ? `rgb(${c.join(',')})` : ''); const ic = on ? 'mdi:lightbulb-on' : s?.state === 'unavailable' ? 'mdi:lightbulb-off-outline' : 'mdi:lightbulb-outline';
      if (lb.ic !== ic) { lb.ic = ic; lb.el.firstChild.setAttribute('icon', ic); } }
    for (const em of this._res.emitters) {
      const on = em.entity ? this._active(em.entity) : em.auto ? !!em.screen || night > 0.5 : false;
      const key = em.entity || (em.auto ? '_auto' : '_none'); const i = (byEnt[key] = (byEnt[key] ?? -1) + 1);
      if (on !== em.want) { em.want = on; em.t0 = now; } em.order = i;
      if (em.screen || !em.entity) continue;
      const at = this._st(em.entity)?.attributes || {}, c = at.rgb_color; em.bright = at.brightness ? 0.25 + (0.75 * at.brightness) / 255 : 1; // spalva ir ryškumas iš HA
      for (const x of [em.mat?.emissive, em.halo?.color, ...em.lights.map((l) => l.color)]) if (x) { x._b ??= x.getHex(); if (c) x.setRGB(c[0] / 255, c[1] / 255, c[2] / 255, 'srgb'); else x.setHex(x._b); }
    }
    for (const r of this._rooms || []) {
      const d = r.def, lights = this._roomLights(d); let on = 0, tot = 0;
      for (const L of lights) { const s = this._st(L.entity); if (s) tot++; if (s?.state === 'on') on++; }
      r.onFrac = tot ? on / tot : 0;
      const cs = lights.map((x) => this._st(x.entity)).filter((s) => s?.state === 'on').map((s) => s.attributes.rgb_color), pc = r.pl.color; pc._b ??= pc.getHex(); pc.setHex(pc._b);
      if (cs.some(Boolean)) { const w = cs.map((c) => c || [255, 208, 148]); pc.setRGB(...[0, 1, 2].map((k) => w.reduce((a, c) => a + c[k], 0) / w.length / 255), 'srgb'); }
      const act = this._model.levels.find((l) => l.id === this._mode);
      r.want = on > 0 && (!act || r.level.y <= act.y + 0.01); r.floorM.emissiveIntensity = r.onFrac * 0.18;
      const extra = this._byArea[d.area] || [];
      r.motion = [d.motion, ...extra.filter((x) => /^binary_sensor\./.test(x) && ['motion', 'occupancy', 'presence'].includes(this._st(x)?.attributes.device_class))].some((x) => this._isOn(x));
      const temp = this._num(d.temp || extra.find((x) => this._st(x)?.attributes.device_class === 'temperature'));
      const hum = this._num(d.hum || extra.find((x) => this._st(x)?.attributes.device_class === 'humidity'), 0);
      this._setMeta(r.chip, [temp && `🌡 ${temp}°`, hum && `💧 ${hum}%`, tot && `💡 ${on}/${tot}`], on > 0, r.motion);
    }
    // kambarių šviesos meta šešėlius – šviesa išeina tik pro langus, duris ir angas
    let budget = this._config.quality === 'low' ? 0 : (this._config.room_shadows ?? 6);
    for (const r of [...(this._rooms || [])].sort((a, c) => (c.want - a.want) || (c.onFrac - a.onFrac))) {
      const sh = r.want && budget-- > 0;
      r.plT = sh ? 7 + 9 * r.onFrac : 0;
      if (r.pl.castShadow !== sh) r.pl.castShadow = sh;
    }
    for (const mk of this._markers || []) { if (mk.info) { this._infoRows(mk); continue; }
      const p = mk.p, lights = (p.lights || []).filter((x) => x.entity), on = lights.filter((x) => this._isOn(x.entity)).length;
      mk.motion = this._isOn(p.motion);
      const lock = (p.items || []).find((x) => x.entity?.startsWith('lock.'));
      const gate = this._model.fences.flatMap((f) => f.gates || []).find((g) => (p.items || []).some((x) => x.entity === g.entity));
      this._setMeta(mk.chip, [gate && (this._gateOpen?.[gate.id] ? tr('◀▶ open') : tr('▶◀ closed')), lights.length && `💡 ${on}/${lights.length}`, lock && (this._st(lock.entity)?.state === 'locked' ? '🔒' : '🔓'),
        ...(mk.obj.chip ? (p.items || []).filter((x) => !/^(lock|camera|scene|script|button|input_button)\./.test(x.entity || '') && this._st(x.entity)).slice(0, 2).map((x) => { const s = this._st(x.entity); return this._hass.formatEntityState?.(s) ?? `${s.state} ${s.attributes.unit_of_measurement || ''}`.trim(); }) : [])], on > 0, mk.motion);
    }
    if (this._panelRef) this._renderPanel();
  }
  _setMeta(chip, parts, lit, motion) { const m = chip.querySelector('.m'), t = parts.filter(Boolean).join(' · '); if (m.textContent !== t) m.textContent = t; chip.classList.toggle('lit', !!lit); chip.classList.toggle('motion', !!motion); }
  _roomLights(d) {
    const listed = (d.lights || []).filter((x) => x.entity); for (const x of this._roomObjs?.[d.id] || []) if (!listed.some((l) => l.entity === x.entity)) listed.push(x);
    const extra = (this._byArea[d.area] || []).filter((id) => /^light\./.test(id) && !listed.some((l) => l.entity === id) && !/_leds$|background_brightness|led$/.test(id)).map((id) => ({ entity: id }));
    return [...listed, ...extra];
  }

  /* ================= panel ================= */
  _clickPick(pk) {
    if (!pk) return this._closePanel();
    if (pk.kind === 'room') return this._openPanel(pk);
    if (pk.kind === 'object') {
      const o = this._model.objects.find((x) => x.id === pk.id); if (!o) return;
      if (o.type === 'hotspot') return this._openPanel(pk);
      if (o.entity || o.items?.some((x) => x.entity)) return this._openPanel(pk);
    }
    if (pk.kind === 'gate') { const g = this._model.fences.flatMap((f) => f.gates || []).find((x) => x.id === pk.id); if (g?.entity) return this._openPanel({ kind: 'entity', id: g.entity, name: tr('Gate'), confirm: true }); }
    this._closePanel();
  }
  _openPanel(ref) { this._panelRef = ref; this._panelSig = null; this.$('.panel').classList.remove('hidden'); this._renderPanel(); }
  _closePanel() { this._panelRef = null; this.$('.panel')?.classList.add('hidden'); }
  _panelDef() {
    const ref = this._panelRef, m = this._model;
    if (ref.kind === 'room') { const d = m.rooms.find((r) => r.id === ref.id); if (!d) return null;
      return { name: d.name, sub: m.levels.find((l) => l.id === d.level)?.name || '', lights: this._roomLights(d), items: d.items || [], temp: d.temp, hum: d.hum, motion: d.motion, camera: d.camera, area: d.area }; }
    if (ref.kind === 'object') { const o = m.objects.find((x) => x.id === ref.id); if (!o) return null; const p = o.p || {};
      if (o.type !== 'hotspot') { const all = [...(o.entity ? [{ entity: o.entity }] : []), ...(o.items || []).filter((x) => x.entity)], isL = (x) => /^light\./.test(x.entity), isC = (x) => /^camera\./.test(x.entity), r = this._B.roomAt(o);
        return { name: o.name || tr(this._L.cat.HB.objects.get(o.type)?.name || o.type), sub: r?.name || tr('Yard'), lights: all.filter(isL), items: all.filter((x) => !isL(x) && !isC(x)), camera: all.find(isC)?.entity }; }
      return { name: p.title || o.name || tr('Marker'), sub: tr('Yard'), lights: (p.lights || []).filter((x) => x.entity), items: (p.items || []).filter((x) => x.entity), motion: p.motion, camera: p.camera }; }
    if (ref.kind === 'entity') return { name: ref.name || this._st(ref.id)?.attributes.friendly_name || ref.id, sub: '', lights: /^(light|switch)\./.test(ref.id) && !ref.confirm ? [{ entity: ref.id }] : [], items: /^(light|switch)\./.test(ref.id) && !ref.confirm ? [] : [{ entity: ref.id, confirm: ref.confirm }] };
    return null;
  }
  _renderPanel() {
    const d = this._panelDef(), P = this.$('.panel'); if (!d) return this._closePanel();
    if (this._panelBusy || this.shadowRoot.activeElement?.matches?.('.panel select, .panel input')) return; // do not redraw under the finger
    const extra = (this._byArea[d.area] || []).filter((id) => !d.lights.some((l) => l.entity === id) && !d.items.some((l) => l.entity === id) && id !== d.temp && id !== d.hum && !/^light\./.test(id));
    const rows = [...d.lights.map((l) => ({ ...l, light: true })), ...d.items, ...extra.map((id) => ({ entity: id }))];
    const ids = [d.temp, d.hum, d.motion, d.camera, ...rows.map((x) => x.entity)].filter(Boolean);
    const sig = ids.map((i) => { const s = this._st(i); const A = s?.attributes || {}; return s ? s.state + (A.temperature ?? '') + (A.current_temperature ?? '') + '/' + [A.brightness, A.rgb_color, A.color_temp_kelvin, A.effect].join() : '-'; }).join('|') + JSON.stringify(this._panelRef);
    if (sig === this._panelSig) return; this._panelSig = sig;
    const temp = this._num(d.temp), hum = this._num(d.hum, 0);
    let h = `<div class="ph"><div><h2>${esc(d.name)}</h2><small>${esc(d.sub)}</small></div><button class="x" data-a="close"><ha-icon icon="mdi:close" style="--mdc-icon-size:18px"></ha-icon></button></div><div class="chips">`;
    if (temp) h += `<div class="chip"><ha-icon icon="mdi:thermometer"></ha-icon>${temp}°C</div>`;
    if (hum) h += `<div class="chip"><ha-icon icon="mdi:water-percent"></ha-icon>${hum}%</div>`;
    if (d.motion && this._st(d.motion)) h += `<div class="chip ${this._isOn(d.motion) ? 'act' : ''}"><ha-icon icon="mdi:motion-sensor"></ha-icon>${this._isOn(d.motion) ? tr('Motion') : tr('Clear')}</div>`;
    h += `</div>`;
    if (d.camera && this._st(d.camera)?.attributes.entity_picture) h += `<img class="cam" src="${this._st(d.camera).attributes.entity_picture}&t=${Date.now() >> 14}">`;
    const row = (x) => {
      const s = this._st(x.entity); if (!s) return '';
      const dom = x.entity.split('.')[0], name = x.name || s.attributes.friendly_name, on = this._active(x.entity), na = s.state === 'unavailable', st = this._hass.formatEntityState?.(s) ?? s.state; let ctl = '', sub = '';
      if (['light', 'switch', 'fan', 'media_player', 'input_boolean', 'humidifier', 'siren'].includes(dom)) ctl = x.confirm ? `<button class="btn" data-a="arm-toggle" data-e="${x.entity}" ${na ? 'disabled' : ''}>${on ? tr('Turn off') : tr('Turn on')}</button>` : `<button class="tg ${on ? 'on' : ''}" data-a="toggle" data-e="${x.entity}" ${na ? 'disabled' : ''}></button>`;
      else if (['script', 'scene', 'button', 'input_button', 'vacuum'].includes(dom)) ctl = `<button class="btn" data-a="run" data-e="${x.entity}" ${na ? 'disabled' : ''}>${tr('Run')}</button>`;
      else if (dom === 'lock') ctl = `<button class="btn" data-a="arm-lock" data-e="${x.entity}">${s.state === 'locked' ? tr('Unlock') : tr('Lock')}</button>`;
      else if (dom === 'cover') ctl = `<button class="btn" data-a="arm-cover" data-e="${x.entity}">${s.state === 'open' ? tr('Close') : tr('Open')}</button>`;
      else if (dom === 'climate' || dom === 'water_heater') { const cur = s.attributes.current_temperature, tgt = s.attributes.temperature;
        ctl = `<div class="clim">${tgt != null ? `<button class="btn sq" data-a="t-" data-e="${x.entity}">−</button><span class="val">${tgt}°</span><button class="btn sq" data-a="t+" data-e="${x.entity}">+</button>` : `<span class="val">${esc(st)}</span>`}</div>`;
        sub = `${cur != null ? `${tr('now')} ${cur}° · ` : ''}${st}`; }
      else if (dom === 'binary_sensor') ctl = `<span class="val">${on ? tr('Active') : tr('Clear')}</span>`;
      else { const v = parseFloat(s.state); ctl = `<span class="val">${isNaN(v) ? esc(st) : +v.toFixed(1)} ${esc(s.attributes.unit_of_measurement || '')}</span>`; }
      return `<div class="row ${on ? 'on' : ''}"><ha-icon icon="${esc(x.icon || (x.light ? icoFor('light', on) : s.attributes.icon || icoFor(x.entity, s.state === 'locked' || on)))}"></ha-icon><div class="n">${esc(name)}<small>${na ? tr('unavailable') : esc(sub || x.entity)}</small></div>${ctl}</div>`;
    };
    const L = rows.filter((x) => x.light), O = rows.filter((x) => !x.light);
    if (L.length) h += `<div class="sec">${tr('Lighting')}</div>` + L.map((x) => row(x) + this._lightCtl(x.entity)).join('');
    if (O.length) h += `<div class="sec">${tr('Devices')}</div>` + O.map(row).join('');
    if (!L.length && !O.length) h += `<div class="empty">${tr('No devices assigned. You can add them in the editor.')}</div>`;
    P.innerHTML = h;
    P.onpointerdown = (e) => { if (!e.target.matches('input[type=range]')) return; this._panelBusy = true;
      addEventListener('pointerup', () => setTimeout(() => { this._panelBusy = false; this._panelSig = null; this._renderPanel(); }, 600), { once: true }); };
    P.onchange = (e) => {
      const t = e.target.closest('[data-a]'); if (!t) return; const id = t.dataset.e, a = t.dataset.a, v = t.value, data = { entity_id: id };
      if (a === 'bri') data.brightness_pct = +v; else if (a === 'ct') data.color_temp_kelvin = +v; else if (a === 'rgbp') data.rgb_color = [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16)); else if (a === 'fx') data.effect = v; else return;
      t.blur(); this._hass.callService('light', 'turn_on', data).catch((er) => console.warn(TAG, er));
    };
    P.onclick = (e) => {
      const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a, id = b.dataset.e;
      if (a === 'close') return this._closePanel();
      if (a === 'toggle') return this._toggle(id, b);
      if (a === 'rgb') return this._hass.callService('light', 'turn_on', { entity_id: id, rgb_color: b.dataset.v.split(',').map(Number) }).catch((er) => console.warn(TAG, er));
      if (a === 'run') { const dm = id.split('.')[0]; return this._hass.callService(dm, { script: 'turn_on', scene: 'turn_on', vacuum: 'start' }[dm] || 'press', { entity_id: id }); }
      if (a === 'arm-toggle') return this._armed(b, () => this._toggle(id));
      if (a === 'arm-lock') return this._armed(b, () => this._hass.callService('lock', this._st(id).state === 'locked' ? 'unlock' : 'lock', { entity_id: id }));
      if (a === 'arm-cover') return this._armed(b, () => this._hass.callService('cover', 'toggle', { entity_id: id }));
      if (a === 't-' || a === 't+') { const s = this._st(id), st = s.attributes.target_temp_step || (id.startsWith('water_heater') ? 1 : 0.5);
        this._hass.callService(id.split('.')[0], 'set_temperature', { entity_id: id, temperature: +s.attributes.temperature + (a === 't+' ? st : -st) }); }
    };
  }
  // brightness, colour temperature, colour and effect of a light that is on – only what the device supports
  _lightCtl(id) {
    const s = this._st(id); if (!id?.startsWith('light.') || s?.state !== 'on') return '';
    const A = s.attributes, M = A.supported_color_modes || [], col = M.some((m) => ['hs', 'xy', 'rgb', 'rgbw', 'rgbww'].includes(m)), ct = M.includes('color_temp'), bri = M.some((m) => m !== 'onoff') || A.brightness != null;
    let h = '';
    if (bri) h += `<label><ha-icon icon="mdi:brightness-6"></ha-icon><input type="range" min="1" max="100" value="${Math.max(1, Math.round(((A.brightness ?? 255) / 255) * 100))}" data-a="bri" data-e="${id}" title="${tr('Brightness')}"></label>`;
    if (ct) { const lo = A.min_color_temp_kelvin || 2000, hi = A.max_color_temp_kelvin || 6500;
      h += `<label><ha-icon icon="mdi:thermometer"></ha-icon><input class="ct" type="range" min="${lo}" max="${hi}" step="50" value="${A.color_temp_kelvin || Math.round((lo + hi) / 2)}" data-a="ct" data-e="${id}" title="${tr('Colour temperature')}"></label>`; }
    if (col) { const c = A.rgb_color || [255, 255, 255], hex = '#' + c.map((x) => (+x).toString(16).padStart(2, '0')).join('');
      h += `<div class="sw">${['255,170,90', '255,220,170', '255,255,255', '255,60,60', '255,150,0', '80,220,90', '60,140,255', '170,90,255', '255,80,200'].map((v) => `<button data-a="rgb" data-e="${id}" data-v="${v}" style="background:rgb(${v})" title="rgb(${v})"></button>`).join('')}<input type="color" value="${hex}" data-a="rgbp" data-e="${id}" title="${tr('Colour')}"></div>`; }
    if (A.effect_list?.length) h += `<label><ha-icon icon="mdi:auto-fix"></ha-icon><select data-a="fx" data-e="${id}" title="${tr('Effect')}">${A.effect && A.effect_list.includes(A.effect) ? '' : `<option value="" selected disabled>${tr('Effect')}</option>`}${A.effect_list.map((x) => `<option ${x === A.effect ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>`;
    return h ? `<div class="lc">${h}</div>` : '';
  }
  _armed(btn, fn) {
    if (btn.dataset.armed) { clearTimeout(this._armT); delete btn.dataset.armed; btn.classList.remove('armed'); fn(); return; }
    btn.dataset.armed = 1; btn.dataset.txt = btn.innerHTML; btn.classList.add('armed'); btn.textContent = tr('Press again');
    this._armT = setTimeout(() => { delete btn.dataset.armed; btn.classList.remove('armed'); btn.innerHTML = btn.dataset.txt; }, 3000);
  }
  _toggle(id, btn) { const s = this._st(id); if (!s || s.state === 'unavailable') return; btn?.classList.add('tg-pending');
    this._hass.callService(id.split('.')[0], 'toggle', { entity_id: id }).catch((e) => console.warn(TAG, e)); }
  _toast(msg, ms = 2600) { let t = this.$('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast glass'; this.$('.wrap').appendChild(t); }
    t.textContent = msg; t.style.opacity = 1; clearTimeout(this._toastT); this._toastT = setTimeout(() => (t.style.opacity = 0), ms); }

  /* ================= editor ================= */
  async _openEditor() {
    const { mdl } = this._L;
    let model = clone(this._model);
    try { const dr = JSON.parse(localStorage.getItem('hb-draft') || 'null'); if (dr && dr.base === this._modelSig && dr.model && confirm(tr('An unsaved draft was found. Restore it?'))) model = mdl.normalize(dr.model); } catch { /* */ }
    this._closePanel();
    this._ed = { model, sel: null, tool: 'select', wallType: 'ext', level: null, snap: 0.1, undo: [], redo: [], drawing: null, view: null, dirty: false, lastSnap: JSON.stringify(model) };
    this._model = model;
    const W = this.$('.wrap'); W.classList.add('editing');
    const top = document.createElement('div'); top.className = 'ed-top glass';
    const plan = document.createElement('div'); plan.className = 'ed-plan'; plan.innerHTML = '<svg></svg><div class="ed-stat"></div><div class="ed-help"></div>';
    const side = document.createElement('div'); side.className = 'ed-side glass';
    W.append(top, plan, side);
    this._edEls = { top, plan, side, svg: plan.querySelector('svg'), stat: plan.querySelector('.ed-stat'), help: plan.querySelector('.ed-help') };
    this._ed.file = this._config.model_file || '';
    this._hbWS('models/list').then((l) => { const E = this._ed; if (!E) return; this._hbOK = true; E.files = l.map((x) => x.model_id);
      if (!E.file) { let n = 'house', k = 1; while (E.files.includes(n)) n = `house-${++k}`; E.file = n; } // models go to files by default
      if (!E.sel) this._edSide(); }).catch((e) => { if (e?.code === 'unknown_command') this._hbOK = false; });
    this._edTop(); this._edFit(); this._edBind(); this._edRender(); this._edSide();
    this._edKey = (e) => this._edKeydown(e); window.addEventListener('keydown', this._edKey, true);
    this._focus('yard', true); this._resize();
  }
  _edClose(save) {
    window.removeEventListener('keydown', this._edKey, true);
    const W = this.$('.wrap'); W.classList.remove('editing', 'show3d');
    for (const k of ['top', 'plan', 'side']) this._edEls[k].remove();
    this._edSelBox?.removeFromParent(); this._edSelBox = null;
    const ed = this._ed; this._ed = null;
    if (!save) { this._setModel(this._srcModel(), true); try { localStorage.removeItem('hb-draft'); } catch { /* */ } }
    else { this._model = ed.model; this._rebuild(); }
    this._buildTabs(); this._focus(this._mode || 'yard'); this._resize();
  }
  _edTop() {
    const ed = this._ed, T = this._edEls.top;
    const tools = [['select', 'mdi:cursor-default', tr('Select')], ['building', 'mdi:home-plus-outline', tr('Building')], ['wall', 'mdi:wall', tr('Wall')], ['surface', 'mdi:texture-box', tr('Surface')], ['fence', 'mdi:fence', tr('Fence')], ['room', 'mdi:floor-plan', tr('Room')], ['door', 'mdi:door-open', tr('Door / opening')], ['object', 'mdi:sofa-outline', tr('Object')]];
    T.innerHTML = tools.map(([id, ic, n]) => `<button class="btn ${ed.tool === id ? 'on' : ''}" data-tool="${id}" title="${n}"><ha-icon icon="${ic}"></ha-icon>${n}</button>`).join('')
      + (ed.tool === 'wall' ? `<select data-k="wallType" title="${tr('Wall type')}">${[['ext', tr('Exterior wall (all floors)')], ['extLvl', tr('Exterior wall (this floor)')], ['int', tr('Interior wall (this floor)')], ['intAll', tr('Interior wall (all floors)')]].map(([v, n]) => `<option value="${v}" ${ed.wallType === v ? 'selected' : ''}>${n}</option>`).join('')}</select>` : '')
      + `<span class="sep"></span><select data-k="level" title="${tr('Floor (for rooms and the cut-away)')}"><option value="">${tr('Whole site')}</option>${this._model.levels.map((l) => `<option value="${esc(l.id)}" ${ed.level === l.id ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select>`
      + `<select data-k="snap" title="${tr('Snap to grid')}">${[[0, tr('No grid')], [0.05, '5 cm'], [0.1, '10 cm'], [0.25, '25 cm'], [0.5, '50 cm'], [1, '1 m']].map(([v, n]) => `<option value="${v}" ${ed.snap === v ? 'selected' : ''}>${n}</option>`).join('')}</select>`
      + `<button class="btn sq" data-a="undo" title="${tr('Undo (Ctrl+Z)')}" ${ed.undo.length ? '' : 'disabled'}><ha-icon icon="mdi:undo"></ha-icon></button><button class="btn sq" data-a="redo" title="${tr('Redo (Ctrl+Y)')}" ${ed.redo.length ? '' : 'disabled'}><ha-icon icon="mdi:redo"></ha-icon></button>`
      + `<button class="btn sq" data-a="fit" title="${tr('Show the whole site')}"><ha-icon icon="mdi:fit-to-screen-outline"></ha-icon></button><button class="btn sq" data-a="view3d" title="${tr('Plan / 3D (small screens)')}"><ha-icon icon="mdi:cube-outline"></ha-icon></button>`
      + `<span class="sp"></span><button class="btn" data-a="export" title="${tr('Download the model as JSON')}"><ha-icon icon="mdi:download"></ha-icon>${tr('Export')}</button><button class="btn" data-a="import"><ha-icon icon="mdi:upload"></ha-icon>${tr('Import')}</button>`
      + `<button class="btn" data-a="cancel">${tr('Cancel')}</button><button class="btn pri" data-a="save"><ha-icon icon="mdi:content-save"></ha-icon>${tr('Save')}</button>`;
    T.onclick = (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.tool) return this._edSetTool(b.dataset.tool);
      const a = b.dataset.a;
      if (a === 'undo') this._edUndo(); if (a === 'redo') this._edRedo(); if (a === 'fit') { this._edFit(); this._edRender(); }
      if (a === 'view3d') { this.$('.wrap').classList.toggle('show3d'); this._resize(); }
      if (a === 'export') this._edExport(); if (a === 'import') this._edImport();
      if (a === 'cancel') { if (!this._ed.dirty || confirm(tr('Discard all changes?'))) this._edClose(false); }
      if (a === 'save') this._edSave(b);
    };
    T.onchange = (e) => { const k = e.target.dataset.k;
      if (k === 'snap') ed.snap = +e.target.value;
      if (k === 'wallType') { ed.wallType = e.target.value; this._edSetTool('wall'); }
      if (k === 'level') { ed.level = e.target.value || null; this._focus(ed.level || 'yard'); this._edRender(); this._edSide(); } };
  }
  _edSetTool(t, objType) { const ed = this._ed; ed.tool = t; ed.objType = objType || null; ed.drawing = null;
    if ((t === 'room' || t === 'door' || (t === 'wall' && ed.wallType !== 'ext')) && !ed.level) { ed.level = this._model.levels.find((l) => l.id === 'f1')?.id || this._model.levels[0]?.id || null; this._focus(ed.level || 'yard'); }
    this._edTop(); this._edRender(); if (t === 'object' && !objType) this._edSide('catalog'); }
  _edHelp() {
    const ed = this._ed, d = ed.drawing;
    return { building: tr('Drag a rectangle for the building. Esc – cancel.'),
      wall: ed.wallType === 'extLvl' ? tr('Click the exterior wall corners of this floor – other floors stay as they are. From wall to wall, a part is added or cut out. A new outline inside the existing one replaces the floor\'s shape.') : ed.wallType === 'ext' ? tr('Click the exterior wall corners – the shape is the same on every floor. Start and end on an existing building\'s wall to add a part to it. To finish, click the first point or press Enter. Shift – 45° angles.') : tr('Click the interior wall points. To finish, double-click or press Enter. Shift – 45° angles.'), surface: d ? tr('Click points. To finish, click the first point, double-click or press Enter.') : tr('Click the outline points of the surface.'),
      fence: d ? tr('Click the fence corners. To finish, double-click or press Enter.') : tr('Click where the fence starts.'), room: d ? tr('Click the room corners. To finish, click the first point or press Enter.') : tr('Click the room corners. Floor:') + ' ' + (this._model.levels.find((l) => l.id === ed.level)?.name || ''),
      door: tr('Click a wall to insert a door (on an exterior wall – an outside door). Esc – finish.'),
      object: ed.objType ? `${tr('Click a place for:')} ${tr(this._L.cat.HB.objects.get(ed.objType)?.name)}. ${tr('Esc – finish.')}` : tr('Pick an object on the right.'), select: '' }[ed.tool] || '';
  }

  /* --- model mutation & history --- */
  _edCommit(label, opts = {}) {
    const ed = this._ed; this._L.bld.syncAutoBuildings(ed.model); ed.undo.push(ed.lastSnap); if (ed.undo.length > 100) ed.undo.shift(); ed.redo = [];
    ed.lastSnap = JSON.stringify(ed.model); ed.dirty = true;
    try { localStorage.setItem('hb-draft', JSON.stringify({ base: this._modelSig, model: ed.model })); } catch { /* */ }
    this._edTop(); this._edRender(); if (!opts.keepSide) this._edSide(); this._edRebuild();
  }
  _edRebuild(soon) {
    clearTimeout(this._edRbT);
    const go = () => { this._model = this._ed.model; this._rebuild(); this._edHighlight(); };
    if (soon) this._edRbT = setTimeout(go, Math.max(120, (this._lastBuildMs || 50) * 1.5)); else go();
  }
  _edUndo() { const ed = this._ed; if (!ed.undo.length) return; ed.redo.push(JSON.stringify(ed.model)); ed.model = JSON.parse(ed.undo.pop()); ed.lastSnap = JSON.stringify(ed.model); this._edAfterHist(); }
  _edRedo() { const ed = this._ed; if (!ed.redo.length) return; ed.undo.push(JSON.stringify(ed.model)); ed.model = JSON.parse(ed.redo.pop()); ed.lastSnap = JSON.stringify(ed.model); this._edAfterHist(); }
  _edAfterHist() { const ed = this._ed; if (ed.sel && !this._edGet(ed.sel)) ed.sel = null; ed.dirty = true; this._edTop(); this._edRender(); this._edSide(); this._edRebuild(); }
  _edGet(sel) { if (!sel) return null; const m = this._ed.model;
    return { building: m.buildings, surface: m.surfaces, fence: m.fences, object: m.objects, room: m.rooms, door: m.doors, wall: m.walls }[sel.kind]?.find((x) => x.id === sel.id) || (sel.kind === 'site' ? m.site : null); }
  _edSelect(kind, id) { this._ed.sel = kind ? { kind, id } : null;
    const E = this._ed, b = kind === 'building' && this._edGet(E.sel); if (b?.group && !(E.level && b.levels.includes(E.level))) { E.level = b.levels[0]; this._focus(E.level); this._edTop(); } // aukšto dalis rodoma jos aukšte
    this._edRender(); this._edSide(); this._edHighlight(); }
  _edHighlight() {
    const { THREE } = this._L; this._edSelBox?.removeFromParent(); this._edSelBox = null;
    const s = this._ed?.sel; if (!s) return;
    const obj = s.kind === 'building' ? this._res.buildings[s.id] : s.kind === 'object' ? this._res.objects[s.id]?.group : null;
    if (obj) { this._edSelBox = new THREE.BoxHelper(obj, 0xffa040); this._scene.add(this._edSelBox); }
  }
  _uid(p) { return this._L.cat.uid(p); }

  /* --- plan view --- */
  _edFit() {
    const el = this._edEls.plan, b = this._bounds, W = el.clientWidth || 600, H = el.clientHeight || 500, pad = 2;
    const sw = b.x2 - b.x1 + pad * 2, sh = b.z2 - b.z1 + pad * 2, sc = Math.min(W / sw, H / sh);
    this._ed.view = { cx: (b.x1 + b.x2) / 2, cz: (b.z1 + b.z2) / 2, sc };
  }
  _edVB() { const el = this._edEls.plan, v = this._ed.view, W = el.clientWidth || 600, H = el.clientHeight || 500;
    return { x: v.cx - W / 2 / v.sc, z: v.cz - H / 2 / v.sc, w: W / v.sc, h: H / v.sc, W, H }; }
  _edPt(e) { const vb = this._edVB(), r = this._edEls.svg.getBoundingClientRect(); return [vb.x + (e.clientX - r.left) / this._ed.view.sc, vb.z + (e.clientY - r.top) / this._ed.view.sc]; }
  _edSnapPt(p, exclude, o = {}) {
    const ed = this._ed, tol = 10 / ed.view.sc;
    let best = null, bd = tol;
    for (const q of this._edSnapCands(exclude, o.edges)) { if (o.skip?.(q)) continue; const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < bd) { bd = d; best = q; } }
    if (best) return [r2(best[0]), r2(best[1])];
    const s = ed.snap, g = s ? [Math.round(p[0] / s) * s, Math.round(p[1] / s) * s] : p;
    if (o.edges) { // prie sienos linijos (kad vidinė siena tiksliai susijungtų)
      let e = null; for (const [a, c] of this._edWallEdges()) { const h = this._L.bld.segDist(p, a, c); if (h.d < tol * 0.8 && (!e || h.d < e.d)) e = { d: h.d, q: this._L.bld.segDist(g, a, c).q }; }
      if (e) return e.q.map((v) => Math.round(v * 1000) / 1000); }
    return [r2(g[0]), r2(g[1])];
  }
  // brėžiant: Shift laiko 45° kampus nuo paskutinio taško
  _edDrawPt(p, e) {
    const d = this._ed.drawing, walls = ['wall', 'room'].includes(this._ed.tool), a = d?.pts?.[d.pts.length - 1];
    if (e?.shiftKey && a) { const s = this._ed.snap || 0.01, L = Math.hypot(p[0] - a[0], p[1] - a[1]), k = Math.round(Math.atan2(p[1] - a[1], p[0] - a[0]) / (Math.PI / 4)) * (Math.PI / 4), l = Math.round(L / s) * s; return [r2(a[0] + Math.cos(k) * l), r2(a[1] + Math.sin(k) * l)]; }
    return this._edSnapPt(p, null, { edges: walls });
  }
  _edWallEdges() {
    const { model: m, level } = this._ed, { bld } = this._L, out = [], ring = (P, closed) => { for (let i = 0; i < P.length - (closed ? 0 : 1); i++) out.push([P[i], P[(i + 1) % P.length]]); };
    for (const b of m.buildings) ring(bld.outlineWorld(b), true);
    for (const r of m.rooms) if (r.level === level) ring(r.pts, true);
    for (const w of m.walls) if (!w.level || w.level === level) ring(w.pts, false);
    return out;
  }
  _edSnapCands(exclude, walls) {
    const { model: m, level } = this._ed, out = [], { bld } = this._L;
    for (const b of m.buildings) out.push(...bld.outlineWorld(b));
    for (const arr of [...(walls ? [] : [m.surfaces, m.fences]), m.rooms, m.walls.filter((w) => !w.level || w.level === level), [m.site]]) for (const s of arr) if (s !== exclude) for (const p of s.pts || []) out.push(p);
    return out;
  }
  _edRender() {
    const ed = this._ed, m = ed.model, svg = this._edEls.svg, vb = this._edVB(), sc = ed.view.sc, HB = this._L.cat.HB, { bld } = this._L;
    const px = (n) => n / sc, sel = ed.sel, fs = px(11);
    const matCol = (id) => (id?.[0] === '#' ? id : (m.materials.find((x) => x.id === id)?.plan || HB.materials.get(id)?.plan || '#777'));
    const P = (pts) => pts.map((p) => p.join(',')).join(' ');
    let s = `<defs><pattern id="g1" width="1" height="1" patternUnits="userSpaceOnUse"><path d="M1 0H0V1" fill="none" stroke="#1a2540" stroke-width="${px(1)}"/></pattern>
      <pattern id="g5" width="5" height="5" patternUnits="userSpaceOnUse"><rect width="5" height="5" fill="url(#g1)"/><path d="M5 0H0V5" fill="none" stroke="#24345a" stroke-width="${px(1)}"/></pattern></defs>`;
    s += `<rect x="${vb.x}" y="${vb.z}" width="${vb.w}" height="${vb.h}" fill="url(#g5)" data-bg="1"/>`;
    const isSel = (k, id) => sel && sel.kind === k && sel.id === id;
    s += `<polygon points="${P(m.site.pts)}" fill="${matCol(m.site.ground)}" fill-opacity=".35" stroke="${isSel('site', 'site') ? '#ffa040' : '#7f9a6a'}" stroke-width="${px(isSel('site', 'site') ? 2.5 : 1.5)}" data-k="site" data-id="site"/>`;
    m.surfaces.forEach((x) => { s += `<polygon points="${P(x.pts)}" fill="${matCol(x.mat)}" fill-opacity="${x.h > 0 ? 0.95 : 0.8}" stroke="${isSel('surface', x.id) ? '#ffa040' : 'rgba(255,255,255,.25)'}" stroke-width="${px(isSel('surface', x.id) ? 2.5 : 1)}" data-k="surface" data-id="${x.id}"/>`; });
    let hs = ''; // pažymėto pastato taškai – virš visų kitų elementų
    const low = (b) => b.base || (b.h > 0.05 ? 0 : -1);
    for (const b of [...m.buildings].sort((p, q) => low(p) - low(q))) {
      if (ed.level && !bld.onLevel(b, ed.level)) { s += `<polygon points="${P(bld.outlineWorld(b))}" fill="none" stroke="#9fb0cf" stroke-opacity=".7" stroke-width="${px(1.2)}" stroke-dasharray="${px(3)} ${px(4)}" pointer-events="none"/>`; continue; } // kitas aukštas
      const corners = b.pts ? bld.outlineWorld(b) : [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, c]) => bld.toWorld(b, a * b.w / 2, c * b.d / 2)), on = isSel('building', b.id);
      s += `<polygon points="${P(corners)}" fill="${matCol(b.roof?.mat)}" fill-opacity=".92" stroke="${on ? '#ffa040' : '#cfd9ee'}" stroke-width="${px(on ? 2.5 : 1.4)}" data-k="building" data-id="${b.id}"/>`;
      const R = b.pts ? {} : b.roof || {};
      const ridge = R.type === 'gable' ? (R.dir === 'z' ? [[0, -b.d / 2], [0, b.d / 2]] : [[-b.w / 2, 0], [b.w / 2, 0]]) : R.type === 'hip' ? (b.w >= b.d ? [[-(b.w - b.d) / 2, 0], [(b.w - b.d) / 2, 0]] : [[0, -(b.d - b.w) / 2], [0, (b.d - b.w) / 2]]) : null;
      if (ridge) { const [a, c] = ridge.map(([x, z]) => bld.toWorld(b, x, z)); s += `<line x1="${a[0]}" y1="${a[1]}" x2="${c[0]}" y2="${c[1]}" stroke="#e6eefc" stroke-opacity=".55" stroke-width="${px(1.2)}" stroke-dasharray="${px(5)} ${px(4)}" pointer-events="none"/>`; }
      if (R.type === 'hip') { const rr = ridge.map(([x, z]) => [x, z]); for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const cc = bld.toWorld(b, sx * b.w / 2, sz * b.d / 2), near = rr.reduce((a, q) => (Math.hypot(q[0] - sx * b.w / 2, q[1] - sz * b.d / 2) < Math.hypot(a[0] - sx * b.w / 2, a[1] - sz * b.d / 2) ? q : a)), nw = bld.toWorld(b, ...near);
        s += `<line x1="${cc[0]}" y1="${cc[1]}" x2="${nw[0]}" y2="${nw[1]}" stroke="#e6eefc" stroke-opacity=".35" stroke-width="${px(1)}" pointer-events="none"/>`; } }
      for (const o of b.openings || []) {
        const si = bld.sideInfo(b, o.side), w = o.w ?? 1, a = [si.c[0] + si.u[0] * (o.at - w / 2), si.c[1] + si.u[1] * (o.at - w / 2)], c = [si.c[0] + si.u[0] * (o.at + w / 2), si.c[1] + si.u[1] * (o.at + w / 2)];
        const A = bld.toWorld(b, ...a), C = bld.toWorld(b, ...c), col = { door: '#ff9d5c', garage: '#6fa8ff', patio: '#8ff5ff' }[o.type] || '#bfe8ff';
        s += `<line x1="${A[0]}" y1="${A[1]}" x2="${C[0]}" y2="${C[1]}" stroke="${col}" stroke-width="${px(on ? 6 : 4)}" stroke-linecap="butt" ${on ? `data-h="op" data-id="${o.id}" style="cursor:ew-resize"` : 'pointer-events="none"'}/>`;
      }
      if (on) {
        const cen = [b.x, b.z]; hs += `<text x="${cen[0]}" y="${cen[1]}" font-size="${fs * 1.1}" fill="#fff" text-anchor="middle" dominant-baseline="middle" pointer-events="none" style="paint-order:stroke" stroke="#0c1322" stroke-width="${px(3)}">${r2(b.w)} × ${r2(b.d)} m</text>`;
        if (b.pts) corners.forEach((p, i) => { const q = corners[(i + 1) % corners.length], mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2, n = bld.sideInfo(b, 'e' + i).n, o = bld.toWorld({ x: 0, z: 0, rot: b.rot }, ...n);
          hs += `<text x="${mx + o[0] * px(18)}" y="${mz + o[1] * px(18)}" font-size="${fs * 0.95}" fill="#ffe0b8" text-anchor="middle" dominant-baseline="middle" pointer-events="none" style="paint-order:stroke" stroke="#0c1322" stroke-width="${px(3)}">${i + 1}: ${r2(Math.hypot(q[0] - p[0], q[1] - p[1]))} m</text>`;
          hs += `<circle cx="${mx}" cy="${mz}" r="${px(5)}" fill="#0c1322" stroke="#ffa040" stroke-width="${px(1.5)}" data-h="bwall" data-i="${i}" style="cursor:move"/>${this._edHandle(p, 'bv', i, px(6))}`; });
        else if (!b.auto) corners.forEach((p, i) => { hs += this._edHandle(p, 'corner', i, px(6)); });
        const rp = bld.toWorld(b, 0, -b.d / 2 - px(26)); const tp = bld.toWorld(b, 0, -b.d / 2);
        hs += `<line x1="${tp[0]}" y1="${tp[1]}" x2="${rp[0]}" y2="${rp[1]}" stroke="#ffa040" stroke-width="${px(1)}"/><circle cx="${rp[0]}" cy="${rp[1]}" r="${px(6)}" fill="#ffa040" data-h="rot" style="cursor:grab"/>`;
      } else s += `<text x="${b.x}" y="${b.z}" font-size="${fs}" fill="#0c1322" fill-opacity=".8" text-anchor="middle" dominant-baseline="middle" pointer-events="none">${esc(b.name || '')}</text>`;
    }
    for (const f of m.fences) {
      const on = isSel('fence', f.id), col = matCol(HB.fences.get(f.type)?.d.mat || f.mat);
      s += `<polyline points="${P(f.pts)}" fill="none" stroke="transparent" stroke-width="${px(12)}" data-k="fence" data-id="${f.id}"/>`;
      s += `<polyline points="${P(f.pts)}" fill="none" stroke="${on ? '#ffa040' : col === '#3c434b' ? '#9aa7bb' : col}" stroke-width="${px(on ? 4 : 3)}" pointer-events="none"/>`;
      for (const g of f.gates || []) { const seg = this._edAlong(f.pts, g.at - g.w / 2, g.at + g.w / 2); if (seg) s += `<polyline points="${P(seg)}" fill="none" stroke="#ffc16e" stroke-width="${px(5)}" ${on ? `data-h="gate" data-id="${g.id}" style="cursor:ew-resize"` : 'pointer-events="none"'}/>`; }
    }
    if (ed.level) for (const r of m.rooms.filter((x) => x.level === ed.level)) {
      const on = isSel('room', r.id), c = centroid(r.pts);
      s += `<polygon points="${P(r.pts)}" fill="#ffd27a" fill-opacity="${on ? 0.25 : 0.1}" stroke="${on ? '#ffa040' : '#ffd27a'}" stroke-width="${px(on ? 2.5 : 1.3)}" stroke-dasharray="${px(6)} ${px(3)}" data-k="room" data-id="${r.id}"/>`;
      s += `<text x="${c[0]}" y="${c[1]}" font-size="${fs}" fill="#ffe2a8" text-anchor="middle" dominant-baseline="middle" pointer-events="none" style="paint-order:stroke" stroke="#0c1322" stroke-width="${px(3)}">${esc(r.name)} · ${r2(polyArea(r.pts))} m²</text>`;
    }
    for (const w of m.walls) { if (w.level && w.level !== ed.level) continue; const on = isSel('wall', w.id);
      s += `<polyline points="${P(w.pts)}" fill="none" stroke="transparent" stroke-width="${px(12)}" data-k="wall" data-id="${w.id}"/><polyline points="${P(w.pts)}" fill="none" stroke="${on ? '#ffa040' : w.level ? '#f2efe6' : '#b9f0c8'}" stroke-width="${Math.max(w.t || 0.12, px(3))}" stroke-linejoin="miter" pointer-events="none"/>`; }
    // objects above rooms and walls: a click on furniture selects the furniture; smaller ones on top of bigger ones (a lamp above the table)
    const pArea = (o) => { const d = HB.objects.get(o.type)?.plan || {}; return d.w ? d.w * d.d : Math.PI * (d.r || 0.3) ** 2; };
    for (const o of [...m.objects].sort((a, c) => pArea(c) - pArea(a))) {
      const def = HB.objects.get(o.type) || { plan: { r: 0.3 } }, on = isSel('object', o.id), p = { ...Object.fromEntries((def.params || []).filter((x) => x.d !== undefined).map((x) => [x.k, x.d])), ...(o.p || {}) };
      const fp = def.footprint?.(p) || (def.plan?.w ? [p.w ?? p.len ?? def.plan.w, p.d ?? def.plan.d] : null);
      const stroke = on ? '#ffa040' : o.entity ? '#ffd27a' : 'rgba(230,238,252,.75)', fill = def.light ? '#ffe2a8' : def.cat === 'plant' ? '#4f8a45' : def.marker ? '#4fa8ff' : '#c8cfdb';
      if (fp) { const [w, d] = fp, pts = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([x, z]) => bld.toWorld(o, x, z));
        s += `<polygon points="${P(pts)}" fill="${fill}" fill-opacity=".45" stroke="${stroke}" stroke-width="${px(on ? 2.5 : 1.2)}" data-k="object" data-id="${o.id}"/>`; }
      else { const r = Math.max(p.crown ?? p.r ?? def.plan?.r ?? 0.3, px(5)); s += `<circle cx="${o.x}" cy="${o.z}" r="${r}" fill="${fill}" fill-opacity="${def.cat === 'plant' ? 0.35 : 0.6}" stroke="${stroke}" stroke-width="${px(on ? 2.5 : 1.2)}" data-k="object" data-id="${o.id}" ${def.marker ? `stroke-dasharray="${px(3)} ${px(2)}"` : ''}/>`; }
      if (on) { const hp = bld.toWorld(o, 0, -Math.max(0.6, (fp?.[1] ?? 0.6) / 2 + px(18))); s += `<circle cx="${hp[0]}" cy="${hp[1]}" r="${px(5)}" fill="#ffa040" data-h="orot" style="cursor:grab"/>`; }
    }
    if (ed.level) for (const d of m.doors.filter((x) => x.level === ed.level)) {
      const sn = this._edNearestEdge([d.x, d.z], ed.level), a = sn ? sn.ang : 0, w = d.w || 0.9, ca = Math.cos(a) * w / 2, sa = Math.sin(a) * w / 2, on = isSel('door', d.id);
      s += `<line x1="${d.x - ca}" y1="${d.z - sa}" x2="${d.x + ca}" y2="${d.z + sa}" stroke="${on ? '#ffa040' : d.type === 'opening' ? '#8ff5ff' : '#ff9d5c'}" stroke-width="${px(on ? 9 : 7)}" data-k="door" data-id="${d.id}" style="cursor:ew-resize"/>`;
    }
    s += hs;
    // vertex handles + lengths for selected polygon
    const sp = sel && ['surface', 'fence', 'room', 'wall', 'site'].includes(sel.kind) ? this._edGet(sel)?.pts : null;
    if (sp) {
      const closed = !['fence', 'wall'].includes(sel.kind), n = sp.length;
      for (let i = 0; i < (closed ? n : n - 1); i++) { const a = sp[i], b = sp[(i + 1) % n], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        s += `<text x="${mx}" y="${mz - px(8)}" font-size="${fs * 0.95}" fill="#ffe0b8" text-anchor="middle" pointer-events="none" style="paint-order:stroke" stroke="#0c1322" stroke-width="${px(3)}">${r2(L)} m</text>`;
        s += `<circle cx="${mx}" cy="${mz}" r="${px(4)}" fill="#0c1322" stroke="#ffa040" stroke-width="${px(1.2)}" data-h="mid" data-i="${i}" style="cursor:copy"/>`; }
      sp.forEach((p, i) => { s += this._edHandle(p, 'v', i, px(6)); });
    }
    // drawing preview
    const d = ed.drawing;
    if (d?.pts?.length) {
      const pts = [...d.pts, d.cur].filter(Boolean);
      s += `<polyline points="${P(pts)}" fill="${d.kind === 'fence' || (d.kind === 'wall' && !ed.wallType.startsWith('ext')) ? 'none' : 'rgba(255,160,64,.15)'}" stroke="#ffa040" stroke-width="${px(2)}" stroke-dasharray="${px(5)} ${px(3)}" pointer-events="none"/>`;
      d.pts.forEach((p) => { s += `<circle cx="${p[0]}" cy="${p[1]}" r="${px(4)}" fill="#ffa040" pointer-events="none"/>`; });
      if (d.cur) { const a = d.pts[d.pts.length - 1]; s += `<text x="${d.cur[0] + px(10)}" y="${d.cur[1] - px(10)}" font-size="${fs}" fill="#fff" pointer-events="none" style="paint-order:stroke" stroke="#0c1322" stroke-width="${px(3)}">${r2(Math.hypot(d.cur[0] - a[0], d.cur[1] - a[1]))} m</text>`; }
    }
    if (d?.rect) { const [a, c] = d.rect; s += `<rect x="${Math.min(a[0], c[0])}" y="${Math.min(a[1], c[1])}" width="${Math.abs(c[0] - a[0])}" height="${Math.abs(c[1] - a[1])}" fill="rgba(255,160,64,.2)" stroke="#ffa040" stroke-width="${px(2)}" pointer-events="none"/>
      <text x="${(a[0] + c[0]) / 2}" y="${(a[1] + c[1]) / 2}" font-size="${fs * 1.1}" fill="#fff" text-anchor="middle" pointer-events="none">${r2(Math.abs(c[0] - a[0]))} × ${r2(Math.abs(c[1] - a[1]))} m</text>`; }
    // north arrow
    const [nx, nz] = m.north, na = Math.atan2(nz, nx) * 180 / Math.PI + 90, ax = vb.x + vb.w - px(34), az = vb.z + vb.h - px(40);
    s += `<g transform="translate(${ax} ${az}) rotate(${na}) scale(${px(1)})" pointer-events="none"><circle r="16" fill="rgba(7,11,21,.7)"/><path d="M0 -12 L6 8 L0 4 L-6 8Z" fill="#ff8a3d"/><text y="-17" font-size="11" fill="#fff" text-anchor="middle" transform="rotate(${-na} 0 -21)">${tr('N')}</text></g>`;
    svg.setAttribute('viewBox', `${vb.x} ${vb.z} ${vb.w} ${vb.h}`);
    svg.className.baseVal = ed.tool !== 'select' ? 'draw' : '';
    svg.innerHTML = s;
    this._edEls.help.textContent = this._edHelp();
  }
  _edHandle(p, h, i, r) { return `<rect x="${p[0] - r}" y="${p[1] - r}" width="${2 * r}" height="${2 * r}" fill="#0c1322" stroke="#ffa040" stroke-width="${r / 3}" data-h="${h}" data-i="${i}" style="cursor:move"/>`; }
  _edAlong(pts, a, b) { // sub-polyline between distances a..b
    const out = []; let cum = 0;
    for (let i = 0; i < pts.length - 1; i++) { const [x1, z1] = pts[i], [x2, z2] = pts[i + 1], L = Math.hypot(x2 - x1, z2 - z1); const s1 = Math.max(a, cum), s2 = Math.min(b, cum + L);
      if (s2 > s1) { const t1 = (s1 - cum) / L, t2 = (s2 - cum) / L; if (!out.length) out.push([x1 + (x2 - x1) * t1, z1 + (z2 - z1) * t1]); out.push([x1 + (x2 - x1) * t2, z1 + (z2 - z1) * t2]); } cum += L; }
    return out.length > 1 ? out : null;
  }
  _edProjAlong(pts, p) { let best = null, cum = 0; for (let i = 0; i < pts.length - 1; i++) { const [x1, z1] = pts[i], [x2, z2] = pts[i + 1], dx = x2 - x1, dz = z2 - z1, L = Math.hypot(dx, dz) || 1;
    const t = Math.max(0, Math.min(1, ((p[0] - x1) * dx + (p[1] - z1) * dz) / (L * L))), d = Math.hypot(x1 + dx * t - p[0], z1 + dz * t - p[1]); if (!best || d < best.d) best = { d, s: cum + t * L }; cum += L; } return best?.s ?? 0; }

  _edBind() {
    const svg = this._edEls.svg, ed = () => this._ed;
    svg.addEventListener('wheel', (e) => { e.preventDefault(); const v = ed().view, p = this._edPt(e), k = Math.exp(-e.deltaY * 0.0015); v.sc = Math.max(3, Math.min(400, v.sc * k)); const p2 = this._edPt(e); v.cx += p[0] - p2[0]; v.cz += p[1] - p2[1]; this._edRender(); }, { passive: false });
    new ResizeObserver(() => this._ed && this._edRender()).observe(this._edEls.plan);
    let drag = null;
    svg.addEventListener('pointerdown', (e) => {
      const E = ed(); if (e.button === 1 || e.button === 2) { drag = { pan: true, x: e.clientX, y: e.clientY }; svg.setPointerCapture(e.pointerId); return; }
      const p = this._edPt(e), t = e.target, h = t.dataset?.h, k = t.dataset?.k;
      if (E.tool !== 'select') { this._edToolDown(p, e); if (E.drawing?.rect) { drag = { rect: true }; svg.setPointerCapture(e.pointerId); } return; }
      if (h) { drag = { h, i: +t.dataset.i, id: t.dataset.id, start: p, base: clone(this._edGet(E.sel)) }; svg.setPointerCapture(e.pointerId);
        if (h === 'bwall' && e.altKey) { this._edAddCorner(p, drag.i); drag = null; return; }
        if (h === 'mid' && E.sel.kind === 'room' && !e.altKey) { drag.h = 'wall'; return; }
        if (h === 'mid') { const pts = this._edGet(E.sel).pts; pts.splice(drag.i + 1, 0, this._edSnapPt(p, null, { edges: E.sel.kind === 'wall' })); drag.h = 'v'; drag.i += 1; drag.base = clone(this._edGet(E.sel)); this._edRender(); } return; }
      if (k) { if (k === 'room' && E.sel?.kind === 'room' && E.sel.id === t.dataset.id) { /* keep */ }
        if (!(E.sel && E.sel.kind === k && E.sel.id === t.dataset.id)) this._edSelect(k, t.dataset.id);
        if (k !== 'site') { drag = { move: true, start: p, base: clone(this._edGet(E.sel)) }; svg.setPointerCapture(e.pointerId); } return; }
      if (E.sel) this._edSelect(null);
      drag = { pan: true, x: e.clientX, y: e.clientY }; svg.setPointerCapture(e.pointerId); svg.classList.add('pan');
    });
    svg.addEventListener('pointermove', (e) => {
      const E = ed(); if (!E) return; const p = this._edPt(e);
      this._edEls.stat.textContent = `x ${r2(p[0])}  z ${r2(p[1])} m`;
      if (!drag) { if (E.drawing && !E.drawing.rect) { E.drawing.cur = this._edDrawPt(p, e); this._edRender(); } return; }
      if (drag.pan) { const v = E.view; v.cx -= (e.clientX - drag.x) / v.sc; v.cz -= (e.clientY - drag.y) / v.sc; drag.x = e.clientX; drag.y = e.clientY; this._edRender(); return; }
      if (drag.rect) { E.drawing.rect[1] = this._edSnapPt(p); this._edRender(); return; }
      this._edDrag(drag, p, e); this._L.bld.syncAutoBuildings(E.model); drag.moved = true; this._edRender(); this._edRebuild(true);
    });
    const up = () => { const E = ed(); if (!E || !drag) return; svg.classList.remove('pan');
      if (drag.rect) this._edToolUp(); else if (drag.moved) this._edCommit('drag', { keepSide: false }); drag = null; };
    svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
    svg.addEventListener('dblclick', (e) => { const E = ed(); if (performance.now() - (E.finT || 0) < 600) return; if (E.drawing?.pts) { e.preventDefault(); this._edFinishDraw(); return; }
      // dukart ant krašto taško – naujas kampas, ant kampo – kampas pašalinamas
      const t = svg.getRootNode().elementFromPoint?.(e.clientX, e.clientY), h = t?.dataset?.h, i = +t?.dataset?.i, el = this._edGet(E.sel); if (!h || !el) return;
      if (h === 'bwall') return this._edAddCorner(this._edPt(e), i);
      if (h === 'bv') return this._edDelCorner(i);
      if (h === 'mid' && E.sel.kind === 'room') { el.pts.splice(i + 1, 0, this._edSnapPt(this._edPt(e), null, { edges: true })); return this._edCommit('v'); }
      if (h === 'v' && el.pts.length > (['fence', 'wall'].includes(E.sel.kind) ? 2 : 3)) { el.pts.splice(i, 1); this._edCommit('v'); } });
    svg.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  _edDrag(drag, p, e) {
    const E = this._ed, el = this._edGet(E.sel), b0 = drag.base, { bld } = this._L;
    const sn = (v) => (E.snap ? Math.round(v / E.snap) * E.snap : v);
    const isB = E.sel.kind === 'building', parts = isB ? bld.partsOf(E.model, el) : [], rb = isB ? (drag.rb ||= [...new Map(parts.flatMap((b) => [...this._edInside(b), ...(b === el ? [] : [{ o: b, q: [b.x, b.z], rot: b.rot || 0 }])]).map((x) => [x.o, x])).values()]) : null;
    const moveRooms = (fn) => { if (!rb) return; for (const { o, q } of rb) { if (Array.isArray(q[0])) o.pts = q.map((x) => fn(x).map(R3)); else [o.x, o.z] = fn(q).map(R3); } };
    const R3 = bld.R3;
    if (drag.move) {
      const dx = sn(p[0] - drag.start[0]), dz = sn(p[1] - drag.start[1]);
      if (E.sel.kind === 'door') { const sn = this._edNearestEdge([b0.x + (p[0] - drag.start[0]), b0.z + (p[1] - drag.start[1])], el.level); if (sn && !sn.ext && sn.d < 2) { el.x = sn.p[0]; el.z = sn.p[1]; } return; }
      if ('x' in b0) { el.x = r2(b0.x + dx); el.z = r2(b0.z + dz); moveRooms(([x, z]) => [x + dx, z + dz]); }
      else if (b0.pts) el.pts = b0.pts.map(([x, z]) => [r2(x + dx), r2(z + dz)]);
      return;
    }
    if (drag.h === 'bv' || drag.h === 'bwall') return this._edOutlineDrag(drag, el, drag.h === 'bv' ? 'v' : 'wall', drag.i, p, sn);
    if (E.sel.kind === 'room' && (drag.h === 'v' || drag.h === 'wall')) { // lauko siena laisvo kontūro pastate: tempiamas visas kontūras
      if (drag.ext === undefined) { const b = E.model.buildings.find((x) => x.id === el.building && x.pts), W = b && bld.outlineWorld(b), a = b0.pts[drag.i], c = b0.pts[(drag.i + 1) % b0.pts.length];
        const k = !b ? -1 : drag.h === 'v' ? W.findIndex((q) => Math.hypot(q[0] - a[0], q[1] - a[1]) < 0.05) : W.findIndex((q, i) => [a, c].every((z) => bld.segDist(z, q, W[(i + 1) % W.length]).d < 0.05)); drag.ext = k < 0 ? null : { b, k }; }
      if (drag.ext) return this._edOutlineDrag(drag, drag.ext.b, drag.h, drag.ext.k, p, sn); }
    if (drag.h === 'v') {
      const P0 = b0.pts[drag.i], np = this._edSnapPt(p, el, { edges: E.sel.kind === 'wall' });
      if (E.sel.kind !== 'room') { el.pts[drag.i] = np; return; }
      drag.links ||= this._edRoomLinks(el, [P0], (q) => Math.hypot(q[0] - P0[0], q[1] - P0[1]) < 0.02);
      for (const { r, i } of drag.links) r.pts[i] = [...np];
      el.pts[drag.i] = np; return;
    }
    if (drag.h === 'wall') {
      const a = b0.pts[drag.i], c = b0.pts[(drag.i + 1) % b0.pts.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, n = [-(c[1] - a[1]) / L, (c[0] - a[0]) / L];
      const on = (q) => { const t = ((q[0] - a[0]) * (c[0] - a[0]) + (q[1] - a[1]) * (c[1] - a[1])) / (L * L), dd = Math.abs((q[0] - a[0]) * n[0] + (q[1] - a[1]) * n[1]); return dd < 0.02 && t > -0.01 && t < 1.01; };
      if (!drag.links) { drag.links = this._edRoomLinks(el, [a, c], on, (q) => Math.abs((q[0] - a[0]) * n[0] + (q[1] - a[1]) * n[1]) < 0.02); drag.lb = drag.links.map(({ r, i }) => [...r.pts[i]]); }
      const dl = sn((p[0] - drag.start[0]) * n[0] + (p[1] - drag.start[1]) * n[1]);
      drag.links.forEach(({ r, i }, k) => { r.pts[i] = [r2(drag.lb[k][0] + n[0] * dl), r2(drag.lb[k][1] + n[1] * dl)]; });
      el.pts[drag.i] = [r2(a[0] + n[0] * dl), r2(a[1] + n[1] * dl)]; el.pts[(drag.i + 1) % el.pts.length] = [r2(c[0] + n[0] * dl), r2(c[1] + n[1] * dl)];
      this._edEls.stat.textContent = `${tr('Wall moved')} ${dl >= 0 ? '+' : ''}${r2(dl)} m`;
      return;
    }
    if (drag.h === 'corner') {
      if (b0.auto) return;
      const [sx, sz] = [[-1, -1], [1, -1], [1, 1], [-1, 1]][drag.i], q = [-sx * b0.w / 2, -sz * b0.d / 2];
      const sp = this._edSnapPt(p, null), lp = bld.toLocal(b0, ...sp), w = Math.max(0.5, Math.abs(lp[0] - q[0])), d = Math.max(0.5, Math.abs(lp[1] - q[1]));
      const nc = [q[0] + sx * w / 2, q[1] + sz * d / 2], wc = bld.toWorld(b0, ...nc); el.w = r2(w); el.d = r2(d); el.x = r2(wc[0]); el.z = r2(wc[1]); return;
    }
    if (drag.h === 'rot' || drag.h === 'orot') { let a = Math.atan2(p[1] - b0.z, p[0] - b0.x) * 180 / Math.PI + 90; if (!e.shiftKey) a = Math.round(a / 5) * 5; el.rot = ((Math.round(a) % 360) + 360) % 360;
      const da = (el.rot - (b0.rot || 0)) * DEG, ca = Math.cos(da), sa = Math.sin(da); for (const x of rb || []) if (x.rot !== undefined) x.o.rot = (((x.rot + el.rot - (b0.rot || 0)) % 360) + 360) % 360;
      moveRooms(([x, z]) => [b0.x + (x - b0.x) * ca - (z - b0.z) * sa, b0.z + (x - b0.x) * sa + (z - b0.z) * ca]); return; }
    if (drag.h === 'op') { const o = el.openings.find((x) => x.id === drag.id); if (!o) return; const si = bld.sideInfo(el, o.side), lp = bld.toLocal(el, ...p);
      const u = (lp[0] - si.c[0]) * si.u[0] + (lp[1] - si.c[1]) * si.u[1], lim = si.len / 2 - (o.w ?? 1) / 2 - 0.05; o.at = r2(Math.max(-lim, Math.min(lim, sn(u)))); return; }
    if (drag.h === 'gate') { const g = el.gates.find((x) => x.id === drag.id); if (g) g.at = r2(sn(this._edProjAlong(el.pts, p))); }
  }
  // kas yra pastate ir juda kartu su juo: kambariai, nubrėžtos sienos, vidinės durys
  _edInside(b) {
    const m = this._ed.model, { bld } = this._L, on = (o) => !o.level || bld.onLevel(b, o.level), inn = (q) => bld.insideB(b, ...bld.toLocal(b, ...q), 0.05), rooms = m.rooms.filter((r) => r.building === b.id);
    return [...rooms.map((o) => ({ o, q: clone(o.pts) })), ...m.walls.filter((w) => on(w) && inn([(w.pts[0][0] + w.pts[1][0]) / 2, (w.pts[0][1] + w.pts[1][1]) / 2])).map((o) => ({ o, q: clone(o.pts) })),
      ...m.doors.filter((d) => on(d) && inn([d.x, d.z])).map((o) => ({ o, q: [o.x, o.z] }))];
  }
  // kontūro kampo ('v') arba sienos ('wall') tempimas. Visų aukštų kambariai ir vidinės sienos, prijungti prie kontūro, juda kartu.
  _edOutlineDrag(drag, b, mode, i, p, sn) {
    const { bld } = this._L, D = (drag.od ||= { W: bld.outlineWorld(b), b0: clone(b), inn: this._edInside(b) }), W = D.W, n = W.length, j = (i + 1) % n, W2 = W.map((q) => [...q]);
    let mv = null;
    if (mode === 'v') { const cur = bld.outlineWorld(b)[i]; W2[i] = this._edSnapPt(p, null, { skip: (q) => Math.hypot(q[0] - cur[0], q[1] - cur[1]) < 0.02 }); }
    else { const a = W[i], c = W[j], L = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, nn = [-(c[1] - a[1]) / L, (c[0] - a[0]) / L], dl = sn((p[0] - drag.start[0]) * nn[0] + (p[1] - drag.start[1]) * nn[1]);
      mv = [nn[0] * dl, nn[1] * dl]; for (const k of [i, j]) W2[k] = [W[k][0] + mv[0], W[k][1] + mv[1]]; this._edEls.stat.textContent = `${tr('Wall moved')} ${dl >= 0 ? '+' : ''}${r2(dl)} m`; }
    if (!bld.isSimple(W2) || bld.orient(W2)[0] !== W2[0]) return;
    for (const k of Object.keys(b)) delete b[k]; Object.assign(b, clone(D.b0)); bld.setOutline(b, W2);
    const map = (q) => { const v = W.findIndex((w) => Math.hypot(w[0] - q[0], w[1] - q[1]) < 0.03); if (v >= 0) return W2[v];
      if (bld.segDist(q, W[i], W[j]).d < 0.03 && mv) return [q[0] + mv[0], q[1] + mv[1]];
      for (const k of mode === 'v' ? [i, (i + n - 1) % n] : [(i + n - 1) % n, j]) if (bld.segDist(q, W[k], W[(k + 1) % n]).d < 0.03) return bld.segDist(q, W2[k], W2[(k + 1) % n]).q;
      return q; };
    for (const { o, q } of D.inn) if (Array.isArray(q[0])) o.pts = q.map((x) => map(x).map(bld.R3));
  }
  _edAddCorner(p, i) {
    const E = this._ed, b = this._edGet(E.sel), { bld } = this._L; if (!b) return; bld.toFree(b);
    const W = bld.outlineWorld(b), a = W[i], c = W[(i + 1) % W.length]; let h = bld.segDist(p, a, c); if (h.t < 0.05 || h.t > 0.95) h = { q: [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2] };
    const q = h.q.map(bld.R3); W.splice(i + 1, 0, q);
    // tas pats kampas atsiranda ir visų aukštų kambariuose, kurie remiasi į šią sieną
    for (const r of E.model.rooms.filter((x) => x.building === b.id)) { const k = r.pts.findIndex((x, n) => { const y = r.pts[(n + 1) % r.pts.length], s = bld.segDist(q, x, y); return s.d < 0.03 && s.t > 0.01 && s.t < 0.99; }); if (k >= 0) r.pts.splice(k + 1, 0, [...q]); }
    bld.setOutline(b, W, false); this._edCommit('v');
  }
  _edDelCorner(i) {
    const E = this._ed, b = this._edGet(E.sel), { bld } = this._L, W = bld.outlineWorld(b); if (W.length <= 3) return; const [q] = W.splice(i, 1);
    if (!bld.isSimple(W)) { this._toast(tr('Walls cannot cross each other')); return; }
    for (const r of E.model.rooms.filter((x) => x.building === b.id)) { const k = r.pts.findIndex((x) => Math.hypot(x[0] - q[0], x[1] - q[1]) < 0.03); if (k >= 0 && r.pts.length > 3) r.pts.splice(k, 1); }
    bld.setOutline(b, W, false); this._edCommit('v');
  }
  // pastatas, prie kurio sienos prasideda brėžiama linija
  _edHost(p) { const { bld } = this._L, E = this._ed, lv = E.wallType === 'extLvl' ? E.level : null; return E.model.buildings.find((b) => bld.onLevel(b, lv) && bld.ringDist(p, bld.outlineWorld(b)) < 0.05) || null; }
  // linija išėjo iš pastato sienos ir į ją grįžo → [pastatas, linija be taškų, einančių pačia siena]
  _edAttach(pts) {
    const { bld } = this._L, b = pts.length > 2 && this._edHost(pts[0]); if (!b) return null; const W = bld.outlineWorld(b), on = pts.map((p) => bld.ringDist(p, W) < 0.05), n = pts.length;
    if (!on[n - 1]) return null; const i = on.indexOf(false); if (i < 1) return null; let j = n - 1; while (on[j - 1]) j--; return j > i ? { b, path: pts.slice(i - 1, j + 1) } : null;
  }
  _edReshape(b, W) {
    const { bld } = this._L, A0 = polyArea(bld.outlineWorld(b)); bld.toFree(b);
    // langai ir durys sienoje, kurios nebelieka, pašalinami
    b.openings = b.openings.filter((o) => { const s = bld.sideInfo(b, o.side); return bld.ringDist(bld.toWorld(b, s.c[0] + s.u[0] * o.at, s.c[1] + s.u[1] * o.at), W) < 0.05; });
    bld.setOutline(b, W, false); for (const r of this._ed.model.rooms) if (!r.building) delete r.building;
    this._toast(`${polyArea(W) >= A0 ? tr('Part added to building:') : tr('Part cut from building:')} ${b.name || ''}`); return { kind: 'building', id: b.id };
  }
  // lauko sienų kontūras → pastatas su visais antžeminiais aukštais
  _edAddOutline(pts, lvl) {
    const E = this._ed, m = E.model, { bld, mdl } = this._L, L = lvl && m.levels.find((l) => l.id === lvl), up = L ? [L] : (() => { if (!m.levels.some((l) => l.y >= -0.5)) m.levels.push({ id: this._uid('l'), name: tr('Floor {n}').replace('{n}', 1), icon: 'mdi:home-floor-1', y: 0.15, h: 2.6 }); return m.levels.filter((l) => l.y >= -0.5); })(), next = L && m.levels.filter((l) => l.y > L.y + 0.5).sort((a, c) => a.y - c.y)[0], h = L && L.y < -0.5 ? 0 : next ? next.y : up.length ? Math.max(...up.map((l) => l.y + l.h)) + 0.1 : 2.8;
    const b = mdl.normalize({ buildings: [{ id: this._uid('b'), name: tr('Building') + ' ' + (m.buildings.length + 1), x: 0, z: 0, rot: 0, h: r2(h), levels: up.map((l) => l.id) }] }).buildings[0];
    bld.setOutline(b, pts); b.roof.type = bld.isConvex(b.pts) ? 'hip' : 'flat'; if (b.roof.type === 'flat') { b.roof.mat = 'membrane'; b.roof.over = 0.15; } else b.roof.pitch = 30;
    if (L) { b.base = L.y > 0.5 ? L.y : 0; if (b.base) b.plinth = 0; if (h === 0) Object.assign(b, { basement: r2(-L.y + 0.2), plinth: 0 });
      if (h === 0) b.roof.type = 'none'; else if (next && m.buildings.some((x) => Math.abs((x.base || 0) - next.y) < 0.3 && (bld.outlineWorld(b).some((q) => bld.insideB(x, ...bld.toLocal(x, ...q), 0.05)) || bld.outlineWorld(x).some((q) => bld.insideB(b, ...bld.toLocal(b, ...q), 0.05))))) b.roof = bld.deckRoof(); }
    m.buildings.push(b); for (const r of m.rooms) if (!r.building) delete r.building; return { kind: 'building', id: b.id };
  }
  // kiti kambariai, kurių kampai sutampa su tempiamu (bendros sienos). Jei siena išorinė – visuose pastato aukštuose.
  _edRoomLinks(room, ends, match, matchExt) {
    const m = this._ed.model, b = m.buildings.find((x) => x.id === room.building), { bld } = this._L, out = [];
    let ext = false;
    if (b) { const L = ends.map((q) => bld.toLocal(b, ...q)), e = 0.04;
      ext = [[0, b.w / 2], [0, -b.w / 2], [1, b.d / 2], [1, -b.d / 2]].some(([ax, v]) => L.every((q) => Math.abs(q[ax] - v) < e)); }
    for (const r of m.rooms) { if (r === room) continue;
      if (!(r.level === room.level || (ext && b && r.building === b.id))) continue;
      const f = ext && matchExt ? matchExt : match;
      r.pts.forEach((q, i) => { if (f(q)) out.push({ r, i }); }); }
    if (ext && matchExt) room.pts.forEach((q, i) => { if (matchExt(q) && !ends.some((e) => Math.hypot(e[0] - q[0], e[1] - q[1]) < 1e-3)) out.push({ r: room, i }); });
    return out;
  }
  _edNearestEdge(p, level) {
    const m = this._ed.model, { bld } = this._L; let best = null;
    const test = (a, c, x) => { const dx = c[0] - a[0], dz = c[1] - a[1], L2 = dx * dx + dz * dz || 1;
      const t = Math.max(0.05, Math.min(0.95, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L2)), q = [a[0] + dx * t, a[1] + dz * t], d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (!best || d < best.d - 0.02) best = { d, p: q.map(bld.R3), ang: Math.atan2(dz, dx), ...x }; };
    // pirmiausia lauko sienos: jei kambario kraštas sutampa su fasadu, durys bus lauko
    for (const b of m.buildings) { if (!bld.onLevel(b, level)) continue; const W = bld.outlineWorld(b); bld.sidesOf(b).forEach((side, i) => test(W[i], W[(i + 1) % W.length], { ext: true, b, side })); }
    for (const r of m.rooms.filter((x) => x.level === level)) r.pts.forEach((a, i) => test(a, r.pts[(i + 1) % r.pts.length], { building: r.building }));
    for (const w of m.walls.filter((x) => !x.level || x.level === level)) for (let i = 0; i < w.pts.length - 1; i++) test(w.pts[i], w.pts[i + 1], {});
    return best;
  }
  _edToolDown(p, e) {
    const E = this._ed, sp = this._edDrawPt(p, e), m = E.model;
    if (E.tool === 'building') { E.drawing = { rect: [sp, sp] }; return; }
    if (E.tool === 'door') { const sn = this._edNearestEdge(sp, E.level); if (!sn || sn.d > 1) { this._toast(tr('Click closer to a wall')); return; }
      if (sn.ext) { const b = sn.b, { bld } = this._L, lp = bld.toLocal(b, ...sn.p), si = bld.sideInfo(b, sn.side), L = m.levels.find((l) => l.id === E.level);
        const o = { id: this._uid('o'), side: sn.side, type: 'door', at: r2((lp[0] - si.c[0]) * si.u[0] + (lp[1] - si.c[1]) * si.u[1]), w: 0.9, h: 2.1, sill: r2(Math.max(0, L?.y ?? 0)) };
        b.openings.push(o); E.sel = { kind: 'building', id: b.id }; }
      else { const d = { id: this._uid('d'), level: E.level, x: sn.p[0], z: sn.p[1], w: 0.9, h: 2.05, type: 'door', building: sn.building || null }; m.doors.push(d); E.sel = { kind: 'door', id: d.id }; }
      E.tool = 'select'; this._edCommit('add'); return; }
    if (E.tool === 'object') { if (!E.objType) return; const def = this._L.cat.HB.objects.get(E.objType);
      const o = { id: this._uid('o'), type: E.objType, x: sp[0], z: sp[1], rot: 0, p: {} }; if (def.y) o.y = def.y;
      { const { bld } = this._L, L = this._model.levels.find((l) => l.id === E.level) || (def.room && this._model.levels.find((l) => l.y >= -0.5)); // patalpoje – ant to aukšto grindų
        if (L && this._model.buildings.some((b) => bld.insideB(b, ...bld.toLocal(b, ...sp)))) { o.level = L.id; o.y = bld.R3(L.y + (def.y || 0)); } }
      m.objects.push(o); E.sel = { kind: 'object', id: o.id }; E.tool = 'select'; E.objType = null; this._edCommit('add'); return; }
    // polygon tools
    const kind = E.tool; E.drawing ||= { kind, pts: [] };
    const d = E.drawing;
    if (d.pts.length >= 3 && kind === 'wall' && !E.wallType.startsWith('ext') && Math.hypot(p[0] - d.pts[0][0], p[1] - d.pts[0][1]) < 12 / E.view.sc) { d.pts.push([...d.pts[0]]); return this._edFinishDraw(); }
    if (d.pts.length >= 3 && kind !== 'fence' && (kind !== 'wall' || E.wallType.startsWith('ext')) && Math.hypot(sp[0] - d.pts[0][0], sp[1] - d.pts[0][1]) < 12 / E.view.sc) return this._edFinishDraw();
    d.pts.push(sp);
    if (kind === 'wall' && E.wallType.startsWith('ext') && this._edAttach(d.pts)) return this._edFinishDraw(); // linija grįžo į pastato sieną
    this._edRender();
  }
  _edToolUp() { const E = this._ed, d = E.drawing; if (!d?.rect) return; const [a, c] = d.rect; E.drawing = null;
    const w = Math.abs(c[0] - a[0]), dd = Math.abs(c[1] - a[1]); if (w < 0.5 || dd < 0.5) { this._edRender(); return; }
    const b = { id: this._uid('b'), name: tr('Building') + ' ' + (E.model.buildings.length + 1), x: r2((a[0] + c[0]) / 2), z: r2((a[1] + c[1]) / 2), w: r2(w), d: r2(dd), rot: 0, h: 2.8, t: 0.3, wall: 'brick', levels: [],
      roof: { type: 'gable', dir: w >= dd ? 'x' : 'z', pitch: 35, over: 0.4, overG: 0.3, mat: 'roof_tiles', trim: 'trim_dark', features: [] }, openings: [], skip: [] };
    E.model.buildings.push(this._L.mdl.normalize({ buildings: [b] }).buildings[0]); E.sel = { kind: 'building', id: b.id }; E.tool = 'select'; this._edCommit('add'); }
  _edFinishDraw() {
    const E = this._ed, d = E.drawing, { bld } = this._L; if (!d?.pts) return; const ext = d.kind === 'wall' && E.wallType.startsWith('ext'), lvl = ext && E.wallType === 'extLvl' ? E.level : null, open = d.kind === 'fence' || (d.kind === 'wall' && !ext), pts = bld.dedupe(d.pts, !open);
    const att = ext && this._edAttach(pts), host = att?.b; let W = att && bld.joinPath(bld.outlineWorld(host), att.path), to = W ? host : null;
    if (ext && !W && pts.length >= 3 && bld.isSimple(pts)) for (const b of E.model.buildings) { if (!bld.onLevel(b, lvl)) continue; const A = bld.outlineWorld(b), U = bld.unionPoly(A, pts); if (!U) continue;
      if (Math.abs(polyArea(U) - polyArea(A)) < 0.05) { if (lvl) { W = pts; to = b; break; } this._toast(tr('This part is already inside the building')); E.drawing = null; this._edRender(); return; } W = U; to = b; break; }
    if (ext && !W && pts.length >= 3 && !bld.isSimple(pts)) { this._toast(tr('Walls cannot cross each other')); d.pts.pop(); this._edRender(); return; }
    E.drawing = null; E.finT = performance.now(); const min = open ? 2 : 3; if (pts.length < min) { this._edRender(); return; }
    const m = E.model; let sel;
    if (ext) {
      if (W && lvl && to.levels?.length > 1) to = bld.splitFloors(m, to).find((b) => b.levels.includes(lvl));
      // visi aukštai: ta pati dalis pridedama prie kiekvieno pastato aukšto
      if (W && !lvl && to.group) { const grow = polyArea(W) >= polyArea(bld.outlineWorld(to)), add = att ? bld.dedupe(att.path, true) : pts;
        for (const b of bld.partsOf(m, to)) { if (b === to) continue; const A = bld.outlineWorld(b), same = att && [att.path[0], att.path[att.path.length - 1]].every((p) => bld.ringDist(p, A) < 0.05), w2 = (same && bld.joinPath(A, att.path)) || (grow && bld.isSimple(add) ? bld.unionPoly(A, add) : null); if (w2) this._edReshape(b, w2); } }
      sel = W ? this._edReshape(to, W) : this._edAddOutline(pts, lvl); }
    else if (d.kind === 'wall') { const w = { id: this._uid('w'), name: tr('Interior wall'), level: E.wallType === 'intAll' ? null : E.level, pts, t: 0.12, mat: '#efede8' }; m.walls.push(w); sel = { kind: 'wall', id: w.id }; }
    if (d.kind === 'surface') { const s = { id: this._uid('s'), name: tr('Surface'), mat: 'paver', h: 0, pts }; m.surfaces.push(s); sel = { kind: 'surface', id: s.id }; }
    if (d.kind === 'fence') { const f = { id: this._uid('f'), name: tr('Fence'), type: 'slat', h: 1.9, pts, gates: [] }; m.fences.push(f); sel = { kind: 'fence', id: f.id }; }
    if (d.kind === 'room') { const r = { id: this._uid('r'), name: tr('Room'), level: E.level || m.levels[0]?.id, pts, lights: [], items: [] }; m.rooms.push(r); sel = { kind: 'room', id: r.id }; }
    E.sel = sel; E.tool = 'select'; this._edCommit('add');
  }
  _edKeydown(e) {
    if (!this._ed) return; const path = e.composedPath(), tag = (path[0]?.tagName || '').toLowerCase(); if (['input', 'textarea', 'select'].includes(tag)) return;
    const E = this._ed;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.stopPropagation(); e.shiftKey ? this._edRedo() : this._edUndo(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); e.stopPropagation(); this._edRedo(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') { e.preventDefault(); e.stopPropagation(); this._edDuplicate(); return; }
    if (e.key === 'Escape') { e.stopPropagation(); if (E.drawing) { E.drawing = null; this._edRender(); } else if (E.tool !== 'select') this._edSetTool('select'); else this._edSelect(null); }
    if (e.key === 'Enter' && E.drawing?.pts) { e.stopPropagation(); this._edFinishDraw(); }
    if ((e.key === 'Delete' || e.key === 'Backspace') && E.sel && E.sel.kind !== 'site') { e.preventDefault(); e.stopPropagation(); this._edDelete(); }
  }
  _edList(kind) { const m = this._ed.model; return { building: m.buildings, surface: m.surfaces, fence: m.fences, object: m.objects, room: m.rooms, door: m.doors, wall: m.walls }[kind]; }
  _edDelete() { const E = this._ed, L = this._edList(E.sel.kind); const i = L.findIndex((x) => x.id === E.sel.id); if (i >= 0) L.splice(i, 1); E.sel = null; this._edCommit('del'); }
  _edDuplicate() { const E = this._ed; if (!E.sel || E.sel.kind === 'site') return; const L = this._edList(E.sel.kind), src = this._edGet(E.sel), c = clone(src);
    c.id = this._uid(E.sel.kind[0]); if ('x' in c) { c.x = r2(c.x + 1); c.z = r2(c.z + 1); } else if (c.pts) c.pts = c.pts.map(([x, z]) => [r2(x + 1), r2(z + 1)]);
    delete c.group; delete c.groupName; if (c.name) c.name += ` (${tr('copy')})`; L.push(c); E.sel = { kind: E.sel.kind, id: c.id }; this._edCommit('dup'); }

  /* --- side panel (properties) --- */
  _edSide(mode) {
    const E = this._ed, S = this._edEls.side, m = E.model, HB = this._L.cat.HB;
    const el = this._edGet(E.sel);
    let h = '';
    if (mode === 'catalog' || (E.tool === 'object' && !el)) {
      h += `<h3><ha-icon icon="mdi:sofa-outline"></ha-icon>${tr('Object catalogue')}</h3><div class="muted">${tr('Pick an object, then click a place on the plan. Extensions can add more objects.')}</div>`;
      for (const [cat, cn] of Object.entries(HB.categories)) { const L = HB.objects.list((o) => o.cat === cat); if (!L.length) continue;
        h += `<h4>${esc(tr(cn))}</h4><div class="cat">${L.map((o) => `<div class="ed-item ${E.objType === o.id ? 'on' : ''}" data-obj="${o.id}" style="${E.objType === o.id ? 'background:rgba(255,170,80,.25)' : ''}"><ha-icon icon="${esc(o.icon || 'mdi:cube-outline')}"></ha-icon>${esc(tr(o.name))}</div>`).join('')}</div>`; }
    } else if (!el) h += this._edOverview();
    else h += this._edForm(E.sel.kind, el);
    S.innerHTML = h;
    S.onclick = (e) => this._edSideClick(e);
    S.onchange = (e) => this._edSideChange(e);
  }
  _edOverview() {
    const m = this._ed.model, HB = this._L.cat.HB;
    const item = (kind, x, icon, extra = '') => `<div class="ed-item" data-sel="${kind}" data-id="${x.id}"><ha-icon icon="${icon}"></ha-icon>${esc(x.name || tr(HB.objects.get(x.type)?.name) || x.id)}<small>${extra}</small></div>`;
    let h = `<h3><ha-icon icon="mdi:home-edit-outline"></ha-icon>${tr('House model')}</h3><div class="muted">${tr('Click an element on the plan or in the 3D view. Drag to move it; drag corners to resize. Scroll to zoom, drag empty space to pan. Ctrl+Z – undo, Delete – remove, Ctrl+D – duplicate.')}</div>`;
    if (this._hbOK) { const E = this._ed, fs = [...new Set([...(E.files || []), ...(E.file ? [E.file] : [])])].sort();
      h += `<h4>${tr('Saving')}</h4><label>${tr('Model file')}</label><select data-a="mfile">${fs.map((f) => `<option value="${esc(f)}" ${f === E.file ? 'selected' : ''}>${esc(f)}${(E.files || []).includes(f) ? '' : ' ' + tr('(new)')}</option>`).join('')}<option value="__new">${tr('New file…')}</option><option value="" ${E.file ? '' : 'selected'}>${tr('In the card configuration')}</option></select>`
        + `<div class="muted" style="margin-top:4px">${E.file ? `/config/house_builder/<b>${esc(E.file)}</b>.yaml – ${tr('the card will use this file')}` : tr('The model is kept inside this card\'s configuration.')}</div>`; }
    else h += `<h4>${tr('Saving')}</h4><div class="muted">${tr('The model is kept inside this card\'s configuration. Install the House Builder integration to keep models in YAML files and choose one per card.')}</div>`;
    h += `<h4>${tr('Site')}</h4><div class="g2"><div><label>${tr('Ground cover')}</label>${this._edMatSel('site.ground', m.site.ground, ['ground'])}</div><div><label>${tr('North direction, °')}</label><input type="number" step="1" data-p="north" value="${Math.round(Math.atan2(m.north[0], -m.north[1]) * 180 / Math.PI)}"></div></div>
      <button class="btn" data-a="sel-site" style="margin-top:6px"><ha-icon icon="mdi:vector-polygon"></ha-icon>${tr('Edit site boundary')}</button>`;
    h += `<label>${tr('Weather effects')}</label><select data-p="site.fx">${[['auto', tr('Follow HA weather')], ['off', tr('Do not show')], ['rain', tr('Always rain')], ['snow', tr('Always snow')], ['storm', tr('Always thunderstorm')], ['fog', tr('Always fog')]].map(([k, n]) => `<option value="${k}" ${(m.site.fx || 'auto') === k ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
    { const free = m.levels.map((l, i) => [l, i]).filter(([l]) => !m.buildings.some((b) => b.levels?.includes(l.id)));
      h += `<h4>${tr('Floors')}</h4><div class="muted">${tr('Floors are set in each building: select a building on the plan or in the list below.')}</div>`
        + (free.length ? `<label>${tr('Floors not used by any building')}</label>` + free.map(([l, i]) => `<div class="ed-item">${esc(l.name)}<span class="muted" style="margin-left:auto">${r2(l.y)} m</span><button class="btn sq danger" data-a="del-level" data-i="${i}" title="${tr('Remove')}"><ha-icon icon="mdi:close"></ha-icon></button></div>`).join('') : ''); }
    h += `<h4>${tr('Buildings')}</h4><div class="ed-list">${m.buildings.map((x) => item('building', x, 'mdi:home-outline', `${r2(x.w)}×${r2(x.d)}`)).join('') || `<div class="muted">${tr('None – use the Building or Wall tool.')}</div>`}</div>`;
    h += `<h4>${tr('Surfaces')}</h4><div class="ed-list">${m.surfaces.map((x) => item('surface', x, 'mdi:texture-box', `${r2(polyArea(x.pts))} m²`)).join('')}</div>`;
    h += `<h4>${tr('Fences')}</h4><div class="ed-list">${m.fences.map((x) => item('fence', x, 'mdi:fence', (x.gates || []).length ? tr('with gate') : '')).join('')}</div>`;
    h += `<h4>${tr('Rooms')}</h4><div class="ed-list">${m.rooms.map((x) => item('room', x, 'mdi:floor-plan', m.levels.find((l) => l.id === x.level)?.name || '')).join('')}</div>`;
    if (m.walls.length) h += `<h4>${tr('Interior walls')}</h4><div class="ed-list">${m.walls.map((x) => item('wall', x, 'mdi:wall', m.levels.find((l) => l.id === x.level)?.name || tr('All floors'))).join('')}</div>`;
    h += `<h4>${tr('Objects')}</h4><div class="ed-list">${m.objects.map((x) => item('object', x, HB.objects.get(x.type)?.icon || 'mdi:cube-outline', x.entity ? '💡' : '')).join('')}</div>`;
    h += `<h4>${tr('Custom textures')}</h4><div class="muted">${tr('Upload a photo (e.g. of your brick or roof) – it is scaled down and stored in the model. Or enter an address, e.g. /local/texture.jpg.')}</div>
      ${m.materials.map((x, i) => `<div class="ed-card"><div class="hd"><span style="display:flex;gap:6px;align-items:center"><img src="${esc(x.url)}" style="width:28px;height:28px;border-radius:5px;object-fit:cover">${esc(x.name)}</span><button class="btn sq danger" data-a="del-mat" data-i="${i}"><ha-icon icon="mdi:close"></ha-icon></button></div>
        <div class="g3"><div><label>${tr('Name')}</label><input data-p="materials.${i}.name" value="${esc(x.name)}"></div><div><label>${tr('Size, m')}</label><input type="number" step="0.05" data-p="materials.${i}.size" data-t="n" value="${x.size ?? 1}"></div><div><label>${tr('Used for')}</label><select data-p="materials.${i}.kinds" data-t="kinds">${['wall', 'roof', 'ground', 'fence'].map((k) => `<option value="${k}" ${x.kinds?.[0] === k ? 'selected' : ''}>${{ wall: tr('Wall'), roof: tr('Roof'), ground: tr('Surface'), fence: tr('Fence') }[k]}</option>`).join('')}</select></div></div></div>`).join('')}
      <div style="display:flex;gap:6px;margin-top:6px"><button class="btn" data-a="add-mat-file"><ha-icon icon="mdi:image-plus"></ha-icon>${tr('Upload photo')}</button><button class="btn" data-a="add-mat-url"><ha-icon icon="mdi:link-variant"></ha-icon>${tr('By address')}</button></div>`;
    return h;
  }
  _edMatSel(path, val, kinds, allowColor = true) {
    const HB = this._L.cat.HB, m = this._ed.model, opts = [...HB.materials.list((x) => !kinds || x.kinds?.some((k) => kinds.includes(k))), ...m.materials.filter((x) => !kinds || x.kinds?.some((k) => kinds.includes(k)))];
    const isCol = val?.[0] === '#';
    return `<select data-p="${path}" data-t="mat">${opts.map((o) => `<option value="${esc(o.id)}" ${o.id === val ? 'selected' : ''}>${esc(m.materials.includes(o) ? o.name : tr(o.name))}</option>`).join('')}${allowColor ? `<option value="#color" ${isCol ? 'selected' : ''}>${tr('Solid colour…')}</option>` : ''}</select>${isCol ? `<input type="color" data-p="${path}" value="${val}" style="margin-top:4px">` : ''}`;
  }
  _edEntityInput(path, val, domain) {
    const ids = Object.keys(this._hass.states).filter((id) => !domain || domain.split('|').some((d) => id.startsWith(d + '.'))).sort();
    const lid = 'dl' + (domain || 'all').replace(/\W/g, '');
    if (!this._edEls.side.querySelector('#' + lid)) this._dlists = (this._dlists || '') + `<datalist id="${lid}">${ids.map((i) => `<option value="${i}">${esc(this._hass.states[i].attributes.friendly_name || '')}</option>`).join('')}</datalist>`;
    return `<input list="${lid}" data-p="${path}" value="${esc(val || '')}" placeholder="${tr('e.g. switch.terrace')}">`;
  }
  _edEntities(path, list) {
    list ||= [];
    return `<div class="ents">${list.map((x, i) => `<div class="ent">${this._edEntityInput(`${path}.${i}.entity`, x.entity)}<input data-p="${path}.${i}.name" value="${esc(x.name || '')}" placeholder="${tr('Name')}"><button class="btn sq danger" data-a="del-ent" data-path="${path}" data-i="${i}"><ha-icon icon="mdi:close"></ha-icon></button></div>`).join('')}
      <button class="btn" data-a="add-ent" data-path="${path}"><ha-icon icon="mdi:plus"></ha-icon>${tr('Add')}</button></div>`;
  }
  _edParam(path, prm, val) {
    const v = val ?? prm.d;
    if (prm.t === 'num') return `<div><label>${esc(tr(prm.l))}</label><input type="number" step="${prm.step ?? 0.05}" ${prm.min != null ? `min="${prm.min}"` : ''} ${prm.max != null ? `max="${prm.max}"` : ''} data-p="${path}" data-t="n" value="${v ?? ''}"></div>`;
    if (prm.t === 'color') return `<div><label>${esc(tr(prm.l))}</label><input type="color" data-p="${path}" value="${v || '#888888'}"></div>`;
    if (prm.t === 'bool') return `<div><label>${esc(tr(prm.l))}</label><select data-p="${path}" data-t="b"><option value="0" ${!v ? 'selected' : ''}>${tr('No')}</option><option value="1" ${v ? 'selected' : ''}>${tr('Yes')}</option></select></div>`;
    if (prm.t === 'select') return `<div><label>${esc(tr(prm.l))}</label><select data-p="${path}">${prm.opts.map(([k, n]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${esc(tr(n))}</option>`).join('')}</select></div>`;
    if (prm.t === 'mat') return `<div><label>${esc(tr(prm.l))}</label>${this._edMatSel(path, v, prm.kinds)}</div>`;
    if (prm.t === 'entity') return `<div style="grid-column:1/-1"><label>${esc(tr(prm.l))}</label>${this._edEntityInput(path, v, prm.domain)}</div>`;
    if (prm.t === 'entities') return `<div style="grid-column:1/-1"><label>${esc(tr(prm.l))}</label>${this._edEntities(path, v)}</div>`;
    return `<div><label>${esc(tr(prm.l))}</label><input data-p="${path}" value="${esc(v ?? '')}"></div>`;
  }
  _edForm(kind, el) {
    const HB = this._L.cat.HB, m = this._ed.model; this._dlists = '';
    const N = (p, l, v, step = 0.05) => `<div><label>${l}</label><input type="number" step="${step}" data-p="${p}" data-t="n" value="${v ?? ''}"></div>`;
    const Tx = (p, l, v) => `<div><label>${l}</label><input data-p="${p}" value="${esc(v ?? '')}"></div>`;
    const sel = (p, l, v, opts) => `<div><label>${l}</label><select data-p="${p}">${opts.map(([k, n]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>`;
    const actions = `<div style="display:flex;gap:6px;margin-top:12px"><button class="btn" data-a="dup"><ha-icon icon="mdi:content-copy"></ha-icon>${tr('Duplicate')}</button><button class="btn danger" data-a="del"><ha-icon icon="mdi:delete-outline"></ha-icon>${tr('Delete')}</button><span style="flex:1"></span><button class="btn" data-a="desel">${tr('Close')}</button></div>`;
    const sides = el.pts && kind === 'building' ? el.pts.map((_, i) => ['e' + i, tr('Wall') + ' ' + (i + 1)]) : [['front', tr('Front')], ['back', tr('Back')], ['left', tr('Left')], ['right', tr('Right')]];
    const low = [['front', tr('Front')], ['back', tr('Back')], ['left', tr('Left')], ['right', tr('Right')]];
    const roomOpts = [['', '—'], ...m.rooms.map((r) => [r.id, `${r.name} (${m.levels.find((l) => l.id === r.level)?.name || ''})`])];
    let h = '';
    if (kind === 'building') {
      const b = el, R = b.roof;
      h += `<h3><ha-icon icon="mdi:home-outline"></ha-icon>${esc(b.name)}</h3>`;
      h += `<div class="g2">${Tx('name', tr('Name'), b.name)}${N('rot', tr('Rotation, °'), b.rot, 1)}${N('x', tr('Centre x'), b.x)}${N('z', tr('Centre z'), b.z)}${b.pts ? '' : N('w', tr('Length (width), m'), b.w) + N('d', tr('Depth, m'), b.d)}${N('h', tr('Wall (eaves) height'), b.h)}${b.base ? N('base', tr('Wall base above ground'), b.base) : ''}${N('t', tr('Wall thickness'), b.t, 0.01)}${b.basement > 0 && !m.levels.some((l) => b.levels?.includes(l.id) && l.y < -0.5) ? N('basement', tr('Basement depth (0 – none)'), b.basement) : ''}${N('plinth', tr('Plinth height'), b.plinth)}</div>`;
      h += `<div class="g2"><div><label>${tr('Wall finish')}</label>${this._edMatSel('wall', b.wall, ['wall'])}</div><div><label>${tr('Plinth colour')}</label><input type="color" data-p="plinthColor" value="${b.plinthColor || '#2c2f34'}"></div></div>`;
      if (b.group || b.levels?.length > 1) h += `<h4>${tr('Floor shapes')}</h4>` + (b.group ? `<div class="muted">${tr('Each floor has its own exterior walls. Choose the floor at the top; outlines of other floors are dotted on the plan.')}</div><button class="btn" data-a="merge-floors" style="margin-top:6px"><ha-icon icon="mdi:layers"></ha-icon>${tr('Make all floors match this one')}</button>`
        : `<div class="muted">${tr('All floors are the same.')}</div><button class="btn" data-a="split-floors" style="margin-top:6px"><ha-icon icon="mdi:layers-edit"></ha-icon>${tr('Different shape per floor')}</button>`);
      h += `<h4>${tr('Wall shape')}</h4>` + (b.pts ? `<div class="muted">${tr('Free shape. Drag a corner or a wall\'s middle point. Double-click a wall point to add a corner, double-click a corner to remove it.')}</div><div class="val" style="padding:6px 0">${r2(polyArea(b.pts))} m²</div><button class="btn" data-a="to-rect"><ha-icon icon="mdi:rectangle-outline"></ha-icon>${tr('Back to rectangle')}</button>`
        : `<div class="muted">${tr('Rectangle. A free shape lets you add corners and drag each wall separately.')}</div><button class="btn" data-a="to-free" style="margin-top:6px"><ha-icon icon="mdi:vector-polygon"></ha-icon>${tr('Free shape')}</button>`);
      h += `<button class="btn" data-a="add-part" style="margin-top:6px"><ha-icon icon="mdi:vector-polyline-plus"></ha-icon>${tr('Add a part')}</button><div class="muted" style="margin-top:4px">${tr('Start on a wall of the building, draw the new part and return to a wall – it is joined on. A line inside the building cuts a part out.')}</div>`;
      if (!b.pts) h += `<div class="chk" style="margin-top:10px"><label><input type="checkbox" data-a="bauto" ${b.auto ? 'checked' : ''}>${tr('Size follows rooms')}</label></div>${b.auto ? `<div class="muted">${tr('The outline follows the building\'s rooms. Change it by dragging room walls. Rooms:')} ${this._ed.model.rooms.filter((r) => r.building === b.id).length}</div>` : ''}`;
      h += `<label>${tr('Walls left out (adjoins another building)')}</label><div class="chk">${sides.map(([k, n]) => `<label><input type="checkbox" data-a="skip" data-v="${k}" ${b.skip?.includes(k) ? 'checked' : ''}>${n}</label>`).join('')}</div>`;
      { const B = this._L.bld, parts = B.partsOf(m, b), mine = B.unitLevels(m, parts).sort((x, c) => c.y - x.y), G = mine.find((l) => !B.isUnder(l)) ? [...mine].reverse().find((l) => !B.isUnder(l)) : mine[0], def = G?.id || '', ix = (l) => m.levels.indexOf(l);
        const shared = (l) => m.buildings.filter((x) => !parts.includes(x) && x.levels?.includes(l.id)).map((x) => x.groupName || x.name);
        h += `<h4>${tr('Floors')}</h4><div class="muted">${tr('Floors are stacked: enter the ground floor level and the height of each floor, the rest is calculated. Floors below the ground floor are basements.')}</div>`;
        h += mine.map((l) => `<div class="g3" style="grid-template-columns:1.4fr 1fr 1fr auto;align-items:end"><div><label>${tr('Name')}</label><input data-p="levels.${ix(l)}.name" value="${esc(l.name)}"></div>`
          + (l === G ? `<div><label>${tr('Floor above ground')}</label><input type="number" step="0.05" data-p="levels.${ix(l)}.y" data-t="n" value="${l.y}"></div>` : `<div><label>${tr('Floor level')}</label><div class="val" style="padding:7px 0">${r2(l.y)} m</div></div>`)
          + `<div><label>${tr('Height')}</label><input type="number" step="0.05" data-p="levels.${ix(l)}.h" data-t="n" value="${l.h}"></div><div style="display:flex;gap:3px">${mine.length > 1 && !B.isUnder(l) ? `<button class="btn sq ${b.group && b.levels.includes(l.id) ? 'on' : ''}" data-a="floor-shape" data-v="${esc(l.id)}" title="${tr('Own shape for this floor')}"><ha-icon icon="mdi:vector-polygon"></ha-icon></button>` : ''}<button class="btn sq danger" data-a="bfloor-del" data-v="${esc(l.id)}" title="${tr('Remove floor')}"><ha-icon icon="mdi:close"></ha-icon></button></div></div>`
          + (shared(l).length ? `<div class="muted" style="margin:-2px 0 4px">${tr('Shared with:')} ${esc(shared(l).join(', '))}</div>` : '')).join('') || `<div class="muted">${tr('No floors yet.')}</div>`;
        h += `<div class="g2"><div><label>${tr('Slab thickness')}</label><input type="number" step="0.01" data-p="slab" data-t="n" value="${B.slabOf(m)}"></div><div><label>${tr('New floor copies')}</label><select data-a="fcopy"><option value="">${tr('Nothing (empty floor)')}</option>${mine.map((l) => `<option value="${esc(l.id)}" ${l.id === def ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select></div></div>`
          + `<div class="row" style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px"><button class="btn" data-a="floor-up"><ha-icon icon="mdi:home-plus-outline"></ha-icon>${tr('Add floor above')}</button><button class="btn" data-a="floor-down"><ha-icon icon="mdi:home-floor-negative-1"></ha-icon>${tr('Add basement')}</button></div>`
          + `<div class="muted" style="margin-top:4px">${tr('Rooms, interior walls, doors and windows of the chosen floor are copied. Furniture and lights are not. The basement is added empty unless a floor is chosen and you confirm.')}</div>`;
        const other = m.levels.filter((l) => !mine.includes(l));
        if (other.length && !b.group) h += `<label>${tr('Share a floor of another building (same floor tab)')}</label><div class="chk">${other.map((l) => `<label><input type="checkbox" data-a="blevel" data-v="${esc(l.id)}">${esc(l.name)}</label>`).join('')}</div>`; }
      h += `<h4>${tr('Roof')}</h4><div class="g2">${sel('roof.type', tr('Type'), R.type, [['gable', tr('Gable')], ['hip', tr('Hip')], ['shed', tr('Shed')], ['flat', tr('Flat')], ['deck', tr('Slab / terrace')], ['none', tr('No roof')]])}`;
      if (R.type === 'gable') h += sel('roof.dir', tr('Ridge along'), R.dir, [['x', tr('Length (x)')], ['z', tr('Depth (z)')]]);
      if (R.type === 'gable' && !b.pts) { const [s1, s2] = R.dir === 'z' ? [tr('Right'), tr('Left')] : [tr('Front'), tr('Back')];
        h += N('h', `${tr('Wall height under the slope')}: ${s1}`, b.h) + N('roof.h2', `${tr('Wall height under the slope')}: ${s2}`, Number.isFinite(R.h2) ? R.h2 : b.h); }
      if (R.type === 'shed') h += sel('roof.low', tr('Low side'), R.low, low);
      if (!['flat', 'none', 'deck'].includes(R.type)) h += N('roof.pitch', tr('Pitch, °'), R.pitch, 1);
      h += `${R.type === 'deck' ? '' : N('roof.over', tr('Eaves overhang'), R.over)}${['gable', 'shed'].includes(R.type) ? N('roof.overG', tr('Gable overhang'), R.overG) : ''}<div><label>${tr('Roofing')}</label>${this._edMatSel('roof.mat', R.mat, R.type === 'deck' ? ['ground', 'roof'] : ['roof'])}</div><div><label>${tr('Trim')}</label>${this._edMatSel('roof.trim', R.trim, ['frame', 'roof'])}</div></div>`;
      if (R.type !== 'none') {
        const faces = R.type === 'gable' ? (R.dir === 'z' ? ['right', 'left'] : ['front', 'back']) : R.type === 'hip' ? (b.pts ? this._L.bld.roofPlanes(b).map((x) => x.name) : ['front', 'back', 'left', 'right']) : R.type === 'shed' ? [R.low] : ['top'];
        const fn = { front: tr('Front slope'), back: tr('Back slope'), left: tr('Left slope'), right: tr('Right slope'), top: tr('Top') };
        h += `<h4>${tr('Roof features')}</h4>`;
        (R.features || []).forEach((f, i) => { const d = HB.roofFeatures.get(f.type); if (!d) return;
          h += `<div class="ed-card"><div class="hd">${esc(tr(d.name))}<button class="btn sq danger" data-a="del-feat" data-i="${i}"><ha-icon icon="mdi:close"></ha-icon></button></div><div class="g3">`;
          h += d.vertical ? `${N(`roof.features.${i}.x`, tr('x (local)'), f.x)}${N(`roof.features.${i}.z`, tr('z (local)'), f.z)}` : `${sel(`roof.features.${i}.face`, tr('Slope'), f.face, faces.map((k) => [k, fn[k] || tr('Wall') + ' ' + (+k.slice(1) + 1)]))}${N(`roof.features.${i}.u`, tr('Along, from centre'), f.u)}${N(`roof.features.${i}.s`, tr('Up from eaves'), f.s)}`;
          h += (d.params || []).map((p) => this._edParam(`roof.features.${i}.${p.k}`, p, f[p.k])).join('') + `</div></div>`; });
        h += `<div style="display:flex;gap:6px;flex-wrap:wrap">${HB.roofFeatures.list().map((d) => `<button class="btn" data-a="add-feat" data-v="${d.id}"><ha-icon icon="mdi:plus"></ha-icon>${esc(tr(d.name))}</button>`).join('')}</div>`;
      }
      h += `<h4>${tr('Windows and doors')}</h4>`;
      (b.openings || []).forEach((o, i) => { const d = HB.openings.get(o.type) || HB.openings.get('window');
        h += `<div class="ed-card"><div class="hd">${esc(tr(d.name))} · ${esc(sides.find((s) => s[0] === o.side)?.[1] || o.side)}<button class="btn sq danger" data-a="del-op" data-i="${i}"><ha-icon icon="mdi:close"></ha-icon></button></div><div class="g3">`
          + sel(`openings.${i}.side`, tr('Wall'), o.side, sides) + sel(`openings.${i}.type`, tr('Type'), o.type, HB.openings.list().map((x) => [x.id, tr(x.name)]))
          + N(`openings.${i}.at`, tr('From centre, m'), o.at) + N(`openings.${i}.w`, tr('Width'), o.w) + N(`openings.${i}.h`, tr('Height'), o.h) + N(`openings.${i}.sill`, tr('Above ground'), o.sill)
          + `<div style="grid-column:1/-1">${sel(`openings.${i}.room`, tr('Glows at night when lit in room'), o.room || '', roomOpts)}</div>`
          + (d.params || []).map((p) => this._edParam(`openings.${i}.${p.k}`, p, o[p.k])).join('') + `</div></div>`; });
      h += `<div style="display:flex;gap:6px;flex-wrap:wrap">${HB.openings.list().map((d) => `<button class="btn" data-a="add-op" data-v="${d.id}"><ha-icon icon="mdi:plus"></ha-icon>${esc(tr(d.name))}</button>`).join('')}</div>`;
      if (this._res.warn?.some((w) => w.startsWith(b.name))) h += `<div class="muted" style="color:#ffb27a;margin-top:6px">${this._res.warn.filter((w) => w.startsWith(b.name)).map(esc).join('<br>')}</div>`;
    }
    if (kind === 'surface') {
      h += `<h3><ha-icon icon="mdi:texture-box"></ha-icon>${esc(el.name || tr('Surface'))}</h3><div class="g2">${Tx('name', tr('Name'), el.name)}<div><label>${tr('Material')}</label>${this._edMatSel('mat', el.mat, ['ground'])}</div>${N('h', tr('Raised (for decks), m'), el.h, 0.01)}<div><label>${tr('Area')}</label><div class="val" style="padding:6px 0">${r2(polyArea(el.pts))} m²</div></div></div>`;
      h += `<div class="muted" style="margin-top:8px">${tr('Drag corners; press the point in the middle of an edge to add a corner.')} ${el.pts.length > 3 ? `<button class="btn" data-a="del-vertex">${tr('Remove last corner')}</button>` : ''}</div>`;
    }
    if (kind === 'site') h += `<h3><ha-icon icon="mdi:vector-polygon"></ha-icon>${tr('Site boundary')}</h3><div class="muted">${tr('Drag corners; press the middle of an edge to add a corner. Nothing is shown outside the boundary.')}</div>${el.pts.length > 3 ? `<button class="btn" data-a="del-vertex" style="margin-top:8px">${tr('Remove last corner')}</button>` : ''}<div style="margin-top:12px"><button class="btn" data-a="desel">${tr('Close')}</button></div>`;
    if (kind === 'fence') {
      const fd = HB.fences.get(el.type) || HB.fences.get('slat');
      h += `<h3><ha-icon icon="mdi:fence"></ha-icon>${esc(el.name || tr('Fence'))}</h3><div class="g2">${Tx('name', tr('Name'), el.name)}${sel('type', tr('Type'), el.type, HB.fences.list().map((x) => [x.id, tr(x.name)]))}${N('h', tr('Height'), el.h ?? fd.d.h)}<div><label>${tr('Infill')}</label>${this._edMatSel('mat', el.mat || fd.d.mat, ['fence', 'wall'])}</div><div><label>${tr('Post colour')}</label><input type="color" data-p="post" value="${el.post || fd.d.post}"></div><div><label>${tr('Length')}</label><div class="val" style="padding:6px 0">${r2(el.pts.reduce((a, p, i) => (i ? a + Math.hypot(p[0] - el.pts[i - 1][0], p[1] - el.pts[i - 1][1]) : 0), 0))} m</div></div></div>`;
      h += `<h4>${tr('Gates')}</h4>`;
      (el.gates || []).forEach((g, i) => { h += `<div class="ed-card"><div class="hd">${tr('Gate')} ${i + 1}<button class="btn sq danger" data-a="del-gate" data-i="${i}"><ha-icon icon="mdi:close"></ha-icon></button></div><div class="g3">`
        + N(`gates.${i}.at`, tr('Position (from start)'), g.at) + N(`gates.${i}.w`, tr('Width'), g.w) + sel(`gates.${i}.type`, tr('Type'), g.type, [['swing2', tr('Double swing')], ['swing1', tr('Single swing')], ['slide', tr('Sliding')]])
        + sel(`gates.${i}.open`, tr('Opens to'), g.open || 'left', [['left', tr('Left side')], ['right', tr('Right side')]])
        + sel(`gates.${i}.mode`, tr('State from'), g.mode || 'pulse', [['pulse', tr('Pulse (relay)')], ['state', tr('State (on/open)')]]) + N(`gates.${i}.auto_close`, tr('Closes after, s'), g.auto_close || 0, 1)
        + `<div style="grid-column:1/-1"><label>${tr('Device')}</label>${this._edEntityInput(`gates.${i}.entity`, g.entity, 'switch|cover|binary_sensor|button')}</div></div></div>`; });
      h += `<button class="btn" data-a="add-gate"><ha-icon icon="mdi:plus"></ha-icon>${tr('Add gate')}</button><div class="muted" style="margin-top:6px">${tr('You can drag gates along the fence on the plan.')}</div>`;
    }
    if (kind === 'room') {
      const areas = Object.values(this._hass.areas || {}).map((a) => [a.area_id, a.name]);
      h += `<h3><ha-icon icon="mdi:floor-plan"></ha-icon>${esc(el.name)}</h3><div class="g2">${Tx('name', tr('Name'), el.name)}${sel('level', tr('Floor'), el.level, m.levels.map((l) => [l.id, l.name]))}${sel('building', tr('Building'), el.building || '', [['', '—'], ...m.buildings.map((b) => [b.id, b.name])])}${sel('area', tr('HA area (uses its devices)'), el.area || '', [['', '—'], ...areas])}<div><label>${tr('Area')}</label><div class="val" style="padding:6px 0">${r2(polyArea(el.pts))} m²</div></div></div>`;
      h += `<div class="muted" style="margin-top:8px">${tr('Drag a wall\'s middle point to move the whole wall together with neighbouring rooms (double-click the point to add a corner). An exterior wall also changes the building.')}</div>`;
      h += `<h4>${tr('Lights')}</h4>${this._edEntities('lights', el.lights)}<h4>${tr('Other devices')}</h4>${this._edEntities('items', el.items)}`;
      h += `<div class="g2">${['temp|Temperature|sensor', 'hum|Humidity|sensor', 'motion|Motion|binary_sensor', 'camera|Camera|camera'].map((s) => { const [k, l, d] = s.split('|'); return `<div><label>${tr(l)}</label>${this._edEntityInput(k, el[k], d)}</div>`; }).join('')}</div>`;
    }
    if (kind === 'wall') {
      const len = el.pts.reduce((a, p, i) => (i ? a + Math.hypot(p[0] - el.pts[i - 1][0], p[1] - el.pts[i - 1][1]) : 0), 0);
      h += `<h3><ha-icon icon="mdi:wall"></ha-icon>${esc(el.name || tr('Interior wall'))}</h3><div class="g2">${Tx('name', tr('Name'), el.name)}${sel('level', tr('Floor'), el.level || '', [['', tr('All floors')], ...m.levels.map((l) => [l.id, l.name])])}${N('t', tr('Wall thickness'), el.t ?? 0.12, 0.01)}<div><label>${tr('Finish')}</label>${this._edMatSel('mat', el.mat || '#efede8', ['wall'])}</div><div><label>${tr('Length')}</label><div class="val" style="padding:6px 0">${r2(len)} m</div></div></div>`;
      h += `<div class="muted" style="margin-top:8px">${tr('Drag points; drag the middle of a segment to add a bend, double-click a bend to remove it. Insert doors with the “Door / opening” tool.')}</div>`;
      if (el.pts.length > 2) h += `<button class="btn" data-a="wall-ext" style="margin-top:8px"><ha-icon icon="mdi:home-plus-outline"></ha-icon>${tr('Make exterior walls')}</button>`;
    }
    if (kind === 'door') {
      h += `<h3><ha-icon icon="mdi:door-open"></ha-icon>${el.type === 'opening' ? tr('Opening') : tr('Door')}</h3><div class="g2">${sel('type', tr('Type'), el.type || 'door', [['door', tr('Door')], ['opening', tr('Opening without door')]])}${sel('level', tr('Floor'), el.level, m.levels.map((l) => [l.id, l.name]))}${N('w', tr('Width'), el.w ?? 0.9)}${N('h', tr('Height'), el.h ?? 2.05)}`
        + (el.type !== 'opening' ? `${sel('swing', tr('Hinges'), el.swing || 'left', [['left', tr('On the left')], ['right', tr('On the right')]])}${sel('flip', tr('Opens to'), el.flip ? '1' : '', [['', tr('One side')], ['1', tr('Other side')]])}<div><label>${tr('Door colour')}</label><input type="color" data-p="color" value="${el.color || '#e8e4dc'}"></div><div><label>${tr('Door frame colour')}</label><input type="color" data-p="frame" value="${el.frame || '#f4f4f2'}"></div>` : '')
        + `</div><div class="muted" style="margin-top:8px">${tr('Drag the door on the plan – it slides along the wall. Open doors and openings let light into the next room.')}</div>`;
    }
    if (kind === 'object') {
      const def = HB.objects.get(el.type) || { name: el.type, params: [] };
      h += `<h3><ha-icon icon="${esc(def.icon || 'mdi:cube-outline')}"></ha-icon>${esc(el.name || tr(def.name))}</h3><div class="g2">${Tx('name', tr('Name'), el.name)}${sel('type', tr('Type'), el.type, HB.objects.list().map((x) => [x.id, tr(x.name)]))}${N('x', 'x', el.x)}${N('z', 'z', el.z)}${N('y', tr('Height above ground'), el.y ?? def.y ?? 0)}${N('rot', tr('Rotation, °'), el.rot, 1)}</div>`;
      if (!def.marker) h += `<h4>${tr('HA devices')}</h4><label>${def.light ? tr('Device (glows when on)') : def.screen ? tr('Device (shows a picture when on)') : tr('Main device')}</label>${this._edEntityInput('entity', el.entity, def.light ? 'light|switch' : def.domain)}`
        + (def.light || def.screen ? `<div class="chk" style="margin-top:6px"><label><input type="checkbox" data-a="auto" ${el.auto ? 'checked' : ''}>${def.screen ? tr('No device – always on') : tr('No device – glows at night')}</label></div>` : '')
        + (def.light ? (() => { const B = this._B, r = B?.roomAt(el), same = m.objects.filter((o) => o !== el && o.type === el.type && (B?.roomAt(o)?.id || null) === (r?.id || null));
          return same.length ? `<button class="btn" data-a="link-lights" style="margin-top:6px"><ha-icon icon="mdi:link-variant"></ha-icon>${tr('Same device for all similar lights here')} (${same.length + 1})</button><div class="muted" style="margin-top:4px">${r ? tr('All lights of this kind in this room get this device: one switch turns them all on and they share one button.') : tr('All lights of this kind outside get this device: one switch turns them all on and they share one button.')}</div>` : ''; })() : '')
        + `<h4>${tr('Show only when')}</h4><div class="g2"><div style="grid-column:1/-1"><label>${tr('Entity (e.g. device_tracker.car)')}</label>${this._edEntityInput('show.entity', el.show?.entity)}</div>`
        + `<div><label>${tr('State')}</label><input data-p="show.state" value="${esc(el.show?.state || '')}" placeholder="${tr('home, on, >20; empty = on')}"></div>${sel('show.not', tr('When the state is'), el.show?.not ? '1' : '', [['', tr('This – show')], ['1', tr('This – hide')]])}</div>`
        + `<label>${tr('Other devices')}</label>${this._edEntities('items', el.items)}<div class="chk" style="margin-top:6px"><label><input type="checkbox" data-a="ochip" ${el.chip ? 'checked' : ''}>${tr('Show a label with its state')}</label></div>`;
      const gErr = el.p?.url && this._L.bld.glbErrors.get(el.p.url);
      if (def.params?.length) h += `<h4>${tr('Properties')}</h4>${gErr ? `<div class="muted" style="color:#ffb27a">${tr('Could not load the 3D model')}: ${esc(gErr)}</div>` : ''}<div class="g2">${def.params.map((p) => this._edParam('p.' + p.k, p, el.p?.[p.k])).join('')}</div>`;
    }
    return h + (kind === 'site' ? '' : actions) + (this._dlists || '');
  }
  _edPath(obj, path, val) { const ks = path.split('.'); let o = obj; for (let i = 0; i < ks.length - 1; i++) { const k = ks[i]; if (o[k] == null) o[k] = /^\d+$/.test(ks[i + 1]) ? [] : {}; o = o[k]; }
    if (val === undefined) delete o[ks[ks.length - 1]]; else o[ks[ks.length - 1]] = val; }
  _edSideChange(e) {
    const t = e.target, E = this._ed, p = t.dataset.p;
    if (t.dataset.a === 'skip' || t.dataset.a === 'blevel') { const el = this._edGet(E.sel), arr = t.dataset.a === 'skip' ? (el.skip ||= []) : (el.levels ||= []), v = t.dataset.v;
      if (t.checked && !arr.includes(v)) arr.push(v); if (!t.checked) arr.splice(arr.indexOf(v), 1); if (t.dataset.a === 'blevel') this._L.bld.syncBasement(E.model, el, true); return this._edCommit('chk'); }
    if (t.dataset.a === 'fcopy') return;
    if (t.dataset.a === 'mfile') { let v = t.value;
      if (v === '__new') { const n = prompt(tr('File name (letters, digits, - and _):'), 'house'); v = n ? n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^[-_]+|-+$/g, '').slice(0, 64) : E.file; }
      E.file = v || ''; return this._edSide(); }
    if (t.dataset.a === 'ochip') { this._edGet(E.sel).chip = t.checked; return this._edCommit('ochip'); }
    if (t.dataset.a === 'auto') { this._edGet(E.sel).auto = t.checked; return this._edCommit('auto'); }
    if (t.dataset.a === 'bauto') { this._edGet(E.sel).auto = t.checked; return this._edCommit('bauto'); }
    if (!p) return;
    let v = t.value;
    if (t.dataset.t === 'n') { v = t.value === '' ? undefined : parseFloat(String(t.value).replace(',', '.')); if (Number.isNaN(v)) return; }
    if (t.dataset.t === 'b') v = t.value === '1';
    if (t.dataset.t === 'kinds') v = [v];
    if (t.dataset.t === 'mat' && v === '#color') v = '#888888';
    if (p === 'north') { const a = (parseFloat(v) || 0) * DEG; E.model.north = [r2(Math.sin(a) * 1000) / 1000, r2(-Math.cos(a) * 1000) / 1000]; return this._edCommit('north'); }
    const root = !E.sel || p.startsWith('site.') || p.startsWith('levels.') || p === 'slab' || p.startsWith('materials.') ? E.model : this._edGet(E.sel);
    if (p.endsWith('.entity') || ['entity', 'temp', 'hum', 'motion', 'camera', 'building'].includes(p.split('.').pop()) || (p === 'level' && E.sel?.kind === 'wall')) v = v.trim() || null;
    const stack = (/^levels\.\d+\.[yh]$/.test(p) || p === 'slab') && v !== undefined, before = stack && new Map(E.model.levels.map((l) => [l.id, l.y]));
    if (stack && (!isFinite(v) || (p.endsWith('.h') && v < 1.5) || (p === 'slab' && (v < 0 || v > 1)))) return this._edSide();
    if (stack && p !== 'slab') E.model.slab = this._L.bld.slabOf(E.model); // storis – iš aukštų prieš pakeitimą
    this._edPath(root, p, v);
    if (stack) this._L.bld.restack(E.model, before, p === 'slab' ? this._edGet(E.sel)?.levels?.[0] : E.model.levels[+p.split('.')[1]]?.id);
    if (this._edGet(E.sel)?.pts && p === 'roof.type') { const b = this._edGet(E.sel), f = this._L.bld.roofPlanes(b); for (const x of b.roof.features) if (x.face && !f.some((q) => q.name === x.face)) x.face = f[0]?.name || 'top'; }
    const structural = /type$|^roof\.type|^roof\.dir|level$|^levels\.|^slab$/.test(p) || t.dataset.t === 'mat';
    if (p.startsWith('levels.') || p === 'slab') { this._edTop(); }
    this._edCommit('field', { keepSide: !structural });
  }
  _edSideClick(e) {
    const t = e.target.closest('[data-a],[data-sel],[data-obj]'); if (!t) return;
    const E = this._ed, m = E.model, el = this._edGet(E.sel), HB = this._L.cat.HB;
    if (t.dataset.obj) { E.tool = 'object'; E.objType = t.dataset.obj; this._edTop(); this._edSide('catalog'); this._edRender(); return; }
    if (t.dataset.sel) return this._edSelect(t.dataset.sel, t.dataset.id);
    const a = t.dataset.a; if (['skip', 'blevel', 'auto', 'bauto', 'ochip', 'mfile', 'fcopy'].includes(a)) return;
    if (a === 'desel') return this._edSelect(null);
    if (a === 'del') return this._edDelete(); if (a === 'dup') return this._edDuplicate();
    if (a === 'sel-site') return this._edSelect('site', 'site');
    if (a === 'add-level') { const n = m.levels.length, top = m.levels.length ? Math.max(...m.levels.map((l) => l.y + l.h)) + this._L.bld.slabOf(m) : 0.15; m.levels.push({ id: this._uid('l'), name: tr('Floor {n}').replace('{n}', n + 1), y: r2(top), h: 2.5 }); this._edTop(); return this._edCommit('lvl'); }
    if (a === 'del-level') { const l = m.levels[+t.dataset.i]; if (m.rooms.some((r) => r.level === l.id) && !confirm(tr('This floor has rooms – they will be removed too. Continue?'))) return;
      for (const k of ['rooms', 'walls', 'doors']) m[k] = m[k].filter((r) => r.level !== l.id);
      const before = new Map(m.levels.map((x) => [x.id, x.y])); for (const b of m.buildings) { const had = b.levels?.includes(l.id); b.levels = (b.levels || []).filter((x) => x !== l.id); if (had) this._L.bld.syncBasement(m, b, true); } m.buildings = m.buildings.filter((b) => !b.group || b.levels.length); m.levels.splice(+t.dataset.i, 1); this._L.bld.restack(m, before); this._edTop(); return this._edCommit('lvl'); }
    if (a === 'link-lights') { const B = this._B, r = B?.roomAt(el), same = m.objects.filter((o) => o !== el && o.type === el.type && (B?.roomAt(o)?.id || null) === (r?.id || null));
      if (!el.entity) return this._toast(tr('Choose the device first'));
      for (const o of same) { o.entity = el.entity; delete o.auto; } this._toast(`${tr('Linked lights:')} ${same.length + 1}`); return this._edCommit('link'); }
    if (a === 'floor-shape') { const id = t.dataset.v, P = el.group ? this._L.bld.partsOf(m, el) : this._L.bld.splitFloors(m, el), part = P.find((x) => x.levels.includes(id)) || el;
      E.level = id; this._focus(id); this._edTop(); this._edSelect('building', part.id);
      this._toast(`${m.levels.find((l) => l.id === id)?.name || ''}: ${tr('drag the corners and walls of this floor; the other floors stay as they are')}`); return this._edCommit('floors'); }
    if (a === 'bfloor-del') { const id = t.dataset.v, L = m.levels.find((l) => l.id === id), alone = !m.buildings.some((x) => !this._L.bld.partsOf(m, el).includes(x) && x.levels?.includes(id));
      if (alone && [...m.rooms, ...m.objects].some((r) => r.level === id) && !confirm(tr('This floor has rooms – they will be removed too. Continue?'))) return;
      this._L.bld.removeFloor(m, el, id); const nb = m.buildings.find((x) => x.id === el.id) || m.buildings.find((x) => el.group && x.group === el.group);
      if (E.level === id) E.level = null; this._edTop(); this._toast(`${tr('Floor removed:')} ${L?.name || ''}`); if (nb) E.sel = { kind: 'building', id: nb.id }; else E.sel = null; return this._edCommit('lvl'); }
    if (a === 'floor-up' || a === 'floor-down') { const below = a === 'floor-down', B = this._L.bld, own = new Set(B.partsOf(m, el).flatMap((p) => p.levels || [])), cnt = m.levels.filter((l) => own.has(l.id) && (below ? l.y < -0.5 : l.y >= -0.5)).length;
      let src = this._edEls.side.querySelector('[data-a=fcopy]')?.value || null; if (below && src && !confirm(tr('Copy the chosen floor into the basement too?'))) src = null;
      const n = cnt + 1, L = B.addFloor(m, el, { below, copyFrom: src, name: below ? (cnt ? `${tr('Basement')} ${n}` : tr('Basement')) : tr('Floor {n}').replace('{n}', m.levels.filter((l) => own.has(l.id) && l.y >= -0.5).length + 1), icon: below ? 'mdi:home-floor-negative-1' : n <= 3 ? `mdi:home-floor-${n}` : 'mdi:home-floor-a' });
      E.level = L.id; this._focus(L.id); this._edTop(); this._toast(`${tr('Floor added:')} ${L.name}`); return this._edCommit('lvl'); }
    if (a === 'to-free') { this._L.bld.toFree(el); return this._edCommit('shape'); }
    if (a === 'split-floors') { const P = this._L.bld.splitFloors(m, el), b = P.find((x) => x.levels.includes(E.level)) || P.find((x) => x.h > 0.05) || P[0]; this._edSelect('building', b.id); return this._edCommit('floors'); }
    if (a === 'merge-floors') { const b = this._L.bld.mergeFloors(m, el); this._edSelect('building', b.id); return this._edCommit('floors'); }
    if (a === 'add-part') { E.wallType = el.group ? 'extLvl' : 'ext'; E.sel = null; this._edSetTool('wall'); return this._edSide(); }
    if (a === 'to-rect') { this._L.bld.toRect(el); return this._edCommit('shape'); }
    if (a === 'wall-ext') { const pts = this._L.bld.dedupe(el.pts, true); if (!this._L.bld.isSimple(pts)) return this._toast(tr('Walls cannot cross each other'));
      m.walls.splice(m.walls.indexOf(el), 1); E.sel = this._edAddOutline(pts); return this._edCommit('shape'); }
    if (a === 'add-feat') { const d = HB.roofFeatures.get(t.dataset.v), R = el.roof, f = { id: this._uid('f'), type: d.id, ...Object.fromEntries((d.params || []).filter((p) => p.d !== undefined && p.d !== '').map((p) => [p.k, p.d])) };
      if (d.vertical) Object.assign(f, { x: 0, z: 0 }); else Object.assign(f, { face: R.type === 'gable' ? (R.dir === 'z' ? 'right' : 'front') : R.type === 'shed' ? R.low : ['flat', 'deck'].includes(R.type) ? 'top' : el.pts ? this._L.bld.roofPlanes(el)[0].name : 'front', u: 0, s: 1.5 });
      R.features.push(f); return this._edCommit('feat'); }
    if (a === 'del-feat') { el.roof.features.splice(+t.dataset.i, 1); return this._edCommit('feat'); }
    if (a === 'add-op') { const d = HB.openings.get(t.dataset.v); el.openings.push({ id: this._uid('o'), side: el.pts ? 'e0' : 'front', type: d.id, at: 0, ...d.d }); return this._edCommit('op'); }
    if (a === 'del-op') { el.openings.splice(+t.dataset.i, 1); return this._edCommit('op'); }
    if (a === 'add-gate') { const L = el.pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - el.pts[i - 1][0], p[1] - el.pts[i - 1][1]) : 0), 0);
      (el.gates ||= []).push({ id: this._uid('g'), at: r2(L / 2), w: Math.min(4, r2(L * 0.6)), type: 'swing2', open: 'left', mode: 'pulse', entity: null }); return this._edCommit('gate'); }
    if (a === 'del-gate') { el.gates.splice(+t.dataset.i, 1); return this._edCommit('gate'); }
    if (a === 'add-ent' || a === 'del-ent') { const path = t.dataset.path, ks = path.split('.'); let arr = el; for (const k of ks) arr = arr[k] ??= [];
      if (a === 'add-ent') arr.push({ entity: '', name: '' }); else arr.splice(+t.dataset.i, 1); return this._edCommit('ent'); }
    if (a === 'del-vertex') { if (el.pts.length > 3) { el.pts.pop(); this._edCommit('v'); } return; }
    if (a === 'del-mat') { m.materials.splice(+t.dataset.i, 1); return this._edCommit('mat'); }
    if (a === 'add-mat-url') { const url = prompt(tr('Texture address (e.g. /local/textures/brick.jpg):')); if (!url) return;
      m.materials.push({ id: this._uid('m'), name: url.split('/').pop().split('.')[0] || tr('Texture'), url, size: 1, kinds: ['wall'], plan: '#999999' }); return this._edCommit('mat'); }
    if (a === 'add-mat-file') return this._edPickImage();
  }
  _edPickImage() {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = async () => { const f = inp.files?.[0]; if (!f) return;
      const img = await createImageBitmap(f), S = 512, k = Math.min(1, S / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); const g = c.getContext('2d'); g.drawImage(img, 0, 0, c.width, c.height);
      const px = g.getImageData(0, 0, c.width, c.height).data; let rr = 0, gg = 0, bb = 0; for (let i = 0; i < px.length; i += 400) { rr += px[i]; gg += px[i + 1]; bb += px[i + 2]; } const n = px.length / 400;
      const plan = '#' + [rr, gg, bb].map((v) => Math.round(v / n).toString(16).padStart(2, '0')).join('');
      this._ed.model.materials.push({ id: this._uid('m'), name: f.name.replace(/\.[^.]+$/, ''), url: c.toDataURL('image/jpeg', 0.82), size: 1, kinds: ['wall'], plan });
      this._edCommit('mat'); this._toast(tr('Texture added – set its size in metres and what it is used for.')); };
    inp.click();
  }
  _edExport() { const blob = new Blob([JSON.stringify(this._ed.model, null, 1)], { type: 'application/json' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = tr('house-model.json'); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
  _edImport() { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
    inp.onchange = async () => { try { const m = JSON.parse(await inp.files[0].text()); if (!m.buildings) throw new Error(tr('this is not a house model')); this._ed.model = this._L.mdl.normalize(m); this._ed.sel = null; this._edCommit('import'); this._edFit(); this._edRender(); }
      catch (e) { alert(tr('Import failed:') + ' ' + e.message); } }; inp.click(); }
  // only this card's configuration is changed (other House Builder cards on the dashboard keep their own model)
  async _saveCardConfig(nc) {
    const h = this._hass, seg = location.pathname.split('/')[1], url_path = seg === 'lovelace' ? null : seg;
    const cfg = await h.callWS({ type: 'lovelace/config', url_path });
    const all = [], visit = (cards) => (cards || []).forEach((c) => { if (c?.type === 'custom:' + TAG) all.push(c); visit(c?.cards); if (c?.card) visit([c.card]); });
    for (const v of cfg.views || []) { visit(v.cards); (v.sections || []).forEach((s) => visit(s.cards)); }
    const me = JSON.stringify(this._raw), mine = all.filter((c) => JSON.stringify(c) === me), target = mine.length ? mine : all.length === 1 ? all : null;
    if (!target) throw new Error(all.length ? tr('this card could not be told apart from the other House Builder cards on the dashboard') : tr('the card was not found in this dashboard\'s configuration'));
    const next = { type: 'custom:' + TAG, ...nc };
    for (const c of target) { for (const k of Object.keys(c)) delete c[k]; Object.assign(c, clone(next)); }
    await h.callWS({ type: 'lovelace/config/save', url_path, config: cfg });
    this._raw = next;
  }
  async _edSave(btn) {
    const E = this._ed, model = E.model, file = this._hbOK ? E.file || '' : ''; btn.disabled = true; btn.textContent = tr('Saving…');
    try {
      if (file) await this._hbWS('model/save', { model_id: file, model });
      const nc = { ...this._config }; delete nc.type;
      if (file) { nc.model_file = file; delete nc.model; } else { delete nc.model_file; nc.model = model; }
      let note = '';
      if (!file || file !== this._config.model_file || this._config.model) {
        try { await this._saveCardConfig(nc); this._config = nc; }
        catch (err) { if (!file) throw err; note = `${tr('Saved to the file, but the card configuration could not be changed')} (${err.message || err.code}). ${tr('Add this to the card:')} model_file: ${file}`; }
      }
      if (file) { this._fileModel = clone(model); this._fileId = file; }
      this._modelSig = JSON.stringify(model);
      try { localStorage.removeItem('hb-draft'); } catch { /* */ }
      this._toast(note || (file ? `${tr('Saved ✓')} · /config/house_builder/${file}.yaml` : tr('Saved ✓')), note ? 15000 : 3500); this._edClose(true);
    } catch (err) { btn.disabled = false; btn.textContent = tr('Error:') + ' ' + (err.message || err.code || err); }
  }

}

// settings shown in the dashboard's card editor
class HouseBuilderCardEditor extends HTMLElement {
  setConfig(c) { this._c = { ...c }; this._render(); }
  set hass(h) { const first = !this._h; this._h = h; if (first) { setLang(h.locale?.language || h.language); h.callWS({ type: 'house_builder/models/list' }).then((l) => { this._files = l.map((x) => x.model_id); this._render(); }, () => { this._files = null; this._render(); }); } }
  _render() {
    if (!this._c) return; const c = this._c, files = this._files, opt = (v, n, cur) => `<option value="${esc(v)}" ${String(cur ?? '') === v ? 'selected' : ''}>${esc(n)}</option>`;
    const fl = [...new Set([...(files || []), ...(c.model_file ? [c.model_file] : [])])].sort();
    this.innerHTML = `<style>.hbe{display:grid;grid-template-columns:1fr 1fr;gap:12px 16px;padding:4px 0}.hbe label{display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--secondary-text-color)}
      .hbe select,.hbe input[type=text]{font:inherit;font-size:14px;padding:8px;border-radius:6px;border:1px solid var(--divider-color,#8884);background:var(--card-background-color,#fff);color:var(--primary-text-color)}
      .hbe .w{grid-column:1/-1}.hbe .note{grid-column:1/-1;font-size:12px;color:var(--secondary-text-color)}.hbe .chk{flex-direction:row;align-items:center;gap:8px;color:var(--primary-text-color)}</style><div class="hbe">
      <label class="w">${tr('House model')}<select data-k="model_file">${fl.map((f) => opt(f, `${f}.yaml`, c.model_file)).join('')}${opt('', c.model ? tr('In the card configuration') : tr('Starting house (not saved yet)'), c.model_file ? 'x' : '')}</select></label>
      <div class="note">${files ? tr('Files in /config/house_builder/. Draw or change the house with the Edit house button on the card.') : tr('The House Builder integration is not installed: the model is kept inside the card configuration.')}</div>
      <label>${tr('Height')}<input type="text" data-k="height" value="${esc(c.height || '')}" placeholder="80vh"></label>
      <label>${tr('Start view')}<input type="text" data-k="start_level" value="${esc(c.start_level || '')}" placeholder="yard"></label>
      <label>${tr('Quality')}<select data-k="quality">${opt('', tr('High'), c.quality)}${opt('low', tr('Low (no shadows)'), c.quality)}</select></label>
      <label>${tr('Weather effects')}<select data-k="effects">${[['', tr('As in the model')], ['auto', tr('Follow HA weather')], ['off', tr('Do not show')], ['rain', tr('Always rain')], ['snow', tr('Always snow')], ['storm', tr('Always thunderstorm')], ['fog', tr('Always fog')]].map(([v, n]) => opt(v, n, c.effects)).join('')}</select></label>
      <label>${tr('Language')}<select data-k="language">${opt('', tr('As in Home Assistant'), c.language)}${languages().map((l) => opt(l, l.toUpperCase(), c.language)).join('')}</select></label>
      <label class="chk"><input type="checkbox" data-k="light_icons" ${c.light_icons === false ? '' : 'checked'}>${tr('Light buttons')}</label></div>`;
    this.querySelector('.hbe').onchange = (e) => {
      const k = e.target.dataset.k; if (!k) return; const n = { ...this._c }, v = e.target.type === 'checkbox' ? e.target.checked : e.target.value.trim();
      if (k === 'light_icons') { if (v) delete n.light_icons; else n.light_icons = false; } else if (v === '') delete n[k]; else n[k] = v;
      if (k === 'model_file' && v) delete n.model; // a file replaces the model kept in the card
      this._c = n; this.dispatchEvent(new CustomEvent('config-changed', { detail: { config: n }, bubbles: true, composed: true }));
    };
  }
}
if (!customElements.get(TAG + '-editor')) customElements.define(TAG + '-editor', HouseBuilderCardEditor);

if (!customElements.get(TAG)) {
  setLang(document.querySelector('home-assistant')?.hass?.language || document.documentElement.lang || navigator.language);
  customElements.define(TAG, HouseBuilderCard);
  (window.customCards ||= []).push({ type: TAG, name: tr('House Builder'), description: tr('A 3D house model you draw yourself: buildings, roofs, windows, surfaces, fences, lights, furniture'), preview: false });
  console.info(`%c HOUSE BUILDER %c v${VERSION} `, 'background:#4fa8ff;color:#000;font-weight:700', 'background:#1d2b4b;color:#fff');
}
