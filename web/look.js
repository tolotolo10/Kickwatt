// The look of the app: theme (Horizon or Signal), rider (Skater or Bot), day or night. All switched from one sheet, opened
// from the top bar or from More, and applied at once.
import { $, reduceMotion } from './util.js';
import { prefs, savePrefs, hooks } from './state.js';
import { t } from './i18n.js';
import { isOff } from './flags.js';
import { motion, RIDERS } from './rider.js';
import { horizon, signal } from './backdrops.js';

export const LOOKS = ['horizon', 'signal'], RIDER_IDS = Object.keys(RIDERS), LIGHTS = ['auto', 'day', 'night'];
if (!LOOKS.includes(prefs.look)) prefs.look = 'horizon';
if (!RIDER_IDS.includes(prefs.rider)) prefs.rider = 'skater';
if (!LIGHTS.includes(prefs.theme)) prefs.theme = 'auto';

const root = document.documentElement, darkQ = matchMedia('(prefers-color-scheme: dark)');
const BAR = { horizon: { day: '#F1F5F6', night: '#0D1525' }, signal: { day: '#F4F3ED', night: '#111210' } };

export function applyLook() {
  const night = prefs.theme === 'night' || (prefs.theme !== 'day' && darkQ.matches);
  root.dataset.theme = night ? 'night' : 'day'; root.dataset.look = prefs.look;
  document.querySelectorAll('meta[name=theme-color]').forEach((m) => m.setAttribute('content', BAR[prefs.look][root.dataset.theme]));
  $('themeBtn').setAttribute('aria-label', t(night ? 'w9.toDay' : 'w9.toNight'));
  $('themeSel').value = prefs.theme;
  hooks.applyStyle?.(); // the accent colour is adjusted to stay readable on the new background
  if ($('lookDlg').open) render();
}
applyLook();
darkQ.addEventListener?.('change', applyLook);

export function setLook(change) {
  const go = () => { Object.assign(prefs, change); savePrefs(); applyLook(); };
  // A page transition would draw above the open sheet, so it is only used when the sheet is closed.
  if (!isOff('vt') && !reduceMotion && document.startViewTransition && !$('lookDlg').open) document.startViewTransition(go); else go();
}

/* ---------- the sheet ---------- */
const card = (key, id, label) => `<button type="button" class="lookcard" data-key="${key}" data-id="${id}" aria-pressed="false"><canvas aria-hidden="true"></canvas><b>${label}</b></button>`;
function build() {
  $('lookThemes').innerHTML = LOOKS.map((id) => card('look', id, t('look.' + id))).join('');
  $('lookRiders').innerHTML = RIDER_IDS.map((id) => card('rider', id, t('look.' + id))).join('');
  $('lookLights').innerHTML = LIGHTS.map((id) => `<button type="button" data-key="theme" data-id="${id}" aria-pressed="false">${t(id === 'auto' ? 'look.auto' : 'w9.theme.' + id)}</button>`).join('');
  $('lookDlg').querySelectorAll('[data-key]').forEach((b) => { b.onclick = () => setLook({ [b.dataset.key]: b.dataset.id }); });
}
function render() {
  $('lookDlg').querySelectorAll('[data-key]').forEach((b) => {
    const on = prefs[b.dataset.key] === b.dataset.id; b.setAttribute('aria-pressed', String(on)); b.classList.toggle('on', on);
    const c = b.querySelector('canvas'); if (c) preview(c, b.dataset.key === 'look' ? b.dataset.id : prefs.look, b.dataset.key === 'rider' ? b.dataset.id : prefs.rider);
  });
}
// A still of the real scene, drawn by the same code as the dashboard.
function preview(canvas, look, kind) {
  const w = canvas.clientWidth, h = canvas.clientHeight, d = Math.min(devicePixelRatio || 1, 2), c = canvas.getContext('2d'), m = motion();
  if (!w) return;
  canvas.width = w * d; canvas.height = h * d;
  for (let i = 0; i < 90; i++) m.tick(0.04, { speed: 20, brake: false, batt: 70, light: false, night: root.dataset.theme === 'night' });
  const z = h / 250; c.scale(d * z, d * z); // the scene is drawn 250 px high, then scaled to fit
  if (look === 'signal') signal(c, w / z, 250, { m, kind, ground: 190, at: 0.5, scale: 0.95, fill: '#FF7A3D', prev: '#FF7A3D', wipe: 1, ink: '#111210' });
  else horizon(c, w / z, 250, { m, kind, ground: 200, scale: 0.95 });
}

export function openLook() { build(); $('lookDlg').showModal(); render(); $('lookDlg').focus(); }
$('lookBtn').onclick = openLook; $('lookMenu').onclick = openLook;
$('themeBtn').onclick = () => setLook({ theme: root.dataset.theme === 'night' ? 'day' : 'night' });
$('themeSel').onchange = (e) => setLook({ theme: e.target.value });
$('lookDlg').addEventListener('click', (e) => { if (e.target === $('lookDlg')) $('lookDlg').close(); }); // a tap outside closes it
