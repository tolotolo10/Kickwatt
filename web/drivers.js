// The scooter families the app knows, and the one in use. Screens and logic go through here, never straight to
// a family's protocol file, so adding a family means adding a driver and nothing else.
import { hex } from './protocol.js';
import { iscooter } from './driver-iscooter.js';
import { i10 } from './driver-i10.js';
import { kcq } from './driver-kcq.js';
import { lenzod } from './driver-lenzod.js';
import { m365 } from './driver-m365.js';

export { hex };
export const DRIVERS = [iscooter, i10, kcq, lenzod, m365];
export const DEFAULT_MODEL = 'w9';

/** Chrome only opens the services a page asks for beforehand: every driver's, without duplicates. */
export const SERVICES = [...new Set(DRIVERS.flatMap((d) => d.services))];

let current = iscooter;
export const driver = () => current;

/** Bluetooth name → { driver, model }, or null if no driver recognises it. */
export function identify(name) {
  for (const d of DRIVERS) {
    const m = d.models.find((x) => x.match.test(name || ''));
    if (m) return { driver: d, model: m.id };
  }
  return null;
}

/** Switches to a model by id (as saved on the phone). Unknown id: the default model. Returns the id in use. */
export function useModel(id) {
  const d = DRIVERS.find((x) => x.models.some((m) => m.id === id));
  if (!d) return useModel(DEFAULT_MODEL);
  current = d; d.useModel?.(id);
  return id;
}
// '0000ff61-0000-1000-8000-00805f9b34fb' matches 0xff61; a long id is compared whole
export const isUuid = (uuid, n) => (typeof n === 'string' ? String(uuid).toLowerCase() === n : String(uuid).toLowerCase().startsWith(`0000${n.toString(16).padStart(4, '0')}-`));
const hasChannels = (d, uuids) => [d.notify, d.write].every((n) => uuids.some((u) => isUuid(u, n)));
/** Bluetooth name + the channels found on the scooter → model id, or null if the app doesn't know this kind of scooter. */
export function detect(name, uuids) {
  const named = identify(name);
  if (named && hasChannels(named.driver, uuids)) return named.model;
  return DRIVERS.find((d) => !d.byName && hasChannels(d, uuids))?.fallbackModel ?? null;
}
export const familyOf = (id) => DRIVERS.find((d) => d.models.some((m) => m.id === id))?.id ?? DRIVERS[0].id;

/** The riding modes to offer, and the text of each. */
export const modeIds = () => current.modeIds ?? current.modes?.map((_, i) => i) ?? [];
export const modeKey = (i) => current.modeNames?.[i] ?? `mode.${i}`;
/** What the scooter in use reports ('odo', 'voltage'…) and accepts ('cmd.light'…). */
export const abilities = () => new Set([...current.reads, ...Object.keys(current.commands).map((k) => `cmd.${k}`), ...(current.gauge ? ['gauge'] : [])]);

/** What the Android service needs to hold the link of the other families with the page asleep (the W9's is built in). */
export const backgroundProfiles = () => {
  const full = (n) => (typeof n === 'string' ? n : `0000${n.toString(16).padStart(4, '0')}-0000-1000-8000-00805f9b34fb`);
  return DRIVERS.filter((d) => d.background).map((d) => ({ id: d.id, data: full(d.notify), write: full(d.write), ...d.background, hello: (d.background.hello ?? []).map((f) => hex(f).replace(/ /g, '')) }));
};

/** Switches to the scooter with this Bluetooth name. Unknown name: the first family's fallback model. */
export const useDevice = (name) => useModel(identify(name)?.model ?? DRIVERS[0].fallbackModel);

/** The battery a model is sold with. */
export const packOf = (id) => current.models.find((m) => m.id === id)?.pack ?? current.models[0].pack;

/** Tyres the app's pressure targets are made for? */
export const tyresOf = (id) => !!current.models.find((m) => m.id === id)?.tyres;

export const capOf = (...a) => current.capOf(...a);
