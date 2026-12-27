// Scooter driver: scooters that appear as "KCQScooter…" in Bluetooth (service fff0). Read only.
// Source: github.com/vindeckyy/kcq-scooter-ble (MIT), notes and captures from one real scooter. Not tried with this app.
// The scooter sends 16-byte frames by itself: AA | type | 12 bytes | XOR of them | 5D.
// No command is sent: its light, lock, mode, cruise and units all travel in one byte that the scooter stores shifted by
// one bit, with some bits sticking, so switching the light could also lock the scooter or change its mode.
const FAULTS = ['hall', 'mos', 'brake', 'turn', 'undervolt', 'comm', 'overvolt', 'zero'];
const u16 = (d, i) => d[i] | (d[i + 1] << 8);
let gears = null; // km/h of gears 1 to 3, sent by the scooter every few seconds

function decode(d) {
  if (d.length !== 16 || d[0] !== 0xaa || d[15] !== 0x5d) return null;
  let x = 0; for (let i = 2; i < 14; i++) x ^= d[i];
  if (x !== d[14]) return null;
  if (d[1] === 0x56) { gears = [d[5], d[6], d[7]]; return null; }
  if (d[1] !== 0x55 || d[8] > 100) return null;
  const s = d[11];
  return { report: {
    speed: u16(d, 2) / 10, odo: u16(d, 4) / 100, trip: u16(d, 6) / 100, battery: d[8], faults: FAULTS.filter((_, i) => d[9] & (1 << i)),
    mode: s & 3 || 1, cruise: !!(s & 4), kickStart: !(s & 8), light: !!(s & 0x10), rearLight: !!(s & 0x20), locked: !!(s & 0x80),
  } };
}

export const kcq = {
  id: 'kcq',
  models: [{ id: 'kcq', name: 'KCQScooter', match: /^kcq/i, sure: 'should', pack: { cells: 10, ah: 10 } }], // sold under many names: a common size, the rider can set it
  fallbackModel: 'kcq',
  services: [0xfff0], notify: 0xfff7, write: 0xfff6,
  reads: ['odo', 'mode', 'light', 'locked'],
  modeIds: [1, 2, 3], modeNames: { 1: 'mode.gear1', 2: 'mode.gear2', 3: 'mode.gear3' },
  useModel() { gears = null; },
  capOf: (mode) => gears?.[mode - 1] || null,
  decode,
  commands: {}, confirm: {},
  background: { speed: { head: 'aa55', hi: 3, lo: 2, div: 10 } },
};
