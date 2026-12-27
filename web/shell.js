// Coquille de l'appli : navigation, présentation, installation, hors ligne, mises à jour.
import { $, ls, isIOS, standalone } from './util.js';
import { S, st, prefs, linked, ble, hooks, APP_VERSION } from './state.js';
import { cache, toast, banner } from './ui.js';
import { t } from './i18n.js';
import { updateKind, cmpVer } from './calc.js';
import { refreshWeather } from './sensors.js';
import { renderTrips } from './trip.js';
import { render } from './dash.js';
import { buildPrefs } from './more.js';
import { isOff } from './flags.js';
import { startLog, stopLog } from './rawlog.js';
import { testMode, setTestMode, makeTaps } from './edition.js';

/* ---------------- navigation (#dash, #scooter, #trips, #more) : 2 niveaux max, retour Android/iOS natif ---------------- */
const ROUTES = { dash: ['v-dash', 'nav.dash'], scooter: ['v-set', 'nav.set'], trips: ['v-trips', 'nav.trips'], more: ['v-more', 'nav.more'] };
export function go(r) { if (location.hash.slice(1) !== r) location.hash = r; else route(); }
// Position de défilement gardée par onglet pendant 2 min (aller-retour rapide) ; au-delà, ou en touchant l'onglet déjà ouvert : en haut (comme iOS).
const KEEP_SCROLL_MS = 2 * 60e3, scrollMem = {};
let curRoute = null;
export function route() {
  const vt = !isOff('vt') && curRoute && document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (vt) { document.startViewTransition(doRoute); return; }
  doRoute();
}
// More's sections open as their own page: "#more/prefCard". A few sections bring a related card along.
const GROUPS_TEST = { updCard: ['updCard', 'helpCard'], bhCard: ['bhCard', 'packCard'], infoCard: ['infoCard', 'svcCard', 'connCard'] };
const GROUPS_PUBLIC = { updCard: ['updCard', 'helpCard', 'connCard'], bhCard: ['bhCard', 'packCard', 'chargeCard'], tireCard: ['tireCard', 'svcCard'] };
function showMoreSub(sub) {
  const v = $('v-more'), entry = sub && v.querySelector(`.menu [data-goto="${CSS.escape(sub)}"]`);
  const ok = entry && $(sub)?.parentElement === v && (testMode() || !entry.classList.contains('test-only'));
  if (!ok) { delete v.dataset.sub; return null; }
  v.dataset.sub = sub;
  const on = new Set((testMode() ? GROUPS_TEST : GROUPS_PUBLIC)[sub] ?? [sub]);
  v.querySelectorAll(':scope > .card').forEach((c) => c.classList.toggle('sub-on', on.has(c.id)));
  return entry.querySelector('b').dataset.i18n;
}
function doRoute() {
  const [base, sub] = location.hash.slice(1).split('/');
  const r = ROUTES[base] ? base : 'dash', [view, title0] = ROUTES[r], key = sub && r === 'more' ? `more/${sub}` : r;
  if (curRoute && curRoute !== key) scrollMem[curRoute] = { y: scrollY, at: Date.now() };
  const mem = curRoute !== key && scrollMem[key], backTo = mem && Date.now() - mem.at < KEEP_SCROLL_MS ? mem.y : 0;
  curRoute = key;
  const subTitle = r === 'more' ? showMoreSub(sub) : null, title = subTitle ?? title0;
  for (const [, [v]] of Object.entries(ROUTES)) $(v).hidden = v !== view;
  document.querySelectorAll('.tabs a').forEach((a) => { const on = a.dataset.v === view; a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  $('pageTitle').dataset.i18n = title; $('pageTitle').textContent = t(title);
  $('backBtn').hidden = r === 'dash'; document.body.dataset.view = r;
  inSub = !!subTitle; document.body.classList.toggle('sub', inSub);
  if (r === 'trips') renderTrips();
  if (r === 'more') buildPrefs();
  cache.clear(); render(); scrollTo(0, backTo);
}
addEventListener('hashchange', route);
document.querySelectorAll('.tabs a').forEach((a) => a.addEventListener('click', () => { if (a.classList.contains('on')) scrollTo({ top: 0, behavior: 'smooth' }); }));
addEventListener('scroll', () => document.body.classList.toggle('scrolled', scrollY > 24), { passive: true }); // barre du haut façon iOS
// Back from a More section returns to the menu (the phone's back button does the same through the history).
let inSub = false, fromMenu = false;
$('backBtn').onclick = () => { if (inSub) { if (fromMenu) history.back(); else go('more'); } else go('dash'); };
export function openMoreSection(id) { fromMenu = true; go(`more/${id}`); }
addEventListener('hashchange', () => { if (!location.hash.startsWith('#more/')) fromMenu = false; });

/* ---------------- présentation au premier lancement (4 écrans, 3 dans la version publique, « Passer » toujours visible) ---------------- */
const TOUR_ALL = [['tour.1', 'i-gauge'], ['tour.2', 'i-bt'], ['tour.3', 'i-target'], ['tour.4', 'i-gear']];
const tour = () => (testMode() ? TOUR_ALL : TOUR_ALL.filter(([k]) => k !== 'tour.3')); // the public version has no G-force dot
let tourI = 0;
export function showTour(i = 0) {
  tourI = i;
  const TOUR = tour(), [k, ico] = TOUR[i];
  $('tourTitle').textContent = t(k + '.t'); $('tourTxt').textContent = t(k + (k === 'tour.2' && isIOS ? '.ios' : !testMode() && k !== 'tour.2' ? '.pub' : '.x'));
  $('tourIco').innerHTML = `<use href="#${ico}"/>`;
  $('tourDots').innerHTML = TOUR.map((_, j) => `<i class="${j === i ? 'on' : ''}"></i>`).join('');
  $('tourNext').textContent = t(i === TOUR.length - 1 ? 'tour.go' : 'tour.next');
  if (!$('tour').open) $('tour').showModal();
}
const endTour = () => { $('tour').close(); ls.put('toured', true); };
$('tourNext').onclick = () => (tourI < tour().length - 1 ? showTour(tourI + 1) : endTour());
$('tourSkip').onclick = endTour;
$('tour').addEventListener('cancel', () => ls.put('toured', true));
$('tourBtn').onclick = () => showTour(0);

/* ---------------- public or test version (edition.js) ---------------- */
function switchEdition(on) {
  setTestMode(on);
  if (!on) stopLog(); else if (ble()) startLog(st.link.device?.name); // ride logs: test version only
  $('testChk').checked = on;
  hooks.applyStyle(); route();
  toast(t(on ? 'test.on' : 'test.off'));
}
const tapsLeft = makeTaps();
$('verRow').onclick = () => {
  if (testMode()) return;
  const left = tapsLeft(Date.now());
  if (!left) switchEdition(true); else if (left <= 3) toast(t('test.more', { n: left }));
};
$('testChk').checked = testMode();
$('testChk').onchange = (e) => switchEdition(e.target.checked);

/* ---------------- installation, hors ligne, compatibilité ---------------- */
let installEvt = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; $('installBtn').hidden = false; $('installCard').hidden = false; });
addEventListener('appinstalled', () => { $('installCard').hidden = true; toast(t('inst.done')); });
$('installBtn').onclick = async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; $('installBtn').hidden = true; };
export const netBadge = () => { $('offline').hidden = navigator.onLine; };
addEventListener('online', () => { netBadge(); checkUpdate(); if (prefs.weather) refreshWeather(); });
addEventListener('offline', netBadge);
export function compat() {
  if (APK) { $('updTxt').dataset.i18n = 'upd.apkTxt'; $('updTxt').textContent = t('upd.apkTxt'); }
  $('installCard').hidden = standalone || !(isIOS || installEvt);
  if (isIOS && !standalone) { $('installTxt').textContent = t('inst.ios'); }
  $('iosUpd').hidden = !isIOS;
  if (!navigator.bluetooth) {
    $('connect').hidden = true; $('demoBtn').classList.add('primary');
    $('noBle').hidden = false; $('noBle').textContent = t(isIOS ? 'noble.ios' : 'noble.other');
    delete $('emptyTxt').dataset.i18n; $('emptyTxt').textContent = t('empty.noBle');
  }
}

/* ---------------- mise à jour automatique (version.json + Service Worker) ---------------- */
// In the Android app the screens are in the APK, so an update is a new APK to download: always asked, never automatic.
const APK = !!window.W9N?.bundled;
// Its pages keep the project's first address (WebHost.kt), but the website moved to the new one with the repository's name.
// The old one is asked too, in case it is the one that answers.
const VERSION_AT = APK ? ['/Kickwatt/version.json', 'version.json'] : ['version.json'];
async function newestVersion() {
  for (const url of VERSION_AT) {
    const v = await fetch(url, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (/^\d{1,4}(\.\d{1,4}){2}$/.test(v?.currentVersion)) return v; // it is shown on screen: a version number, or nothing
  }
  return null;
}
let pendingUpdate = null, lastCheck = 0, wantReload = false;
export async function checkUpdate() {
  if (!navigator.onLine || Date.now() - lastCheck < 60e3) return;
  lastCheck = Date.now();
  try {
    const v = await newestVersion(); if (!v) return;
    const kind = updateKind(APP_VERSION, v);
    if (!kind || (APK && cmpVer(v.currentVersion, APP_VERSION) <= 0)) return;
    if (APK) { pendingUpdate = { kind: kind === 'force' ? kind : 'notify', version: v.currentVersion }; maybeApplyUpdate(); return; }
    const reg = await navigator.serviceWorker?.getRegistration();
    await reg?.update().catch(() => {});
    pendingUpdate = { kind, version: v.currentVersion };
    maybeApplyUpdate();
  } catch { /* hors ligne : on réessaiera */ }
}
// Correctif : appliqué sans rien demander, mais jamais pendant une session Bluetooth (on attend la déconnexion).
// Nouvelle version : bannière « Mettre à jour / Plus tard » (Plus tard = pas avant 24 h). Obligatoire : pas de « Plus tard ».
export function maybeApplyUpdate() {
  const u = pendingUpdate; if (!u) return;
  if (u.kind === 'silent') { if (!linked() && $('askBox').hidden) applyUpdate(); /* not while a rider is typing a request */ return; }
  const snooze = ls.get('updSnooze', {});
  if (u.kind === 'notify' && snooze.v === u.version && Date.now() - snooze.at < 86400e3) return;
  if (banner.has('upd')) return;
  banner('upd', `<p><b>${t(u.kind === 'force' ? 'upd.forceT' : 'upd.newT', { v: u.version })}</b> ${t(u.kind === 'force' ? 'upd.forceX' : APK ? 'upd.apkX' : 'upd.newX')}</p>
    <div class="actions"><button class="btn primary" type="button" data-go>${t(APK ? 'upd.apkGo' : 'upd.now')}</button>${u.kind === 'force' ? '' : `<button class="btn ghost" type="button" data-later>${t('btn.later')}</button>`}</div>`,
  (el) => {
    el.querySelector('[data-go]').onclick = () => ((S.speed ?? 0) > 1 ? toast(t('upd.stopFirst')) : applyUpdate(true));
    el.querySelector('[data-later]')?.addEventListener('click', () => ls.put('updSnooze', { v: u.version, at: Date.now() }));
  }, u.kind === 'force' ? 'force' : '');
}
async function applyUpdate(manual = false) {
  if (APK) { location.href = $('apkLink').href; return; } // opens in the phone's browser
  // Anti-boucle : GitHub Pages garde les fichiers 10 min en cache CDN ; si version.json est neuf mais pas encore app.js,
  // on ne relance pas un rechargement automatique pour la même version avant 15 min.
  const last = ls.get('updTry', {}), v = pendingUpdate?.version;
  if (!manual && last.v === v && Date.now() - last.at < 15 * 60e3) return;
  ls.put('updTry', { v, at: Date.now() });
  wantReload = true;
  const reg = await navigator.serviceWorker?.getRegistration();
  const sw = reg?.waiting ?? (await new Promise((r) => { // attend la fin du téléchargement du nouveau Service Worker (15 s max)
    const inst = reg?.installing; if (!inst) return r(null);
    inst.addEventListener('statechange', () => inst.state === 'installed' && r(inst));
    setTimeout(() => r(null), 15000);
  }));
  if (sw) sw.postMessage('skip'); else location.reload(); // controllerchange → rechargement
}
navigator.serviceWorker?.addEventListener('controllerchange', () => { if (wantReload) location.reload(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkUpdate(); });
addEventListener('focus', checkUpdate);
$('updBtn').onclick = async () => {
  if (!navigator.onLine) return toast(t('upd.offline'));
  $('updBtn').classList.add('busy'); lastCheck = 0; await checkUpdate(); $('updBtn').classList.remove('busy');
  if (!pendingUpdate) toast(t('upd.upToDate', { v: APP_VERSION }));
  else if (APK || pendingUpdate.kind === 'silent') applyUpdate(true);
};
// Ceinture de sécurité (iPhone surtout) : 5 appuis rapides sur le logo = vider le cache de l'appli et recharger.
// Les données (calibration, records, trajets) sont dans localStorage/IndexedDB : elles restent.
let taps = [];
$('logo').onclick = async () => {
  const now = Date.now(); taps = [...taps.filter((x) => now - x < 2000), now];
  if (taps.length < 5) return;
  taps = [];
  if (!navigator.onLine) return toast(t('upd.offline'));
  toast(t('upd.hard'));
  for (const r of (await navigator.serviceWorker?.getRegistrations()) ?? []) await r.unregister();
  for (const k of (await caches?.keys()) ?? []) await caches.delete(k);
  location.replace(`./?v=${Date.now()}${location.hash}`);
};
