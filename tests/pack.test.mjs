// Battery pack: the W9's figures must never move, and other packs must follow their own size.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pack, setPack, packFits, validCells, validAh, PACKS } from '../web/pack.js';
import { socFromPack, chargeVerdict, makeGauge } from '../web/soc.js';
import { makeHealth } from '../web/health.js';
import { estimateRange } from '../web/calc.js';
import { cellV } from '../web/battery.js';
import { DRIVERS } from '../web/drivers.js';
import { parseFrame, decodeReport, fromHex } from '../web/protocol.js';
import { makeBackup, parseBackup } from '../web/backup.js';

const W9 = { cells: 13, ah: 14 };
const using = (p, fn) => { setPack(p, W9); try { return fn(); } finally { setPack({}, W9); } };

test('W9 by default: 48 V 14 Ah, 672 Wh, full at 54.6 V, alert at 42 V', () => {
  assert.deepEqual({ ...pack }, { cells: 13, ah: 14, wh: 672, fullV: 54.6, lowV: 42 });
  assert.deepEqual(DRIVERS[0].models.find((m) => m.id === 'w9').pack, W9);
  for (const m of DRIVERS.flatMap((d) => d.models)) assert.ok(validCells(m.pack.cells) && validAh(m.pack.ah), m.id);
});

test('settings: invalid values fall back to the scooter\'s own pack', () => {
  assert.equal(setPack({ cells: 99, ah: 0 }, W9), false); assert.equal(pack.cells, 13);
  assert.equal(setPack({ cells: 'constructor', ah: '20' }, W9), false); assert.equal(pack.ah, 14);
  using({ cells: 14 }, () => { assert.equal(pack.ah, 14); assert.equal(pack.fullV, 58.8); assert.equal(pack.wh, 52 * 14); });
  assert.equal(pack.wh, 672);
});

test('every pack: full on its own charger voltage, empty at 3 V per cell', () => {
  for (const n of Object.keys(PACKS).map(Number)) using({ cells: n }, () => {
    assert.equal(Math.round(socFromPack(pack.fullV)), 100); assert.equal(socFromPack(3 * n), 0);
    assert.equal(chargeVerdict(pack.fullV).kind, 'full'); assert.equal(Math.round(cellV(pack.fullV) * 100), 420);
    assert.ok(packFits(pack.fullV) && packFits(pack.lowV));
  });
});

test('48 V: about a third on 13 cells, nearly empty on 14; an impossible voltage is noticed', () => {
  assert.equal(Math.round(socFromPack(48)), 32);
  using({ cells: 14 }, () => assert.ok(socFromPack(48) < 10));
  assert.ok(!packFits(58.8)); assert.ok(!packFits(30)); assert.ok(packFits(null));
});

test('range and gauge follow the pack', () => {
  const r = () => estimateRange({ soc: 50, temp: 20, whKm: 15, measuredKm: 10 }).mid, w9 = r();
  using({ cells: 20, ah: 28 }, () => assert.ok(Math.abs(r() / w9 - (72 * 28) / 672) < 1e-9));
  const drop = () => { const g = makeGauge({ saved: { soc: 80, at: 0 }, now: () => 0 }); for (let t = 0; t <= 360; t++) g.feed(t * 1000, 50, 10); return 80 - g.soc; };
  const d = drop(); using({ ah: 28 }, () => assert.ok(Math.abs(drop() * 2 - d) < 1e-6));
});

test('health: measurements of another pack are set aside, not deleted', () => {
  const h = makeHealth({ caps: [{ at: 1, cap: 12, dSoc: 40 }] }); // saved before packs existed: a W9 one
  assert.equal(h.capacity(), 12);
  using({ cells: 14 }, () => { assert.equal(h.capacity(), null); assert.equal(h.healthPct(), null); });
  using({ ah: 40 }, () => assert.equal(h.capacity(), null));
  assert.equal(h.capacity(), 12);
});

test('backup: battery size kept, bad values refused', () => {
  const opts = { tireProfiles: [], remindDays: [], styleProfiles: [], tiles: [] };
  const back = (prefs) => parseBackup(makeBackup({ version: '1', data: { prefs }, trips: [], samples: {} }), opts).data.prefs;
  assert.deepEqual(back({ cells: 14, ah: 17.5 }), { cells: 14, ah: 17.5 });
  assert.deepEqual(back({ cells: 13.5, ah: 5000 }), {});
});

test('real W9 ride: same battery % with the default pack as with explicit W9 values', () => {
  const rows = readFileSync(new URL('./fixtures/w9-first-ride.csv', import.meta.url), 'utf8').split('\n').slice(1).map((l) => l.split(',')).filter((c) => c[2]);
  const run = (o) => { const g = makeGauge({ now: () => 0, ...o }); return rows.map((c) => { const r = decodeReport(parseFrame(fromHex(c[2]))); return r?.voltage == null ? null : g.feed(+c[0] * 1000, r.voltage, r.current ?? 0).soc; }); };
  assert.deepEqual(run({}), run({ cells: 13, capAh: 14 }));
});
