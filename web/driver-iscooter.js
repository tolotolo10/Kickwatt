// Scooter driver: iScooter scooters with the XF13 controller and XF03 dashboard (W9, iX4).
// Everything the rest of the app needs to know about this family; the frames themselves are in protocol.js
// (docs/protocol.md). See docs/architecture.md, "Scooter drivers", for what each field means.
import { NOTIFY, WRITE, PROBE_SERVICES, MODES, VMAX_MAX, CMD, CONFIRM, capOf, useW9Caps, parseFrame, decodeReport, decodeLimits } from './protocol.js';

export const iscooter = {
  id: 'iscooter-xf',
  // `match` is tested against the Bluetooth name. `pack` is the battery it is sold with (the rider can change it).
  // `sure`: how sure we are that it works (the list in the app and in the README).
  // `tyres`: it has the 10x2.75-6.5 tyres the pressure targets in calc.js are for.
  models: [
    { id: 'w9', name: 'iScooter W9', match: /^w9/i, sure: 'tested', pack: { cells: 13, ah: 14 }, tyres: true },
    { id: 'ix4', name: 'iScooter iX4', match: /^ix4/i, sure: 'likely', pack: { cells: 13, ah: 15 }, tyres: true },
  ],
  fallbackModel: 'ix4', // same channels under another Bluetooth name: treated as an iX4
  services: PROBE_SERVICES,
  notify: NOTIFY,
  write: WRITE,

  reads: ['odo', 'mode', 'light', 'locked', 'temp', 'voltage', 'power', 'brake', 'info'],
  gauge: true, // its own % is wrong: the app works it out from voltage and current (soc.js)
  modes: MODES,
  vmaxMax: VMAX_MAX,
  /** The mode speed caps differ between the W9 and the iX4. */
  useModel(id) { useW9Caps(id === 'w9'); },
  capOf,

  /** One notification → { limits }, { report } or null (damaged frame, or one the app has no use for). */
  decode(u8) {
    const f = parseFrame(u8), limits = decodeLimits(f);
    if (limits) return { limits };
    const report = decodeReport(f);
    return report && { report };
  },

  // What the app may change, with the check that the scooter really took it (read back from the live data).
  commands: { vmax: CMD.vmax, mode: CMD.mode, cruise: CMD.cruise, kickStart: CMD.kickStart, light: CMD.light, lock: CMD.lock },
  confirm: CONFIRM,
  // Frames that keep the session going, as the official app sends them.
  hello: CMD.hello,
  heartbeat: CMD.heartbeat,
  readLimits: CMD.limits,
};
