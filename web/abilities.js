// Shows only what the scooter in use can do. In index.html, data-need="voltage" keeps an element for scooters that
// report it, "cmd.light" for those that accept it, and "!cmd.vmax" for those that don't.
import { abilities } from './drivers.js';

let now = abilities();
export const can = (x) => now.has(x);
export function applyAbilities() {
  now = abilities();
  for (const el of document.querySelectorAll('[data-need]')) {
    const n = el.dataset.need;
    el.classList.toggle('cannot', n[0] === '!' ? now.has(n.slice(1)) : !now.has(n));
  }
}
