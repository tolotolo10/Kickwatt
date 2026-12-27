// One phone, several kinds of scooter. What the app learned about a scooter (consumption, battery health, tyres, saved
// settings…) must not mix with another's, so each family keeps its own set. Only the set in use has the usual names;
// the others wait under "ix4.garage.<family>". Rides, records and badges stay common.
// Switching happens when the page starts, before anything has read the data: changeTo() notes it and reloads.
export const HOME = 'iscooter-xf'; // the W9 family: data saved before this file existed belongs to it
const P = 'ix4.';
export const KEYS = ['model', 'named', 'cons', 'gauge', 'health', 'battR', 'restV', 'odoMax', 'tires', 'svc', 'origin', 'custom', 'active', 'warmup', 'bridage', 'writeOk', 'pin'];
const OF_PREFS = ['cells', 'ah', 'vOffset']; // battery settings, saved among the preferences

export const inUse = (s) => s.getItem(`${P}family`) ?? HOME;

/** Puts away the data in use and takes out the other family's. */
export function swap(s, to) {
  const from = inUse(s); if (from === to) return false;
  const read = (k) => { try { return JSON.parse(s.getItem(P + k)) ?? {}; } catch { return {}; } };
  const prefs = read('prefs'), out = { keys: {}, prefs: {} }, back = read(`garage.${to}`);
  for (const k of KEYS) { const v = s.getItem(P + k); if (v != null) out.keys[k] = v; }
  for (const k of OF_PREFS) if (k in prefs) { out.prefs[k] = prefs[k]; delete prefs[k]; }
  s.setItem(`${P}garage.${from}`, JSON.stringify(out)); // saved first: if the phone is full this throws and nothing has changed
  for (const k of KEYS) { const v = back.keys?.[k]; if (v != null) s.setItem(P + k, v); else s.removeItem(P + k); }
  s.setItem(`${P}prefs`, JSON.stringify({ ...prefs, ...back.prefs }));
  s.setItem(`${P}family`, to);
  s.removeItem(`${P}garage.${to}`);
  return true;
}

export function changeTo(family, model, s = localStorage) { s.setItem(`${P}moveTo`, JSON.stringify({ family, model })); }

/** At start-up: carries out the switch asked for, if any. */
export function settle(s) {
  let to; try { to = JSON.parse(s.getItem(`${P}moveTo`)); } catch {}
  s.removeItem(`${P}moveTo`);
  if (!to?.family || !swap(s, to.family)) return false;
  s.setItem(`${P}model`, JSON.stringify(to.model));
  return true;
}
if (typeof localStorage !== 'undefined') try { settle(localStorage); } catch {}
