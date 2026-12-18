// Plėtinio pavyzdys. Įkelk į /config/www/ ir kortelės konfigūracijoje nurodyk:
//   extensions: ['/local/hb-extension-example.js']
export default (HB) => {
  // Savos tekstūros medžiaga (paveikslėlis /config/www/tex/plyta.jpg, viena tekstūra = 1 m)
  HB.register('materials', { id: 'mano_plyta', name: 'Mano plyta', kinds: ['wall'], url: '/local/tex/plyta.jpg', size: 1, rough: 0.9, plan: '#9a6a50' });

  // Nauja kategorija ir objektas: lauko židinys su šviesa (šviečia, kai įjungtas objekto `entity`)
  HB.categories.fire = 'Ugnis';
  HB.register('objects', {
    id: 'fire_pit', name: 'Lauko židinys', cat: 'fire', icon: 'mdi:fire', plan: { r: 0.6 }, light: true,
    params: [
      { k: 'r', l: 'Spindulys', t: 'num', d: 0.6, step: 0.05 },
      { k: 'color', l: 'Akmuo', t: 'color', d: '#6b6e72' },
    ],
    build(ctx, p) {
      const r = p.r ?? 0.6;
      ctx.add(new ctx.THREE.TorusGeometry(r, 0.12, 8, 24).rotateX(Math.PI / 2).translate(0, 0.12, 0), ctx.mat(p.color || '#6b6e72', { rough: 0.95 }));
      ctx.glow(new ctx.THREE.ConeGeometry(r * 0.6, 0.5, 10).translate(0, 0.3, 0), [0, 0.6, 0], { dist: 6, color: 0xff7a2a });
    },
  });
};
