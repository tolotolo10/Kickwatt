// Scooter drivers: every driver has the same shape, and the W9's sends and reads exactly what the app always has.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { DRIVERS, DEFAULT_MODEL, SERVICES, driver, identify, useModel, useDevice, capOf } from '../web/drivers.js';
import { parseFrame, decodeReport, decodeLimits, fromHex, hex, PROBE_SERVICES } from '../web/protocol.js';

test('every driver provides what the app asks for', () => {
  const ids = DRIVERS.flatMap((d) => d.models.map((m) => m.id));
  assert.equal(new Set(ids).size, ids.length, 'model ids must be unique');
  assert.ok(ids.includes(DEFAULT_MODEL));
  for (const d of DRIVERS) {
    assert.ok(d.id && d.models.length && d.services.length, d.id);
    assert.ok(d.models.every((m) => m.name && m.match instanceof RegExp && !m.match.global), d.id);
    assert.ok(d.models.some((m) => m.id === d.fallbackModel), d.id);
    for (const k of ['notify', 'write']) assert.ok(typeof d[k] === 'number' || /^[0-9a-f-]{36}$/.test(d[k]), `${d.id}.${k}`);
    for (const k of ['capOf', 'decode']) assert.equal(typeof d[k], 'function', `${d.id}.${k}`);
    assert.ok(Array.isArray(d.reads), d.id);
    if (d === DRIVERS[0]) { // the W9 family has everything
      assert.equal(typeof d.vmaxMax, 'number');
      for (const k of ['useModel', 'hello', 'heartbeat', 'readLimits']) assert.equal(typeof d[k], 'function', `${d.id}.${k}`);
    }
    assert.deepEqual(Object.keys(d.commands).sort(), Object.keys(d.confirm).sort(), `${d.id}: every command needs its read-back check`);
  }
});

test('recognised by Bluetooth name; an unknown name keeps the iX4 fallback', () => {
  assert.equal(identify('W9').model, 'w9'); assert.equal(identify('w9-1234').model, 'w9');
  assert.equal(identify('iX4').model, 'ix4');
  for (const n of ['', undefined, 'Scooter', 'my W9']) assert.equal(identify(n), null);
  try {
    assert.equal(useDevice('W9'), 'w9'); assert.equal(capOf(0, 25, 25), 5);
    assert.equal(useDevice('Something'), 'ix4'); assert.equal(capOf(0, 25, 25), 6);
    assert.equal(useModel('no-such-model'), DEFAULT_MODEL);
  } finally { useModel('ix4'); }
});

test('Bluetooth services asked for: the same list as before, in the same order, then what other scooters need', () => {
  assert.deepEqual(SERVICES.slice(0, PROBE_SERVICES.length), PROBE_SERVICES); assert.deepEqual(SERVICES.slice(PROBE_SERVICES.length), [0x7777]);
  assert.equal(driver().notify, 0xff61); assert.equal(driver().write, 0xff62);
});

test('W9 driver: exact bytes of the official app', () => {
  const { commands: c, ...d } = driver();
  assert.deepEqual(d.hello().map(hex), ['1a a1 41 02 01 00 b4 48 1f f1', '1a a1 30 02 01 01 6e b4 1f f1']);
  assert.equal(hex(d.heartbeat()), '1a a1 10 01 00 71 95 1f f1');
  assert.equal(hex(d.readLimits()), '1a a1 62 01 00 d1 8e 1f f1');
  assert.equal(hex(c.vmax(45)), '1a a1 36 02 01 2d 6f e1 1f f1');
  assert.equal(hex(c.lock(true)), '1a a1 32 02 01 02 2f 0d 1f f1');
  assert.throws(() => c.vmax(46)); assert.throws(() => c.mode(4));
});

test('replay of the real W9 ride: the driver reads every frame as the protocol does', () => {
  const rows = readFileSync(new URL('./fixtures/w9-first-ride.csv', import.meta.url), 'utf8').split('\n').slice(1)
    .map((l) => l.split(',')).filter((c) => c[2]);
  assert.ok(rows.length > 100);
  let reports = 0;
  for (const [, , h] of rows) {
    const u8 = fromHex(h), f = parseFrame(u8), got = driver().decode(u8), r = decodeReport(f), lim = decodeLimits(f);
    assert.deepEqual(got, lim ? { limits: lim } : r ? { report: r } : null);
    if (r) reports++;
  }
  assert.ok(reports > 100);
  assert.ok(!driver().decode(fromHex('1a a1 20 03 12 00 00')), 'cut frame ignored');
});

test('only drivers, the registry and the demo touch a protocol file', () => {
  const users = readdirSync('web').filter((f) => f.endsWith('.js') && /from '\.\/protocol\.js'/.test(readFileSync(`web/${f}`, 'utf8')));
  assert.deepEqual(users.sort(), ['driver-iscooter.js', 'drivers.js', 'sim.js']);
});
