/* House Builder — sky: sun disc and clouds by day, moon (with its real phase) and stars at night.
 * The view looks down at the house, so a real sky would stay out of the picture. This sky is drawn in screen space:
 * the horizon is a line across the view (HORIZON, from the top), elevations are squeezed between it and the top edge,
 * and the direction follows the compass – turn the view and the sun or the moon moves to the side where it really is. */
export const HORIZON = 0.56; // horizon line, share of the view height from the top
const R = 420; // distance of the sky items from the camera (far plane is 600)

// moon phase 0…1 (0 – new, 0.5 – full) for a date
export function moonPhase(d = new Date()) {
  const days = (d.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 864e5;
  return (((days / 29.530588853) % 1) + 1) % 1;
}

const canvas = (w, h, f) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  f(c.getContext('2d'), w, h);
  return c;
};

export class Sky {
  constructor(THREE, scene) {
    this.T = THREE;
    this.group = new THREE.Group(); // follows the camera
    this.inner = new THREE.Group(); // turned by the camera's compass direction
    this.group.name = 'hb-sky';
    this.group.add(this.inner);
    scene.add(this.group);
    let seed = 11;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const tex = (c) => {
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    const sprite = (map, size, order) => {
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false, toneMapped: false, opacity: 0 }),
      );
      s.scale.set(size, size, 1);
      s.renderOrder = order;
      s.raycast = () => {};
      s.userData.sky = { b: 0, u: 0.5 };
      this.inner.add(s);
      return s;
    };
    this.sun = sprite(
      tex(
        canvas(128, 128, (c) => {
          const r = c.createRadialGradient(64, 64, 0, 64, 64, 64);
          r.addColorStop(0, 'rgba(255,255,245,1)');
          r.addColorStop(0.2, 'rgba(255,250,225,1)');
          r.addColorStop(0.27, 'rgba(255,236,180,.5)');
          r.addColorStop(0.55, 'rgba(255,220,150,.12)');
          r.addColorStop(1, 'rgba(255,210,140,0)');
          c.fillStyle = r;
          c.fillRect(0, 0, 128, 128);
        }),
      ),
      70,
      -9,
    );
    this.moonC = canvas(128, 128, () => {});
    this.moonT = tex(this.moonC);
    this.moon = sprite(this.moonT, 30, -9);
    // stars: compass angle b and height u (0 – horizon, 1 – top of the view) for each
    this.stars = [
      [1500, 1.6, 0.7],
      [280, 2.6, 1],
    ].map(([n, size, a]) => {
      const B = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) B.set([rnd() * Math.PI * 2, 0.03 + 0.97 * Math.sqrt(rnd())], i * 2);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      const p = new THREE.Points(
        geo,
        new THREE.PointsMaterial({
          color: 0xffffff,
          size,
          sizeAttenuation: false,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          fog: false,
          toneMapped: false,
        }),
      );
      Object.assign(p.userData, { a, B });
      p.renderOrder = -10;
      p.frustumCulled = false;
      p.raycast = () => {};
      this.inner.add(p);
      return p;
    });
    const cloudTex = [0, 1, 2].map((k) =>
      tex(
        canvas(256, 128, (c) => {
          for (let i = 0; i < 24; i++) {
            const t = i / 23,
              x = 40 + t * 176 + (rnd() - 0.5) * 30,
              y = 80 - Math.sin(t * Math.PI) * (22 + 10 * k) + (rnd() - 0.5) * 14,
              r = 18 + rnd() * 26 * Math.sin(0.3 + t * 2.5);
            const gr = c.createRadialGradient(x, y, 0, x, y, r);
            gr.addColorStop(0, 'rgba(255,255,255,.6)');
            gr.addColorStop(0.6, 'rgba(255,255,255,.28)');
            gr.addColorStop(1, 'rgba(255,255,255,0)');
            c.fillStyle = gr;
            c.fillRect(0, 0, 256, 128);
          }
        }),
      ),
    );
    this.clouds = [];
    for (let i = 0; i < 22; i++) {
      const s = sprite(cloudTex[i % 3], 1, -8),
        w = 60 + rnd() * 70;
      s.userData.sky = { b: (i * 2.39996 + rnd() * 0.5) % (Math.PI * 2), u: 0.08 + rnd() * 0.6 };
      s.scale.set(w, w / 2, 1);
      this.clouds.push(s);
    }
    this._phase = -1;
    this._fov = 0;
    this._f = new THREE.Vector3();
  }
  // compass angle (from −z towards +x) of a world direction
  static angle(v) {
    return Math.atan2(v.x, -v.z);
  }
  _pos(b, u, out) {
    const t = this._th + u * (this._tt - this._th),
      c = Math.cos(t);
    return out.set(Math.sin(b) * c * R, Math.sin(t) * R, -Math.cos(b) * c * R);
  }
  // angles of the horizon line and of the top edge for the current field of view
  _layout(fov) {
    const tn = Math.tan((fov * Math.PI) / 360);
    this._fov = fov;
    this._th = Math.atan((1 - 2 * HORIZON) * tn);
    this._tt = Math.atan(0.94 * tn);
    const v = new this.T.Vector3();
    for (const s of this.stars) {
      const B = s.userData.B,
        P = s.geometry.attributes.position;
      for (let i = 0; i < B.length / 2; i++) {
        this._pos(B[i * 2], B[i * 2 + 1], v);
        P.setXYZ(i, v.x, v.y, v.z);
      }
      P.needsUpdate = true;
    }
    for (const s of [this.sun, this.moon, ...this.clouds]) this._pos(s.userData.sky.b, s.userData.sky.u, s.position);
  }
  _drawMoon(p) {
    const c = this.moonC.getContext('2d'),
      r = 40,
      m = 64,
      k = Math.cos(2 * Math.PI * p);
    c.clearRect(0, 0, 128, 128);
    const halo = c.createRadialGradient(m, m, r * 0.9, m, m, 64);
    halo.addColorStop(0, 'rgba(190,210,255,.3)');
    halo.addColorStop(1, 'rgba(190,210,255,0)');
    c.fillStyle = halo;
    c.fillRect(0, 0, 128, 128);
    c.fillStyle = '#eef0e6';
    c.beginPath();
    c.arc(m, m, r, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgba(170,175,168,.22)'; // maria
    for (const [x, y, s] of [
      [-12, -10, 11],
      [8, -14, 8],
      [10, 6, 12],
      [-6, 14, 7],
    ]) {
      c.beginPath();
      c.arc(m + x, m + y, s, 0, Math.PI * 2);
      c.fill();
    }
    // the dark part: half of the disc + half an ellipse (waxing – lit on the right)
    const q = r + 0.5;
    c.fillStyle = 'rgba(14,20,36,.92)';
    c.beginPath();
    if (p < 0.5) {
      c.arc(m, m, q, Math.PI / 2, (3 * Math.PI) / 2);
      c.ellipse(m, m, q * Math.abs(k), q, 0, -Math.PI / 2, Math.PI / 2, k < 0);
    } else {
      c.arc(m, m, q, -Math.PI / 2, Math.PI / 2);
      c.ellipse(m, m, q * Math.abs(k), q, 0, Math.PI / 2, -Math.PI / 2, k < 0);
    }
    c.fill();
    this.moonT.needsUpdate = true;
  }
  /* o: { on, day 0…1, sun: [elevation°, world direction], moon: [elevation°, world direction], low (sun low – warmer),
   *      clouds 0…1, overcast, fog } */
  update(o) {
    this.group.visible = !!o.on;
    if (!o.on) return;
    const night = 1 - o.day,
      cl = o.clouds,
      fogK = o.fog ? 0.25 : 1,
      ph = moonPhase();
    if (Math.abs(ph - this._phase) > 0.01) {
      this._phase = ph;
      this._drawMoon(ph);
    }
    const lift = (e) => Math.pow(Math.min(1, Math.max(0, e / 70)), 0.75);
    this.sun.userData.sky = { b: Sky.angle(o.sun[1]), u: 0.06 + 0.78 * lift(o.sun[0]) };
    this.moon.userData.sky = { b: Sky.angle(o.moon[1]), u: 0.15 + 0.6 * lift(o.moon[0]) };
    if (this._fov) for (const s of [this.sun, this.moon]) this._pos(s.userData.sky.b, s.userData.sky.u, s.position);
    this.sun.material.opacity = o.sun[0] > -1 ? Math.min(1, o.day * 1.5) * (1 - 0.85 * cl) * fogK : 0;
    this.sun.material.color.set(o.low ? 0xffc890 : 0xffffff);
    this.moon.material.opacity = Math.max(0, night * 1.2 - 0.2) * (1 - 0.8 * cl) * fogK;
    for (const s of this.stars) s.material.opacity = Math.max(0, night * 1.3 - 0.3) * s.userData.a * (1 - 0.95 * cl) * fogK;
    // the number of clouds follows the weather; at night they are dark and faint
    const n = Math.round(3 + cl * 19),
      col = new this.T.Color(o.overcast ? '#c9ced5' : '#ffffff').lerp(new this.T.Color('#3a4560'), night);
    this.clouds.forEach((s, i) => {
      s.visible = i < n;
      s.material.color.copy(col);
      s.material.opacity = (0.95 - 0.5 * night) * (o.overcast ? 0.95 : 0.85) * fogK;
    });
  }
  // keep the sky in front of the camera, turned by its compass direction
  follow(cam) {
    if (!this.group.visible) return;
    if (cam.fov !== this._fov) this._layout(cam.fov);
    this.group.position.copy(cam.position);
    this.group.quaternion.copy(cam.quaternion);
    this.inner.rotation.y = Sky.angle(this._f.set(0, 0, -1).applyQuaternion(cam.quaternion));
  }
  // vertical background gradient for the view (zenith → horizon → below)
  static background(THREE, zen, hor, gnd) {
    const c = canvas(2, 256, (g) => {
      const gr = g.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0, zen);
      gr.addColorStop(HORIZON, hor);
      gr.addColorStop(Math.min(1, HORIZON + 0.12), gnd);
      gr.addColorStop(1, gnd);
      g.fillStyle = gr;
      g.fillRect(0, 0, 2, 256);
    });
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
}
