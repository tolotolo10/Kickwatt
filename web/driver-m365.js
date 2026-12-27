// Scooter driver: the original Xiaomi M365 with old Bluetooth firmware. Read only. Newer firmware, and every later Xiaomi,
// encrypts the connection: the scooter then never answers, and the app says so.
// Sources for the data layout (facts only, no code taken): github.com/AntonHakansson/m365py, the "m365" crate's
// protocol notes (docs.rs/crate/m365) and the ninebot-docs wiki. Not tried with this app.
// The app asks, the scooter answers: 55 AA | length + 2 | to/from | 01 read | register | data | checksum, in 20-byte pieces.
const nus = (n) => `6e40000${n}-b5a3-f393-e0a9-e50e24dcca9e`;
const sum = (u8, from, to) => { let s = 0; for (let i = from; i < to; i++) s += u8[i]; return s ^ 0xffff; };
function ask(to, register, bytes) {
  const f = Uint8Array.from([0x55, 0xaa, 3, to, 0x01, register, bytes, 0, 0]), c = sum(f, 2, 7);
  f[7] = c & 0xff; f[8] = (c >> 8) & 0xff; return f;
}
const MOTOR = ask(0x20, 0xb0, 32), BATTERY = ask(0x22, 0x31, 10);

let buf = [];
function decode(u8) {
  if (u8[0] === 0x55 && u8[1] === 0xaa) buf = [];
  else if (!buf.length) return null;
  buf.push(...u8);
  if (buf.length < 3 || buf.length < buf[2] + 6) return null; // the rest comes in the next notification
  const f = Uint8Array.from(buf), end = f[2] + 4; buf = [];
  if (f.length !== end + 2 || (f[end] | (f[end + 1] << 8)) !== (sum(f, 2, end) & 0xffff) || f[4] !== 0x01) return null;
  const d = new DataView(f.buffer, 6, end - 6), u = (i) => d.getUint16(i, true), s = (i) => d.getInt16(i, true);
  if (f[3] === 0x23 && f[5] === 0xb0 && d.byteLength === 32 && u(8) <= 100) {
    return { report: { faultCode: u(0), battery: u(8), speed: Math.abs(s(10)) / 1000, odo: d.getUint32(14, true) / 1000, frameTemp: Math.round(s(22) / 10) } };
  }
  if (f[3] === 0x25 && f[5] === 0x31 && d.byteLength === 10) {
    const voltage = u(6) / 100, current = s(4) / 100;
    return { report: { voltage, current, power: Math.round(voltage * current * 10) / 10, battTemp: Math.max(d.getUint8(8), d.getUint8(9)) - 20 } };
  }
  return null;
}

export const m365 = {
  id: 'm365',
  models: [{ id: 'm365', name: 'Xiaomi M365', match: /^miscooter/i, sure: 'old', pack: { cells: 10, ah: 7.8 } }],
  fallbackModel: 'm365',
  byName: true, // its channels are a general-purpose pair that many other devices have
  services: [nus(1)], notify: nus(3), write: nus(2),
  reads: ['odo', 'temp', 'voltage', 'power'],
  useModel() { buf = []; },
  capOf: () => null,
  decode,
  session: { every: 500, poll: (i) => [i % 4 === 1 ? BATTERY : MOTOR], silent: 'link.encrypted' },
  commands: {}, confirm: {},
  background: { onConnect: true, name: 'MIScooter', hello: [MOTOR], speed: { head: '55aa222301b0', hi: 17, lo: 16, div: 1000 } },
};
