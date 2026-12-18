/* House Builder — modelio → three.js scenos statytojas */
import { HB as HB0, DEG, rng, hashStr } from './hb-catalog.js';
import { tr } from './hb-i18n.js';
import { GLTFLoader } from '../three/GLTFLoader.js';
import {
  R3,
  toWorld,
  toLocal,
  pip,
  outline,
  outlineWorld,
  sidesOf,
  insideB,
  sideInfo,
  segDist,
  offsetPoly,
  clipHalf,
  orient,
  roofPlanes,
  roofBreaks,
} from './hb-geom.js';
export * from './hb-geom.js';
export * from './hb-floors.js';
// kortelė perduoda savo registrą (kad plėtiniai matytųsi ir statytojui)
let HB = HB0;
// GLB / glTF models: loaded once per address, each object gets a copy (geometry and materials are shared)
const glbCache = new Map();
let gltfLoader = null;
export const glbErrors = new Map(); // address → error text (shown in the editor)
function loadGLB(url) {
  let p = glbCache.get(url);
  if (!p) {
    gltfLoader ||= new GLTFLoader();
    p = gltfLoader.loadAsync(url).then((g) => {
      glbErrors.delete(url);
      return g.scene;
    });
    p.catch((e) => {
      glbCache.delete(url);
      glbErrors.set(url, String(e?.message || e).slice(0, 200));
    });
    glbCache.set(url, p);
  }
  return p;
}
export const useRegistry = (h) => {
  if (h) HB = h;
};

function makeTextures(THREE, renderer) {
  const rnd = rng(7);
  const C = (w, h, f) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    f(c.getContext('2d'), w, h);
    return c;
  };
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const T = (canvas, srgb = true) => {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = aniso;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const noise = (g, w, h, n, alpha) => {
    for (let i = 0; i < n; i++) {
      g.fillStyle = rnd() > 0.5 ? `rgba(255,255,255,${alpha * rnd()})` : `rgba(0,0,0,${alpha * rnd()})`;
      g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
    }
  };
  const out = {};
  {
    // brick, 1 m
    const pal = ['#6f7276', '#7e8185', '#8f9296', '#5c5f64', '#a0a2a5', '#4f5257', '#b3b4b6', '#686b70'];
    const S = 512,
      rows = 14,
      cols = 4,
      rh = S / rows,
      cw = S / cols,
      m = 3;
    const draw = (bump) =>
      C(S, S, (g) => {
        g.fillStyle = bump ? '#000' : '#a7a9ac';
        g.fillRect(0, 0, S, S);
        for (let r = 0; r < rows; r++) {
          const off = r % 2 ? cw / 2 : 0;
          for (let c = -1; c < cols; c++) {
            g.fillStyle = bump ? '#e0e0e0' : pal[(rnd() * pal.length) | 0];
            g.fillRect(c * cw + off + m / 2, r * rh + m / 2, cw - m, rh - m);
          }
        }
        if (!bump) noise(g, S, S, 30000, 0.12);
      });
    out.brick = T(draw(false));
    out.brickBump = T(draw(true), false);
  }
  {
    // metal roof tile, 1.05 m
    const S = 256,
      n = 3,
      cs = S / n;
    const c = C(S, S, (g) => {
      for (let r = 0; r < n; r++)
        for (let k = 0; k < n; k++) {
          const x = k * cs,
            y = r * cs;
          const gv = g.createLinearGradient(0, y, 0, y + cs);
          gv.addColorStop(0, '#76818d');
          gv.addColorStop(0.72, '#5a6570');
          gv.addColorStop(0.9, '#2c333b');
          gv.addColorStop(1, '#1b1f25');
          g.fillStyle = gv;
          g.fillRect(x, y, cs, cs);
          const gh = g.createLinearGradient(x, 0, x + cs, 0);
          gh.addColorStop(0, 'rgba(0,0,0,0.3)');
          gh.addColorStop(0.35, 'rgba(255,255,255,0.12)');
          gh.addColorStop(0.6, 'rgba(255,255,255,0.03)');
          gh.addColorStop(1, 'rgba(0,0,0,0.32)');
          g.fillStyle = gh;
          g.fillRect(x, y, cs, cs);
        }
      noise(g, S, S, 3000, 0.05);
    });
    out.roof = T(c);
    out.roofBump = T(c, false);
  }
  {
    // pavers, 1.6 m
    const S = 512,
      u = 32;
    const draw = (bump) =>
      C(S, S, (g) => {
        g.fillStyle = bump ? '#000' : '#232528';
        g.fillRect(0, 0, S, S);
        for (let i = 0; i < S / (2 * u); i++)
          for (let j = 0; j < S / (2 * u); j++) {
            const x = i * 2 * u,
              y = j * 2 * u,
              hz = (i + j) % 2 === 0;
            for (let k = 0; k < 2; k++) {
              const v = (58 + rnd() * 34) | 0;
              g.fillStyle = bump ? '#d8d8d8' : `rgb(${v},${v + 2},${v + 6})`;
              if (hz) g.fillRect(x + 1.5, y + k * u + 1.5, 2 * u - 3, u - 3);
              else g.fillRect(x + k * u + 1.5, y + 1.5, u - 3, 2 * u - 3);
            }
          }
        if (!bump) noise(g, S, S, 20000, 0.1);
      });
    out.paver = T(draw(false));
    out.paverBump = T(draw(true), false);
  }
  const fieldTex = (base, dark, light, n, streak) =>
    T(
      C(256, 256, (g, w, h) => {
        g.fillStyle = base;
        g.fillRect(0, 0, w, h);
        for (let i = 0; i < 400; i++) {
          g.fillStyle = rnd() > 0.5 ? dark.replace('A', (0.12 * rnd()).toFixed(3)) : light.replace('A', (0.1 * rnd()).toFixed(3));
          const r = 4 + rnd() * 22;
          g.beginPath();
          g.arc(rnd() * w, rnd() * h, r, 0, 7);
          g.fill();
        }
        for (let i = 0; i < n; i++) {
          g.fillStyle = rnd() > 0.5 ? dark.replace('A', (0.35 * rnd()).toFixed(3)) : light.replace('A', (0.3 * rnd()).toFixed(3));
          g.fillRect(rnd() * w, rnd() * h, 1, streak ? 2 + rnd() * 3 : 1 + rnd() * 2);
        }
      }),
    );
  out.grass = fieldTex('#6a8a50', 'rgba(25,50,15,A)', 'rgba(160,200,100,A)', 14000, true);
  out.field = fieldTex('#5e6b47', 'rgba(40,40,25,A)', 'rgba(150,150,110,A)', 9000, true);
  out.sand = fieldTex('#9d8d74', 'rgba(70,55,40,A)', 'rgba(210,200,180,A)', 12000, false);
  out.gravel = fieldTex('#d9d6cf', 'rgba(90,90,85,A)', 'rgba(255,255,255,A)', 16000, false);
  const planks = (S, n, base, dv, gap) =>
    T(
      C(S, S, (g) => {
        const ph = S / n;
        for (let i = 0; i < n; i++) {
          const v = (rnd() - 0.5) * dv;
          const c = new THREE.Color(base);
          c.offsetHSL(0, 0, v);
          g.fillStyle = '#' + c.getHexString();
          g.fillRect(0, i * ph, S, ph);
          g.fillStyle = gap;
          g.fillRect(0, i * ph + ph - 1.5, S, 1.5);
          const cut = rnd() * S;
          g.fillRect(cut, i * ph, 1.5, ph);
        }
        noise(g, S, S, 6000, 0.06);
      }),
    );
  out.deck = planks(256, 9, '#6d655b', 0.08, '#2a2622');
  out.wood = planks(256, 12, '#c4a274', 0.07, '#8a6c4a');
  out.slat = T(
    C(128, 128, (g) => {
      for (let i = 0; i < 10; i++) {
        const y = i * 12.8;
        const gr = g.createLinearGradient(0, y, 0, y + 12.8);
        gr.addColorStop(0, '#59616b');
        gr.addColorStop(0.8, '#3c434b');
        gr.addColorStop(1, '#16191d');
        g.fillStyle = gr;
        g.fillRect(0, y, 128, 12.8);
      }
    }),
  );
  out.concrete = T(
    C(256, 128, (g, w, h) => {
      g.fillStyle = '#c3c3bd';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#a9a9a3';
      g.fillRect(0, 0, 10, h);
      g.fillRect(w - 10, 0, 10, h);
      for (let i = 0; i < 6; i++) {
        g.beginPath();
        g.ellipse(24 + i * 42, 22, 14, 10, 0, 0, 7);
        g.fillStyle = '#8f8f8a';
        g.fill();
      }
      g.fillStyle = 'rgba(0,0,0,.08)';
      g.fillRect(0, 44, w, 3);
      g.fillRect(0, 86, w, 3);
      noise(g, w, h, 5000, 0.1);
    }),
  );
  out.solar = T(
    C(256, 384, (g, w, h) => {
      g.fillStyle = '#9aa2ac';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#0a101c';
      g.fillRect(5, 5, w - 10, h - 10);
      const cw = (w - 10) / 6,
        ch = (h - 10) / 10;
      for (let i = 0; i < 6; i++)
        for (let j = 0; j < 10; j++) {
          const gr = g.createLinearGradient(0, 5 + j * ch, 0, 5 + (j + 1) * ch);
          gr.addColorStop(0, '#16213a');
          gr.addColorStop(1, '#0c1324');
          g.fillStyle = gr;
          g.fillRect(6 + i * cw, 6 + j * ch, cw - 2, ch - 2);
        }
    }),
  );
  out.garage = T(
    C(128, 128, (g) => {
      g.fillStyle = '#6189b0';
      g.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 6; i++) {
        g.fillStyle = '#49698a';
        g.fillRect(0, i * 21.3 + 19, 128, 2);
        g.fillStyle = 'rgba(255,255,255,.12)';
        g.fillRect(0, i * 21.3, 128, 2);
      }
    }),
  );
  out.brick_proc = out.brick;
  out.roof_proc = out.roof;
  const tint = (src, color) => {
    const im = src.image,
      c = document.createElement('canvas');
    c.width = im.width;
    c.height = im.height;
    const g = c.getContext('2d');
    g.drawImage(im, 0, 0);
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(im, 0, 0);
    return T(c);
  };
  out.brick_red = tint(out.brick, '#d98a6a');
  out.roof_red = tint(out.roof, '#c4553c');
  return out;
}

// dvišlaitis stogas: antro šlaito (galinio / kairio) sienos aukštis ir kraigo poslinkis nuo vidurio
export const eaves2 = (b) => (b.roof?.type === 'gable' && !b.pts && Number.isFinite(b.roof.h2) ? b.roof.h2 : b.h);
export function gableRidge(b) {
  const R = b.roof,
    tn = Math.tan((R.pitch || 0) * DEG),
    C = R.dir === 'z' ? b.w / 2 : b.d / 2,
    h2 = eaves2(b);
  const c0 = tn > 0.01 ? Math.max(-C + 0.05, Math.min(C - 0.05, (b.h - h2) / (2 * tn))) : 0;
  return { c0, y: b.h + (C - c0) * tn, C, h2 };
}
// roof height (underside, at wall line level) at local point
export function roofY(b, lx, lz) {
  const R = b.roof,
    tn = Math.tan((R.pitch || 0) * DEG),
    h = b.h,
    hw = b.w / 2,
    hd = b.d / 2;
  if (b.pts) {
    const P = roofPlanes(b);
    return P.length ? h + Math.min(...P.map((q) => q.f(lx, lz))) * tn : h;
  }
  switch (R.type) {
    case 'gable': {
      const h2 = eaves2(b);
      return R.dir === 'z' ? Math.min(h + (hw - lx) * tn, h2 + (hw + lx) * tn) : Math.min(h + (hd - lz) * tn, h2 + (hd + lz) * tn);
    }
    case 'hip':
      return h + Math.max(0, Math.min(hd - Math.abs(lz), hw - Math.abs(lx))) * tn;
    case 'shed':
      return h + { back: lz + hd, front: hd - lz, left: lx + hw, right: hw - lx }[R.low || 'back'] * tn;
    default:
      return h;
  }
}
export function ridgeY(b) {
  const R = b.roof,
    tn = Math.tan((R.pitch || 0) * DEG);
  if (R.type === 'gable') return gableRidge(b).y;
  if (R.type === 'hip') return b.h + (Math.min(b.w, b.d) / 2) * tn;
  if (R.type === 'shed') return b.h + (['left', 'right'].includes(R.low) ? b.w : b.d) * tn;
  return b.h + 0.25;
}

// kambariai → pastato dydis (pastatams su auto: true). Langai ir stogo detalės lieka vietoje.
export function syncAutoBuildings(m) {
  for (const r of m.rooms || []) {
    if (r.building !== undefined || !r.pts?.length) continue;
    const c = r.pts.reduce((a, p) => [a[0] + p[0] / r.pts.length, a[1] + p[1] / r.pts.length], [0, 0]);
    const b = (m.buildings || []).find(
      (b) =>
        (b.levels || []).includes(r.level) &&
        (() => {
          const [lx, lz] = toLocal(b, ...c);
          return insideB(b, lx, lz, 0.05);
        })(),
    );
    r.building = b ? b.id : null;
  }
  for (const b of m.buildings || []) {
    if (!b.auto || b.pts) continue;
    const pts = (m.rooms || []).filter((r) => r.building === b.id && r.pts?.length >= 3).flatMap((r) => r.pts.map((p) => toLocal(b, ...p)));
    if (!pts.length) continue;
    const xs = pts.map((p) => p[0]),
      zs = pts.map((p) => p[1]);
    const x1 = Math.min(...xs),
      x2 = Math.max(...xs),
      z1 = Math.min(...zs),
      z2 = Math.max(...zs);
    const cx = R3((x1 + x2) / 2),
      cz = R3((z1 + z2) / 2),
      w = R3(x2 - x1),
      d = R3(z2 - z1);
    if (Math.abs(cx) < 1e-3 && Math.abs(cz) < 1e-3 && Math.abs(w - b.w) < 1e-3 && Math.abs(d - b.d) < 1e-3) continue;
    for (const o of b.openings || []) o.at = R3(o.at + ({ front: -cx, back: cx, right: cz, left: -cz }[o.side] || 0));
    for (const f of b.roof?.features || []) {
      if (f.x !== undefined && f.face === undefined) {
        f.x = R3(f.x - cx);
        f.z = R3((f.z || 0) - cz);
      } else f.u = R3((f.u || 0) + ({ front: -cx, top: -cx, back: cx, right: cz, left: -cz }[f.face] || 0));
    }
    const [nx, nz] = toWorld(b, cx, cz);
    b.x = R3(nx);
    b.z = R3(nz);
    b.w = w;
    b.d = d;
  }
  return m;
}

export class Builder {
  constructor(THREE, renderer, opts = {}) {
    this.T = THREE;
    this.r = renderer;
    this.opts = opts;
    this.clip = opts.clip || new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e4);
    this.tex = makeTextures(THREE, renderer);
    this._matCache = new Map();
    this._texCache = new Map();
    this.maxLights = opts.maxLights ?? 28;
    this.snow = { value: 0 }; // sniego danga ant lauko paviršių (0…1)
  }
  setPhotoTextures(P) {
    if (!P) return;
    const T = this.T,
      loader = new T.TextureLoader(),
      X = this.tex;
    for (const [key, bump] of [
      ['brick', 'brickBump'],
      ['roof', 'roofBump'],
      ['paver', 'paverBump'],
      ['grass', null],
    ]) {
      const d = P[key];
      if (!d) continue;
      const t = loader.load(d.url);
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.colorSpace = T.SRGBColorSpace;
      t.anisotropy = 8;
      X[key] = t;
      X[key].userData = { size: d.size };
      if (bump) X[key + '_nobump'] = true;
    }
  }

  /* ---------- materials ---------- */
  matDef(id) {
    if (!id) return null;
    if (typeof id === 'string' && id[0] === '#') return { id, color: id };
    return this.custom?.get(id) || HB.materials.get(id) || null;
  }
  texFor(def) {
    const T = this.T;
    if (def.url) {
      let t = this._texCache.get(def.url);
      if (!t) {
        t = new T.TextureLoader().load(def.url, () => this.opts.onTexture?.());
        t.wrapS = t.wrapT = T.RepeatWrapping;
        t.colorSpace = T.SRGBColorSpace;
        t.anisotropy = 8;
        this._texCache.set(def.url, t);
      }
      return t;
    }
    return def.tex ? this.tex[def.tex] : null;
  }
  mat(id, o = {}) {
    const key = JSON.stringify([id, o]);
    let m = this._matCache.get(key);
    if (m) return m;
    const T = this.T,
      def = this.matDef(id) || { color: '#888888' };
    const p = { roughness: o.rough ?? def.rough ?? 0.8, metalness: o.metal ?? def.metal ?? 0 };
    const base = this.texFor(def);
    if (base) {
      const t = base.clone();
      if (base.image) t.needsUpdate = true;
      const ps = base.userData?.size,
        sz = def.size || 1;
      if (def.unit) t.repeat.set(1, 1);
      else if (ps && def.tex) t.repeat.set(1 / ps[0], 1 / ps[1]);
      else {
        const s2 = def.size2 || sz;
        t.repeat.set(1 / sz, 1 / s2);
      }
      p.map = t;
      const bump = def.bump && !this.tex[def.tex + '_nobump'] ? this.tex[def.bump] : null;
      if (bump) {
        const b = bump.clone();
        if (bump.image) b.needsUpdate = true;
        b.repeat.copy(t.repeat);
        p.bumpMap = b;
        p.bumpScale = def.bumpScale ?? 1;
      }
      if (def.color) p.color = def.color;
    } else p.color = def.color || '#888888';
    if (o.emissive) {
      p.emissive = o.emissive;
      p.emissiveIntensity = 0;
    }
    if (o.transparent) {
      p.transparent = true;
      p.opacity = o.transparent;
    }
    if (o.flat) p.flatShading = true;
    m = new T.MeshStandardMaterial(p);
    if (o.side === 2 || o.clip) m.side = T.DoubleSide;
    if (o.clip) {
      m.clippingPlanes = [this.clip];
      m.clipShadows = true;
    }
    if (o.snow || !o.clip) {
      // į viršų atsukti lauko paviršiai pasidengia sniegu
      m.customProgramCacheKey = () => 'hb-snow';
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uHbSnow = this.snow;
        sh.vertexShader =
          'varying vec3 vHbN;\n' +
          sh.vertexShader.replace(
            '#include <beginnormal_vertex>',
            '#include <beginnormal_vertex>\nvHbN = mat3(modelMatrix) * objectNormal;',
          );
        sh.fragmentShader =
          'varying vec3 vHbN; uniform float uHbSnow;\n' +
          sh.fragmentShader.replace(
            '#include <color_fragment>',
            '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(.9, .93, .97), uHbSnow * smoothstep(.3, .8, normalize(vHbN).y));',
          );
      };
    }
    this._matCache.set(key, m);
    return m;
  }
  glass(room) {
    const k = room || '_none';
    let g = this.res.glass[k];
    if (!g) {
      g = new this.T.MeshStandardMaterial({
        color: 0x1b2633,
        roughness: 0.06,
        metalness: 0.3,
        envMapIntensity: 1.5,
        emissive: 0xffc47e,
        emissiveIntensity: 0,
        side: this.T.DoubleSide,
      });
      g.clippingPlanes = [this.clip];
      g.userData.glass = true;
      {
        g.color.set(0x9fb8c8);
        g.transparent = true;
        g.opacity = 0.22;
        g.depthWrite = false;
        g.userData.clear = true;
      }
      this.res.glass[k] = g;
    }
    return g;
  }

  /* ---------- geometry helpers ---------- */
  box(x1, y1, z1, x2, y2, z2) {
    return new this.T.BoxGeometry(Math.max(1e-4, x2 - x1), Math.max(1e-4, y2 - y1), Math.max(1e-4, z2 - z1)).translate(
      (x1 + x2) / 2,
      (y1 + y2) / 2,
      (z1 + z2) / 2,
    );
  }
  cyl(r1, r2, h, s = 12) {
    return new this.T.CylinderGeometry(r1, r2, h, s);
  }
  wuv(geo, s = 1) {
    const p = geo.attributes.position,
      n = geo.attributes.normal,
      uv = geo.attributes.uv;
    if (!uv) return geo;
    for (let i = 0; i < p.count; i++) {
      const ax = Math.abs(n.getX(i)),
        ay = Math.abs(n.getY(i)),
        az = Math.abs(n.getZ(i));
      let u, v;
      if (ay >= ax && ay >= az) {
        u = p.getX(i);
        v = p.getZ(i);
      } else if (ax >= az) {
        u = p.getZ(i);
        v = p.getY(i);
      } else {
        u = p.getX(i);
        v = p.getY(i);
      }
      uv.setXY(i, u / s, v / s);
    }
    uv.needsUpdate = true;
    return geo;
  }
  merge(geos) {
    const T = this.T;
    let n = 0;
    const parts = geos.map((g0) => {
      const g = g0.index ? g0.toNonIndexed() : g0;
      n += g.attributes.position.count;
      return g;
    });
    const hasUv = parts.every((g) => g.attributes.uv);
    const P = new Float32Array(n * 3),
      N = new Float32Array(n * 3),
      U = hasUv ? new Float32Array(n * 2) : null;
    let o = 0;
    for (const g of parts) {
      P.set(g.attributes.position.array, o * 3);
      N.set(g.attributes.normal.array, o * 3);
      if (U) U.set(g.attributes.uv.array, o * 2);
      o += g.attributes.position.count;
    }
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.BufferAttribute(P, 3));
    out.setAttribute('normal', new T.BufferAttribute(N, 3));
    if (U) out.setAttribute('uv', new T.BufferAttribute(U, 2));
    return out;
  }
  shapeGeo(pts, holes = [], depth = 0) {
    const T = this.T,
      s = new T.Shape();
    pts.forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z)));
    for (const hp of holes) {
      const p = new T.Path();
      hp.forEach(([x, z], i) => (i ? p.lineTo(x, -z) : p.moveTo(x, -z)));
      s.holes.push(p);
    }
    const g = depth > 0 ? new T.ExtrudeGeometry(s, { depth, bevelEnabled: false }) : new T.ShapeGeometry(s, 24);
    g.rotateX(-Math.PI / 2);
    return g;
  }
  // ExtrudeGeometry sienai: išorinis paviršius (z = gylis) → 0 grupė, vidinis (z = 0) → 1 grupė
  splitFaces(geo, depth) {
    const g = geo.index ? geo.toNonIndexed() : geo,
      P = g.attributes.position,
      n = P.count / 3,
      cls = [];
    for (let i = 0; i < n; i++) {
      const z = (P.getZ(3 * i) + P.getZ(3 * i + 1) + P.getZ(3 * i + 2)) / 3,
        flat = Math.abs(P.getZ(3 * i) - P.getZ(3 * i + 1)) < 1e-4 && Math.abs(P.getZ(3 * i) - P.getZ(3 * i + 2)) < 1e-4;
      cls.push(flat && z < depth / 2 ? 1 : 0);
    }
    const order = [...Array(n).keys()].sort((a, c) => cls[a] - cls[c]);
    for (const name of Object.keys(g.attributes)) {
      const A = g.attributes[name],
        sz = A.itemSize,
        src = A.array,
        dst = new src.constructor(src.length);
      order.forEach((ti, k) => dst.set(src.subarray(ti * 3 * sz, ti * 3 * sz + 3 * sz), k * 3 * sz));
      A.array.set(dst);
      A.needsUpdate = true;
    }
    const n0 = cls.filter((c) => c === 0).length;
    geo.clearGroups();
    geo.addGroup(0, n0 * 3, 0);
    geo.addGroup(n0 * 3, (n - n0) * 3, 1);
    return geo;
  }
  bar(a, b, sy, sz, mat, parent) {
    // box between 3D points a→b
    const T = this.T,
      A = new T.Vector3(...a),
      B = new T.Vector3(...b),
      d = B.clone().sub(A),
      len = d.length();
    if (len < 1e-4) return;
    const m = new T.Mesh(new T.BoxGeometry(len, sy, sz), mat);
    m.position.copy(A).add(B).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new T.Vector3(1, 0, 0), d.normalize());
    m.castShadow = true;
    parent.add(m);
    return m;
  }
  add(geo, mat, parent, cast = true, recv = true) {
    const m = new this.T.Mesh(geo, mat);
    m.castShadow = cast && !mat?.userData?.glass;
    m.receiveShadow = recv;
    (parent || this.res.root).add(m);
    return m;
  }

  /* ---------- build ---------- */
  build(model) {
    const T = this.T;
    this.dispose();
    const sig = JSON.stringify(model.materials || []);
    if (sig !== this._customSig) {
      this._customSig = sig;
      for (const m of this._matCache.values()) m.dispose();
      this._matCache.clear();
    }
    this.custom = new Map((model.materials || []).map((m) => [m.id, m]));
    const root = new T.Group();
    root.name = 'hb-root';
    this.res = {
      root,
      emitters: [],
      glass: {},
      pick: [],
      gates: [],
      markers: [],
      rooms: [],
      levelGroups: {},
      objects: {},
      buildings: {},
      lights: 0,
      caps: [],
      roofs: [],
    };
    this._caps = new Map();
    this.model = model;
    const levels = Object.fromEntries((model.levels || []).map((l) => [l.id, l]));
    this.levels = levels;
    this.buildGround(model);
    model.surfaces.forEach((s, i) => this.buildSurface(s, i));
    for (const b of model.buildings) this.safe(() => this.buildBuilding(b), 'building ' + (b.name || b.id));
    this.safe(() => this.interiorWalls({ x: 0, z: 0, rot: 0, w: 1e4, d: 1e4, h: 1e3, roof: { type: 'none' } }, root), 'walls');
    for (const f of model.fences) this.safe(() => this.buildFence(f), 'fence ' + (f.name || f.id));
    for (const o of model.objects) this.safe(() => this.buildObject(o), 'object ' + o.id);
    for (const l of model.levels || []) {
      const g = new T.Group();
      g.visible = false;
      root.add(g);
      this.res.levelGroups[l.id] = g;
    }
    for (const r of model.rooms) this.safe(() => this.buildRoom(r), 'room ' + r.id);
    return this.res;
  }
  safe(fn, what) {
    try {
      fn();
    } catch (e) {
      console.warn('house-builder: could not build', what, e);
      (this.res.errors ||= []).push(what + ': ' + e.message);
    }
  }
  dispose() {
    if (!this.res) return;
    this.res.root.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.isLight && o.dispose) o.dispose();
    });
    for (const g of Object.values(this.res.glass)) g.dispose();
    for (const e of this.res.emitters) {
      e.mat?.dispose();
      e.halo?.dispose();
      e.screen?.tx.dispose();
    }
    this.res.root.removeFromParent();
  }

  buildGround(m) {
    const pts = m.site.pts;
    if (!pts || pts.length < 3) return;
    const holes = m.buildings.filter((b) => b.basement > 0).map(outlineWorld);
    let g;
    try {
      g = this.shapeGeo(pts, holes);
    } catch {
      g = this.shapeGeo(pts);
    }
    this.add(this.wuv(g), this.mat(m.site.ground || 'grass'), null, false, true);
    const soil = this.mat('#4a3f33', { rough: 1 });
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i],
        b = pts[(i + 1) % pts.length];
      this.bar([a[0], -0.45, a[1]], [b[0], -0.45, b[1]], 0.9, 0.08, soil, this.res.root);
    }
  }

  buildSurface(s, i) {
    if (!s.pts || s.pts.length < 3) return;
    const y = 0.004 + 0.0025 * i,
      h = +s.h || 0;
    const g = h > 0 ? this.shapeGeo(s.pts, [], h) : this.shapeGeo(s.pts);
    if (!h) g.translate(0, y, 0);
    const m = this.add(this.wuv(g), this.mat(s.mat || 'paver'), null, h > 0, true);
    m.userData.pick = { kind: 'surface', id: s.id };
  }

  /* --- buildings --- */
  buildBuilding(b) {
    const T = this.T,
      g = new T.Group();
    g.position.set(b.x, 0, b.z);
    g.rotation.y = -(b.rot || 0) * DEG;
    this.res.root.add(g);
    this.res.buildings[b.id] = g;
    const wallM = this.mat(b.wall || 'brick', { clip: true });
    const t = b.t || 0.3;
    // walls
    const sides = sidesOf(b),
      poly = !!b.pts,
      P = outline(b),
      skipped = (s) => !!b.skip?.includes(s);
    for (const [idx, side] of sides.entries()) {
      if (skipped(side) || b.h <= (b.base || 0) + 0.05) continue;
      const si = sideInfo(b, side),
        L = si.len / 2;
      // laisvo kontūro kampai suleidžiami įstrižai: k = tg(posūkis / 2); z – nuo išorinio paviršiaus į išorę
      const mk = (j, s) => {
        if (!poly || skipped(s)) return 0;
        const n2 = sideInfo(b, s).n,
          cr = si.n[0] * n2[1] - si.n[1] * n2[0],
          dt = si.n[0] * n2[0] + si.n[1] * n2[1];
        return Math.max(-3, Math.min(3, (-cr * j) / Math.max(0.05, 1 + dt)));
      };
      const kR = mk(1, sides[(idx + 1) % sides.length]),
        kL = mk(-1, sides[(idx + sides.length - 1) % sides.length]);
      const miter =
        poly &&
        ((geo, z0 = 0) => {
          const p = geo.attributes.position;
          for (let i = 0; i < p.count; i++) {
            const u = p.getX(i),
              z = p.getZ(i) - z0;
            if (Math.abs(u - L) < 1e-4) p.setX(i, u + z * kR);
            else if (Math.abs(u + L) < 1e-4) p.setX(i, u - z * kL);
          }
          return geo;
        });
      const inL = -L + Math.max(0, t * kL),
        inR = L - Math.max(0, t * kR);
      const top = (u) => {
        const lx = si.c[0] + si.u[0] * u,
          lz = si.c[1] + si.u[1] * u;
        return roofY(b, lx, lz);
      };
      const base = b.base || 0;
      const sh = new T.Shape();
      sh.moveTo(-L, base);
      sh.lineTo(L, base);
      sh.lineTo(L, top(L));
      const brk = poly
        ? roofBreaks(b, si)
        : b.roof.type === 'gable'
          ? (() => {
              const k = b.roof.dir === 'z' ? 0 : 1;
              if (Math.abs(si.u[k]) < 0.5) return [];
              const u = (gableRidge(b).c0 - si.c[k]) / si.u[k];
              return Math.abs(u) < L ? [u] : [];
            })()
          : b.roof.type === 'hip'
            ? [0]
            : [];
      for (const u of [...brk].reverse()) sh.lineTo(u, top(u));
      sh.lineTo(-L, top(-L));
      sh.closePath();
      const ops = (b.openings || []).filter((o) => o.side === side);
      const valid = [];
      for (const o of ops) {
        const od = HB.openings.get(o.type) || HB.openings.get('window');
        const w = o.w ?? od.d.w,
          h = o.h ?? od.d.h,
          sill = o.sill ?? od.d.sill,
          u1 = o.at - w / 2,
          u2 = o.at + w / 2;
        if (u1 < inL + 0.05 || u2 > inR - 0.05 || sill < base || sill + h > Math.min(top(u1), top(u2), top(o.at)) - 0.04) {
          (this.res.warn ||= []).push(
            `${b.name}: ${tr('opening does not fit in the wall')} (${tr(od.name)}, ${poly ? tr('Wall') + ' ' + (idx + 1) : tr({ front: 'Front', back: 'Back', left: 'Left', right: 'Right' }[side])})`,
          );
          continue;
        }
        const p = new T.Path();
        p.moveTo(u1, sill);
        p.lineTo(u1, sill + h);
        p.lineTo(u2, sill + h);
        p.lineTo(u2, sill);
        p.closePath();
        sh.holes.push(p);
        valid.push({ o, od, w, h, sill });
      }
      const geo = new T.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false, curveSegments: 1 });
      const M = new T.Matrix4().makeBasis(new T.Vector3(si.u[0], 0, si.u[1]), new T.Vector3(0, 1, 0), new T.Vector3(si.n[0], 0, si.n[1]));
      M.setPosition(si.c[0] - si.n[0] * t, 0, si.c[1] - si.n[1] * t);
      this.splitFaces(geo, t);
      if (miter) miter(geo, t);
      geo.applyMatrix4(M);
      this.wuv(geo);
      const wm = this.add(geo, [wallM, this.mat(b.inner || '#efede8', { clip: true, rough: 0.95 })], g);
      wm.userData.pick = { kind: 'building', id: b.id };
      for (const lid of base
        ? b.levels || []
        : new Set([...(b.levels || []), ...(b.group ? Object.keys(this.levels).filter((k) => this.levels[k].y < -0.5) : [])])) {
        const Lv = this.levels[lid];
        if (!Lv) continue;
        const cy = Lv.y + Lv.h;
        const ok = (u) =>
          (cy < 0 ? b.basement > 0 && cy > -b.basement : top(u) >= cy + 0.01) &&
          !valid.some((v) => u > v.o.at - v.w / 2 && u < v.o.at + v.w / 2 && cy > v.sill && cy < v.sill + v.h);
        this.capRuns(-L, L, ok, (u1, u2) => this.capBox(u1, u2, cy, 0, t, M, lid, g, miter && ((q) => miter(q, t))));
      }
      // plinth, interrupted by low openings
      if (b.plinth > 0 && !base) {
        const pm = this.mat(b.plinthColor || '#2c2f34', { clip: true, rough: 0.8 });
        const cuts = valid
          .filter((v) => v.sill < b.plinth)
          .map((v) => [v.o.at - v.w / 2, v.o.at + v.w / 2])
          .sort((a, c) => a[0] - c[0]);
        const ex = side === 'front' || side === 'back' ? 0.03 : 0;
        let u = -L - ex;
        const segs = [];
        for (const [a, c] of cuts) {
          if (a > u) segs.push([u, a]);
          u = Math.max(u, c);
        }
        const uEnd = L + ex;
        if (uEnd > u) segs.push([u, uEnd]);
        for (const [a, c] of segs) {
          const pg = this.box(a, -0.05, -t + 0.01, c, b.plinth, 0.03);
          if (miter) miter(pg);
          pg.applyMatrix4(new T.Matrix4().copy(M).setPosition(si.c[0], 0, si.c[1]));
          this.add(pg, pm, g);
        }
      }
      // openings
      for (const v of valid) {
        const og = new T.Group();
        og.matrixAutoUpdate = false;
        og.matrix.copy(M).setPosition(si.c[0] + si.u[0] * v.o.at, v.sill, si.c[1] + si.u[1] * v.o.at);
        g.add(og);
        const ctx = this.ctx(og, 'op' + b.id + v.o.id);
        v.od.build(ctx, v.o, v.w, v.h, t);
      }
    }
    // basement shell + slabs
    const conc = this.mat('#8c8c88', { clip: true, rough: 0.95 });
    if (b.basement > 0) {
      const bd = b.basement;
      this.add(this.shapeGeo(P, [offsetPoly(P, -t)], bd - 0.05).translate(0, -bd, 0), conc, g);
      this.add(this.shapeGeo(P, [], 0.15).translate(0, -bd - 0.15, 0), conc, g);
    }
    this.interiorWalls(b, g);
    const slab = this.mat('#777a7e', { clip: true, rough: 0.9 });
    for (const lid of b.levels || []) {
      const L = this.levels[lid];
      if (!L || L.y < -0.5) continue;
      const holes = this.stairHoles(L.y, b),
        rect = offsetPoly(P, -t);
      let sg;
      try {
        sg = this.shapeGeo(rect, holes, 0.2);
      } catch {
        sg = this.shapeGeo(rect, [], 0.2);
      }
      sg.translate(0, L.y - 0.2, 0);
      this.add(sg, slab, g);
    }
    const rg = new T.Group();
    g.add(rg);
    this.res.roofs.push({ group: rg, levels: b.levels || [] });
    this.buildRoof(b, rg);
  }

  // laisvai nubrėžtos vidinės sienos: kuriam pastatui priklauso (null – stovi atskirai)
  // aukštai, kuriuose siena w priklauso pastatui own (kiekviename aukšte gali būti kita pastato dalis)
  wallLevels(w, own) {
    const a = w.pts[0],
      c = w.pts[1],
      m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2],
      In = (this.model.buildings || []).filter((b) => insideB(b, ...toLocal(b, ...m), 0.02)),
      g = (this.model.levels || []).find((x) => x.y >= -0.5)?.id;
    const ls = w.level ? [w.level] : [...new Set(In.flatMap((b) => (b.levels?.length ? b.levels : [g])))];
    if (!ls.length) ls.push(g);
    return ls.filter((l) => ((In.find((b) => b.levels?.includes(l)) || In.find((b) => !b.levels?.length))?.id ?? null) === own);
  }
  // vidinės sienos: kambarių kraštai (bendri kaimyniniams kambariams) ir nubrėžtos sienos (model.walls)
  interiorWalls(b, g) {
    const T = this.T,
      own = b.id ?? null,
      rooms = own === null ? [] : (this.model.rooms || []).filter((r) => r.building === b.id && r.pts?.length >= 3);
    const walls = (this.model.walls || []).filter((w) => w.pts?.length >= 2 && this.wallLevels(w, own).length);
    if (!rooms.length && !walls.length) return;
    const P = outline(b),
      e = 0.04,
      DEF = '#efede8',
      onEdge = (q, a, c, tol = e) => segDist(q, a, c).d < tol;
    const isExt = (a, c) =>
      own !== null &&
      P.some((p, i) => {
        const q = P[(i + 1) % P.length];
        return onEdge(a, p, q) && onEdge(c, p, q);
      });
    const line = (a, c) => {
      let dx = c[0] - a[0],
        dz = c[1] - a[1];
      const len = Math.hypot(dx, dz);
      if (len < 0.05) return null;
      dx /= len;
      dz /= len;
      if (dx < -1e-6 || (Math.abs(dx) < 1e-6 && dz < 0)) {
        dx = -dx;
        dz = -dz;
      }
      const t1 = a[0] * dx + a[1] * dz,
        t2 = c[0] * dx + c[1] * dz;
      return { dx, dz, off: -dz * a[0] + dx * a[1], a: t1, c: t2, iv: [Math.min(t1, t2), Math.max(t1, t2)] };
    };
    const lvls = [...new Set([...rooms.map((r) => r.level), ...walls.flatMap((w) => this.wallLevels(w, own))])]
      .map((id) => this.levels[id])
      .filter(Boolean)
      .sort((a, c) => a.y - c.y);
    for (const L of lvls) {
      const above = (b.levels || [])
        .map((id) => this.levels[id])
        .filter((x) => x && x.y > L.y + 0.5)
        .sort((a, c) => a.y - c.y)[0];
      const yTop = above ? above.y - 0.2 : L.y + L.h + (own === null ? 0 : 0.5),
        cutY = L.y + L.h,
        drawn = [],
        groups = new Map();
      const doors = (this.model.doors || []).filter((d) => d.level === L.id).map((d) => ({ d, p: toLocal(b, d.x, d.z) }));
      for (const w of walls) {
        if (!this.wallLevels(w, own).includes(L.id)) continue;
        const Q = w.pts.map((p) => toLocal(b, ...p)),
          n = Q.length,
          ti = w.t || 0.12,
          closed = n > 3 && Math.hypot(Q[0][0] - Q[n - 1][0], Q[0][1] - Q[n - 1][1]) < 0.02;
        // ties lūžiais sienos pratęsiamos, kad kampe neliktų tarpo
        const join = (p, q, r) => {
          const a = [q[0] - p[0], q[1] - p[1]],
            c = [r[0] - q[0], r[1] - q[1]],
            k = Math.hypot(...a) * Math.hypot(...c) || 1,
            cs = (a[0] * c[0] + a[1] * c[1]) / k,
            sn = Math.abs(a[0] * c[1] - a[1] * c[0]) / k;
          return Math.min(ti, (ti / 2) * (sn / Math.max(0.05, 1 + cs)));
        };
        for (let i = 0; i < n - 1; i++) {
          if (isExt(Q[i], Q[i + 1])) continue;
          const l = line(Q[i], Q[i + 1]);
          if (!l) continue;
          const s = i > 0 ? join(Q[i - 1], Q[i], Q[i + 1]) : closed ? join(Q[n - 2], Q[0], Q[1]) : 0,
            f = i < n - 2 ? join(Q[i], Q[i + 1], Q[i + 2]) : closed ? join(Q[n - 2], Q[0], Q[1]) : 0,
            up = l.c > l.a;
          drawn.push({
            ...l,
            iv: [[l.iv[0] - (up ? s : f), l.iv[1] + (up ? f : s)]],
            ti,
            mat: w.mat || DEF,
            pick: { kind: 'wall', id: w.id },
          });
        }
      }
      for (const r of rooms.filter((x) => x.level === L.id)) {
        const Q = r.pts.map((p) => toLocal(b, ...p));
        for (let i = 0; i < Q.length; i++) {
          const a = Q[i],
            c = Q[(i + 1) % Q.length];
          if (isExt(a, c)) continue;
          const l = line(a, c);
          if (!l) continue;
          const key = Math.round(Math.atan2(l.dz, l.dx) * 500) + '|' + Math.round(l.off * 40);
          if (!groups.has(key))
            groups.set(key, { dx: l.dx, dz: l.dz, off: l.off, iv: [], ti: 0.12, mat: DEF, pick: { kind: 'building', id: b.id } });
          groups.get(key).iv.push(l.iv);
        }
      }
      for (const gr of [...drawn, ...groups.values()]) {
        const ti = gr.ti,
          m = this.mat(gr.mat, { clip: true, rough: 0.95 });
        const iv = gr.iv.sort((p, q) => p[0] - q[0]);
        let merged = [];
        for (const x of iv) {
          const last = merged[merged.length - 1];
          if (last && x[0] <= last[1] + 0.02) last[1] = Math.max(last[1], x[1]);
          else merged.push([...x]);
        }
        // kur jau nubrėžta siena, kambario kraštas antros nestato
        if (gr.pick.kind !== 'wall')
          for (const w of drawn)
            if (Math.abs(w.dx * gr.dz - w.dz * gr.dx) < 0.01 && Math.abs(w.off - gr.off) < 0.06)
              merged = merged.flatMap(([p, q]) =>
                w.iv[0][1] <= p || w.iv[0][0] >= q
                  ? [[p, q]]
                  : [
                      [p, w.iv[0][0]],
                      [w.iv[0][1], q],
                    ].filter(([x, y]) => y - x > 0.08),
              );
        const at = (t) => [t * gr.dx - gr.off * gr.dz, t * gr.dz + gr.off * gr.dx];
        // galas ant išorinės sienos baigiasi jos viduje, ne fasado paviršiuje
        if (own !== null) {
          const hit = (t) => P.some((p, i) => onEdge(at(t), p, P[(i + 1) % P.length], 0.1)),
            bk = (b.t || 0.3) * 0.6;
          merged = merged.map(([p, q]) => [hit(p) ? p + bk : p, hit(q) ? q - bk : q]).filter(([p, q]) => q - p > 0.05);
        }
        const n = new T.Vector3(-gr.dz, 0, gr.dx),
          M = new T.Matrix4().makeBasis(new T.Vector3(gr.dx, 0, gr.dz), new T.Vector3(0, 1, 0), n);
        M.setPosition(n.clone().multiplyScalar(gr.off - ti / 2));
        const topAt = (t) => Math.max(L.y + 0.3, Math.min(yTop, roofY(b, ...at(t)) - 0.12));
        for (const [t1, t2] of merged) {
          // durys šioje sienoje
          const ds = doors
            .map(({ d, p }) => ({ d, t: p[0] * gr.dx + p[1] * gr.dz, dist: Math.abs(-gr.dz * p[0] + gr.dx * p[1] - gr.off) }))
            .filter((x) => x.dist < 0.25 && x.t > t1 + 0.1 && x.t < t2 - 0.1)
            .map((x) => ({ ...x, w: Math.min(x.d.w || 0.9, t2 - t1 - 0.1), h: x.d.h || 2.05 }))
            .sort((p, q) => p.t - q.t);
          const pieces = [];
          let cur = t1;
          for (const x of ds) {
            const a = Math.max(cur, x.t - x.w / 2),
              c = Math.min(t2, x.t + x.w / 2);
            if (a > cur + 0.01) pieces.push([cur, a, L.y]);
            pieces.push([a, c, L.y + x.h]);
            cur = c;
          }
          if (t2 > cur + 0.01) pieces.push([cur, t2, L.y]);
          for (const [a, c, y0] of pieces) {
            const N = Math.max(2, Math.ceil((c - a) / 0.5)),
              top = [];
            for (let k = 0; k <= N; k++) {
              const t = a + ((c - a) * k) / N;
              top.push([t, topAt(t)]);
            }
            if (top.every(([, y]) => y <= y0 + 0.02)) continue;
            const sh = new T.Shape();
            sh.moveTo(a, y0);
            sh.lineTo(c, y0);
            for (let k = N; k >= 0; k--) sh.lineTo(top[k][0], Math.max(y0 + 0.02, top[k][1]));
            sh.closePath();
            const geo = new T.ExtrudeGeometry(sh, { depth: ti, bevelEnabled: false, curveSegments: 1 });
            geo.applyMatrix4(M);
            this.wuv(geo);
            this.add(geo, m, g).userData.pick = gr.pick;
            // pjūvio užpildas
            if (cutY > y0)
              this.capRuns(
                a,
                c,
                (t) => topAt(t) >= cutY + 0.01,
                (u1, u2) => this.capBox(u1, u2, cutY, 0, ti, M, L.id, g),
              );
          }
          for (const x of ds) this.doorLeaf(x, L, M, ti, g);
        }
      }
    }
  }
  // tęstinės atkarpos, kuriose sąlyga tenkinama
  capRuns(a, c, ok, fn, n0 = 4) {
    const N = Math.max(n0, Math.ceil((c - a) / 0.1));
    let s = null;
    for (let k = 0; k <= N; k++) {
      const t = a + ((c - a) * k) / N,
        v = ok(t);
      if (v && s === null) s = t;
      if ((!v || k === N) && s !== null) {
        const e2 = v ? t : a + ((c - a) * (k - 1)) / N;
        if (e2 - s > 0.02) fn(s, e2);
        s = null;
      }
    }
  }
  capBox(u1, u2, y, z1, z2, M, levelId, g, adj) {
    const grp = this.capGroup(levelId, g),
      geo = this.box(u1, y - 0.03, z1, u2, y - 0.004, z2);
    if (adj) adj(geo);
    geo.applyMatrix4(M);
    const mm = this.add(geo, this.mat('#2b2e33', { rough: 0.9 }), grp, false, false);
    mm.userData.cap = true;
  }
  capGroup(levelId, g) {
    const key = levelId + '|' + g.uuid;
    let c = this._caps.get(key);
    if (!c) {
      c = new this.T.Group();
      c.visible = false;
      g.add(c);
      this._caps.set(key, c);
      this.res.caps.push({ level: levelId, group: c });
    }
    return c;
  }
  doorLeaf(x, L, M, ti, g) {
    const T = this.T,
      d = x.d;
    if (d.type === 'opening') return;
    const grp = new T.Group();
    grp.matrixAutoUpdate = false;
    grp.matrix.copy(M);
    g.add(grp);
    const fm = this.mat(d.frame || '#f4f4f2', { clip: true }),
      lm = this.mat(d.color || '#e8e4dc', { clip: true, rough: 0.6 });
    const a = x.t - x.w / 2,
      c = x.t + x.w / 2,
      y0 = L.y,
      h = x.h;
    for (const u of [a, c - 0.05]) this.add(this.box(u, y0, -0.02, u + 0.05, y0 + h, ti + 0.02), fm, grp);
    this.add(this.box(a, y0 + h - 0.05, -0.02, c, y0 + h, ti + 0.02), fm, grp);
    const side = d.swing === 'right' ? -1 : 1,
      flip = d.flip ? -1 : 1,
      hx = side > 0 ? a + 0.05 : c - 0.05,
      lw = x.w - 0.1;
    const piv = new T.Group();
    piv.position.set(hx, y0, flip > 0 ? ti : 0);
    piv.rotation.y = -side * flip * 1.25;
    grp.add(piv);
    const lf = this.add(this.box(side > 0 ? 0 : -lw, 0.01, -0.02, side > 0 ? lw : 0, h - 0.06, 0.02), lm, piv);
    lf.userData.pick = { kind: 'door', id: d.id };
    grp.traverse((o) => {
      if (o.isMesh) o.userData.pick = { kind: 'door', id: d.id };
    });
  }
  // laiptai pastate: jų viršus siekia aukštą → anga perdangoje / grindyse
  stairHoles(levelY, b) {
    const out = [];
    for (const o of this.model.objects || []) {
      const def = HB.objects.get(o.type);
      if (!def?.stairs) continue;
      const p = { ...Object.fromEntries((def.params || []).filter((x) => x.d !== undefined).map((x) => [x.k, x.d])), ...(o.p || {}) };
      if (Math.abs((o.y || 0) + (p.h ?? 2.8) - levelY) > 0.4) continue;
      const [w, l] = def.footprint(p),
        pts = [
          [-w / 2, -l / 2],
          [w / 2, -l / 2],
          [w / 2, l / 2],
          [-w / 2, l / 2],
        ].map(([x, z]) => toWorld(o, x, z));
      if (
        b &&
        !pts.every((q) => {
          const [lx, lz] = toLocal(b, ...q);
          return insideB(b, lx, lz);
        })
      )
        continue;
      out.push(b ? pts.map((q) => toLocal(b, ...q)) : pts);
    }
    return out;
  }
  insideBuilding(x, z) {
    return (this.model.buildings || []).some((b) => {
      const [lx, lz] = toLocal(b, x, z);
      return insideB(b, lx, lz, -0.05);
    });
  }

  roofFaces(b) {
    const R = b.roof,
      tn = Math.tan((R.pitch || 0) * DEG),
      o = R.over ?? 0.4,
      og = R.overG ?? 0.3,
      h = b.h,
      hw = b.w / 2,
      hd = b.d / 2;
    if (b.pts) {
      const out = offsetPoly(b.pts, o),
        pl = roofPlanes(b);
      return pl
        .map((q) => {
          const poly = pl.reduce((P, r) => (r === q ? P : clipHalf(P, (x, z) => r.f(x, z) - q.f(x, z))), out);
          return {
            name: q.name,
            outN: q.outN,
            out,
            pts: orient(poly).map(([x, z]) => [x, h + tn * q.f(x, z), z]),
            n: [tn * q.outN[0], 1, tn * q.outN[1]],
          };
        })
        .filter((f) => f.pts.length >= 3);
    }
    const yE = h - o * tn,
      faces = [];
    const F = (name, pts, outN, eh) => faces.push({ name, pts, outN, eh });
    if (R.type === 'gable') {
      const along = R.dir === 'z';
      const A = along ? hd : hw,
        { c0, y: ridge, h2 } = gableRidge(b),
        yE2 = h2 - o * tn,
        P = (a, y, c) => (along ? [c, y, a] : [a, y, c]);
      F(
        along ? 'right' : 'front',
        [P(-A - og, yE, (along ? hw : hd) + o), P(A + og, yE, (along ? hw : hd) + o), P(A + og, ridge, c0), P(-A - og, ridge, c0)],
        along ? [1, 0] : [0, 1],
        h,
      );
      F(
        along ? 'left' : 'back',
        [P(A + og, yE2, -(along ? hw : hd) - o), P(-A - og, yE2, -(along ? hw : hd) - o), P(-A - og, ridge, c0), P(A + og, ridge, c0)],
        along ? [-1, 0] : [0, -1],
        h2,
      );
    } else if (R.type === 'hip') {
      const along = b.d > b.w,
        A = along ? hd : hw,
        C = along ? hw : hd,
        ridge = h + C * tn,
        ra = A - C,
        P = (a, y, c) => (along ? [c, y, a] : [a, y, c]);
      const ea = A + o,
        ec = C + o;
      F(along ? 'right' : 'front', [P(-ea, yE, ec), P(ea, yE, ec), P(ra, ridge, 0), P(-ra, ridge, 0)], along ? [1, 0] : [0, 1]);
      F(along ? 'left' : 'back', [P(ea, yE, -ec), P(-ea, yE, -ec), P(-ra, ridge, 0), P(ra, ridge, 0)], along ? [-1, 0] : [0, -1]);
      F(along ? 'front' : 'right', [P(ea, yE, ec), P(ea, yE, -ec), P(ra, ridge, 0)], along ? [0, 1] : [1, 0]);
      F(along ? 'back' : 'left', [P(-ea, yE, -ec), P(-ea, yE, ec), P(-ra, ridge, 0)], along ? [0, -1] : [-1, 0]);
    } else if (R.type === 'shed') {
      const low = R.low || 'back',
        across = ['left', 'right'].includes(low);
      const C = across ? hw : hd,
        A = across ? hd : hw,
        sgn = low === 'back' || low === 'left' ? -1 : 1;
      const P = (a, y, c) => (across ? [c, y, a] : [a, y, c]);
      const yLow = h - o * tn,
        yHigh = h + (2 * C + og) * tn;
      const pts = [
        P(-A - og, yLow, sgn * (C + o)),
        P(A + og, yLow, sgn * (C + o)),
        P(A + og, yHigh, -sgn * (C + og)),
        P(-A - og, yHigh, -sgn * (C + og)),
      ];
      if ((across ? -sgn : sgn) < 0) pts.reverse();
      F(low, pts, across ? [sgn, 0] : [0, sgn]);
    }
    return faces;
  }

  buildRoof(b, g) {
    const T = this.T,
      R = b.roof,
      th = 0.12;
    const rm = this.mat(R.mat || 'roof_tiles', { clip: true, snow: 1 }),
      trim = this.mat(R.trim || 'trim_dark', { clip: true, snow: 1 });
    const hw = b.w / 2,
      hd = b.d / 2,
      topHoles = (P) =>
        this.roofHoles(
          b,
          () => true,
          ([u, s]) => pip([u, hd - s], P),
        ).map((q) => q.map(([u, s]) => [u, hd - s]));
    if (b.h <= (b.base || 0) + 0.05 && b.basement > 0) {
      // tik rūsys: kur virš jo nėra pastato – žemė
      this.add(
        this.wuv(this.shapeGeo(outline(b)).translate(0, 0.002, 0)),
        this.mat(this.model.site.ground || 'grass'),
        g,
        false,
        true,
      ).userData.pick = { kind: 'building', id: b.id };
      return;
    }
    if (R.type === 'deck') {
      // perdanga: grindys kitam aukštui, o neuždengta dalis – terasa su apskardintu kraštu
      const P = outline(b),
        t = b.t || 0.3,
        over = this.model.buildings.filter((x) => x !== b && Math.abs((x.base || 0) - b.h) < 0.3),
        holes = [...this.stairHoles(b.h, b), ...topHoles(offsetPoly(P, -t))];
      let dg;
      try {
        dg = this.shapeGeo(offsetPoly(P, -t), holes, 0.18);
      } catch {
        dg = this.shapeGeo(offsetPoly(P, -t), [], 0.18);
      }
      this.add(this.wuv(dg.translate(0, b.h - 0.19, 0)), rm, g).userData.pick = { kind: 'building', id: b.id };
      P.forEach((p, i) => {
        if (b.skip?.includes(sidesOf(b)[i])) return;
        const q = P[(i + 1) % P.length],
          L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1,
          n = [-(q[1] - p[1]) / L, (q[0] - p[0]) / L],
          at = (k, d) => [p[0] + ((q[0] - p[0]) * k) / L - n[0] * d, p[1] + ((q[1] - p[1]) * k) / L - n[1] * d];
        this.capRuns(
          0,
          L,
          (k) => {
            const w = toWorld(b, ...at(k, t / 2));
            return !over.some((x) => insideB(x, ...toLocal(x, ...w), 0.02));
          },
          (u1, u2) => {
            const a = at(u1, t / 2),
              c = at(u2, t / 2);
            this.bar([a[0], b.h + 0.03, a[1]], [c[0], b.h + 0.03, c[1]], 0.06, t + 0.06, trim, g);
          },
        );
      });
      this.roofFeatures(b, g, [{ name: 'top', O: [0, b.h, hd], e: [1, 0, 0], sdir: [0, 0, -1], n: [0, 1, 0], th: 0, cut: 0.19 }]);
      return;
    }
    if (R.type === 'flat' || !R.type || R.type === 'none') {
      if (R.type === 'none') return;
      const o = R.over ?? 0.15;
      if (b.pts) {
        const O = offsetPoly(b.pts, o);
        this.add(this.wuv(this.shapeGeo(O, topHoles(O), 0.22).translate(0, b.h, 0)), rm, g).userData.pick = { kind: 'building', id: b.id };
        this.add(this.shapeGeo(O, [offsetPoly(O, -0.1)], 0.08).translate(0, b.h + 0.22, 0), trim, g);
      } else {
        {
          const O = offsetPoly(outline(b), o);
          this.add(this.wuv(this.shapeGeo(O, topHoles(O), 0.22).translate(0, b.h, 0)), rm, g).userData.pick = {
            kind: 'building',
            id: b.id,
          };
        }
        for (const [x1, z1, x2, z2] of [
          [-hw - o, -hd - o, hw + o, -hd - o + 0.1],
          [-hw - o, hd + o - 0.1, hw + o, hd + o],
          [-hw - o, -hd - o, -hw - o + 0.1, hd + o],
          [hw + o - 0.1, -hd - o, hw + o, hd + o],
        ])
          this.add(this.box(x1, b.h + 0.22, z1, x2, b.h + 0.3, z2), trim, g);
      }
      this.roofFeatures(b, g, [{ name: 'top', O: [0, b.h + 0.22, hd], e: [1, 0, 0], sdir: [0, 0, -1], n: [0, 1, 0], th: 0, cut: 0.22 }]);
      return;
    }
    const faces = this.roofFaces(b),
      frames = [];
    const V = (a) => new T.Vector3(...a);
    for (const f of faces) {
      const pts = f.pts.map(V),
        n = f.n
          ? V(f.n).normalize()
          : new T.Vector3().subVectors(pts[1], pts[0]).cross(new T.Vector3().subVectors(pts[2], pts[0])).normalize();
      if (n.y < 0) {
        pts.reverse();
        n.negate();
      }
      const outN = new T.Vector3(f.outN[0], 0, f.outN[1]),
        e = new T.Vector3(0, 1, 0).cross(outN).normalize();
      const sdir = new T.Vector3().crossVectors(n, e).normalize();
      if (sdir.y < 0) sdir.negate();
      // slab geometry (top + bottom + sides)
      const N = pts.length,
        top = pts.map((p) => p.clone().addScaledVector(n, th)),
        pos = [],
        uv = [];
      const UV = (p) => [p.dot(e), p.dot(sdir)];
      const tri = (a, b2, c) => {
        pos.push(...a.toArray(), ...b2.toArray(), ...c.toArray());
        uv.push(...UV(a), ...UV(b2), ...UV(c));
      };
      const s0 = sideInfo(b, f.name),
        O0 = V([s0.c[0], f.eh ?? b.h, s0.c[1]]),
        ring = pts.map((p) => UV(p.clone().sub(O0)));
      const holes = this.roofHoles(
          b,
          (x) => this.roofFace(faces, x.face) === f,
          (q) => pip(q, ring),
        ),
        hp = holes.flat().map(([u, s]) => O0.clone().addScaledVector(e, u).addScaledVector(sdir, s));
      const lo = [...pts, ...hp],
        hi = [...top, ...hp.map((p) => p.clone().addScaledVector(n, th))],
        v2 = ([x, y]) => new T.Vector2(x, y),
        flat = [...ring, ...holes.flat()];
      for (const t3 of T.ShapeUtils.triangulateShape(
        ring.map(v2),
        holes.map((h) => h.map(v2)),
      )) {
        let [a, c, d] = t3;
        const A = flat[a],
          C = flat[c],
          D = flat[d];
        if ((C[0] - A[0]) * (D[1] - A[1]) - (C[1] - A[1]) * (D[0] - A[0]) < 0) [c, d] = [d, c];
        tri(hi[a], hi[c], hi[d]);
        tri(lo[a], lo[d], lo[c]);
      }
      for (let i = 0; i < N; i++) {
        const j = (i + 1) % N;
        tri(pts[i], pts[j], top[j]);
        tri(pts[i], top[j], top[i]);
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      geo.computeVertexNormals();
      this.add(geo, rm, g).userData.pick = { kind: 'building', id: b.id };
      // trims: eaves (lowest horizontal) → fascia + gutter, ridge/hips/rakes → caps
      const ys = pts.map((p) => p.y),
        yMin = Math.min(...ys),
        yMax = Math.max(...ys);
      for (let i = 0; i < N; i++) {
        const a = top[i],
          c = top[(i + 1) % N],
          pa = pts[i],
          pc = pts[(i + 1) % N],
          horiz = Math.abs(pa.y - pc.y) < 1e-3;
        if (f.out) {
          // laisvas kontūras: karnizas ten, kur kraštas eina kontūru; kraigas ir briaunos – tik virš stogo
          const A = [pa.x, pa.z],
            C = [pc.x, pc.z],
            len = Math.hypot(C[0] - A[0], C[1] - A[1]);
          if (len < 0.02) continue;
          const rim = f.out.some((p, k) => {
              const q = f.out[(k + 1) % f.out.length];
              return segDist(A, p, q).d < 1e-3 && segDist(C, p, q).d < 1e-3;
            }),
            up = V([0, 0.03, 0]);
          if (rim && horiz && (-(C[1] - A[1]) * f.outN[0] + (C[0] - A[0]) * f.outN[1]) / len > 0.5) {
            this.bar(a.clone().addScaledVector(n, -0.07).toArray(), c.clone().addScaledVector(n, -0.07).toArray(), 0.2, 0.06, trim, g);
            const dn = outN
                .clone()
                .multiplyScalar(0.08)
                .add(V([0, -0.13, 0])),
              gm = this.bar(a.clone().add(dn).toArray(), c.clone().add(dn).toArray(), 0.13, 0.13, trim, g);
            if (gm) gm.castShadow = false;
          } else if (rim)
            this.bar(a.clone().addScaledVector(n, -0.04).toArray(), c.clone().addScaledVector(n, -0.04).toArray(), 0.18, 0.14, trim, g);
          else
            this.capRuns(
              0,
              1,
              (t) => pip([A[0] + (C[0] - A[0]) * t, A[1] + (C[1] - A[1]) * t], f.out),
              (t1, t2) =>
                this.bar(
                  a.clone().lerp(c, t1).add(up).toArray(),
                  a.clone().lerp(c, t2).add(up).toArray(),
                  0.14,
                  horiz ? 0.3 : 0.14,
                  trim,
                  g,
                ),
              40,
            );
          continue;
        }
        if (horiz && Math.abs(pa.y - yMin) < 0.02) {
          this.bar(a.clone().addScaledVector(n, -0.07).toArray(), c.clone().addScaledVector(n, -0.07).toArray(), 0.2, 0.06, trim, g);
          const gm = this.bar(
            a
              .clone()
              .addScaledVector(outN, 0.08)
              .add(V([0, -0.13, 0]))
              .toArray(),
            c
              .clone()
              .addScaledVector(outN, 0.08)
              .add(V([0, -0.13, 0]))
              .toArray(),
            0.13,
            0.13,
            trim,
            g,
          );
          if (gm) gm.castShadow = false;
        } else if (horiz && Math.abs(pa.y - yMax) < 0.02)
          this.bar(
            a
              .clone()
              .add(V([0, 0.04, 0]))
              .toArray(),
            c
              .clone()
              .add(V([0, 0.04, 0]))
              .toArray(),
            0.16,
            0.3,
            trim,
            g,
          );
        else
          this.bar(
            a
              .clone()
              .add(V([0, 0.02, 0]))
              .toArray(),
            c
              .clone()
              .add(V([0, 0.02, 0]))
              .toArray(),
            0.14,
            0.14,
            trim,
            g,
          );
      }
      // reference frame for features: wall-line eave midpoint
      const si = sideInfo(b, f.name);
      const O = V([si.c[0], f.eh ?? b.h, si.c[1]]);
      frames.push({ name: f.name, outN: f.outN, O: O.toArray(), e: e.toArray(), sdir: sdir.toArray(), n: n.toArray(), th });
    }
    this.roofFeatures(b, g, frames);
  }

  roofFace(list, face) {
    const want = { front: [0, 1], back: [0, -1], right: [1, 0], left: [-1, 0] }[face],
      dot = (x) => (x.outN ? x.outN[0] * want[0] + x.outN[1] * want[1] : 0);
    return list.find((x) => x.name === face) || (want ? [...list].sort((p, q) => dot(q) - dot(p))[0] : list[0]);
  }
  // stogo angos (stoglangiai): stačiakampiai [u, s] plokštumoje, telpantys į jos kontūrą
  roofHoles(b, sel, inside) {
    const out = [];
    for (const f of b.roof.features || []) {
      const def = HB.roofFeatures.get(f.type);
      if (!def?.hole || !sel(f)) continue;
      const [w, h] = def.size(f),
        u = f.u || 0,
        s = f.s || 0,
        q = [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([x, y]) => [u + x * (w / 2 - 0.02), s + y * (h / 2 - 0.02)]);
      if (q.every(inside) && !out.some((o) => Math.abs(o.u - u) < (o.w + w) / 2 && Math.abs(o.s - s) < (o.h + h) / 2))
        out.push({ u, s, w, h, q });
    }
    return out.map((o) => o.q);
  }
  roofFeatures(b, g, frames) {
    const T = this.T;
    for (const f of b.roof.features || [])
      this.safe(() => {
        const def = HB.roofFeatures.get(f.type);
        if (!def) return;
        const fg = new T.Group();
        g.add(fg);
        let th = 0.12;
        if (def.vertical) {
          fg.position.set(f.x || 0, roofY(b, f.x || 0, f.z || 0) + 0.12, f.z || 0);
        } else {
          const fr = this.roofFace(frames, f.face);
          if (!fr) return;
          th = fr.cut ?? 0.12;
          const e = new T.Vector3(...fr.e),
            n = new T.Vector3(...fr.n),
            sd = new T.Vector3(...fr.sdir);
          // eave-line point on the plane: O lies at wall line on roof plane height h → move along slope
          const run = Math.hypot(sd.x, sd.z),
            sAlong = ((f.s || 0) / Math.max(run, 1e-3)) * run;
          const P = new T.Vector3(...fr.O)
            .addScaledVector(e, f.u || 0)
            .addScaledVector(sd, sAlong)
            .addScaledVector(n, fr.th ?? 0.12);
          const Z = new T.Vector3().crossVectors(e, n);
          const M = new T.Matrix4().makeBasis(e, n, Z);
          fg.quaternion.setFromRotationMatrix(M);
          fg.position.copy(P);
        }
        def.build(Object.assign(this.ctx(fg, 'rf' + b.id + f.id), { roofTh: th }), f);
      }, 'roof feature ' + f.id);
  }

  /* --- fences --- */
  buildFence(f) {
    const T = this.T,
      def = HB.fences.get(f.type) || HB.fences.get('slat'),
      d = { ...def.d, ...f };
    const H = d.h || 1.9,
      panelM = this.mat(d.mat),
      postM = this.mat(d.post || '#5b626b', { rough: 0.7 }),
      ps = def.posts;
    const pts = f.pts || [];
    if (pts.length < 2) return;
    const panels = [],
      posts = [];
    let cum = 0;
    const gates = (f.gates || []).map((gt) => ({ ...gt, a: gt.at - gt.w / 2, b: gt.at + gt.w / 2 }));
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, z1] = pts[i],
        [x2, z2] = pts[i + 1],
        len = Math.hypot(x2 - x1, z2 - z1);
      if (len < 0.01) continue;
      const ang = Math.atan2(z2 - z1, x2 - x1),
        M = new T.Matrix4().makeRotationY(-ang).setPosition(x1, 0, z1);
      // pieces excluding gates
      let pieces = [[0, len]];
      for (const gt of gates) {
        const a = gt.a - cum,
          b = gt.b - cum;
        pieces = pieces.flatMap(([p, q]) =>
          b <= p || a >= q
            ? [[p, q]]
            : [
                [p, Math.max(p, a)],
                [Math.min(q, b), q],
              ].filter(([u, v]) => v - u > 0.05),
        );
      }
      for (const [p, q] of pieces) {
        const n = Math.max(1, Math.round((q - p) / def.step)),
          st = (q - p) / n;
        for (let k = 0; k <= n; k++) {
          const x = p + k * st;
          posts.push(this.box(x - ps / 2, 0, -ps / 2, x + ps / 2, H + 0.05, ps / 2).applyMatrix4(M));
          if (ps > 0.2)
            posts.push(this.box(x - ps / 2 - 0.04, H + 0.05, -ps / 2 - 0.04, x + ps / 2 + 0.04, H + 0.12, ps / 2 + 0.04).applyMatrix4(M));
        }
        for (let k = 0; k < n; k++) {
          const a = p + k * st + ps / 2,
            b = p + (k + 1) * st - ps / 2;
          if (def.picket) {
            for (let x = a + 0.05; x < b - 0.04; x += 0.13)
              panels.push(this.wuv(this.box(x - 0.045, 0.1, -0.015, x + 0.045, H - 0.05, 0.015)).applyMatrix4(M));
            panels.push(
              this.box(a, H * 0.25, -0.04, b, H * 0.25 + 0.08, -0.015).applyMatrix4(M),
              this.box(a, H * 0.75, -0.04, b, H * 0.75 + 0.08, -0.015).applyMatrix4(M),
            );
          } else
            panels.push(
              this.wuv(this.box(a, def.mesh ? 0.05 : ps > 0.2 ? 0.15 : 0, -0.03, b, ps > 0.2 ? H - 0.15 : H, 0.03).applyMatrix4(M)),
            );
        }
      }
      // gates on this segment
      for (const gt of gates) {
        if (gt.at < cum - 1e-6 || gt.at > cum + len + 1e-6) continue;
        const a = gt.a - cum,
          b = gt.b - cum,
          side = gt.open === 'right' ? 1 : -1;
        for (const x of [a, b]) posts.push(this.box(x - 0.17, 0, -0.17, x + 0.17, H + 0.05, 0.17).applyMatrix4(M));
        const grp = new T.Group();
        grp.applyMatrix4(M);
        this.res.root.add(grp);
        const gr = { def: gt, type: gt.type || 'swing2', leaves: [], w: gt.w, a: 0 };
        const leaf = (hx, len2, dir) => {
          const pv = new T.Group();
          pv.position.set(hx, 0, 0);
          grp.add(pv);
          const l1 = dir > 0 ? 0.03 : -len2,
            l2 = dir > 0 ? len2 : -0.03,
            lm = postM;
          this.add(this.wuv(this.box(l1, 0.1, -0.04, l2, H - 0.2, 0.04)), panelM, pv);
          for (const y of [0.04, H - 0.24]) this.add(this.box(l1, y, -0.06, l2, y + 0.08, 0.06), lm, pv);
          for (const x of [l1, l2 - 0.08]) this.add(this.box(x, 0.04, -0.06, x + 0.08, H - 0.16, 0.06), lm, pv);
          pv.traverse((m) => {
            if (m.isMesh) m.userData.pick = { kind: 'gate', id: gt.id };
          });
          gr.leaves.push({ pv, dir, side });
        };
        const inner = b - a - 0.34;
        if (gr.type === 'swing1') leaf(a + 0.17, inner, 1);
        else if (gr.type === 'slide') {
          leaf(a + 0.17, inner, 1);
          gr.slide = { from: 0, to: (gt.slideTo === 'start' ? -1 : 1) * inner };
        } else {
          leaf(a + 0.17, inner / 2, 1);
          leaf(b - 0.17, inner / 2, -1);
        }
        this.res.gates.push(gr);
      }
      cum += len;
    }
    if (panels.length) {
      const m = this.add(this.merge(panels), def.mesh ? this.mat(d.mat, { transparent: 0.55 }) : panelM);
      m.userData.pick = { kind: 'fence', id: f.id };
    }
    if (posts.length) {
      const m = this.add(this.merge(posts), postM);
      m.userData.pick = { kind: 'fence', id: f.id };
    }
  }

  /* --- objects --- */
  ctx(root, seedKey, rec) {
    const B = this;
    return {
      THREE: this.T,
      root,
      rnd: rng(hashStr(seedKey || 'x')),
      box: (...a) => B.box(...a),
      cyl: (...a) => B.cyl(...a),
      merge: (g) => B.merge(g),
      wuv: (g, s) => B.wuv(g, s),
      planarUV: () => {},
      mat: (id, o) => B.mat(id, o),
      std: (o) => new B.T.MeshStandardMaterial(o),
      glass: (room) => B.glass(room),
      add: (geo, mat, parent, cast, recv) => B.add(geo, mat, parent || root, cast, recv),
      bar: (a, b, sy, sz, mat, parent) => B.bar(a, b, sy, sz, mat, parent || root),
      glow: (geo, pos, o = {}) => {
        if (!rec) {
          B.add(geo, B.mat('#fff3dc'), root, false, false);
          return;
        }
        rec.mat ||= new B.T.MeshStandardMaterial({
          color: 0xfff3dc,
          emissive: o.color || 0xffc06a,
          emissiveIntensity: 0,
          clippingPlanes: rec.inside ? [B.clip] : null,
        });
        B.add(geo, rec.mat, root, false, false);
        if (B.res.lights < B.maxLights) {
          const l = new B.T.PointLight(o.color || 0xffc27a, 0, o.dist || 4, 2);
          l.position.set(...pos);
          root.add(l);
          rec.lights.push(l);
          B.res.lights++;
        }
      },
      // lubų kontūras kambaryje, kuriame stovi objektas (objekto vietinėmis koordinatėmis); null – ne kambaryje
      ceiling: (drop) => (rec ? B.ceiling(rec.obj, drop) : null),
      // šviečianti juosta tarp dviejų plano taškų ir jos atšvaitas ant sienos
      strip: (a, c, y, color) => {
        const T = B.T,
          L = Math.hypot(c[0] - a[0], c[1] - a[1]);
        if (!rec || L < 0.05) return;
        const clippingPlanes = rec.inside ? [B.clip] : null;
        rec.mat ||= new T.MeshStandardMaterial({ color: 0xfff3dc, emissive: color, emissiveIntensity: 0, clippingPlanes });
        rec.halo ||= new T.MeshBasicMaterial({
          color,
          map: B.fadeTex(),
          transparent: true,
          opacity: 0,
          depthWrite: false,
          side: T.DoubleSide,
          blending: T.AdditiveBlending,
          clippingPlanes,
        });
        const M = new T.Matrix4().makeRotationY(-Math.atan2(c[1] - a[1], c[0] - a[0])).setPosition((a[0] + c[0]) / 2, y, (a[1] + c[1]) / 2);
        B.add(B.box(-L / 2, -0.012, -0.012, L / 2, 0.012, 0.012).applyMatrix4(M), rec.mat, root, false, false);
        const h = B.add(new T.PlaneGeometry(L, 0.9).translate(0, -0.45, 0).applyMatrix4(M), rec.halo, root, false, false);
        h.renderOrder = 3;
        h.raycast = () => {};
      },
      // ekranas: rec.screen – canvas, kurį kortelė piešia, kai įrenginys įjungtas
      screen: (w, h, pos) => {
        if (!rec) return;
        const T = B.T,
          c = document.createElement('canvas');
        c.width = 320;
        c.height = 180;
        const tx = new T.CanvasTexture(c);
        tx.colorSpace = T.SRGBColorSpace;
        rec.mat = new T.MeshStandardMaterial({
          color: 0x050608,
          roughness: 0.9,
          emissive: 0xffffff,
          emissiveMap: tx,
          emissiveIntensity: 0,
          clippingPlanes: rec.inside ? [B.clip] : null,
        });
        rec.screen = { c, tx };
        B.add(new T.PlaneGeometry(w, h).translate(...pos), rec.mat, root, false, false);
        if (B.res.lights < B.maxLights) {
          const l = new T.PointLight(0x9fc0ff, 0, 3.5, 2);
          l.position.set(pos[0], pos[1], pos[2] + 0.5);
          root.add(l);
          rec.lights.push(l);
          rec.lightK = 0.3;
          B.res.lights++;
        }
      },
      // 3D model from a .glb / .gltf file. size – longest horizontal side in metres (0 – as in the file); turn – extra turn, °.
      // The model keeps the orientation it has in the file, stands on the ground and is centred. fallback() is built while loading and if loading fails.
      model: (url, o = {}) => {
        const T = B.T,
          res = B.res,
          hold = new T.Group();
        root.add(hold);
        if (o.fallback) {
          const fr = B.ctx(hold, seedKey, rec);
          o.fallback(fr);
        }
        loadGLB(url).then(
          (scene) => {
            if (B.res !== res) return; // already rebuilt
            const m = scene.clone(true),
              w = new T.Group();
            w.add(m);
            const box = () => new T.Box3().setFromObject(w);
            m.rotation.y = ((o.turn || 0) * Math.PI) / 180;
            const s = box().getSize(new T.Vector3());
            const k = o.size > 0 ? o.size / Math.max(s.x, s.z, 1e-6) : 1;
            w.scale.setScalar(k);
            const bb = box();
            w.position.set(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2);
            const pick = { kind: 'object', id: rec?.obj.id };
            m.traverse((x) => {
              if (!x.isMesh) return;
              x.castShadow = x.receiveShadow = true;
              if (rec) x.userData.pick = pick;
              if (rec?.inside)
                x.material = []
                  .concat(x.material)
                  .map((mt) => {
                    const c = mt.clone();
                    c.clippingPlanes = [B.clip];
                    return c;
                  })
                  .reduce((a, c, i, A) => (A.length > 1 ? A : c));
            });
            hold.clear();
            hold.add(w);
            B.opts.onTexture?.();
          },
          (e) => {
            console.warn('house-builder: could not load 3D model', url, e);
            B.opts.onTexture?.();
          },
        );
      },
      ring: (r) => {
        if (!rec) return;
        const m = new B.T.Mesh(
          new B.T.RingGeometry(r - 0.08, r, 48).rotateX(-Math.PI / 2).translate(0, 0.03, 0),
          new B.T.MeshStandardMaterial({ color: 0x4fa8ff, emissive: 0x4fa8ff, emissiveIntensity: 0.7, transparent: true, opacity: 0.85 }),
        );
        root.add(m);
        rec.ring = m;
      },
      branches: (h) => {
        const T = B.T,
          s = h / 4.2,
          rnd = rng(hashStr(seedKey || 'x')),
          geos = [],
          up = new T.Vector3(0, 1, 0),
          q = new T.Quaternion(),
          M = new T.Matrix4();
        const br = (p, dir, len, rad, depth) => {
          const end = p.clone().addScaledVector(dir, len);
          const gg = new T.CylinderGeometry(rad * 0.65, rad, len, 5).translate(0, len / 2, 0);
          q.setFromUnitVectors(up, dir);
          M.compose(p, q, new T.Vector3(1, 1, 1));
          gg.applyMatrix4(M);
          geos.push(gg);
          if (depth > 0) {
            const k = depth > 2 ? 2 : 3;
            for (let i = 0; i < k; i++) {
              const d = dir
                .clone()
                .add(new T.Vector3((rnd() - 0.5) * 1.5, rnd() * 0.5, (rnd() - 0.5) * 1.5))
                .normalize();
              br(end, d, len * 0.74, rad * 0.62, depth - 1);
            }
          }
        };
        br(new T.Vector3(0, 0, 0), up.clone(), 1.3 * s, 0.075 * s, 4);
        B.add(B.merge(geos), B.mat('#4b3d31', { rough: 0.95 }), root);
      },
    };
  }
  fadeTex() {
    if (!this._fade) {
      const c = document.createElement('canvas');
      c.width = 4;
      c.height = 64;
      const g = c.getContext('2d'),
        gr = g.createLinearGradient(0, 0, 0, 64);
      gr.addColorStop(0, '#fff');
      gr.addColorStop(0.25, '#777');
      gr.addColorStop(1, '#000');
      g.fillStyle = gr;
      g.fillRect(0, 0, 4, 64);
      this._fade = new this.T.CanvasTexture(c);
    }
    return this._fade;
  }
  // kambarys, kuriame yra objektas
  roomAt(o) {
    const R = (this.model.rooms || []).filter((r) => r.pts?.length >= 3 && pip([o.x, o.z], r.pts)),
      y = o.y ?? 0;
    return (
      R.find((r) => r.level === o.level) ||
      R.find((r) => {
        const L = this.levels[r.level];
        return L && y >= L.y - 0.35 && y < L.y + L.h + 0.2;
      }) ||
      null
    );
  }
  ceiling(o, drop) {
    const r = this.roomAt(o),
      L = r && this.levels[r.level];
    if (!L) return null;
    const b = (this.model.buildings || []).find((x) => x.id === r.building),
      P = orient(r.pts),
      n = P.length,
      W = b ? outlineWorld(b) : [],
      on = (q) => W.some((a, i) => segDist(q, a, W[(i + 1) % W.length]).d < 0.05);
    // kiekviena kraštinė įtraukiama per sienos storį: lauko – visas, vidaus – pusė
    const E = P.map((a, i) => {
      const c = P[(i + 1) % n],
        l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1,
        u = [(c[0] - a[0]) / l, (c[1] - a[1]) / l],
        ext = on(a) && on(c) && on([(a[0] + c[0]) / 2, (a[1] + c[1]) / 2]),
        k = (ext ? b.t || 0.3 : 0.06) + 0.015;
      const p = [1, -1].map((s) => [a[0] + s * u[1] * k, a[1] - s * u[0] * k]),
        m = [(a[0] + c[0]) / 2 + u[1] * 0.02, (a[1] + c[1]) / 2 - u[0] * 0.02];
      return { u, p: pip(m, P) ? p[0] : p[1] };
    });
    const pts = E.map((e, i) => {
      const q = E[(i + n - 1) % n],
        D = q.u[0] * e.u[1] - q.u[1] * e.u[0];
      if (Math.abs(D) < 0.05) return e.p;
      const t = ((e.p[0] - q.p[0]) * e.u[1] - (e.p[1] - q.p[1]) * e.u[0]) / D;
      return [q.p[0] + q.u[0] * t, q.p[1] + q.u[1] * t];
    });
    const top = (q) => Math.min(L.y + L.h, b ? roofY(b, ...toLocal(b, ...q)) - 0.15 : 1e9),
      oy = o.y ?? 0; // palėpėje – po šlaitu
    return { pts: pts.map((q) => toLocal(o, ...q)), ys: pts.map((q, i) => Math.min(top(q), top(pts[(i + 1) % n])) - drop - oy) };
  }
  buildObject(o) {
    const def = HB.objects.get(o.type);
    if (!def) {
      (this.res.warn ||= []).push(tr('unknown object') + ': ' + o.type);
      return;
    }
    const T = this.T,
      g = new T.Group();
    g.position.set(o.x, o.y ?? def.y ?? 0, o.z);
    g.rotation.y = -(o.rot || 0) * DEG;
    this.res.root.add(g);
    const p = { ...Object.fromEntries((def.params || []).filter((x) => x.d !== undefined).map((x) => [x.k, x.d])), ...(o.p || {}) };
    const rec = {
      obj: o,
      def,
      group: g,
      lights: [],
      mat: null,
      entity: o.entity || null,
      auto: !!o.auto,
      k: 0,
      inside: this.insideBuilding(o.x, o.z),
    };
    const ctx = this.ctx(g, o.id, rec);
    if (rec.inside) {
      const mm = ctx.mat;
      ctx.mat = (id, op) => mm(id, { ...(op || {}), clip: true });
      ctx.std = (op) => {
        const s2 = new this.T.MeshStandardMaterial(op);
        s2.clippingPlanes = [this.clip];
        return s2;
      };
    }
    def.build(ctx, p, o);
    g.traverse((m) => {
      if (m.isMesh && !m.userData.pick) m.userData.pick = { kind: 'object', id: o.id };
    });
    this.res.objects[o.id] = rec;
    if (rec.mat || rec.lights.length) this.res.emitters.push(rec);
    if (def.marker)
      this.res.markers.push({
        obj: o,
        p,
        rec,
        pos: [o.x, (o.y ?? 0) + (p.ly ?? 2.2), o.z],
        ...(def.info ? { info: true, level: rec.inside ? o.level || this.roomAt(o)?.level || null : null } : {}),
      });
    else if (o.chip) {
      const items = [...(o.entity ? [{ entity: o.entity }] : []), ...(o.items || [])],
        bb = new T.Box3().setFromObject(g),
        isL = (x) => /^light\./.test(x.entity || '');
      this.res.markers.push({
        obj: o,
        rec,
        level: rec.inside ? o.level || this.roomAt(o)?.level || null : null,
        p: { title: o.name || tr(def.name), icon: def.icon, lights: items.filter(isL), items: items.filter((x) => !isL(x)) },
        pos: [o.x, Math.min(bb.max.y, (o.y ?? 0) + 3) + 0.3, o.z],
      });
    }
  }

  /* --- rooms (shown in level cut-away) --- */
  buildRoom(r) {
    const L = this.levels[r.level];
    if (!L || !r.pts || r.pts.length < 3) return;
    const T = this.T,
      grp = this.res.levelGroups[r.level];
    const fm = new T.MeshStandardMaterial({ color: 0xd9cfbf, roughness: 0.85, emissive: 0xffb45c, emissiveIntensity: 0 });
    let fg;
    try {
      fg = this.shapeGeo(
        r.pts,
        this.stairHoles(L.y, null).filter((h) => {
          const c = h.reduce((a, p) => [a[0] + p[0] / 4, a[1] + p[1] / 4], [0, 0]);
          return pip(c, r.pts);
        }),
      );
    } catch {
      fg = this.shapeGeo(r.pts);
    }
    const m = this.add(fg.translate(0, L.y + 0.015, 0), fm, grp, false, true);
    m.userData.pick = { kind: 'room', id: r.id };
    const edge = new T.LineSegments(
      new T.EdgesGeometry(this.shapeGeo(r.pts)).translate(0, L.y + 0.03, 0),
      new T.LineBasicMaterial({ color: 0x8aa0c8, transparent: true, opacity: 0.6 }),
    );
    grp.add(edge);
    const c = r.pts.reduce((a, p) => [a[0] + p[0] / r.pts.length, a[1] + p[1] / r.pts.length], [0, 0]);
    const pl = new T.PointLight(0xffc27a, 0, 10, 1.6);
    pl.position.set(c[0], L.y + Math.min(2.2, L.h * 0.85), c[1]);
    this.res.root.add(pl);
    pl.shadow.mapSize.set(256, 256);
    pl.shadow.bias = -0.004;
    pl.shadow.normalBias = 0.02;
    pl.shadow.camera.near = 0.1;
    this.res.rooms.push({ def: r, mesh: m, floorM: fm, pl, center: [c[0], L.y + 0.9, c[1]], level: L });
  }
}
