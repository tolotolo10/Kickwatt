// Liaison avec la trottinette : Bluetooth (BLE), démo, saisie manuelle. Écritures : uniquement via control.js (liste blanche + relecture).
import { $, ls, sleep, haptic, unlockAudio } from './util.js';
import { S, st, newTrip, ble, linked, danger, hooks, useScooter, useScooterModel, demoScooter, demoDefault } from './state.js';
import { set, toast, help, say } from './ui.js';
import { t } from './i18n.js';
import { DRIVERS, driver, identify, detect, familyOf, backgroundProfiles, SERVICES } from './drivers.js';
import { changeTo, inUse } from './garage.js';
import { applyAbilities } from './abilities.js';
import { makeLink, bleError } from './ble.js';
import { makeControl } from './control.js';
import { demoWrite, demoFrames } from './sim.js';
import { startGps, wakeSync } from './sensors.js';
import { clog } from './connlog.js';
import { isOff, offList } from './flags.js';
import { testMode } from './edition.js';

let shown = null;
export function setLink(state, key, vars) {
  shown = [state, key, vars];
  $('link').className = `pill link ${state}`;
  const el = $('linkTxt'); if (vars) delete el.dataset.i18n; else el.dataset.i18n = key; // texte avec nombre : pas retraduit tel quel
  el.textContent = t(key, vars);
}
/** Same message again in the language just loaded: the link can start before the texts are there. */
export const relabelLink = () => { if (shown) setLink(...shown); };
let helloSent = false, lostAt = 0;
const STEPS = ['connect', 'service', 'notify', 'notifications', 'write'];
// Quiet mode: on some phones (Android 10, low-end) the app's continuous redrawing stops Bluetooth from finishing
// the subscription step. While connecting, every animation and refresh pauses; they resume 3 s after connecting.
let quietEnd = null, quietMax = null;
export function setQuiet(on) {
  clearTimeout(quietEnd); clearTimeout(quietMax);
  if (st.quiet !== on) clog(on ? 'quiet mode on (animations paused)' : 'quiet mode off');
  st.quiet = on; document.body.classList.toggle('quiet', on);
  if (on) quietMax = setTimeout(() => setQuiet(false), 90e3);
}
/* ---------------- looking for the scooter ---------------- */
// Nothing answers while the scooter or the phone's Bluetooth is off, and that can last for hours. The dashboard would only
// show empty, greyed-out values, so the start card says what is going on and offers a way out. Right away when the app has
// not been connected yet or Connect was tapped; after a minute when a link was lost (until then the last values stay, greyed out).
const LOST_MS = 60e3;
let everOn = false, lostTimer = null, btOff = false;
const looking = () => st.waiting && !ble();
// A device just picked in the list is on and close by, so it should answer quickly. If the app doesn't know its name and it
// hasn't connected after this long, it won't: say so instead of looking for ever. (A scooter known by name can be waited for.)
const TRY_MS = 20e3;
let trying = null;
function setTrying(on) {
  clearTimeout(trying);
  trying = on ? setTimeout(async () => { if (trying && !ble() && !(await bleOff()) && trying) giveUp('err.ble.noAnswer'); }, TRY_MS) : null;
}
function setWaiting(on) {
  clearTimeout(lostTimer); lostTimer = null;
  if (st.waiting === on) return;
  st.waiting = on; if (on) checkBt();
  renderStart(); hooks.render?.();
}
async function checkBt() { // Bluetooth switched off or on while looking
  if (!looking()) return;
  const off = await bleOff(); if (!looking()) return;
  if (off !== btOff) { btOff = off; clog(off ? 'phone Bluetooth is off' : 'phone Bluetooth is on'); }
  renderStart();
}
setInterval(() => { if (looking() && !document.hidden) checkBt(); }, 2000);
function label(id, key) { const el = $(id); if (el.dataset.i18n !== key) { el.dataset.i18n = key; el.textContent = t(key); } }
function renderStart() {
  if (!navigator.bluetooth) return; // the card then explains that (shell.js)
  const on = looking() && !st.simTimer && !st.manualOn, off = on && btOff;
  label('emptyTitle', off ? 'look4.btT' : on ? (trying ? 'look4.tryT' : 'look4.t') : 'empty.title');
  label('emptyTxt', off ? 'look4.btX' : on ? (trying ? 'look4.tryX' : 'look4.x') : 'empty.txt');
  $('connect').hidden = on; $('lookStop').hidden = !on;
  $('lookOther').hidden = off || !(on || (link.device && !chooseNext)); // Connect alone goes back to the last scooter
  if (on) setLink('wait', off ? 'link.btOff' : trying ? 'link.wait' : 'link.look');
}
let realTrip = null; // trajet réel mis de côté pendant la démo ou la saisie manuelle
// In the Android app (window.W9N) the background service keeps the link with the screen off and decides itself when to
// let the scooter go, so none of the "hidden page" rules below apply there.
const NATIVE = !!window.W9N;
const visible = () => (!NATIVE && document.hidden ? new Promise((r) => document.addEventListener('visibilitychange', r, { once: true })) : null);

// Connexion Bluetooth (ble.js) : une seule connexion à la fois, reconnexion 1 → 2 → 4 → 8 → 10 s, en pause si l'appli est cachée.
export const link = makeLink({
  onValue(u8) { hearText(u8); hooks.onFrame(u8); },
  onChannels: recognise,
  sleep, visible, ...(NATIVE ? { slowMs: 1e9 } : {}), // app: waiting for the scooter to switch on is normal, no "slow" warning
  onError(e) { clog(`failed: ${e?.name}: ${e?.message}`); if (e?.name === 'ScooterError') giveUp('err.ble.scooter'); }, // trying again won't help
  // Shows which of the 5 connection steps is running, so a stuck connection says where it is stuck.
  onStep(name, why) {
    if (name === 'quickRetry') { clog(`quick retry after ${why}`); return; }
    if (name === 'slow') { clog(`still waiting at ${why} (20 s), not hanging up`); say(t('w9.slow')); return; }
    if (name === 'read') { clog('reading scooter info'); return; }
    if (name === 'subFail') { clog(`could not subscribe ${why}`); return; }
    if (name === 'stallRetry') { clog('no answer after 8 s: hanging up and trying once more'); return; }
    clog(name === 'ready' ? 'ready' : `step ${STEPS.indexOf(name) + 1}/5 ${name}`);
    const n = STEPS.indexOf(name) + 1;
    if (n) { if (n > 1) setLink('wait', 'link.step', { n }); else if (looking()) renderStart(); else setLink('wait', 'link.retry'); hooks.logNote?.(`connect step ${n}/5 (${name})`); }
  },
  onState(s, n) {
    if (s === 'on') { everOn = true; setTrying(false); setWaiting(false); }
    else if (s === 'off') { setTrying(false); setWaiting(false); }
    else if (!everOn || s === 'wait') setWaiting(true); // 'wait': the rider tapped Connect
    else if (!st.waiting) lostTimer ??= setTimeout(() => setWaiting(true), LOST_MS);
    if (s !== 'wait') clog(n ? `${s} ${n}` : s);
    if (s === 'on') {
      clearTimeout(quietEnd); quietEnd = setTimeout(() => setQuiet(false), 3000);
      helloSent = false; hooks.onLinkOn?.(link.device?.name); setLink('on', 'link.on'); onLinkChange(); setTimeout(() => { if (ble()) startGps(); }, 10000); // GPS only once Bluetooth is settled
      startSession();
      if (writeOk()) hello().catch(() => {}); // même début de session que l'app officielle
      if (lostAt) { toast(t('link.back')); lostAt = 0; }
    } else if (s === 'wait') { $('whyOff').hidden = true; $('emptyTxt').hidden = false; hooks.askScooter?.(false); setQuiet(true); if (!looking()) setLink('wait', 'link.wait'); }
    else if (s === 'retry') { setQuiet(true); if (looking()) renderStart(); else if (n > 1) setLink('wait', 'link.retryN', { n }); else setLink('wait', 'link.retry'); }
    else if (s === 'lost') onLost();
    else { setQuiet(false); setLink('off', 'link.off'); }
  },
});
st.link = link;

/* ---------------- which scooter is it, and its session ---------------- */
let chooseNext = false; // the last scooter chosen can't work: Connect opens the list again
/** Stops trying, and leaves the reason on screen until the next attempt. */
function giveUp(key) {
  link.close(); setQuiet(false); if ($('v-dash').hidden) say(t(key)); clog(`gave up: ${key}`); // on the dashboard the card below says it
  const unknown = key === 'err.ble.scooter' || key === 'err.ble.noAnswer'; if (unknown) chooseNext = true;
  $('whyOff').dataset.i18n = key; $('whyOff').textContent = t(key); $('whyOff').hidden = false;
  $('emptyTxt').hidden = unknown; hooks.askScooter?.(unknown); // shown before onLinkChange, which may apply an update
  onLinkChange();
}
/** Called with the channels found on the scooter, before any data: picks the driver. */
function recognise(uuids) {
  const name = link.device?.name, id = detect(name, uuids);
  if (!id) { if (identify(name)) return null; throw Object.assign(new Error(`no driver for this scooter (${uuids.length} channels seen)`), { name: 'ScooterError' }); }
  clog(`scooter type: ${id}`); setTrying(false);
  if (familyOf(id) !== inUse(localStorage)) { // another kind of scooter: load its own saved data, then connect again
    ls.put('lastId', link.device.id); changeTo(familyOf(id), id); location.reload();
    return new Promise(() => {});
  }
  if (id !== st.model) useScooterModel(id);
  return null;
}
let session = 0, sessionReady = Promise.resolve(), polls = 0, heard = [], waiting = null;
function hearText(u8) {
  const s = driver().readText?.(u8); if (s == null) return;
  if (waiting?.re.test(s)) { const w = waiting; waiting = null; w.done(s); } else heard = [...heard.slice(-9), s];
}
const waitText = (re, ms) => new Promise((ok) => {
  const i = heard.findIndex((s) => re.test(s));
  if (i >= 0) return ok(heard.splice(i, 1)[0]);
  const w = waiting = { re, done: ok };
  setTimeout(() => { if (waiting === w) waiting = null; ok(null); }, ms);
});
/** Login, for the scooters that want one, then the questions they expect. Nothing here changes a setting. */
function startSession() {
  const me = ++session, d = driver(), alive = () => me === session && ble();
  sessionReady = Promise.resolve(); polls = 0; heard = []; waiting = null;
  if (!d.session) return;
  const { login, poll, silent = 'link.silent' } = d.session;
  if (login) {
    sessionReady = login({
      send: async (u8) => { if (!alive()) throw new Error('link lost'); await link.write(u8); await sleep(120); }, wait: waitText,
      // A password is kept for the one scooter that accepted it, and never tried on another.
      pin: () => { const p = ls.get('pin', null); return p && p.id === link.device?.id ? p.pin : null; },
      askPin: async () => prompt(t('login.ask'))?.trim() || null,
      accepted: (pin) => { if (link.device?.id) ls.put('pin', { id: link.device.id, pin }); },
    });
    sessionReady.then(() => clog('login done'), (e) => { clog(`login: ${e.message}`); if (alive() && e.key === 'login') giveUp('login.refused'); });
  }
  const seen = st.reports;
  if (poll) for (const f of poll(polls++)) ctl.send(f).catch(() => {});
  sessionReady.then(() => sleep(12000)).then(() => { if (alive() && st.reports === seen) giveUp(silent); }, () => {}); // linked, but no data at all
}
let lastPoll = 0;
setInterval(() => {
  const s = driver().session; if (!s?.poll || !ble() || st.simTimer || performance.now() - lastPoll < s.every * 0.9) return;
  lastPoll = performance.now();
  for (const f of s.poll(polls++)) ctl.send(f).catch(() => {});
}, 250);
// App in the background for 5 minutes with the scooter standing still: let go of Bluetooth so the scooter can
// switch itself off as usual. Coming back to the app reconnects by itself.
export const IDLE_RELEASE_MS = 5 * 60e3;
let idleTimer = null;
document.addEventListener('visibilitychange', () => {
  clearTimeout(idleTimer);
  if (!document.hidden || NATIVE) return;
  idleTimer = setTimeout(() => {
    if (document.hidden && (S.speed ?? 0) < 1 && link.connected()) { hooks.logNote?.('app in background 5 min: Bluetooth released'); link.pause(); }
  }, IDLE_RELEASE_MS);
});
// Page closed: hang up cleanly instead of leaving the scooter attached to a dead page.
addEventListener('pagehide', (e) => { if (!NATIVE && !e.persisted && link.connected()) link.pause(); });
// Liaison perdue : valeurs figées effacées (jamais une vitesse fausse à l'écran) ; en roulant, vibration + bip + message.
function onLost() {
  const riding = (S.speed ?? 0) > 3;
  for (const k of ['speed', 'power', 'current']) delete S[k];
  lostAt = Date.now(); hooks.logNote?.('Bluetooth link lost'); hooks.parkHere?.(); // find my scooter: where the link dropped
  if (riding) say(t('link.lostRiding'), { strong: true });
  onLinkChange();
}

export const writeOk = () => localStorage.getItem('ix4.writeOk') === '1';
async function write(u8) {
  if (st.simTimer) return demoWrite(driver().id, u8);
  try { await link.write(u8); } catch (e) { throw e.key === 'notLinked' ? new Error(t('err.notLinked')) : e; }
}
export async function hello() { // même début de session que l'app officielle : 41 00, 30 01, puis battement de cœur chaque seconde
  if (st.simTimer) return;
  await sessionReady.catch(() => { throw new Error(t('login.refused')); }); // some scooters want a login first
  if (helloSent || !driver().hello) return;
  helloSent = true;
  try { for (const f of driver().hello()) await ctl.send(f); } catch (e) { helloSent = false; throw e; } // réessayé au prochain réglage
  readLimits().catch(() => {});
}
// Bornes de vitesse (lecture 62) : 6-25 si bridée sur la trottinette (plafonds des modes réduits).
// La trottinette ne répond pas toujours (l'app officielle l'envoie 3 fois) : jusqu'à 3 essais, 1 s d'écart.
export async function readLimits() {
  delete S.speedMax; delete S.speedMin;
  if (!driver().readLimits) return;
  for (let i = 0; i < 3 && S.speedMax == null && ble(); i++) { await ctl.send(driver().readLimits()); await sleep(1000); }
}
setInterval(() => { if (helloSent && ble() && driver().heartbeat) ctl.send(driver().heartbeat()).catch(() => {}); }, 1000);
export const ctl = makeControl({ state: S, write, storage: localStorage, sim: () => !!st.simTimer, warmup: testMode });
const errTxt = (e) => (e.key ? t('ctl.' + e.key, { what: t('set.k.' + e.vars?.what) }) : e.message);
const TICK = { 'Préchauffage': 'ctl.warmOn', 'Moteur chaud': 'ctl.warmDone', 'Préchauffage ré-appliqué': 'ctl.warmAgain', 'Fin du Boost': 'ctl.boostEnd', 'Boost coupé (alerte)': 'ctl.boostCut', 'Extrême coupé (alerte) → Sport': 'ctl.extremeCut', 'Bridage ré-appliqué': 'ctl.bridAgain' };

export async function act(fn) {
  if (!writeOk()) { hooks.go('scooter'); return toast(t('set.gateFirst')); }
  if (!st.simTimer && !ble()) return toast(t('err.notLinked'));
  try {
    await hello();
    const o = ctl.saveOrigin(); if (o) hooks.renderOrigin(o);
    await fn();
    toast(t('set.confirmed')); haptic(20);
  } catch (e) { toast('✗ ' + errTxt(e)); }
}
setInterval(async () => {
  try {
    if ((ctl.bridage() || ctl.warmCfg().on) && ble() && writeOk()) await hello();
    const m = await ctl.tick({ danger: danger(), live: writeOk() && (ble() || !!st.simTimer) }); if (m) toast(t(TICK[m] ?? m)); } catch (e) { toast('✗ ' + errTxt(e)); }
}, 1000);

/* ---------------- connexion ---------------- */
// The W9's Bluetooth chip stays awake when the scooter is off: it accepts the connection but never sends data.
const bleOff = async () => (await navigator.bluetooth.getAvailability?.().catch(() => true)) === false;
async function connect({ other = false } = {}) {
  if (!navigator.bluetooth) return help('help.ble');
  if (chooseNext) other = true;
  if (other) link.close(); // stop looking for the one in use before choosing another
  const b = $('connect'); b.classList.add('busy');
  try {
    // Pas d'attente avant le choix de l'appareil : le navigateur exige un geste récent.
    clog('Connect tapped', { start: true }); setQuiet(true);
    const picked = other || !link.device;
    const d = (!other && link.device) || await navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: SERVICES }); // same request as the probe page
    chooseNext = false;
    if (st.simTimer) stopSim();
    if (st.manualOn) toggleManual(false);
    if (identify(d.name)) useScooter(d.name); hooks.onConnectStart?.(d); // other names: recognised by their channels
    clog(`device ${d.name || '?'}${picked ? ' (chosen in the list)' : ''}`);
    setTrying(picked && !identify(d.name));
    await link.open(d);
  } catch (e) {
    const k = trying && bleError(e) === 'network' ? 'noAnswer' : bleError(e);
    if (k === 'cancel') { if (await bleOff()) toast(t('err.ble.off')); } // choix annulé : rien à dire, sauf Bluetooth éteint
    else {
      clog(`failed: ${e.name}: ${e.message}`);
      // network/timeout: the retry loop takes over and the status pill shows it, so no alarming message
      if (k !== 'scooter' && k !== 'noAnswer') toast(t('err.ble.' + k, { m: e.message }));
    }
    setQuiet(false);
    if (k !== 'cancel') { link.close(); clog('gave up: tap Connect to try again'); if (k === 'scooter' || k === 'noAnswer') giveUp(`err.ble.${k}`); } else if (!ble() && !fake()) setLink('off', 'link.off'); // not over the demo's own pill
  } finally { b.classList.remove('busy'); }
}
function disconnect() {
  if (st.simTimer) return stopSim();
  if (st.manualOn) return toggleManual(false);
  if (link.connected()) hooks.parkHere?.();
  link.close();
  for (const k of ['speed', 'power', 'current']) delete S[k]; // jamais une vitesse figée à la reconnexion
  onLinkChange();
}
$('connect').onclick = () => connect();
$('disconnect').onclick = disconnect;
$('lookOther').onclick = () => connect({ other: true });
$('lookStop').onclick = disconnect;
if (!isOff('audio')) addEventListener('pointerdown', (e) => { if (!e.target.closest?.('#connect')) unlockAudio(); }); // sound starts on any tap except Connect (nothing extra while connecting)
// Reconnexion auto après rechargement si Chrome se souvient de l'appareil.
if (navigator.bluetooth && !navigator.bluetooth.getDevices) clog(`app opened (tap Connect)${offList() ? ' · switched off: ' + offList() : ''}`, { start: true });
window.W9N?.profiles?.(backgroundProfiles());
navigator.bluetooth?.getDevices?.().then((ds) => {
  clog((ds?.length ? `app opened: ${ds.length} known scooter(s), reconnecting by itself` : 'app opened: no remembered scooter, tap Connect') + (offList() ? ` · switched off: ${offList()}` : ''), { start: true });
  const d = ds.find((x) => identify(x.name)) ?? ds.find((x) => x.id && x.id === ls.get('lastId', null));
  if (d) { if (identify(d.name)) useScooter(d.name); link.use(d); link.reconnect(); }
}).catch(() => {});
// Bluetooth rallumé : on reprend tout de suite.
if (!isOff('avail')) navigator.bluetooth?.addEventListener?.('availabilitychanged', (e) => { if (e.value && link.wanted && !ble()) link.reconnect(); });
export function onLinkChange() {
  const pill = $('link'), out = !!st.simTimer || st.manualOn;
  document.body.classList.toggle('demo', out); // demo and manual mode: the tabs stay on screen (looks.css)
  pill.setAttribute('role', out ? 'button' : 'status'); if (out) pill.tabIndex = 0; else pill.removeAttribute('tabindex');
  set('discTxt', t(st.simTimer ? 'btn.stopDemo' : st.manualOn ? 'btn.stopManual' : 'btn.disconnect'));
  if (!ble() && !st.simTimer) ctl.warmReset(); // prochaine connexion = nouveau préchauffage
  renderStart(); applyAbilities(); wakeSync(); hooks.render();
  if (!linked()) hooks.maybeApplyUpdate();
}

/* ---------------- démo (sans trottinette) ---------------- */
/** `id`: the scooter to imitate (a model id). */
export function startSim(id) {
  if (ble()) return toast(t('demo.busy'));
  if (link.wanted) link.close(); // or the scooter could connect in the middle of the demo
  if (st.manualOn) toggleManual(false);
  realTrip = st.trip; st.trip = newTrip(); demoScooter(DRIVERS.some((d) => d.models.some((m) => m.id === id)) ? id : demoDefault()); hooks.resetGauge?.();
  const t0 = performance.now(), family = driver().id;
  st.simTimer = setInterval(() => demoFrames(family, (performance.now() - t0) / 1000).forEach((f) => hooks.onFrame(f)), 300);
  $('sim').textContent = t('btn.stopDemo'); setLink('on', 'btn.stopDemo');
  // The phone's back button leaves the demo: this mark is on the page the demo was started from.
  history.replaceState({ beforeDemo: true }, ''); if (location.hash === '#dash') history.pushState(null, '');
  hooks.go('dash'); onLinkChange();
  if (id) toast(t('sup.now', { n: driver().models.find((m) => m.id === id)?.name ?? '' }));
}
function stopSim() {
  clearInterval(st.simTimer); st.simTimer = null; st.trip = realTrip ?? st.trip; realTrip = null;
  for (const k of Object.keys(S)) delete S[k];
  demoScooter(null); hooks.resetGauge?.();
  $('sim').textContent = t('btn.demo'); setLink('off', 'link.off'); onLinkChange();
}
$('sim').onclick = () => (st.simTimer ? stopSim() : hooks.openScooters());
$('demoBtn').onclick = () => hooks.openScooters();
addEventListener('popstate', (e) => { if (st.simTimer && e.state?.beforeDemo) stopSim(); });
// In the demo and in manual mode, the status pill at the top is the way out.
const fake = () => !!st.simTimer || st.manualOn;
$('link').addEventListener('click', () => { if (fake()) disconnect(); });
$('link').addEventListener('keydown', (e) => { if (fake() && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); disconnect(); } });

/* ---------------- saisie manuelle : le tableau de bord sans Bluetooth (iPhone/Safari) ---------------- */
function toggleManual(on = !st.manualOn) {
  if (on && ble()) return toast(t('demo.busy'));
  if (on && link.wanted) link.close();
  if (on && st.simTimer) stopSim();
  st.manualOn = on; $('manual').hidden = !on;
  $('manualBtn').textContent = t(on ? 'btn.stopManual' : 'demo.manual');
  if (on) { realTrip = st.trip; st.trip = newTrip(); S.battery = +$('manBatt').value; S.speed = +$('manSpeed').value; setLink('on', 'btn.stopManual'); }
  else { st.trip = realTrip ?? st.trip; realTrip = null; for (const k of Object.keys(S)) delete S[k]; setLink('off', 'link.off'); }
  onLinkChange();
}
$('manualBtn').onclick = () => toggleManual();
