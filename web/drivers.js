// The scooter families the app knows, and the one in use. Screens and logic go through here, never straight to
// a family's protocol file, so adding a family means adding a driver and nothing else.
import { hex } from './protocol.js';
import { iscooter } from './driver-iscooter.js';

export { hex };
export const DRIVERS = [iscooter];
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
  current = d; d.useModel(id);
  return id;
}
/** Switches to the scooter with this Bluetooth name. Unknown name: the first family's fallback model. */
export const useDevice = (name) => useModel(identify(name)?.model ?? DRIVERS[0].fallbackModel);

/** The battery a model is sold with. */
export const packOf = (id) => current.models.find((m) => m.id === id)?.pack ?? current.models[0].pack;

/** Tyres the app's pressure targets are made for? */
export const tyresOf = (id) => !!current.models.find((m) => m.id === id)?.tyres;

export const capOf = (...a) => current.capOf(...a);
