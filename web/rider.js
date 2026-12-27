// The two riders on their scooter, Skater and Bot, drawn on a canvas: original characters, no image files.
// They share one skeleton and scooter; only the gear differs. motion() turns the scooter's live data (speed, brake,
// battery, light) into a smooth pose: push-off, crouch with speed, lean back on the brake, droop on a low battery.
export const TAU = Math.PI * 2,
  { sin, cos, min, max, abs, hypot, atan2, acos, floor } = Math;
export const clamp = (v, a = 0, b = 1) => max(a, min(b, v)),
  mix = (a, b, t) => a + (b - a) * t;
export const step = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const blendCache = new Map();
const blend = (a, b, t) => {
  t = Math.round(clamp(t) * 48) / 48;
  const k = a + b + t;
  let v = blendCache.get(k);
  if (!v) {
    const x = rgb(a),
      y = rgb(b);
    v =
      '#' +
      x
        .map((n, i) =>
          Math.round(mix(n, y[i], t))
            .toString(16)
            .padStart(2, '0'),
        )
        .join('');
    if (blendCache.size > 4000) blendCache.clear();
    blendCache.set(k, v);
  }
  return v;
};
export const blendAll = (a, b, t) => {
  const o = {};
  for (const k in a) o[k] = blend(a[k], b[k], t);
  return o;
};

/* ---- riders: same skeleton, different gear ---- */
export const RIDERS = {
  skater: {
    top: '#F2B632',
    top2: '#C98A17',
    leg: '#33415C',
    leg2: '#232E45',
    pad: '#F4F5F7',
    pad2: '#B9C0CC',
    shoe: '#F4F5F7',
    shoe2: '#D8432F',
    glove: '#20242D',
    head: '#D8432F',
    head2: '#A52C1C',
    trim: '#F4F5F7',
    glass: '#1B2230',
    glow: '#8ED6E8',
    skin: '#B97A56',
    skin2: '#8F5838',
    hair: '#2A1D18',
    frame: '#2B303A',
    frame2: '#171A21',
    accent: '#D8432F',
  },
  bot: {
    top: '#F1F3F2',
    top2: '#B7C0C0',
    leg: '#F1F3F2',
    leg2: '#B7C0C0',
    pad: '#0F8F83',
    pad2: '#0A665E',
    shoe: '#2A3036',
    shoe2: '#0F8F83',
    glove: '#2A3036',
    head: '#F1F3F2',
    head2: '#B7C0C0',
    trim: '#0F8F83',
    glass: '#10171A',
    glow: '#7DF2DE',
    skin: '#2A3036',
    skin2: '#1A1F24',
    hair: '#2A3036',
    frame: '#2B303A',
    frame2: '#171A21',
    accent: '#0F8F83',
  },
};

function cap(c, x1, y1, r1, x2, y2, r2) {
  const d = hypot(x2 - x1, y2 - y1) || 0.01,
    a = atan2(y2 - y1, x2 - x1),
    b = acos(clamp((r1 - r2) / d, -1, 1));
  c.beginPath();
  c.arc(x1, y1, r1, a + b, a - b + TAU);
  c.arc(x2, y2, r2, a - b, a + b);
  c.closePath();
}
// two-tone limb: shadow colour first, lit colour offset towards the light
function limb(c, x1, y1, r1, x2, y2, r2, lit, dark, k = 1.7) {
  c.save();
  cap(c, x1, y1, r1, x2, y2, r2);
  c.fillStyle = dark;
  c.fill();
  c.clip();
  cap(c, x1 + k, y1 - k, r1, x2 + k, y2 - k, r2);
  c.fillStyle = lit;
  c.fill();
  c.restore();
}
function shape(c, path, lit, dark, dx = 3, dy = -3) {
  c.save();
  c.fillStyle = dark;
  c.fill(path);
  c.clip(path);
  c.translate(dx, dy);
  c.fillStyle = lit;
  c.fill(path);
  c.restore();
}
function joint(ax, ay, bx, by, l1, l2, dir) {
  const d = clamp(hypot(bx - ax, by - ay), 1, l1 + l2 - 0.05),
    a = atan2(by - ay, bx - ax) + dir * acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  return [ax + cos(a) * l1, ay + sin(a) * l1];
}
export const dot = (c, x, y, r, f) => {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fillStyle = f;
  c.fill();
};
export const line = (c, pts, w, s) => {
  c.beginPath();
  pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
  c.lineWidth = w;
  c.strokeStyle = s;
  c.lineCap = c.lineJoin = 'round';
  c.stroke();
};
const pc = new Map(),
  P = (d) => {
    let p = pc.get(d);
    if (!p) {
      p = new Path2D(d);
      if (pc.size > 600) pc.clear();
      pc.set(d, p);
    }
    return p;
  };
const glow = (c, x, y, r, a) => {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(255,70,56,${a})`);
  g.addColorStop(1, 'rgba(255,70,56,0)');
  dot(c, x, y, r, g);
};

function wheel(c, x, y, r, a, k) {
  dot(c, x, y, r, '#15171C');
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.strokeStyle = '#30343D';
  c.lineWidth = 2.4;
  c.setLineDash([3.2, 3.6]);
  c.beginPath();
  c.arc(0, 0, r - 1.2, 0, TAU);
  c.stroke();
  c.setLineDash([]);
  dot(c, 0, 0, r * 0.62, '#C6CCD6');
  dot(c, 0, 0, r * 0.5, '#6F7786');
  c.strokeStyle = '#DDE2EA';
  c.lineWidth = 2.6;
  for (let i = 0; i < 5; i++) {
    const t = (i * TAU) / 5;
    c.beginPath();
    c.moveTo(cos(t) * 3, sin(t) * 3);
    c.lineTo(cos(t) * r * 0.55, sin(t) * r * 0.55);
    c.stroke();
  }
  dot(c, 0, 0, 3.6, k.accent);
  c.restore();
}

/* ---- side view, facing right ---- */
const DECK = P('M-46 -31 L30 -31 Q40 -31 46 -40 L52 -38 Q46 -22 34 -21 L-40 -21 Q-48 -22 -46 -31Z');
const FEND = P('M-79 -22 Q-76 -41 -56 -41 Q-44 -41 -39 -31 L-43 -29 Q-48 -37 -57 -37 Q-72 -37 -75 -21Z');
const FFEND = P('M44 -33 Q52 -41 63 -38 Q76 -34 79 -20 L75 -20 Q72 -31 61 -34 Q53 -36 47 -30Z');
function scooterBack(c, k, m) {
  // stem, bar and front fork sit behind the rider's near side
  line(
    c,
    [
      [60, -17],
      [52, -36],
    ],
    7,
    k.frame2,
  );
  line(
    c,
    [
      [52, -38],
      [38, -119],
    ],
    8,
    k.frame2,
  );
  line(
    c,
    [
      [52.8, -38],
      [38.8, -119],
    ],
    5,
    k.frame,
  );
  line(
    c,
    [
      [50.6, -50],
      [48.6, -62],
    ],
    9,
    k.accent,
  );
  line(
    c,
    [
      [47, -103],
      [58, -72],
      [56, -40],
    ],
    1.4,
    k.frame2,
  );
  c.save();
  c.translate(38, -119);
  c.rotate(-0.12);
  c.fillStyle = k.frame2;
  c.beginPath();
  c.roundRect(-9, -7, 18, 6, 3);
  c.fill();
  c.fillStyle = m.on ? k.glow : '#3a4150';
  c.beginPath();
  c.roundRect(-6, -6.6, 11, 2.2, 1);
  c.fill();
  c.restore();
  c.fillStyle = k.frame2;
  c.beginPath();
  c.roundRect(41, -108, 10, 9, 3);
  c.fill();
  dot(c, 50, -103.5, 4.2, m.light > 0.5 ? '#FFF3C4' : '#DCE2EA');
}
function scooterFront(c, k, m) {
  wheel(c, -57, -17, 17, m.wheel, k);
  wheel(c, 62, -17, 17, m.wheel, k);
  line(
    c,
    [
      [-57, -17],
      [-40, -26],
    ],
    6,
    k.frame,
  );
  line(
    c,
    [
      [62, -17],
      [54, -35],
    ],
    6,
    k.frame,
  );
  c.fillStyle = k.frame2;
  c.fill(FEND);
  c.fill(FFEND);
  shape(c, DECK, k.frame, k.frame2, 0, -4);
  c.fillStyle = '#0E1014';
  c.beginPath();
  c.roundRect(-44, -33, 74, 3.4, 1.7);
  c.fill();
  c.fillStyle = k.accent;
  c.beginPath();
  c.roundRect(-30, -27, 52, 2.4, 1.2);
  c.fill();
  c.fillStyle = m.brake > 0.3 ? '#FF3B30' : '#A32A22';
  c.beginPath();
  c.roundRect(-81, -30, 5, 8, 2);
  c.fill();
  if (m.brake > 0.3) {
    glow(c, -80, -26, 26, m.brake * 0.8);
  }
}
function shoe(c, x, y, a, k, kind, far) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  if (far) c.globalAlpha *= 1;
  const d = kind === 'skater' ? 'M-8 -7 Q-8 -10 -3 -10 L3 -9 Q8 -5 13 -4 Q16 -2 15 2 L-8 2Z' : 'M-9 -5 Q-8 -9 0 -9 Q11 -8 15 -2 L15 2 L-9 2Z';
  shape(c, P(d), k.shoe, far ? k.shoe2 : blend(k.shoe, '#20242D', 0.28), 1, -2);
  c.fillStyle = k.shoe2;
  c.beginPath();
  c.roundRect(-9, 1, 25, 3.2, 1.6);
  c.fill();
  c.restore();
}
function leg(c, hx, hy, ax, ay, k, kind, far, fa) {
  const [kx, ky] = joint(hx, hy, ax, ay, 31, 31, -1),
    f = far ? 0.34 : 0,
    L = blend(k.leg, k.leg2, far ? 0.75 : 0),
    D = blend(k.leg2, '#0B0D12', f);
  const w = kind === 'skater' ? 1.18 : 0.82;
  if (kind === 'bot') {
    limb(c, hx, hy, 6, kx, ky, 4, k.skin, k.skin2, 1);
    limb(c, kx, ky, 4, ax, ay, 4, k.skin, k.skin2, 1);
    limb(c, mix(hx, kx, 0.12), mix(hy, ky, 0.12), 8.6, mix(hx, kx, 0.8), mix(hy, ky, 0.8), 6.6, L, D);
    limb(c, mix(kx, ax, 0.28), mix(ky, ay, 0.28), 6.4, mix(kx, ax, 0.84), mix(ky, ay, 0.84), 7.4, L, D);
  } else {
    limb(c, hx, hy, 9.6 * w, kx, ky, 7.4 * w, L, D);
    limb(c, kx, ky, 7.4 * w, ax, ay - 1, 7.2, L, D);
  }
  shoe(c, ax, ay + 5, fa || 0, k, kind, far);
  const a = atan2(ay - hy, ax - hx) - Math.PI / 2;
  c.save();
  c.translate(kx, ky);
  c.rotate(a);
  if (kind === 'bot') {
    dot(c, 0, 0, 6, k.pad2);
    dot(c, 0.6, -0.6, 4, k.pad);
  } else {
    shape(c, P('M-1 -9 Q8 -10 10 -1 Q9 9 1 10 Q4 0 -1 -9Z'), far ? k.pad2 : k.pad, k.pad2, 1, -2);
    line(
      c,
      [
        [-7, -2],
        [2, 0],
      ],
      2.2,
      k.pad2,
    );
  }
  c.restore();
}
function arm(c, sx, sy, hx, hy, k, kind, far) {
  const [ex, ey] = joint(sx, sy, hx, hy, 25, 25, 1),
    L = far ? k.top2 : k.top,
    D = far ? blend(k.top2, '#0B0D12', 0.3) : k.top2,
    w = kind === 'skater' ? 1.12 : 1;
  if (kind === 'bot') {
    limb(c, sx, sy, 5, ex, ey, 3.6, k.skin, k.skin2, 1);
    limb(c, ex, ey, 3.6, hx, hy, 3.4, k.skin, k.skin2, 1);
    limb(c, sx, sy, 7.4, mix(sx, ex, 0.74), mix(sy, ey, 0.74), 5.2, L, D);
    limb(c, mix(ex, hx, 0.26), mix(ey, hy, 0.26), 5, mix(ex, hx, 0.78), mix(ey, hy, 0.78), 5.6, L, D);
    dot(c, ex, ey, 4.4, k.pad);
  } else {
    limb(c, sx, sy, 8 * w, ex, ey, 6.2 * w, L, D);
    limb(c, ex, ey, 6.2 * w, hx - 3, hy + 0.5, 4.6 * w, L, D);
    limb(c, ex - 1, ey + 1.5, 5.4, ex + 2, ey + 1.5, 5, far ? k.pad2 : k.pad, k.pad2, 1);
    line(
      c,
      [
        [mix(ex, hx, 0.78), mix(ey, hy, 0.78) - 4],
        [mix(ex, hx, 0.8), mix(ey, hy, 0.8) + 4],
      ],
      4,
      far ? k.pad2 : k.pad,
    );
  }
  c.save();
  c.translate(hx, hy);
  c.fillStyle = far ? k.frame2 : '#0E1014';
  c.beginPath();
  c.roundRect(-7, -4, 13, 6, 3);
  c.fill();
  c.restore();
  dot(c, hx - 1, hy - 0.5, 5.4, k.glove);
  if (!far) dot(c, hx - 0.2, hy - 1.6, 3.6, blend(k.glove, '#ffffff', 0.16));
}
const H = {
  // head parts, centred on the head, facing right, radius about 19
  dome: P('M-20 3 Q-21 -20 1 -21 Q20 -20 21 -3 L20 -1 L-13 2 Q-15 7 -19 6Z'),
  face: P('M-13 -4 L17 -5 Q19 2 17 6 Q16 14 8 16 Q-3 17 -9 10Z'),
  hair: P('M-16 0 L-8 0 L-6 12 Q-13 17 -21 14 Q-15 9 -16 0Z'),
  box: P('M-18 -14 Q-17 -20 -8 -20 L10 -19 Q20 -18 20 -8 L20 7 Q19 15 10 15 L-10 15 Q-18 14 -18 6Z'),
  panel: P('M0 -13 L12 -13 Q18 -12 18 -6 L18 5 Q17 10 11 10 L0 10 Q-5 9 -5 4 L-5 -7 Q-5 -12 0 -13Z'),
};
function headSide(c, x, y, a, k, kind, m) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  if (kind === 'skater') {
    shape(c, H.hair, k.hair, '#150E0B', 1, -1);
    shape(c, H.face, k.skin, k.skin2, 2, -4);
    dot(c, -5, 4, 3.4, k.skin2);
    line(
      c,
      [
        [-9, 1],
        [-3, 12],
        [6, 16],
      ],
      2,
      k.glass,
    );
    if (m.low > 0.5)
      line(
        c,
        [
          [10, 11],
          [15, 10],
        ],
        1.8,
        '#4A2A1C',
      );
    else {
      c.beginPath();
      c.moveTo(9, 9);
      c.quadraticCurveTo(13, 13, 16.5, 8.4);
      c.lineWidth = 2;
      c.strokeStyle = '#4A2A1C';
      c.stroke();
    }
    c.fillStyle = k.trim;
    c.beginPath();
    c.roundRect(-15, -3.4, 14, 4.4, 1);
    c.fill();
    shape(c, P('M2 -6 L19 -6 Q22 -1 19 4 Q14 6 11 3 Q6 6 3 3Z'), k.glass, k.glass);
    line(
      c,
      [
        [7, -3.6],
        [11, -4],
      ],
      2,
      k.glow,
    );
    shape(c, H.dome, k.head, k.head2, 3, -4);
    c.fillStyle = k.head2;
    for (const v of [-9, 0, 9]) {
      c.beginPath();
      c.roundRect(v - 2, -16 + abs(v) * 0.32, 7, 3, 1.5);
      c.fill();
    }
    line(
      c,
      [
        [-17, -4],
        [18, -6.5],
      ],
      1.8,
      k.trim,
    );
  } else {
    line(
      c,
      [
        [-6, -18],
        [-10, -27],
      ],
      2.2,
      k.skin,
    );
    dot(c, -10, -28, 3, m.low > 0.5 ? '#FF6B57' : k.pad);
    shape(c, H.box, k.head, k.head2, 3, -4);
    c.fillStyle = k.glass;
    c.fill(H.panel);
    dot(c, -11, -1, 5.4, k.pad2);
    dot(c, -10.4, -1.8, 3.6, k.pad);
    const bl = m.t % 3.7 < 0.13 ? 0.12 : 1,
      g = m.low > 0.5 ? '#FF9C85' : k.glow;
    c.fillStyle = g;
    if (m.low > 0.5) {
      c.fillRect(2.5, 0, 5, 1.8);
      c.fillRect(11, 0, 5, 1.8);
    } else if (m.brake > 0.4) {
      dot(c, 5, -2, 3.3, g);
      dot(c, 13.4, -2, 3, g);
    } else if (m.ride > 0.55) {
      c.beginPath();
      c.moveTo(2, -5);
      c.lineTo(8, -2.5);
      c.lineTo(8, 1);
      c.lineTo(2, 1);
      c.fill();
      c.beginPath();
      c.moveTo(16.5, -5);
      c.lineTo(11, -2.5);
      c.lineTo(11, 1);
      c.lineTo(16.5, 1);
      c.fill();
    } else {
      c.beginPath();
      c.roundRect(3, -1.5 - 3.8 * bl, 4.2, 7.6 * bl, 2);
      c.roundRect(11.4, -1.5 - 3.8 * bl, 4.2, 7.6 * bl, 2);
      c.fill();
    }
  }
  c.restore();
}
function side(c, kind, k, m) {
  const r = m.ride,
    b = m.brake,
    p = 1 - m.deck,
    bob = m.bob,
    low = m.low;
  const hx = -13 - 13 * r - 7 * b - 1 * p,
    hy = -mix(88 - 6 * r - 5 * b - 4 * low, 66, p) + bob;
  const ta = mix(0.07 + 0.36 * r - 0.2 * b + 0.16 * low, 0.02 + 0.26 * low, p) + m.breath * 0.012;
  const sx = hx + sin(ta) * 40,
    sy = hy - cos(ta) * 40,
    gx = 34,
    gy = -120;
  const ha = ta * 0.2 + 0.16 * low + m.look,
    nx = sx + sin(ta * 0.6) * 24 + 1 * r,
    ny = sy - 25 + 1 * r + m.breath * 0.4 + 5 * low;
  scooterBack(c, k, m);
  arm(c, sx + 2, sy + 4, gx + 5, gy + 1, k, kind, true);
  leg(c, hx + 1, hy, 16, -38, k, kind, true);
  scooterFront(c, k, m);
  // near foot: on the deck when riding, on the ground when parked, swinging back on push-off
  const lift = sin(m.deck * Math.PI) * 9,
    fx = mix(6 - 40 * m.kick, -24, m.deck),
    fy = mix(-6, -38, m.deck) - lift;
  // torso
  c.save();
  c.translate(hx, hy);
  c.rotate(ta);
  if (kind === 'skater') {
    shape(c, P('M-11 6 Q-14 -22 -12 -40 Q-4 -50 8 -46 Q14 -38 13 -20 L12 7Z'), k.top, k.top2, 4, -2);
    shape(c, P('M-13 -36 Q-20 -44 -12 -50 Q0 -54 7 -47 Q-2 -40 -13 -36Z'), k.top2, blend(k.top2, '#0B0D12', 0.25), 1, -3);
    c.fillStyle = k.top2;
    c.beginPath();
    c.roundRect(-12, 1, 25, 5, 2.5);
    c.fill();
  } else {
    c.fillStyle = k.skin;
    c.beginPath();
    c.roundRect(-6, -8, 12, 15, 4);
    c.fill();
    shape(c, P('M-12 -10 Q-15 -30 -10 -43 Q0 -48 9 -43 Q15 -32 12 -10 Q0 -5 -12 -10Z'), k.top, k.top2, 4, -2);
    c.fillStyle = k.pad;
    c.beginPath();
    c.roundRect(-16, -36, 7, 22, 3.5);
    c.fill();
    shape(c, P('M-9 0 L10 0 L9 9 L-8 9Z'), k.top, k.top2, 2, -1);
    dot(c, 5, -28, 3.2, low > 0.5 ? '#FF9C85' : k.glow);
  }
  c.restore();
  leg(c, hx - 2, hy + 1, fx, fy, k, kind, false, mix(0.5 * m.kick, 0, m.deck));
  line(
    c,
    [
      [sx, sy - 2],
      [mix(sx, nx, 0.6), mix(sy, ny, 0.55)],
    ],
    9,
    kind === 'skater' ? k.skin2 : k.skin,
  );
  headSide(c, nx + 2, ny, ha, k, kind, m);
  arm(c, sx, sy + 4, gx - 2, gy + 2, k, kind, false);
}

export function rider(c, o) {
  const k = o.kit ? { ...RIDERS[o.kind], ...o.kit } : RIDERS[o.kind],
    m = o.m;
  c.save();
  c.translate(o.x, o.y);
  c.scale(o.s, o.s);
  if (o.beam !== false && m.light > 0.02) {
    const g = c.createLinearGradient(50, 0, 210, 0);
    g.addColorStop(0, 'rgba(255,240,190,.5)');
    g.addColorStop(1, 'rgba(255,240,190,0)');
    c.globalAlpha = m.light * (o.beam || 1);
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(53, -106);
    c.lineTo(215, -120);
    c.lineTo(215, -2);
    c.lineTo(53, -101);
    c.fill();
    c.globalAlpha = 1;
  }
  side(c, o.kind, k, m);
  c.restore();
}

/* ---- pose: springs, so every change of speed eases like a body would ---- */
export function motion() {
  const m = { t: 0, ride: 0, brake: 0, deck: 0, kick: 0, low: 0, light: 0, wheel: 0, dist: 0, v: 0, look: 0, bob: 0, breath: 0, night: 0, on: true },
    sp = {};
  const spring = (n, to, f, z, dt) => {
    const s = sp[n] || (sp[n] = { v: 0 });
    const a = -f * f * (m[n] - to) - 2 * z * f * s.v;
    s.v += a * dt;
    m[n] += s.v * dt;
  };
  let was = false,
    kt = 9;
  m.tick = (dt, s) => {
    dt = min(dt, 0.05);
    m.t += dt;
    m.v += (s.speed - m.v) * min(1, dt * 7);
    const go = s.speed > 1.2;
    if (go && !was) kt = 0;
    was = go;
    kt += dt;
    m.on = s.on !== false;
    spring('ride', step(2, 24, m.v) * (1 - 0.3 * (s.batt <= 15)), 6, 0.62, dt);
    spring('brake', s.brake ? 1 : 0, 11, 0.6, dt);
    spring('deck', go && kt > 0.55 ? 1 : 0, 10, 0.85, dt);
    m.kick = go && kt < 0.9 ? sin(clamp(kt / 0.6) * Math.PI * 0.5) * (1 - step(0.6, 0.9, kt)) : m.kick * 0.9;
    spring('low', s.batt <= 15 ? 1 : 0, 5, 0.9, dt);
    spring('light', s.light ? 1 : 0, 14, 1, dt);
    spring('night', s.night ? 1 : 0, 4.5, 1, dt);
    m.night = clamp(m.night);
    m.light = clamp(m.light);
    m.deck = clamp(m.deck);
    m.wheel += m.v * 0.5 * dt * 2;
    m.dist += (m.v / 3.6) * dt;
    m.breath = sin(m.t * 2.1);
    m.bob = m.breath * 0.7 * (1 - m.ride) + sin(m.t * 21) * 0.55 * m.ride + sin(m.dist * 1.7) * 1.1 * m.ride;
    const idle = m.v < 1 ? sin(m.t * 0.55) * step(0.35, 0.8, abs(sin(m.t * 0.23))) * 0.22 : 0;
    spring('look', idle, 5, 0.9, dt);
  };
  return m;
}

/* ---- kits from the locker: [top, legs, shoes, accent] recolour the Skater; the Bot takes one accent colour ---- */
const luma = (h) => {
  const [r, g, b] = rgb(h);
  return (r * 0.3 + g * 0.59 + b * 0.11) / 255;
};
export function kitColors(kind, c) {
  if (!c) return undefined;
  const dark = (h) => blend(h, '#0B0D12', 0.32),
    [top, leg, , acc] = c;
  if (kind === 'bot') {
    const p = luma(top) > 0.8 ? acc : top;
    return { pad: p, pad2: dark(p), trim: p, shoe2: p, accent: p };
  }
  return {
    top,
    top2: dark(top),
    leg,
    leg2: dark(leg),
    head: acc,
    head2: dark(acc),
    trim: luma(acc) > 0.8 ? '#16181D' : '#F4F5F7',
    shoe2: acc,
    accent: acc,
  };
}
