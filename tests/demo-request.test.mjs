// The demo of each scooter goes through its real driver; the request box sends the brand and model, and nothing else.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DRIVERS, useModel, driver } from '../web/drivers.js';
import { demoFrames, demoWrite } from '../web/sim.js';
import { parseForm, sendRequest, REQUEST_FORM } from '../web/request.js';

test('demo: every supported scooter shows speed, battery and all it is said to report', () => {
  const has = { odo: 'odo', mode: 'mode', light: 'light', locked: 'locked', temp: ['motorTemp', 'frameTemp'], voltage: 'voltage', power: 'power' };
  try {
    for (const d of DRIVERS) for (const m of d.models) {
      useModel(m.id); assert.ok(m.sure, m.id);
      const S = {}; let top = 0;
      for (let s = 0; s < 44; s += 0.5) for (const f of demoFrames(driver().id, s)) { Object.assign(S, d.decode(f)?.report); top = Math.max(top, S.speed ?? 0); }
      assert.ok(top > 10 && top <= 45, `${m.id} ${top}`); assert.equal(S.battery, 86, m.id);
      for (const r of d.reads) if (has[r]) assert.ok([has[r]].flat().some((k) => S[k] != null), `${m.id} ${r}`);
    }
  } finally { useModel('ix4'); }
});

test('demo: the i10 obeys its light and mode', async () => {
  useModel('i10');
  try {
    await demoWrite('iscooter-i10', driver().commands.light(true)); await demoWrite('iscooter-i10', driver().commands.mode(3));
    await new Promise((r) => setTimeout(r, 200));
    const r = driver().decode(demoFrames('iscooter-i10', 1)[0]).report;
    assert.deepEqual([r.light, r.mode], [true, 3]);
  } finally { useModel('ix4'); }
});

const LINK = 'https://docs.google.com/forms/d/e/1FAIpQLSabc_-9/viewform?usp=pp_url&entry.222=Model&entry.111=Brand';
test('request: the form link is understood whatever the order, and refused when unclear', () => {
  assert.deepEqual(parseForm(LINK), { url: 'https://docs.google.com/forms/d/e/1FAIpQLSabc_-9/formResponse', brand: 'entry.111', model: 'entry.222' });
  for (const bad of ['', 'x', LINK.replace('docs.google.com', 'example.com'), LINK.replace('Brand', 'a'), `${LINK}&entry.3=Name`]) assert.equal(parseForm(bad), null, bad);
  assert.ok(REQUEST_FORM === '' || parseForm(REQUEST_FORM), 'the link in request.js must be a complete one');
});

test('request: only the brand and model are sent; a failure is reported', async () => {
  let got; await sendRequest({ brand: ' Acme & co ', model: 'X1' }, { form: parseForm(LINK), send: async (url, o) => { got = { url, ...o }; } });
  assert.equal(got.body.toString(), 'entry.111=Acme+%26+co&entry.222=X1');
  await sendRequest({ brand: 'a'.repeat(500), model: 'b' }, { form: parseForm(LINK), send: async (url, o) => { assert.equal(o.body.get('entry.111').length, 60); } });
  assert.equal(got.credentials, 'omit'); assert.equal(got.referrerPolicy, 'no-referrer');
  await assert.rejects(sendRequest({ brand: 'a', model: 'b' }, { form: parseForm(LINK), send: async () => { throw new TypeError('Failed to fetch'); } }));
});
