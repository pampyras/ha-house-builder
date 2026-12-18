/* House Builder — televizoriaus ekranas (piešiamas į canvas): grojamo turinio paveikslėlis, kamera, laikrodis arba animacija. */
const W = 320,
  HT = 180;

// t – sekundės; o: { img, title, sub, progress, clock }
export function drawScreen(c, t, o) {
  const g = c.getContext('2d');
  g.globalAlpha = 1;
  g.textAlign = 'left';
  if (o.clock) {
    g.fillStyle = '#0a1226';
    g.fillRect(0, 0, W, HT);
    g.fillStyle = '#dfe9ff';
    g.textAlign = 'center';
    g.font = '600 72px sans-serif';
    g.fillText(o.clock, W / 2, 112);
    return;
  }
  if (o.img) {
    const fit = (k) => g.drawImage(o.img, (W - o.img.width * k) / 2, (HT - o.img.height * k) / 2, o.img.width * k, o.img.height * k),
      kx = W / o.img.width,
      ky = HT / o.img.height;
    g.fillStyle = '#000';
    g.fillRect(0, 0, W, HT);
    g.globalAlpha = 0.35;
    fit(Math.max(kx, ky));
    g.globalAlpha = 1;
    fit(Math.min(kx, ky));
  } else [scenery, pitch, bars][Math.floor(t / 9) % 3](g, t);
  if (o.title) {
    g.fillStyle = 'rgba(0,0,0,.6)';
    g.fillRect(0, HT - 38, W, 38);
    g.fillStyle = '#fff';
    g.font = '600 15px sans-serif';
    g.fillText(o.title.slice(0, 38), 10, HT - 20);
    g.fillStyle = '#b9c6e0';
    g.font = '11px sans-serif';
    g.fillText((o.sub || '').slice(0, 50), 10, HT - 7);
  }
  if (o.progress >= 0) {
    g.fillStyle = '#ff8a3d';
    g.fillRect(0, HT - 3, W * Math.min(1, o.progress), 3);
  }
}

function scenery(g, t) {
  const s = g.createLinearGradient(0, 0, 0, HT);
  s.addColorStop(0, '#2b4c8c');
  s.addColorStop(0.55, '#f08a5a');
  s.addColorStop(1, '#ffd08a');
  g.fillStyle = s;
  g.fillRect(0, 0, W, HT);
  g.fillStyle = '#fff1c4';
  g.beginPath();
  g.arc(90 + ((t * 8) % 140), 78, 17, 0, 7);
  g.fill();
  for (const [col, base, amp, sp] of [
    ['#5a4a78', 105, 24, 9],
    ['#36365c', 128, 18, 20],
    ['#15203a', 150, 12, 42],
  ]) {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(0, HT);
    for (let x = 0; x <= W; x += 5) {
      const u = (x + t * sp) / 40;
      g.lineTo(x, base - amp * (Math.sin(u) * 0.6 + Math.sin(u * 2.3) * 0.4));
    }
    g.lineTo(W, HT);
    g.fill();
  }
}
function pitch(g, t) {
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i % 2 ? '#2f8a3e' : '#38994a';
    g.fillRect(i * 40, 0, 40, HT);
  }
  g.strokeStyle = 'rgba(255,255,255,.8)';
  g.lineWidth = 2;
  g.strokeRect(12, 12, W - 24, HT - 24);
  g.beginPath();
  g.moveTo(W / 2, 12);
  g.lineTo(W / 2, HT - 12);
  g.stroke();
  g.beginPath();
  g.arc(W / 2, HT / 2, 28, 0, 7);
  g.stroke();
  const bx = W / 2 + 120 * Math.sin(t * 0.9),
    by = HT / 2 + 55 * Math.sin(t * 1.7);
  for (let i = 0; i < 12; i++) {
    const x = 40 + ((i * 53) % 240),
      y = 30 + ((i * 37) % 120);
    g.fillStyle = i % 2 ? '#e23b3b' : '#3f7bff';
    g.beginPath();
    g.arc(x + (bx - x) * 0.25 + 6 * Math.sin(t * 2 + i), y + (by - y) * 0.2 + 6 * Math.cos(t * 1.6 + i), 5, 0, 7);
    g.fill();
  }
  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(bx, by, 4, 0, 7);
  g.fill();
}
function bars(g, t) {
  g.fillStyle = '#0b0f24';
  g.fillRect(0, 0, W, HT);
  for (let i = 0; i < 20; i++) {
    const h = 20 + 100 * Math.abs(Math.sin(t * 2.2 + i * 0.7) * Math.sin(t * 1.1 + i * 0.31));
    g.fillStyle = `hsl(${(i * 14 + t * 30) % 360} 85% 60%)`;
    g.fillRect(12 + i * 15, 140 - h, 11, h);
  }
}
