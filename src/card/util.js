/* House Builder — small helpers shared by the card modules. */
export const TAG = 'house-builder-card';
export const DEG = Math.PI / 180;
export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const r2 = (v) => Math.round(v * 100) / 100;
export const clone = (o) => JSON.parse(JSON.stringify(o));
export const icoFor = (id, on) =>
  ({
    light: on ? 'mdi:lightbulb-on' : 'mdi:lightbulb-outline',
    switch: on ? 'mdi:lightbulb-on' : 'mdi:lightbulb-outline',
    climate: 'mdi:thermostat',
    lock: on ? 'mdi:lock' : 'mdi:lock-open-variant',
    sensor: 'mdi:gauge',
    binary_sensor: 'mdi:motion-sensor',
    water_heater: 'mdi:water-boiler',
    camera: 'mdi:cctv',
    cover: 'mdi:window-shutter',
  })[id.split('.')[0]] || 'mdi:circle-small';
export const polyArea = (p) =>
  Math.abs(
    p.reduce((a, [x, z], i) => {
      const [x2, z2] = p[(i + 1) % p.length];
      return a + x * z2 - x2 * z;
    }, 0) / 2,
  );
export const centroid = (p) => p.reduce((a, q) => [a[0] + q[0] / p.length, a[1] + q[1] / p.length], [0, 0]);
