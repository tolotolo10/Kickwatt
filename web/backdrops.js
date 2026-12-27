// The two animated backgrounds, one per theme. Everything scrolls with the distance really ridden (m.dist).
// horizon: hills, trees and street lamps, day or night. signal: a flat field of the mode's colour, filled to the battery level.
import { rider, step, blendAll, dot, line, TAU } from './rider.js';

const { sin, cos, abs, floor } = Math,
  mix = (a, b, t) => a + (b - a) * t;
const HZ = {
  d: {
    s0: '#8FC3E8',
    s1: '#E6F1F5',
    sun: '#FFF1C9',
    cl: '#FFFFFF',
    m1: '#B4CDDB',
    m2: '#93B9B8',
    m3: '#6FA68E',
    m4: '#4C8A70',
    tree: '#3E7A63',
    rd: '#5C6672',
    rd2: '#6B7683',
    kerb: '#DDE4E6',
    dash: '#EDF1F2',
    fg: '#3C765F',
  },
  n: {
    s0: '#0C1530',
    s1: '#3A4A78',
    sun: '#F4F0DE',
    cl: '#4B5B88',
    m1: '#33446F',
    m2: '#273A5C',
    m3: '#1C3047',
    m4: '#132538',
    tree: '#0E1D2D',
    rd: '#1B2230',
    rd2: '#222B3B',
    kerb: '#46536B',
    dash: '#8996AE',
    fg: '#0B1725',
  },
};
const rnd = (i) => {
  const v = sin(i * 127.1 + 11.7) * 43758.5;
  return v - floor(v);
};
const STARS = Array.from({ length: 60 }, (_, i) => [rnd(i), rnd(i + 200), 0.6 + (i % 4) * 0.3]);
function ridge(c, w, base, off, a, f, fill, floorY) {
  c.beginPath();
  c.moveTo(0, floorY);
  for (let x = 0; x <= w + 8; x += 8) {
    const X = (x + off) * f;
    c.lineTo(x, base - a * (sin(X) * 0.55 + sin(X * 2.17 + 1.3) * 0.3 + sin(X * 0.43 + 4) * 0.5));
  }
  c.lineTo(w, floorY);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
}
const each = (off, gap, w, pad, fn) => {
  const s = floor((off - pad) / gap);
  for (let i = s; i * gap - off < w + pad; i++) fn(i * gap - off, i);
};
export function horizon(c, w, h, o) {
  const m = o.m,
    q = blendAll(HZ.d, HZ.n, m.night),
    G = o.ground,
    D = m.dist * 20;
  let g = c.createLinearGradient(0, 0, 0, G);
  g.addColorStop(0, q.s0);
  g.addColorStop(1, q.s1);
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  if (m.night > 0.05) {
    c.fillStyle = '#fff';
    for (const [x, y, r] of STARS) {
      c.globalAlpha = m.night * (0.35 + 0.4 * abs(sin(m.t * 0.8 + x * 40)));
      c.fillRect(x * w, y * G * 0.55, r * 1.4, r * 1.4);
    }
    c.globalAlpha = 1;
  }
  const sx = w * 0.88,
    sy = G - mix(176, 236, m.night),
    sr = mix(34, 20, m.night);
  c.globalAlpha = 0.2;
  dot(c, sx, sy, sr * 2.1, q.sun);
  c.globalAlpha = 0.3;
  dot(c, sx, sy, sr * 1.5, q.sun);
  c.globalAlpha = 1;
  dot(c, sx, sy, sr, q.sun);
  c.fillStyle = q.cl;
  c.globalAlpha = mix(0.75, 0.35, m.night);
  each(D * 0.02 + m.t * 3, 230, w, 120, (x, i) => {
    const y = G - 250 + rnd(i) * 90,
      l = 60 + rnd(i + 9) * 50;
    c.beginPath();
    c.roundRect(x, y, l, 9, 5);
    c.roundRect(x + 18, y - 7, l * 0.5, 9, 5);
    c.fill();
  });
  c.globalAlpha = 1;
  ridge(c, w, G - 108, D * 0.04, 46, 0.013, q.m1, G);
  ridge(c, w, G - 78, D * 0.09, 30, 0.016, q.m2, G);
  each(D * 0.09, 260, w, 40, (x, i) => {
    const X = x + rnd(i) * 90,
      y = G - 86 - rnd(i + 3) * 10;
    line(
      c,
      [
        [X, G - 40],
        [X, y - 30],
      ],
      2.2,
      q.cl,
    );
    for (let b = 0; b < 3; b++) {
      const a = m.t * 0.9 + (b * TAU) / 3 + i;
      line(
        c,
        [
          [X, y - 30],
          [X + cos(a) * 21, y - 30 + sin(a) * 21],
        ],
        1.8,
        q.cl,
      );
    }
  });
  ridge(c, w, G - 46, D * 0.2, 24, 0.019, q.m3, G);
  each(D * 0.34, 46, w, 40, (x, i) => {
    const r = rnd(i),
      X = x + r * 30;
    if (r < 0.3) return;
    const H1 = 26 + r * 26,
      y = G - 14;
    if (i % 3) {
      c.fillStyle = q.m4;
      c.beginPath();
      c.moveTo(X - H1 * 0.3, y);
      c.lineTo(X, y - H1 - 12);
      c.lineTo(X + H1 * 0.3, y);
      c.fill();
    } else {
      line(
        c,
        [
          [X, y],
          [X, y - H1 * 0.6],
        ],
        3,
        q.tree,
      );
      dot(c, X, y - H1 * 0.8, H1 * 0.4, q.m4);
    }
  });
  ridge(c, w, G - 14, D * 0.34, 7, 0.03, q.m4, G);
  each(D * 0.75, 330, w, 60, (x) => {
    line(
      c,
      [
        [x, G],
        [x, G - 128],
        [x + 7, G - 137],
        [x + 30, G - 138],
      ],
      3.4,
      q.tree,
    );
    if (m.night > 0.3) {
      c.globalAlpha = 0.22 * m.night;
      c.fillStyle = '#FFE9B0';
      c.beginPath();
      c.moveTo(x + 20, G - 136);
      c.lineTo(x + 32, G - 136);
      c.lineTo(x + 76, G);
      c.lineTo(x - 24, G);
      c.fill();
      c.globalAlpha = 1;
      dot(c, x + 27, G - 136, 3.4, '#FFE9B0');
    }
  });
  c.fillStyle = q.kerb;
  c.fillRect(0, G - 4, w, 5);
  c.fillStyle = q.rd;
  c.fillRect(0, G + 1, w, h);
  c.fillStyle = q.rd2;
  c.fillRect(0, G + 1, w, 14);
  c.fillStyle = q.dash;
  each(D * 1.25, 86, w, 50, (x) => {
    c.beginPath();
    c.roundRect(x, G + 32, 44, 4, 2);
    c.fill();
  });
  const X = w * (0.63 - 0.13 * m.ride),
    Y = G + 13,
    S = o.scale;
  c.globalAlpha = 0.26;
  c.fillStyle = '#0B1220';
  c.beginPath();
  c.ellipse(X + 3, Y, 92 * S, 5, 0, 0, TAU);
  c.fill();
  c.globalAlpha = 1;
  if (m.v > 9) {
    c.strokeStyle = '#fff';
    c.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const p = (m.t * (1.1 + rnd(i) * 0.7) + rnd(i + 5)) % 1,
        l = 20 + m.v * 1.3;
      c.globalAlpha = 0.4 * sin(p * Math.PI) * step(9, 24, m.v);
      c.lineWidth = 2;
      const x = mix(w * 0.5, -60, p),
        y = Y - 26 - rnd(i + 2) * 130;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + l, y);
      c.stroke();
    }
    c.globalAlpha = 1;
  }
  rider(c, { kind: o.kind, x: X, y: Y, s: S, m, kit: o.kit, beam: mix(0.35, 1, m.night) });
}

// The rider rides on the battery level: the coloured field is as high as the charge. `wipe` 0 to 1 spreads a new mode colour.
export function signal(c, w, h, o) {
  const m = o.m,
    G = o.ground,
    D = m.dist * 20;
  c.clearRect(0, 0, w, h);
  c.fillStyle = o.fill;
  c.beginPath();
  c.moveTo(0, h);
  const wob = 1.6 + 2.2 * m.ride;
  for (let x = 0; x <= w + 10; x += 10) c.lineTo(x, G + (m.v > 0.4 ? sin((x + D) * 0.021) * wob : 0));
  c.lineTo(w, h);
  c.closePath();
  if (o.wipe < 1) {
    c.fillStyle = o.prev;
    c.fill();
    c.save();
    c.clip();
    dot(c, w * 0.5, G + 60, o.wipe * 460, o.fill);
    c.restore();
  } else c.fill();
  c.fillStyle = o.ink;
  each(D, 26, w, 20, (x, i) => {
    const y = G + (m.v > 0.4 ? sin((x + D) * 0.021) * wob : 0);
    c.globalAlpha = i % 5 ? 0.28 : 0.8;
    c.fillRect(x, y + 9, 2, i % 5 ? 7 : 14);
  });
  c.globalAlpha = 1;
  const X = w * o.at,
    y0 = G + (m.v > 0.4 ? sin((X + D) * 0.021) * wob : 0),
    tilt = m.v > 0.4 ? cos((X + D) * 0.021) * 0.021 * wob : 0;
  if (m.v > 6) {
    c.fillStyle = o.ink;
    for (let i = 0; i < 5; i++) {
      const p = (m.t * (1.3 + rnd(i) * 0.6) + rnd(i + 5)) % 1,
        l = (24 + m.v * 2.2) * sin(p * Math.PI);
      c.globalAlpha = 0.85 * step(6, 18, m.v);
      c.fillRect(mix(X - 70, -90, p), G - 22 - i * 24 * o.scale, l, 3);
    }
    c.globalAlpha = 1;
  }
  c.save();
  c.translate(X, y0);
  c.rotate(tilt);
  rider(c, { kind: o.kind, x: 0, y: 1, s: o.scale, m, kit: o.kit, beam: o.beam ?? 0.8 });
  c.restore();
}
