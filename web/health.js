// Battery health, charge cycles and charge detection (pure: no DOM, tested in Node).
//
// Capacity: between two SETTLED resting readings (scooter parked a few minutes), the resting voltage gives the battery %
// at each end, and the app has counted the amp-hours used in between. Ah used ÷ % used = real capacity.
// Compared with the capacity the battery was sold as (14 Ah on the W9, see pack.js), that is the health %, like a laptop's "full charge capacity".
// Charges: a resting % clearly higher than the previous one means the battery was charged in between.
import { pack } from './pack.js';

export const CHARGER_EFF = 0.85;
const MIN_DSOC = 20, KEEP = 12;
const plausible = (cap) => cap >= 0.5 * pack.ah && cap <= 1.3 * pack.ah;

export function makeHealth(saved = {}) {
  const h = { totalAh: 0, base: null, caps: [], charges: [], ...saved };
  return {
    h,
    /** Amp-hours counted while riding (from the battery gauge). */
    addAh(ah) { if (ah > 0 && ah < 5) h.totalAh += ah; },
    /** A settled resting reading: battery % and time. Returns 'charge', 'capacity' or null. */
    rest(soc, at) {
      if (soc == null || Number.isNaN(soc)) return null;
      const b = h.base;
      if (!b) { h.base = { soc, ah: h.totalAh, at }; return null; }
      const dSoc = b.soc - soc, dAh = h.totalAh - b.ah;
      if (soc > b.soc + 5) { // charged since the last reading
        const from = Math.max(0, b.soc - (dAh / pack.ah) * 100); // what was used after the last reading, before charging
        h.charges.push({ at, from: Math.round(from), to: Math.round(soc) });
        if (h.charges.length > 200) h.charges.shift();
        h.base = { soc, ah: h.totalAh, at };
        return 'charge';
      }
      if (dSoc >= MIN_DSOC && dAh > 0.5) {
        const cap = dAh / (dSoc / 100);
        h.base = { soc, ah: h.totalAh, at };
        // Outside 50–130 % of the rated capacity: a bad reading (missed current, voltage not settled), not the battery.
        if (!plausible(cap)) return 'noisy';
        h.caps.push({ at, cap: Math.round(cap * 100) / 100, dSoc: Math.round(dSoc), cells: pack.cells }); if (h.caps.length > KEEP) h.caps.shift();
        return 'capacity';
      }
      return null; // too little used to measure: keep the older reading as the starting point
    },
    /** The measurements that can belong to this pack (others were taken before the battery settings changed). */
    caps() { return h.caps.filter((c) => (c.cells ?? 13) === pack.cells && plausible(c.cap)); },
    /** Battery settings changed: the last resting % was worked out for another pack, so start from the next one. */
    newPack() { h.base = null; },
    /** Measured capacity (Ah): average of the recent measurements, weighted by how much battery each one covered. */
    capacity() {
      const caps = this.caps();
      if (!caps.length) return null;
      const w = caps.reduce((s, c) => s + c.dSoc, 0);
      return caps.reduce((s, c) => s + c.cap * c.dSoc, 0) / w;
    },
    healthPct() { const c = this.capacity(); return c == null ? null : Math.round((c / pack.ah) * 100); },
    /** Full cycles counted by the app since it was installed. */
    cyclesCounted() { return h.totalAh / pack.ah; },
    /** Energy taken from the wall by the charges the app has seen (Wh). */
    wallWh() { return h.charges.reduce((s, c) => s + (Math.max(0, c.to - c.from) / 100) * pack.wh / CHARGER_EFF, 0); },
  };
}

/** Lifetime cycles estimated from the odometer (the scooter was ridden before the app existed). */
export const cyclesFromOdo = (km, whKm = 15) => (km > 0 ? (km * whKm) / pack.wh : null);
/** Cost of electricity per km, in the price's currency. */
export const costPerKm = (whKm, pricePerKwh) => (whKm > 0 && pricePerKwh > 0 ? ((whKm / CHARGER_EFF) / 1000) * pricePerKwh : null);
