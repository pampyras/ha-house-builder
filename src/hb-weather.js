/* House Builder — lietus ir sniegas. Dalelės juda vaizdo plokštėje (shader), todėl procesorius neapkraunamas.
 * Kiekviena dalelė krinta savo stulpelyje ir baigiasi ties stogu arba žeme, todėl pastato viduje nelyja. */
const H = 18;

export class Weather {
  constructor(THREE, scene, low) {
    this.T = THREE;
    this.scene = scene;
    this.n = low ? { rain: 1200, snow: 1000 } : { rain: 4500, snow: 4000 };
    this.u = { uT: { value: 0 }, uRain: { value: 0 }, uSnow: { value: 0 }, uCut: { value: 0 }, uLight: { value: 1 }, uPx: { value: 600 } };
    this.want = { rain: 0, snow: 0 };
    const common = { transparent: true, depthWrite: false, uniforms: this.u };
    // aD: x, y – atsitiktiniai skaičiai, z – stogo ar žemės aukštis, w – 1, jei virš pastato
    this.mRain = new THREE.ShaderMaterial({
      ...common,
      vertexShader: `attribute vec4 aD; attribute float aEnd; uniform float uT, uRain, uCut; varying float vA;
        void main() {
          float s = 13. + 4. * aD.x, y = ${H}. * fract(aD.x * 7.3 - uT * s / ${H}.); vA = 1. - aEnd;
          vec3 p = vec3(position.x + aEnd * .05, y + aEnd * (.35 + .25 * aD.y), position.z);
          bool off = aD.y > uRain || y < aD.z || (uCut > .5 && aD.w > .5);
          gl_Position = off ? vec4(2., 2., 2., 1.) : projectionMatrix * modelViewMatrix * vec4(p, 1.);
        }`,
      fragmentShader: `uniform float uLight; varying float vA;
        void main() { gl_FragColor = vec4(mix(vec3(.45, .55, .7), vec3(.82, .9, 1.), uLight), .12 + .38 * vA); }`,
    });
    this.mSnow = new THREE.ShaderMaterial({
      ...common,
      vertexShader: `attribute vec4 aD; uniform float uT, uSnow, uCut, uPx;
        void main() {
          float s = .8 + .7 * aD.x, y = ${H}. * fract(aD.x * 5.1 + aD.y - uT * s / ${H}.);
          vec4 v = modelViewMatrix * vec4(position.x + .35 * sin(uT * .8 + aD.x * 40.), y, position.z + .35 * cos(uT * .6 + aD.y * 40.), 1.);
          gl_PointSize = clamp((.05 + .05 * aD.x) * uPx / max(.1, -v.z), 1.5, 14.);
          bool off = aD.y > uSnow || y < aD.z || (uCut > .5 && aD.w > .5);
          gl_Position = off ? vec4(2., 2., 2., 1.) : projectionMatrix * v;
        }`,
      fragmentShader: `uniform float uLight;
        void main() { float d = length(gl_PointCoord - .5); if (d > .5) discard; gl_FragColor = vec4(vec3(.45 + .55 * uLight), .9 * smoothstep(.5, .15, d)); }`,
    });
  }
  // b – sklypo ribos; top(x, z) → [stogo aukštis, ar virš pastato]
  rebuild(b, top) {
    const T = this.T;
    for (const o of [this.rain, this.snow])
      if (o) {
        o.removeFromParent();
        o.geometry.dispose();
      }
    const make = (n, k) => {
      const P = new Float32Array(n * k * 3),
        D = new Float32Array(n * k * 4),
        E = new Float32Array(n * k);
      for (let i = 0; i < n; i++) {
        const x = b.x1 + Math.random() * (b.x2 - b.x1),
          z = b.z1 + Math.random() * (b.z2 - b.z1),
          [h, inn] = top(x, z),
          a = Math.random(),
          c = Math.random();
        for (let j = 0; j < k; j++) {
          const q = i * k + j;
          P.set([x, 0, z], q * 3);
          D.set([a, c, h, inn ? 1 : 0], q * 4);
          E[q] = j;
        }
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(P, 3));
      g.setAttribute('aD', new T.BufferAttribute(D, 4));
      g.setAttribute('aEnd', new T.BufferAttribute(E, 1));
      return g;
    };
    this.rain = new T.LineSegments(make(this.n.rain, 2), this.mRain);
    this.snow = new T.Points(make(this.n.snow, 1), this.mSnow);
    for (const o of [this.rain, this.snow]) {
      o.frustumCulled = false;
      o.renderOrder = 5;
      o.visible = false;
      o.raycast = () => {};
      this.scene.add(o);
    }
  }
  update(dt, day, cut, px) {
    const u = this.u,
      k = 1 - Math.exp(-dt * 1.5);
    u.uT.value = (u.uT.value + dt) % 3600;
    u.uLight.value = 0.25 + 0.75 * day;
    u.uCut.value = cut ? 1 : 0;
    u.uPx.value = px;
    u.uRain.value += (this.want.rain - u.uRain.value) * k;
    u.uSnow.value += (this.want.snow - u.uSnow.value) * k;
    if (this.rain) {
      this.rain.visible = u.uRain.value > 0.01;
      this.snow.visible = u.uSnow.value > 0.01;
    }
  }
}

// HA orų būsena → efektai
const FX = {
  rainy: { rain: 0.5 },
  pouring: { rain: 1 },
  'lightning-rainy': { rain: 0.9, flash: true },
  lightning: { flash: true },
  hail: { rain: 0.4, snow: 0.3 },
  snowy: { snow: 0.7 },
  'snowy-rainy': { rain: 0.3, snow: 0.5 },
  fog: { fog: true },
};
export const fxOf = (state) => FX[state] || {};
