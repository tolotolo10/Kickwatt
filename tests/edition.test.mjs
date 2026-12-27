// Public and test versions: what is hidden, and what must be off (not only hidden) in the public version.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeControl } from '../web/control.js';

const store = {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
globalThis.matchMedia = () => ({ matches: false });
const cls = new Set();
globalThis.document = { documentElement: { classList: { toggle: (c, on) => (on ? cls.add(c) : cls.delete(c)) } }, querySelectorAll: () => [], getElementById: () => null };
const { testMode, setTestMode, makeTaps } = await import('../web/edition.js');
const { sanitize } = await import('../web/backup.js');
const html = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');

test('the app starts in the public version, and the choice is saved', () => {
  assert.equal(testMode(), false);
  setTestMode(true); assert.equal(testMode(), true); assert.equal(store['ix4.test'], 'true'); assert.ok(cls.has('test'));
  setTestMode(false); assert.equal(store['ix4.test'], 'false'); assert.ok(!cls.has('test'));
});

test('7 quick taps, and a pause starts again', () => {
  const tap = makeTaps();
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map((i) => tap(i * 300)), [6, 5, 4, 3, 2, 1, 0]);
  const slow = makeTaps(); for (let i = 0; i < 6; i++) slow(i * 300);
  assert.equal(slow(10000), 6);
});

test('motor warm-up saved in the test version sends nothing in the public one, and comes back', async () => {
  let full = false; const sent = [], mem = { 'ix4.warmup': JSON.stringify({ on: true, profile: 'extreme' }) };
  const state = { speed: 0, mode: 3, vmax: 45, motorTemp: 10 };
  const c = makeControl({ state, storage: { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } }, write: async (u) => { sent.push(u); state.mode = 1; }, warmup: () => full, delay: async () => {}, timeout: 20 });
  assert.equal(await c.tick(), null); assert.equal(sent.length, 0);
  full = true; assert.equal(c.warmCfg().on, true); assert.equal(await c.tick(), 'Préchauffage'); assert.ok(sent.length > 0);
});

test('every wording made for the public version exists in both languages', () => {
  const keys = [...html.matchAll(/data-pub="([^"]+)"/g)].map((m) => m[1]); assert.ok(keys.length > 5);
  for (const l of ['en', 'fr']) { const d = JSON.parse(readFileSync(new URL(`../web/locales/${l}.json`, import.meta.url), 'utf8')); for (const k of keys) assert.ok(d[k], `${l}: ${k}`); }
});

test('backups carry the saved trips, cleaned', () => {
  const p = sanitize({ data: { prefs: { trips: [{ id: 'work', name: 'Work', km: 3 }, { id: 'x', name: 'Bad', km: -1 }, null], tripSel: 'work', rtKeep: 20 } } }, { tireProfiles: [], remindDays: [], styleProfiles: [], tiles: [] }).data.prefs;
  assert.deepEqual(p, { trips: [{ id: 'work', name: 'Work', km: 3 }], tripSel: 'work', rtKeep: 20 });
});
