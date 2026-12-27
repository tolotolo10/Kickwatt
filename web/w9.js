// W9 additions: honest battery line, round-trip tile, charge check, ride logs, speed-limit override.
import { $, ls, esc, download } from './util.js';
import { S, st, prefs, savePrefs, nf, modeName, applyPack } from './state.js';
import { set, toast } from './ui.js';
import { t } from './i18n.js';
import { chargeVerdict } from './soc.js';
import { listLogs, getCsv, deleteLog } from './rawlog.js';
import { resetGauge, newPack } from './telemetry.js';
import { pack, packFits, PACKS, FULL_CELL, AH, validAh } from './pack.js';
import { act, ctl } from './link.js';
import { initScene } from './scene.js';
import { applyLook } from './look.js';
import { isOff } from './flags.js';
import { testMode } from './edition.js';
import { driver, packOf, modeIds } from './drivers.js';

const DEF = { vOffset: 0 };
for (const [k, v] of Object.entries(DEF)) prefs[k] ??= v;

const ago = (ms) => { const m = Math.round((Date.now() - ms) / 60e3); return m < 1 ? t('w9.now') : m < 60 ? t('w9.minAgo', { n: m }) : m < 48 * 60 ? t('w9.hAgo', { n: Math.round(m / 60) }) : t('w9.dAgo', { n: Math.round(m / 1440) }); };

function renderBattLine() {
  if (!testMode() || !driver().gauge) return set('battSub', ''); // the scooter's own % only confuses: test version
  const sc = S.battScooter == null ? '--' : nf(S.battScooter);
  set('battSub', S.battSrc === 'rest' ? t('w9.b.rest', { s: sc }) : S.battSrc === 'count' ? t('w9.b.count', { s: sc }) : S.battScooter != null ? t('w9.b.wait') : '');
}

function renderCharge() {
  const live = S.battSrc === 'rest' && S.restV ? { v: S.restV, at: Date.now() } : null, rv = live ?? ls.get('restV', null);
  const v = rv ? rv.v : null, ver = chargeVerdict(v);
  set('chV', v ? `${nf(v, 2)} V` : '--'); set('chPct', ver ? `${ver.soc} %` : '--'); set('chAge', rv ? (live ? t('w9.now') : ago(rv.at)) : '--');
  set('chVerdict', ver ? t('w9.ch.' + ver.kind, { p: ver.soc, c: nf(ver.cell, 3) }) : t('w9.ch.none'));
}

/* ---------- battery pack: what the scooter is sold with, unless the rider says otherwise ---------- */
const volts = (cells) => nf(cells * FULL_CELL, 1);
function buildPack() {
  const def = packOf(st.model), sel = $('packCells'), ah = $('packAh');
  sel.innerHTML = `<option value="">${esc(t('pack.auto', { v: volts(def.cells) }))}</option>` + Object.entries(PACKS).map(([n, v]) => `<option value="${n}">${esc(t('pack.opt', { v: volts(n), l: v }))}</option>`).join('');
  sel.value = prefs.cells ?? ''; ah.value = prefs.ah ?? ''; ah.placeholder = String(def.ah); [ah.min, ah.max] = AH;
}
function renderPack() {
  set('packNow', t('pack.now', { l: PACKS[pack.cells], ah: nf(pack.ah, pack.ah % 1 ? 1 : 0), wh: nf(pack.wh), v: volts(pack.cells) }));
  $('packWarn').hidden = packFits(S.voltage); set('packWarn', packFits(S.voltage) ? '' : t('pack.warn', { v: nf(S.voltage, 1) }));
  set('offsetNote', t('w9.ch.offsetNote', { v: volts(pack.cells) }));
}
function changePack(key, value) {
  if (value == null) delete prefs[key]; else prefs[key] = value;
  savePrefs(); buildPack();
  if (applyPack()) { newPack(); toast(t('pack.saved')); }
  renderPack();
}

async function renderLogs() {
  const logs = await listLogs(), el = $('logList');
  const html = logs.length ? logs.map((l) => {
    const d = new Date(l.id), mins = Math.max(1, Math.round((l.end - l.id) / 60e3));
    return `<li><span>${esc(d.toLocaleDateString())} ${esc(d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))} · ${mins} min · ${l.n} ${esc(t('w9.log.lines'))}</span>
      <span class="row"><button class="btn" type="button" data-exp="${l.id}">${esc(t('w9.log.exp'))}</button><button class="btn danger" type="button" data-del="${l.id}">${esc(t('w9.log.del'))}</button></span></li>`;
  }).join('') : `<li class="note">${esc(t('w9.log.none'))}</li>`;
  if (el.dataset.h === html) return;
  el.dataset.h = html; el.innerHTML = html;
  el.querySelectorAll('[data-exp]').forEach((b) => b.onclick = async () => {
    const id = +b.dataset.exp, csv = await getCsv(id);
    if (!csv) return toast(t('w9.log.gone'));
    const d = new Date(id), p = (x) => String(x).padStart(2, '0');
    download(`w9-ride-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.csv`, csv, 'text/csv');
  });
  el.querySelectorAll('[data-del]').forEach((b) => b.onclick = async () => { await deleteLog(+b.dataset.del); el.dataset.h = ''; renderLogs(); });
}

/* ---------- quick buttons: same whitelisted, read-back commands as the Scooter tab ---------- */
function renderQuick() {
  const can = driver().commands; // a scooter without a command doesn't get its button
  for (const [id, k] of [['qLight', 'light'], ['qMode', 'mode'], ['qLock', 'lock']]) $(id).hidden = !can[k];
  set('qModeTxt', S.mode == null ? t('set.k.mode') : modeName(S.mode).charAt(0) + modeName(S.mode).slice(1).toLowerCase());
  $('qLight').setAttribute('aria-pressed', String(!!S.light));
  $('qLock').setAttribute('aria-pressed', String(!!S.locked));
}

export function initW9() {
  const num = (id, k, after) => { const el = $(id); el.value = prefs[k]; el.onchange = () => { const v = parseFloat(el.value); if (!Number.isNaN(v)) { prefs[k] = v; savePrefs(); after?.(); } else el.value = prefs[k]; }; };
  buildPack(); renderPack();
  $('packCells').onchange = (e) => changePack('cells', e.target.value ? +e.target.value : null);
  $('packAh').onchange = (e) => { const v = parseFloat(e.target.value); if (e.target.value === '' || validAh(v)) changePack('ah', e.target.value === '' ? null : v); else { toast(t('pack.badAh', { a: AH[0], b: AH[1] })); buildPack(); } };
  num('vOffset', 'vOffset', () => { resetGauge(); toast(t('w9.ch.offsetSet')); });
  try { localStorage.removeItem('ix4.overTop'); } catch {} // old experiment, removed in 2.2.5
  applyLook(); // labels in the new language
  if (initW9.done) return; initW9.done = true;
  $('qLight').onclick = () => (S.light == null ? toast(t('set.waitData')) : act(() => ctl.setOne('light', !S.light)));
  $('qLock').onclick = () => (S.locked == null ? toast(t('set.waitData')) : act(() => ctl.setOne('lock', !S.locked)));
  $('qMode').onclick = () => (S.mode == null ? toast(t('set.waitData')) : act(() => ctl.setOne('mode', modeIds()[(modeIds().indexOf(S.mode) + 1) % modeIds().length])));
  if (!isOff('scene')) initScene();
  if (!isOff('timers')) setInterval(() => { if (!st.quiet) renderQuick(); }, 500);
  if (!isOff('timers')) setInterval(() => { if (st.quiet) return; renderBattLine(); if (!$('v-more').hidden) { renderCharge(); renderPack(); } }, 500);
  if (!isOff('timers')) setInterval(() => { if (!st.quiet && !$('v-more').hidden) renderLogs(); }, 3000);
  addEventListener('hashchange', () => setTimeout(() => { if (!$('v-more').hidden) { renderCharge(); buildPack(); renderPack(); renderLogs(); } }, 50));
}
// expose the model for styling (W9-only texts)
document.documentElement.dataset.model = st.model;
