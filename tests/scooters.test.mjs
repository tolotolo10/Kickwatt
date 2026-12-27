// The scooters nobody here owns: their drivers are checked against example data published by the projects credited in
// each driver file, and against simulated messages where nothing was published.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DRIVERS, detect, driver, useModel, modeIds, capOf, abilities, backgroundProfiles } from '../web/drivers.js';
import { i10, answer } from '../web/driver-i10.js';
import { kcq } from '../web/driver-kcq.js';
import { lenzod } from '../web/driver-lenzod.js';
import { m365 } from '../web/driver-m365.js';
import { swap, settle, changeTo, inUse, HOME } from '../web/garage.js';
import { fromHex, hex } from '../web/protocol.js';

const long = (n) => `0000${n}-0000-1000-8000-00805f9b34fb`;
const rep = (d, h) => d.decode(fromHex(h))?.report;

test('recognised by the channels found, whatever the name', () => {
  assert.equal(detect('W9', [long('ff61'), long('ff62')]), 'w9');
  assert.equal(detect('Something', [long('ff61'), long('ff62')]), 'ix4');
  assert.equal(detect('KCQScooter03', [long('fff7'), long('fff6'), long('fff1')]), 'kcq');
  assert.equal(detect('My scooter', [long('fff7'), long('fff6')]), 'kcq');
  assert.equal(detect('ABC', [long('8888'), long('8877')]), 'aovo-m1');
  assert.equal(detect('MIScooter1234', [m365.notify, m365.write]), 'm365');
  assert.equal(detect('Headphones', [m365.notify, m365.write]), null, 'a common serial channel alone is not a scooter');
  assert.equal(detect('W9', [long('2a00')]), null);
});

test('i10: light and mode only, and its data', () => {
  assert.deepEqual(Object.keys(i10.commands).sort(), ['light', 'mode']);
  assert.equal(hex(i10.commands.light(true)), 'aa 03 04 02 88 01 00 26 bb');
  assert.equal(hex(i10.commands.mode(3)), 'aa 03 04 01 88 03 00 27 bb');
  for (const bad of [0, 4, '1', null]) assert.throws(() => i10.commands.mode(bad));
  assert.deepEqual(rep(i10, 'aa a1 06 57 01 02 04 43 00 bb'), { battery: 87, speed: 25.8, mode: 3, light: true, cruise: false, kickStart: true, locked: false });
});

const scooter = (pin, nonce = 'F49A5EAABE50') => { // plays the scooter's side of the login
  const sent = [], out = [];
  return { sent, io: {
    send: async (u8) => {
      const s = new TextDecoder().decode(u8); sent.push(s);
      if (s === '+PM?') out.push(`+PM>${nonce}`);
      else if (s.startsWith('+PM<')) out.push(s.slice(4) === answer(nonce) ? '+PM>OK' : '+PM>NK');
      else if (s.startsWith('CODE=')) out.push(s.slice(5) === pin ? 'CODE_OK' : 'CODE_NG');
    },
    wait: async (re) => { const i = out.findIndex((s) => re.test(s)); return i < 0 ? null : out.splice(i, 1)[0]; },
  } };
};
test('i10: login with the factory, a saved and a typed password; refused otherwise', async () => {
  await i10.session.login({ ...scooter('000000').io, pin: () => null, askPin: async () => assert.fail('not asked') });
  await i10.session.login({ ...scooter('123456').io, pin: () => '123456', askPin: async () => assert.fail('not asked') });
  const typed = ['111111', '654321'], kept = [];
  await i10.session.login({ ...scooter('654321').io, pin: () => null, askPin: async () => typed.shift(), accepted: (p) => kept.push(p) });
  assert.deepEqual(kept, ['654321'], 'only the password that worked is kept');
  await assert.rejects(i10.session.login({ ...scooter('1').io, pin: () => null, askPin: async () => null }), { key: 'login' });
});

test('the read-only scooters accept no command', () => {
  for (const d of [kcq, lenzod, m365]) assert.deepEqual(d.commands, {}, d.id);
});

test('KCQScooter: frames captured by the source project', () => {
  assert.deepEqual(rep(kcq, 'aa 55 4e 01 67 1c 02 00 64 00 08 4a 1a 00 0a 5d'),
    { speed: 33.4, odo: 72.71, trip: 0.02, battery: 100, faults: [], mode: 2, cruise: false, kickStart: false, light: false, rearLight: false, locked: false });
  assert.equal(kcq.decode(fromHex('aa 55 4e 01 67 1c 02 00 64 00 08 4a 1a 00 0b 5d')), null, 'damaged');
  try {
    useModel('kcq'); assert.equal(capOf(2), null);
    driver().decode(fromHex('aa 56 00 23 80 0f 1e 19 00 00 00 00 00 00 ab 5d'));
    assert.deepEqual(modeIds().map((m) => capOf(m)), [15, 30, 25]);
    assert.ok(abilities().has('light') && !abilities().has('cmd.light') && !abilities().has('voltage'));
  } finally { useModel('ix4'); }
});

const le = (tag, ...a) => { const f = [0xff, 0x55, tag, a.length, ...a]; return [...f, f.reduce((x, y) => x + y) & 255]; };
test('AOVO clone: one or several messages at a time', () => {
  const d = (...m) => lenzod.decode(Uint8Array.from(m.flat()))?.report;
  assert.deepEqual(d(le(0x0a, 0x61, 0xa8)), { speed: 25 });
  assert.deepEqual(d(le(0x0c, 0, 1, 0xe2, 0x40), le(0x0d, 80), le(0x17, 2), le(0x1d, 2)), { odo: 123.456, battery: 80, locked: true, cruise: false });
  assert.equal(d([...le(0x0d, 80).slice(0, -1), 0]), undefined, 'damaged');
});

test('M365: published questions and answers, cut into 20-byte pieces', () => {
  assert.equal(hex(m365.session.poll(0)[0]), '55 aa 03 20 01 b0 20 0b ff');
  assert.equal(hex(m365.session.poll(1)[0]), '55 aa 03 22 01 31 0a 9e ff');
  const motor = fromHex('55 aa 22 23 01 b0 00 00 00 00 00 00 00 00 3d 00 00 00 50 46 8a 08 00 00 05 00 7c 02 18 01 00 00 00 00 00 00 00 00 08 fd');
  assert.equal(m365.decode(motor.subarray(0, 20))?.report, undefined);
  assert.deepEqual(m365.decode(motor.subarray(20))?.report, { faultCode: 0, battery: 61, speed: 0, odo: 2.186, frameTemp: 28 });
  assert.deepEqual(rep(m365, '55 aa 0c 25 01 31 36 1e 63 00 01 00 09 10 31 31 69 fe'), { voltage: 41.05, current: 0.01, power: 0.4, battTemp: 29 });
});

test('background service: the speed rule matches the driver', () => {
  const list = backgroundProfiles();
  assert.deepEqual(list.map((p) => p.id), DRIVERS.slice(1).map((d) => d.id));
  const sample = { [kcq.id]: ['aa 55 4e 01 67 1c 02 00 64 00 08 4a 1a 00 0a 5d', 33.4], [lenzod.id]: [hex(Uint8Array.from(le(0x0a, 0x61, 0xa8))), 25],
    [m365.id]: ['55 aa 22 23 01 b0 00 00 00 00 00 00 00 00 3d 00 88 13 50 46', 5] };
  for (const [id, [h, want]] of Object.entries(sample)) {
    const p = list.find((x) => x.id === id), b = fromHex(h);
    assert.ok(h.replace(/ /g, '').startsWith(p.speed.head), id);
    assert.equal(((b[p.speed.hi] << 8) | b[p.speed.lo]) / p.speed.div, want, id);
  }
});

test('each kind of scooter keeps its own data; going back finds it unchanged', () => {
  const m = new Map(), s = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
  s.setItem('ix4.cons', '{"wh":900,"km":50}'); s.setItem('ix4.model', '"w9"'); s.setItem('ix4.writeOk', '1'); s.setItem('ix4.bridage', 'true');
  s.setItem('ix4.prefs', '{"units":"metric","ah":14}'); s.setItem('ix4.records', '{"vmax":45}');
  const before = new Map(m);
  settle(s); assert.deepEqual(m, before, 'nothing asked: nothing touched');
  changeTo('kcq', 'kcq', s); settle(s);
  assert.equal(inUse(s), 'kcq'); assert.equal(s.getItem('ix4.model'), '"kcq"');
  assert.equal(s.getItem('ix4.cons'), null);
  s.setItem('ix4.cons', '{"wh":1,"km":1}'); swap(s, HOME);
  for (const [k, v] of before) assert.equal(m.get(k), v, k);
});
