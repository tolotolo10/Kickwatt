import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeGauge, socFromPack, chargeVerdict } from '../web/soc.js';
import { parseFrame, decodeReport, fromHex } from '../web/protocol.js';

const rows = readFileSync(new URL('./fixtures/w9-first-ride.csv', import.meta.url), 'utf8').trim().split('\n').slice(1)
  .map((l) => l.split(',')).filter((c) => c[2]).map((c) => ({ t: +c[0] * 1000, r: decodeReport(parseFrame(fromHex(c[2]))) }));

test('every frame of the real W9 log decodes', () => {
  assert.equal(rows.filter((x) => x.r).length, rows.length);
});

test('resting curve: 47.2 V on 13S is about 20 %, 54.6 V is full', () => {
  assert.equal(Math.round(socFromPack(47.2)), 20);
  assert.equal(socFromPack(54.6), 100);
  assert.equal(chargeVerdict(54.5).kind, 'full');
  assert.equal(chargeVerdict(53.8).kind, 'almost');
  assert.equal(chargeVerdict(52.0).kind, 'notFull');
});

test('real W9 ride: anchored on resting voltage, steady while riding, scooter number jumps', () => {
  const g = makeGauge({ now: () => 0 });
  const ours = [], theirs = [];
  for (const { t, r } of rows) {
    if (r.voltage != null) { g.feed(t, r.voltage, r.current); if (g.soc != null) ours.push(g.soc); }
    if (r.battery != null) theirs.push(r.battery);
  }
  assert.ok(Math.abs(ours[0] - 20) < 1, `start ${ours[0]}`);
  const span = (a) => Math.max(...a) - Math.min(...a);
  assert.ok(span(theirs) >= 5, `scooter swung ${span(theirs)} points`);
  assert.ok(span(ours) < 2, `ours moved ${span(ours)} points over the whole log`);
  assert.ok(g.usedAh > 0.02 && g.usedAh < 0.3, `used ${g.usedAh} Ah`);
  assert.equal(g.src, 'count');
});

test('re-anchors after 3 min at rest; resumes after a short dropout', () => {
  let clock = 0; const g = makeGauge({ now: () => clock });
  g.feed(0, 50, 0); const a = g.soc;
  for (let t = 600; t <= 60_000; t += 600) g.feed(t, 49.5, 20); // 1 min at 20 A ≈ 0.33 Ah
  assert.ok(g.soc < a && g.src === 'count');
  for (let t = 60_600; t <= 60_000 + 3 * 60e3 + 600; t += 600) g.feed(t, 49.8, 0);
  assert.equal(g.src, 'rest'); assert.equal(Math.round(g.soc), Math.round(socFromPack(49.8)));
  const g2 = makeGauge({ saved: { soc: 55, at: 0 }, now: () => 60_000 });
  g2.feed(0, 48, 12); assert.equal(g2.soc, 55); assert.equal(g2.src, 'count');
});
