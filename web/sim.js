// Démo sans trottinette : trames réalistes et réactions aux commandes (comme vu dans le journal HCI).
import { capOf, parseFrame, buildFrame } from './protocol.js';

export const SIM = { mode: 3, vmax: 45, cruise: false, kick: false, light: false, lock: false };

export async function simWrite(u8) {
  const f = parseFrame(u8), d = f.data;
  setTimeout(() => ({ 0x36: () => (SIM.vmax = d[0]), 0x35: () => (SIM.mode = d[0]), 0x38: () => (SIM.cruise = d[0] !== 0),
    0x39: () => (SIM.kick = d[0] === 1), 0x33: () => (SIM.light = d[1] !== 0), 0x32: () => (SIM.lock = d[0] === 2) })[f.cmd]?.(), 150);
}

/** The same ride for every scooter: 3 s stopped, up to `cap`, cruise, brake, stop (44 s). */
function ride(t, cap) {
  const cyc = (t + 41) % 44, top = Math.min(cap, 50 * (1 - Math.exp(-14 / 4.8))), cruise = Math.min(cap, 40 + 2 * Math.sin(t));
  return { cyc, sp: cyc < 14 ? Math.min(cap, 50 * (1 - Math.exp(-cyc / 4.8))) : cyc < 30 ? cruise : cyc < 37 ? Math.max(0, Math.max(top, cruise) - (cyc - 30) * 7) : 0, soc: Math.max(5, 87 - Math.floor(t / 40)) };
}

// Trajet réaliste (commence par 3 s à l'arrêt, comme une vraie connexion) : 0 → 45 km/h en ~11 s (Sport), croisière ~40 km/h à ~610 W (≈ 15 Wh/km), batterie 87 % qui baisse,
// tension 13S cohérente (4,2 V/cellule à 100 %), moteur qui chauffe jusqu'à ~58 °C, compteur total 842 km.
export function simFrames(t) {
  const cap = SIM.lock ? 0 : capOf(SIM.mode, SIM.vmax), { cyc, sp, soc } = ride(t, cap);
  const amps = cyc < 14 && sp < cap - 0.5 ? 16 : cyc < 30 && sp > 1 ? 12 : 0.2;
  const volt = 13 * (3.45 + 0.75 * soc / 100) - amps * 0.05, pw = volt * amps;
  const s10 = Math.round(sp * 10), v100 = Math.round(volt * 100), a100 = Math.round(amps * 100), p10 = Math.round(pw * 10);
  const brake = cyc >= 30 && cyc < 37 ? 0x08 : 0, temp = 28 + Math.round(30 * (1 - Math.exp(-t / 600)));
  return [
    buildFrame(0x20, 0x03, [SIM.light ? 0x18 : 0, brake | (SIM.lock ? 0x20 : 0), 0, soc, s10 & 255, 0x93, 0, SIM.vmax, s10 >> 8, 0,
      SIM.mode | (SIM.lock ? 0x10 : 0), (SIM.cruise ? 0x40 : 0) | (SIM.kick ? 0x80 : 0), 0x20, 0x20, 0x20, 2, 3, 0x0d]),
    buildFrame(0x21, 0x03, [p10 & 255, p10 >> 8, v100 & 255, v100 >> 8, a100 & 255, a100 >> 8, Math.floor(t / 10) & 255, 0, 842 & 255, 842 >> 8, 0, 0, 0, 0, temp, 0x0f, 3, 0x0d]),
  ];
}

/* ---------------- the other scooters: frames in their own format, read by their real drivers ---------------- */
// Speeds are plausible, not measured: nobody here owns one of these.
const I10 = { mode: 2, light: false }, I10_CAPS = [0, 15, 20, 25], GEARS = [15, 20, 25];
const le = (v, n) => Array.from({ length: n }, (_, i) => Math.floor(v / 256 ** i) & 255), be = (v, n) => le(v, n).reverse();
const xor = (a) => a.reduce((x, y) => x ^ y, 0), sum = (a) => a.reduce((x, y) => x + y, 0), u8s = (a) => Uint8Array.from(a);
const km = (t) => t * 0.005; // about 18 km/h on average

const OTHERS = {
  'iscooter-i10'(t) {
    const { sp, soc } = ride(t, I10_CAPS[I10.mode]), f = (type, d) => { const a = [0xaa, type, 6, ...d]; return u8s([...a, xor(a), 0xbb]); };
    return [f(0xa1, [soc, ...be(Math.round(sp * 10), 2), 4, I10.mode | (I10.light ? 0x40 : 0)]), f(0xa2, [0, 0, ...be(Math.round((312 + km(t)) * 10), 3)])];
  },
  kcq(t) {
    const { sp, soc } = ride(t, GEARS[1]), f = (type, d) => u8s([0xaa, type, ...d, xor(d), 0x5d]);
    return [f(0x56, [0, 0, 0, ...GEARS, 0, 0, 0, 0, 0, 0]), f(0x55, [...le(Math.round(sp * 10), 2), ...le(Math.round((214 + km(t)) * 100), 2), ...le(Math.round(km(t) * 100), 2), soc, 0, 0, 2, 0, 0])];
  },
  lenzod(t) {
    const { sp, soc } = ride(t, 25), f = (tag, d) => { const a = [0xff, 0x55, tag, d.length, ...d]; return [...a, sum(a) & 255]; };
    return [f(0x0a, be(Math.round(sp * 1000), 2)), f(0x0b, be(Math.round(km(t) * 1000), 4)), f(0x0c, be(Math.round((158 + km(t)) * 1000), 4)), f(0x0d, [soc]), f(0x11, [31]), f(0x17, [1])].map(u8s);
  },
  m365(t) {
    const { sp, soc, cyc } = ride(t, 25), amps = sp < 1 ? 0.1 : cyc < 14 ? 11 : cyc < 30 ? 6 : 0.2;
    const f = (from, reg, d) => { const a = [d.length + 2, from, 1, reg, ...d], c = sum(a) ^ 0xffff; return u8s([0x55, 0xaa, ...a, ...le(c, 2)]); };
    return [
      f(0x23, 0xb0, [...Array(8).fill(0), ...le(soc, 2), ...le(Math.round(sp * 1000), 2), 0, 0, ...le(Math.round((427 + km(t)) * 1000), 4), 0, 0, 0, 0, ...le(290, 2), ...Array(8).fill(0)]),
      f(0x25, 0x31, [...le(Math.round(78 * soc), 2), ...le(soc, 2), ...le(Math.round(amps * 100), 2), ...le(Math.round((33 + 8.5 * soc / 100 - amps * 0.1) * 100), 2), 44, 45]),
    ];
  },
};
/** What the scooter family `id` would send `t` seconds into the demo. */
export const demoFrames = (id, t) => (OTHERS[id] ?? simFrames)(t);
export async function demoWrite(id, u8) {
  if (id !== 'iscooter-i10') return OTHERS[id] ? undefined : simWrite(u8); // the others accept nothing
  setTimeout(() => { if (u8[3] === 1) I10.mode = u8[5]; if (u8[3] === 2) I10.light = u8[5] === 1; }, 150);
}
