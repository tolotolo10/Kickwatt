// The battery pack of the scooter in use (pure: no DOM, tested in Node). Every battery figure in the app starts here.
// A Li-ion pack is `cells` in series: 4.20 V each when full, so the charger's output voltage gives the count.
// The voltage read from the scooter can't: 48 V is a half-empty 13-cell pack or a nearly flat 14-cell one.
export const FULL_CELL = 4.2;
const LOW_CELL = 42 / 13; // V: under load, the end of the discharge (42 V on the W9)

// Cells in series → voltage on the label. The charger shows cells × 4.2 V.
export const PACKS = { 7: 24, 10: 36, 12: 44, 13: 48, 14: 52, 15: 54, 16: 60, 17: 60, 20: 72 };
export const AH = [2, 100]; // capacities accepted

const make = (cells, ah) => ({ cells, ah, wh: PACKS[cells] * ah, fullV: Math.round(cells * FULL_CELL * 10) / 10, lowV: Math.round(cells * LOW_CELL * 10) / 10 });
export const pack = make(13, 14); // W9: 48 V 14 Ah

export const validCells = (n) => typeof n === 'number' && Object.hasOwn(PACKS, n);
export const validAh = (n) => typeof n === 'number' && n >= AH[0] && n <= AH[1];

/** Sets the pack: the rider's own values where valid, else the scooter's. Returns true if it changed. */
export function setPack(own, scooter) {
  const cells = validCells(own.cells) ? own.cells : scooter.cells, ah = validAh(own.ah) ? own.ah : scooter.ah;
  if (cells === pack.cells && ah === pack.ah) return false;
  Object.assign(pack, make(cells, ah));
  return true;
}
/** False when a pack voltage is impossible for this number of cells: the setting is wrong. */
export const packFits = (v, cells = pack.cells) => !(v > 0) || (v / cells >= 2.7 && v / cells <= 4.3);
