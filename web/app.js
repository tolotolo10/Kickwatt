// Kickwatt — point d'entrée : branche les modules entre eux et démarre l'appli.
// Écritures BLE : uniquement via control.js (liste blanche + relecture), appelé par link.js.
import { $, ls } from './util.js';
import { prefs, hooks, st, APP_VERSION } from './state.js';
import { set } from './ui.js';
import { t, lang, pickLang, setLang } from './i18n.js';
import { onLinkChange, relabelLink, startSim } from './link.js';
import { openScooters, askScooter } from './scooters.js';
import { onFrame, resetGauge } from './telemetry.js';
import { startLog, note as logNote } from './rawlog.js';
import { initW9 } from './w9.js';
import { initFeatures, parkHere } from './features.js';
import { renderTrips } from './trip.js';
import { buildSettings, renderOrigin } from './settings.js';
import { drawGauge, frame, render, animOn } from './dash.js';
import { buildPrefs, applyStyle, tireBanners } from './more.js';
import { identify } from './drivers.js';
import { go, route, showTour, compat, netBadge, checkUpdate, maybeApplyUpdate, openMoreSection } from './shell.js';
import { isOff } from './flags.js';
import { testMode } from './edition.js';

function afterLang() {
  document.title = t('meta.title'); document.querySelector('meta[name=description]').content = t('meta.desc');
  drawGauge(); buildSettings(); buildPrefs(); initW9(); initFeatures(); compat(); route(); relabelLink(); onLinkChange(); renderTrips();
  const canon = document.querySelector('link[rel=canonical]'); // ?lang=en est une page à part pour les moteurs de recherche
  if (canon && new URLSearchParams(location.search).get('lang') === 'en') canon.href = new URL('./?lang=en', canon.href).href; // pas selon la langue du navigateur : le robot de Google est en anglais
  set('appVer', APP_VERSION + (window.W9N ? ` · Android app ${window.W9N.version}` : '')); $('aboutLink').href = lang === 'fr' ? 'a-propos.html' : 'about.html';
  const u = new URL(location.href); if (u.searchParams.has('v')) { u.searchParams.delete('v'); history.replaceState(null, '', u); }
}
Object.assign(hooks, { openScooters, askScooter, render, go, onFrame, renderOrigin, applyStyle, maybeApplyUpdate, afterLang, resetGauge, logNote, parkHere,
  onLinkOn(name) { resetGauge(); if (testMode()) startLog(name); ls.put('model', st.model); ls.put('lastId', st.link.device?.id ?? null); ls.put('named', !!identify(name)); } });

drawGauge();
setTimeout(() => $('splash').classList.add('gone'), animOn ? 900 : 0);
document.querySelectorAll('[data-goto]').forEach((b) => b.onclick = () => openMoreSection(b.dataset.goto)); // each More section opens as its own page
requestAnimationFrame(frame); // l'aiguille démarre tout de suite, sans attendre le réseau
netBadge();
await setLang(pickLang(prefs.lang)).catch(() => {}); // réseau instable : le HTML garde le français, les boutons marchent
afterLang();
const demoLink = new URLSearchParams(location.search).has('demo'); // lien partageable « essayer la démo »
if (demoLink) startSim(new URLSearchParams(location.search).get('demo')); else if (!ls.get('toured', false)) showTour(0);
setTimeout(tireBanners, 2500); setInterval(tireBanners, 10 * 60e3);
// Appli installée déjà ouverte : un raccourci (Démo, Trajets) ou un lien la ramène au premier plan au lieu d'en ouvrir une 2e.
window.launchQueue?.setConsumer((p) => {
  if (!p.targetURL) return;
  const u = new URL(p.targetURL);
  if (u.searchParams.has('demo') && !st.simTimer && !st.link?.connected()) startSim(u.searchParams.get('demo'));
  if (u.hash.length > 1) go(u.hash.slice(1));
});
const noSw = isOff('sw') || window.W9N?.bundled; // the Android app has every file in its APK: no offline copy needed
if ('serviceWorker' in navigator && noSw) navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => r.unregister())).catch(() => {}); // also a test switch: no offline worker at all
if (window.W9N?.bundled) checkUpdate();
if ('serviceWorker' in navigator && !noSw) navigator.serviceWorker.register('sw.js').then(() => checkUpdate()).catch(() => {});
