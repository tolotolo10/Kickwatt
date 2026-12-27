// One app, two versions. Everyone gets the public version; the test version shows everything, for trying things out.
// It is switched on by tapping the version number 7 times (More → Help) and off with the switch that then appears there.
// In index.html: class="test-only" is hidden in the public version, and data-pub gives an element its public wording
// (data-i18n is the test one). What is hidden stays saved: rides, logs, profiles and settings come back with the test version.
import { ls } from './util.js';
import { t } from './i18n.js';

const root = document.documentElement;
let on = ls.get('test', false) === true;
export const testMode = () => on;

function apply(translate) {
  root.classList.toggle('test', on);
  for (const el of document.querySelectorAll('[data-pub]')) {
    el.dataset.full ??= el.dataset.i18n;
    el.dataset.i18n = on ? el.dataset.full : el.dataset.pub;
    if (translate) el.textContent = t(el.dataset.i18n);
  }
}
apply(false); // before the first translation, which then fills in the right wording

export function setTestMode(v) { on = v; ls.put('test', on); apply(true); }

/** Counts quick taps: true on the 7th; a gap of more than 2 s starts again. */
export function makeTaps(need = 7, gapMs = 2000) {
  let n = 0, last = -Infinity;
  return (now) => { n = now - last <= gapMs ? n + 1 : 1; last = now; const left = need - n; if (!left) n = 0; return left; };
}
