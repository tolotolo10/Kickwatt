// Scooter driver: clones of the AOVO Pro M1 that work with the "LENZOD" app (service 7777). Read only.
// Source: github.com/AlexIII/faovo-app (MIT), an app its author uses on one. Not tried with this app.
// The app asks for the status and the scooter answers with one message per value: FF 55 | tag | length | data | sum.
const frame = (tag, args = []) => { const f = [0xff, 0x55, tag, args.length, ...args]; return Uint8Array.from([...f, f.reduce((a, b) => a + b) & 0xff]); };
const STATUS = frame(0x01); // a question, nothing on the scooter changes
const num = (a) => a.reduce((n, b) => n * 256 + b, 0);
const TAGS = { // tag → [bytes, what it says]
  0x0a: [2, (a) => ({ speed: num(a) / 1000 })],
  0x0b: [4, (a) => ({ trip: num(a) / 1000 })],
  0x0c: [4, (a) => ({ odo: num(a) / 1000 })],
  0x0d: [1, (a) => (a[0] <= 100 ? { battery: a[0] } : {})],
  0x11: [1, (a) => ({ frameTemp: a[0] })],
  0x17: [1, (a) => ({ locked: a[0] !== 1 })],
  0x1d: [1, (a) => ({ cruise: a[0] === 1 })],
};

/** One notification can carry one message or several. */
function decode(u8) {
  const report = {};
  for (let i = 0; i + 5 <= u8.length;) {
    const end = i + 4 + u8[i + 3];
    if (u8[i] !== 0xff || u8[i + 1] !== 0x55 || end >= u8.length) break;
    let sum = 0; for (let k = i; k < end; k++) sum += u8[k];
    if ((sum & 0xff) !== u8[end]) break;
    const [n, read] = TAGS[u8[i + 2]] ?? [];
    if (n === u8[i + 3]) Object.assign(report, read([...u8.subarray(i + 4, end)]));
    i = end + 1;
  }
  return Object.keys(report).length ? { report } : null;
}

export const lenzod = {
  id: 'lenzod',
  models: [{ id: 'aovo-m1', name: 'AOVO Pro M1 clone', match: /^(aovo|lenzod)/i, sure: 'should', pack: { cells: 10, ah: 10.5 } }],
  fallbackModel: 'aovo-m1',
  services: [0x7777], notify: 0x8888, write: 0x8877,
  reads: ['odo', 'temp', 'locked'],
  capOf: () => null,
  decode,
  session: { every: 1000, poll: () => [STATUS] },
  commands: {}, confirm: {},
  background: { hello: [STATUS], speed: { head: 'ff550a02', hi: 4, lo: 5, div: 1000 } },
};
