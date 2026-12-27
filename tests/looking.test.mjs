// The scooter or Bluetooth can stay off for hours. The app must then say what it is waiting for, never a bare
// "Connecting… 1/5" over an empty, greyed-out dashboard.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
globalThis.addEventListener ??= () => {};
globalThis.document ??= { documentElement: { classList: { add() {}, toggle() {} } }, getElementById: () => null, addEventListener() {} };
const read = (f) => readFileSync(new URL(`../web/${f}`, import.meta.url), 'utf8');
const { st, reconnecting } = await import('../web/state.js');

test('looking for a silent scooter shows the start card, not the greyed-out dashboard', () => {
  st.link = { wanted: true, connected: () => false };
  st.waiting = false; assert.equal(reconnecting(), true); // link lost a moment ago: last values stay, greyed out
  st.waiting = true; assert.equal(reconnecting(), false);
  st.waiting = false; st.link = null;
});

test('the start card has its texts in both languages and a way out', () => {
  const js = read('link.js'), html = read('index.html');
  for (const l of ['en', 'fr']) {
    const d = JSON.parse(read(`locales/${l}.json`));
    for (const k of ['look4.t', 'look4.x', 'look4.btT', 'look4.btX', 'look4.other', 'look4.stop', 'link.look', 'link.btOff']) assert.ok(d[k], `${l} ${k}`);
  }
  for (const id of ['emptyTitle', 'emptyTxt', 'lookOther', 'lookStop']) assert.ok(html.includes(`id="${id}"`), id);
  assert.match(js, /\$\('lookStop'\)\.onclick = disconnect/);
});

test('tapping Connect shows at once that the app is looking, even after a first connection', () => {
  assert.match(read('link.js'), /!everOn \|\| s === 'wait'\) setWaiting\(true\)/);
});

test('a device picked in the list that never answers is given up on; a known scooter is waited for', () => {
  const js = read('link.js');
  assert.match(js, /setTrying\(picked && !identify\(d\.name\)\)/); assert.match(js, /giveUp\('err\.ble\.noAnswer'\)/);
});
