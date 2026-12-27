// The live scene at the top of the dashboard, drawn in the theme chosen in look.js:
//   horizon: a landscape scrolling at the scooter's REAL speed, with the speed in the sky;
//   signal: the screen filled to the battery level in the mode's colour, the rider on its surface.
// Lives inside #gauge, so the long-press shortcut on the dashboard (discreet 25 km/h limiter) keeps working.
import { $, reduceMotion } from './util.js';
import { S, st, prefs, nf, spd, U, modeName, linked, reconnecting } from './state.js';
import { capOf } from './drivers.js';
import { UNITS } from './calc.js';
import { t } from './i18n.js';
import { KITS } from './badges.js';
import { motion, kitColors } from './rider.js';
import { horizon, signal } from './backdrops.js';

const MODE_COLORS = ['#C9CEDA', '#7FD6B4', '#FFCF24', '#FF7A3D'], NO_MODE = '#C9CEDA'; // Walk, Eco, Race, Sport
const INK = '#111210', root = document.documentElement;

let drawn = false; // a picture is on the canvas since its last change of size
let wrap, canvas, ctx, W = 0, H = 0, wrapH = 0, dpr = 1;
let last = 0, skip = 0, cost = 0, half = false, lastText = 0;
let sayEnd = 0, levelH = 0; // Signal: where the headline ends, and the height of the battery block
let shown = 0, level = null, color = NO_MODE, prev = NO_MODE, wipe = 1;
const pose = motion(), cache = {};

const put = (id, v) => { if (cache[id] !== v) { cache[id] = v; $(id).textContent = v; $(id).hidden = v === ''; } };

export const kitOf = (id) => { const k = KITS.find((x) => x.id === id); return k?.need ? k.c : null; }; // the first kit is each rider's own colours

export function initScene() {
  wrap = $('gauge'); if (!wrap || $('scene')) return;
  wrap.insertAdjacentHTML('afterbegin', `<div id="scene" class="scene">
    <canvas id="scCanvas" aria-hidden="true"></canvas>
    <div class="sc-speed"><b id="scSpeed">0</b><span id="scUnit">km/h</span></div>
    <div class="sc-sub"><span id="scMode" hidden></span><span id="scTrip" hidden></span></div>
    <div class="sc-say"><p id="scSay" class="sc-head"></p><p id="scWhy" class="sc-why" hidden></p><div id="scQuick"></div></div>
    <div id="scLevel" class="sc-level"><p><b id="scBatt">--</b><span id="scRange" hidden></span></p><small id="scNote" hidden></small></div>
  </div>`);
  canvas = $('scCanvas'); ctx = canvas.getContext('2d');
  new ResizeObserver(measure).observe(wrap); new ResizeObserver(measure).observe(canvas);
  measure(); last = performance.now(); requestAnimationFrame(frame);
}

function measure() {
  wrapH = wrap.clientHeight;
  const w = canvas.clientWidth, h = canvas.clientHeight, d = Math.min(devicePixelRatio || 1, cost > 9 ? 1.25 : 2);
  if (!w || !h || (w === W && h === H && d === dpr)) return;
  W = w; H = h; dpr = d; canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); skip = 0; drawn = false;
}

function frame(now) {
  if (st.quiet && (drawn || !W || $('v-dash').hidden)) { last = now; setTimeout(() => requestAnimationFrame(frame), 250); return; } // connecting: one still picture, then leave the phone free for Bluetooth
  if (reduceMotion) setTimeout(() => requestAnimationFrame(frame), 500); else requestAnimationFrame(frame);
  if (document.hidden || $('v-dash').hidden) { last = now; return; }
  const v = Math.max(0, S.speed ?? 0), parked = v < 0.3 && shown < 0.3;
  if (skip-- > 0) return;
  drawn = true;
  skip = parked && wipe >= 1 ? 2 : half ? 1 : 0; // parked: 20 pictures a second are enough, and save battery
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  shown += (v - shown) * Math.min(1, dt * 6); // smooth between frames (~3 per second from the scooter)
  if (now - lastText > 100) { lastText = now; texts(v); }
  draw(dt);
  const ms = performance.now() - now; // slow phone: fewer pixels first, then every other frame
  cost += (ms - cost) * 0.03;
  if (cost > 9 && dpr > 1.25) { measure(); cost = 9.5; } else if (cost > 14) half = true;
}

function draw(dt) {
  if (!W) return;
  const batt = S.battery ?? 50, look = root.dataset.look, mode = S.mode == null ? NO_MODE : MODE_COLORS[S.mode] ?? NO_MODE;
  const now = { speed: shown < 0.3 ? 0 : shown, brake: !!S.brake && shown > 1, batt, light: !!S.light, night: root.dataset.theme === 'night', on: linked() };
  if (reduceMotion) { for (let i = 0; i < 60; i++) pose.tick(0.04, now); pose.dist = pose.t = pose.wheel = 0; } // a still picture of the right pose
  else for (let left = dt; left > 0; left -= 0.05) pose.tick(Math.min(left, 0.05), now);
  if (mode !== color) { prev = color; color = mode; wipe = reduceMotion ? 1 : 0; root.style.setProperty('--mode', mode); }
  wipe = Math.min(1, wipe + dt * 1.9);
  level = level == null || reduceMotion ? batt : level + (batt - level) * Math.min(1, dt * 2.5);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const kind = prefs.rider, kit = kitColors(kind, kitOf(prefs.kit));
  if (look === 'signal') {
    const scale = Math.min(1.05, Math.max(0.72, H / 800), 0.4 + W / 700);
    const ground = Math.max(H * (0.82 - 0.0022 * level), sayEnd + 156 * scale); // never so high that the rider covers the headline
    signal(ctx, W, H, { m: pose, kind, kit, ground, at: 0.4, scale, fill: color, prev, wipe: 1 - (1 - wipe) ** 3, ink: INK, beam: now.night ? 0.8 : 1.6 });
    $('scLevel').style.transform = `translateY(${(ground + 30).toFixed(1)}px)`;
    const lift = Math.max(0, Math.round((H - ground - 30 - levelH - 26) / 8) * 8); // the tiles follow right under the level
    if (cache.lift !== lift) { cache.lift = lift; wrap.style.setProperty('--lift', `${-lift}px`); }
  } else {
    const ground = wrapH - 52;
    horizon(ctx, W, H, { m: pose, kind, kit, ground, scale: Math.min(1.4, 0.65 + ground * 0.0013, 0.1 + W / 350) });
  }
}

function texts(v) {
  put('scSpeed', String(Math.round(spd(shown < 0.5 ? 0 : shown)))); put('scUnit', UNITS[U()].speed);
  const cap = S.mode != null ? capOf(S.mode, S.vmax, S.speedMax) : null;
  const name = S.mode == null ? '' : modeName(S.mode), mode = name.charAt(0) + name.slice(1).toLowerCase();
  put('scMode', S.mode == null ? '' : cap ? t('sc.upTo', { m: mode, c: nf(spd(cap)) }) : mode);
  put('scTrip', st.trip?.vmax > 1 ? `${t('dash.tripMax')} ${nf(spd(st.trip.vmax))}` : '');
  put('scBatt', S.battery == null ? '' : `${nf(S.battery)}%`);
  put('scRange', S.battery == null ? '' : $('range').textContent.replace('≈ ', ''));
  put('scNote', $('battSub').textContent);
  const [say, why] = headline(); put('scSay', say); put('scWhy', why);
  const cls = ['scene', S.battery != null && S.battery <= prefs.battLow ? 'low' : '', v > 1.5 ? 'moving' : ''].filter(Boolean).join(' ');
  if (cache.cls !== cls) { cache.cls = cls; $('scene').className = cls; }
  // Signal shows the three quick buttons under its headline; Horizon keeps them in the sheet.
  const home = root.dataset.look === 'signal' ? $('scQuick') : $('quickHome'), quick = $('quick');
  if (quick.parentElement !== home) home.append(quick);
  const box = wrap.querySelector('.sc-say'); sayEnd = box.offsetTop + box.offsetHeight; levelH = $('scLevel').offsetHeight;
}

/** The one sentence that matters before setting off: can I make my trip? */
function headline() {
  if (reconnecting()) return [t('sc.lost'), ''];
  if (!linked()) return [t('sc.off'), ''];
  if (S.locked) return [t('sc.locked'), ''];
  const f = st.tripFit;
  if (!f || S.battery == null) return [S.battery != null && S.battery <= prefs.battLow ? t('sc.charge') : t('sc.ready'), ''];
  if (!f.ok) return [t('sc.charge'), t('sc.needs', { n: f.name, p: nf(f.cost) })];
  return [t(f.n === 1 ? 'sc.once' : f.n === 2 ? 'sc.twice' : 'sc.times', { n: f.name, x: f.n }), t('sc.each', { p: nf(f.cost), k: f.keep })];
}
