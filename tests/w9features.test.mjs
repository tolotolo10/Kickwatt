import test from 'node:test';
import assert from 'node:assert/strict';
import { makeHealth, cyclesFromOdo, costPerKm } from '../web/health.js';
import { loadTrips, tripCost, newId } from '../web/savedtrips.js';
import { earned, KITS, kitUnlocked, maxStreak } from '../web/badges.js';

test('health: capacity from Ah used between two resting readings', () => {
  const h = makeHealth();
  assert.equal(h.rest(90, 1), null);           // first reading = starting point
  h.addAh(2.0); assert.equal(h.rest(80, 2), null); // only 10 % used: keep 90 % as the start
  h.addAh(3.6); assert.equal(h.rest(50, 3), 'capacity'); // 40 % used for 5.6 Ah → 14 Ah
  assert.equal(h.capacity(), 14); assert.equal(h.healthPct(), 100);
  h.addAh(2.4); assert.equal(h.rest(30, 4), 'capacity'); // 50→30 % for 2.4 Ah → 12 Ah
  h.addAh(0.1); assert.equal(h.rest(20, 5), null);      // only 10 % since 30: keep 30 as the start
  h.addAh(1.2); assert.equal(h.rest(10, 6), 'noisy');   // 30→10 % for 1.3 Ah → 6.5 Ah: implausible, ignored
  assert.equal(h.h.caps.length, 2); assert.equal(Math.round(h.capacity() * 10) / 10, 13.3); // (14×40 + 12×20) / 60
});

test('health: ageing pack reads under 100 %, charges are detected', () => {
  const h = makeHealth();
  h.rest(95, 1); h.addAh(4.8); assert.equal(h.rest(55, 2), 'capacity'); // 4.8 Ah for 40 % → 12 Ah
  assert.equal(h.healthPct(), 86);
  h.addAh(1.2); assert.equal(h.rest(100, 3), 'charge');
  assert.equal(h.h.charges.length, 1); assert.equal(h.h.charges[0].to, 100); assert.ok(h.h.charges[0].from <= 55);
  assert.ok(h.wallWh() > 300 && h.wallWh() < 450, `wall ${h.wallWh()}`);
  assert.equal(Math.round(h.cyclesCounted() * 100) / 100, Math.round((6 / 14) * 100) / 100);
});

test('health: helpers', () => {
  assert.equal(Math.round(cyclesFromOdo(150, 15) * 10) / 10, 3.3);
  assert.equal(Math.round(costPerKm(15, 0.25) * 10000) / 10000, 0.0044);
  assert.equal(cyclesFromOdo(0), null);
});

test('saved trips: migration and learned cost per trip', () => {
  assert.deepEqual(loadTrips({ rtName: 'Foot', rtKm: 2.4 }), [{ id: 'football', name: 'Foot', km: 2.4 }]);
  assert.deepEqual(loadTrips({}), []); // new phone: no trip of someone else's
  assert.deepEqual(loadTrips({}, true).map((x) => x.name), ['Football']); // app already in use before 2.7.0: its default trip stays
  assert.deepEqual(loadTrips({ trips: [] }, true), []); // all deleted: stays empty
  const tr = { km: 2.4 };
  const hist = [{ dist: 2.5, wh: 40 }, { dist: 2.3, wh: 20 }, { dist: 4.8, wh: 60 }, { dist: 9, wh: 150 }];
  const c = tripCost(tr, hist);
  assert.equal(c.n, 3); // 2 one-way legs + 1 round trip (halved); the 9 km ride does not match
  assert.ok(Math.abs(c.round - 2 * ((40 + 20 + 30) / 3 / 672) * 100) < 1e-9);
  assert.equal(tripCost(tr, [{ dist: 9, wh: 100 }]), null);
  assert.equal(newId('Football', [{ id: 'football' }]), 'football-2');
});

test('badges, kits and streaks', () => {
  const ctx = { connected: true, odo: 150, rides: 1, lightKm: 0, maxW: 1039, charges: 0, fullCharge: false, streak: 1, eco: false, topHit: false };
  const b = earned(ctx);
  for (const id of ['kickoff', 'firstRide', 'km10', 'km50', 'km100', 'hill']) assert.ok(b.includes(id), id);
  assert.ok(!b.includes('km250') && !b.includes('night'));
  const open = KITS.filter((k) => kitUnlocked(k, ctx, b)).map((k) => k.id);
  assert.deepEqual(open, ['home', 'away', 'third']);
  const d = (s) => new Date(s).getTime();
  assert.equal(maxStreak([d('2026-12-01T10:00'), d('2026-12-02T09:00'), d('2026-12-02T18:00'), d('2026-12-03T08:00'), d('2026-12-07T08:00')]), 3);
});

globalThis.Path2D ??= class {}; // browser-only; rider.js prepares its shapes when loaded
const { RIDERS, kitColors, motion } = await import('../web/rider.js');

test('riders: every kit gives valid gear colours; without one each rider keeps its own', () => {
  for (const kind of ['skater', 'bot']) {
    assert.equal(kitColors(kind, null), undefined);
    for (const k of KITS.filter((x) => x.need)) for (const [part, v] of Object.entries(kitColors(kind, k.c))) {
      assert.ok(part in RIDERS[kind], part);
      assert.match(v, /^#[0-9a-f]{6}$/i);
    }
  }
});

test('riders: the pose stays finite when the scooter sends little or odd data', () => {
  const m = motion();
  for (const now of [{ speed: 0 }, { speed: 45, batt: 5, brake: true, light: true, night: true, on: true }, { speed: 0, batt: 100, on: false }])
    for (let i = 0; i < 200; i++) m.tick(0.05, { batt: 50, ...now });
  for (const [k, v] of Object.entries(m)) if (typeof v === 'number') assert.ok(Number.isFinite(v), k);
});
