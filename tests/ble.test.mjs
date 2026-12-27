// Connexion Bluetooth avec un faux appareil : une seule connexion à la fois, une seule boucle, attente croissante.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeLink, bleError, BACKOFF } from '../web/ble.js';

const tick = () => new Promise((r) => setImmediate(r));
function fakeDevice({ fail = 0 } = {}) {
  const calls = { connect: 0, inFlight: 0, maxInFlight: 0, notify: 0, written: [] };
  const ch = new EventTarget();
  ch.uuid = '0000ff61-0000-1000-8000-00805f9b34fb'; ch.properties = { notify: true };
  ch.startNotifications = async () => { calls.notify++; };
  const wch = { uuid: '0000ff62-0000-1000-8000-00805f9b34fb', properties: { writeWithoutResponse: true }, writeValueWithoutResponse: async (u8) => { calls.written.push(u8); } };
  const info = { uuid: '0000ff21-0000-1000-8000-00805f9b34fb', properties: { read: true }, readValue: async () => { calls.reads = (calls.reads ?? 0) + 1; return new DataView(new ArrayBuffer(2)); } };
  const svc = { getCharacteristics: async () => [ch, wch] }, infoSvc = { getCharacteristics: async () => [info] };
  const dev = { name: 'iX4-test', calls, ch, fail,
    gatt: {
      connected: false,
      async connect() {
        calls.connect++; calls.inFlight++; calls.maxInFlight = Math.max(calls.maxInFlight, calls.inFlight);
        await tick(); calls.inFlight--;
        if (dev.fail-- > 0) throw Object.assign(new Error('hors de portée'), { name: 'NetworkError' });
        dev.gatt.connected = true; return { getPrimaryServices: async () => [svc, infoSvc] };
      },
      disconnect() { if (!dev.gatt.connected) return; dev.gatt.connected = false; setImmediate(() => dev.ongattserverdisconnected?.()); },
    },
    drop() { dev.gatt.connected = false; dev.ongattserverdisconnected?.(); }, // perte de liaison (hors de portée)
    push(bytes) { const e = new Event('characteristicvaluechanged'); ch.value = new DataView(new Uint8Array(bytes).buffer); ch.dispatchEvent(e); },
  };
  return dev;
}
function setup(opts) {
  const states = [], frames = [], waits = [];
  const link = makeLink({ onValue: (u8) => frames.push([...u8]), onState: (s, n) => states.push(n ? `${s}${n}` : s), sleep: async (ms) => { waits.push(ms); await tick(); }, ...opts });
  return { link, states, frames, waits };
}

test('connexion : notifications actives, écriture possible, trames reçues', async () => {
  const d = fakeDevice(), { link, states, frames } = setup();
  await link.open(d);
  assert.ok(link.connected()); assert.deepEqual(states, ['wait', 'on']); assert.equal(d.calls.notify, 1);
  await link.write(new Uint8Array([1, 2])); assert.equal(d.calls.written.length, 1);
  d.push([0x1a, 0xa1]); assert.deepEqual(frames, [[0x1a, 0xa1]]);
});

test('deux demandes en même temps : une seule connexion GATT en cours', async () => {
  const d = fakeDevice(), { link } = setup();
  await Promise.all([link.open(d), link.open(d), link.reconnect()]);
  assert.equal(d.calls.maxInFlight, 1); assert.equal(d.calls.connect, 1); assert.ok(link.connected());
});

test('liaison perdue : une seule boucle, attente 1 → 2 → 4 s, puis reconnexion', async () => {
  const d = fakeDevice(), { link, states, waits } = setup({ quickTries: 1 }); // backoff between attempts, without the quick retry;
  await link.open(d);
  d.fail = 3; d.drop();
  const again = link.reconnect(); // appel en double pendant la boucle : même boucle
  assert.equal(again, link.reconnect());
  assert.equal(await again, true);
  assert.deepEqual(waits, BACKOFF.slice(0, 3));
  assert.equal(d.calls.maxInFlight, 1);
  assert.deepEqual(states.slice(2), ['lost', 'retry1', 'retry2', 'retry3', 'retry4', 'on']);
  assert.equal(link.tries, 0); assert.equal(d.calls.notify, 2); // notifications refaites après reconnexion
});

test('après reconnexion, chaque trame n\'arrive qu\'une fois', async () => {
  const d = fakeDevice(), { link, frames } = setup();
  await link.open(d); d.drop(); await link.reconnect();
  d.push([7]); assert.deepEqual(frames, [[7]]);
});

test('attente plafonnée à 10 s', async () => {
  const d = fakeDevice(), { link, waits } = setup({ quickTries: 1 });
  await link.open(d); d.fail = 8; d.drop(); await link.reconnect();
  assert.deepEqual(waits, [1000, 2000, 4000, 8000, 10000, 10000, 10000, 10000]);
});

test('déconnexion voulue : pas de reconnexion, pas d\'alerte « perdue »', async () => {
  const d = fakeDevice(), { link, states } = setup();
  await link.open(d); link.close(); await tick(); await tick();
  assert.equal(link.connected(), false); assert.equal(link.retrying, false);
  assert.ok(!states.includes('lost')); assert.equal(states.at(-1), 'off');
  await assert.rejects(link.write(new Uint8Array([1])), (e) => e.key === 'notLinked');
});

test('arrêt pendant la boucle : elle s\'arrête', async () => {
  const d = fakeDevice(), { link } = setup();
  await link.open(d); d.fail = 100; d.drop();
  const p = link.reconnect(); await tick(); link.close();
  assert.equal(await p, false); assert.ok(d.calls.connect < 10);
});

test('appli cachée : la boucle attend son retour', async () => {
  let show; const d = fakeDevice();
  const { link } = setup({ visible: () => (show ? null : new Promise((r) => { show = r; })) });
  await link.open(d); d.drop();
  const p = link.reconnect(); await tick();
  const before = d.calls.connect; show(); await p;
  assert.equal(before, 1); assert.equal(d.calls.connect, 2);
});

test('type d\'erreur → message', () => {
  assert.equal(bleError({ name: 'NotFoundError' }), 'cancel');
  assert.equal(bleError({ name: 'SecurityError' }), 'security');
  assert.equal(bleError({ name: 'NetworkError' }), 'network');
  assert.equal(bleError(new Error('x')), 'other');
});

test('attache à moitié faite (caractéristique introuvable) : pas « connecté », refaite par la boucle', async () => {
  const d = fakeDevice(), { link } = setup();
  const svc = { getCharacteristics: async () => [] }; // data channels missing on the first try
  const real = d.gatt.connect.bind(d.gatt);
  let n = 0;
  d.gatt.connect = async () => { const s = await real(); return n++ ? s : { getPrimaryServices: async () => [svc] }; };
  await assert.rejects(link.open(d));
  assert.equal(link.connected(), false); // GATT ouvert mais rien d'utilisable
  assert.equal(await link.reconnect(), true);
  assert.ok(link.connected());
  await link.write(new Uint8Array([1]));
});

test('never hangs up in the middle of a request: a slow step only raises a hint', async () => {
  const d = fakeDevice(), steps = []; let release, hangups = 0;
  d.ch.startNotifications = () => new Promise((r) => { release = r; }); // the scooter takes its time
  const disc = d.gatt.disconnect.bind(d.gatt); d.gatt.disconnect = () => { hangups++; disc(); };
  const { link } = setup({ slowMs: 20, onStep: (s, why) => steps.push(why ? `${s}:${why}` : s) });
  const p = link.open(d);
  await new Promise((r) => setTimeout(r, 60));
  assert.ok(steps.includes('slow:notifications')); assert.equal(hangups, 0); assert.equal(link.connected(), false);
  release(); await p;
  assert.ok(link.connected()); assert.equal(hangups, 0);
});

test('same order as the probe: subscribe first, then read the info channels', async () => {
  const d = fakeDevice(), order = [];
  const sub = d.ch.startNotifications; d.ch.startNotifications = async () => { order.push('subscribe'); return sub(); };
  const { link } = setup({ onStep: (s) => { if (s === 'read') order.push('read'); } });
  await link.open(d);
  assert.deepEqual(order, ['subscribe', 'read']); assert.equal(d.calls.reads, 1);
});

test('a fast first failure (nothing pending) is retried once', async () => {
  const d = fakeDevice({ fail: 1 }), { link } = setup({ quickMs: 5 });
  await link.open(d);
  assert.ok(link.connected()); assert.equal(d.calls.connect, 2);
});

test('disconnect is a plain hang-up, like the probe', async () => {
  const d = fakeDevice(), { link, states } = setup();
  await link.open(d); link.close();
  assert.equal(d.gatt.connected, false); assert.equal(states.at(-1), 'off');
});

test('first data request stalls (reconnecting too soon): hang up once, retry, connected', async () => {
  const d = fakeDevice(), steps = []; let n = 0, hangups = 0;
  const sub = d.ch.startNotifications; d.ch.startNotifications = () => (n++ === 0 ? new Promise(() => {}) : sub());
  const disc = d.gatt.disconnect.bind(d.gatt); d.gatt.disconnect = () => { hangups++; disc(); };
  const { link } = setup({ stallMs: 20, pauseMs: 5, onStep: (s) => steps.push(s) });
  await link.open(d);
  assert.ok(link.connected()); assert.equal(hangups, 1); assert.ok(steps.includes('stallRetry'));
});

test('stall on the retry too: no endless hanging up, it waits (slow hint) instead', async () => {
  const d = fakeDevice(), steps = []; let hangups = 0;
  d.ch.startNotifications = () => new Promise(() => {});
  const disc = d.gatt.disconnect.bind(d.gatt); d.gatt.disconnect = () => { hangups++; disc(); };
  const { link } = setup({ stallMs: 20, pauseMs: 5, slowMs: 60, onStep: (s, w) => steps.push(w ? `${s}:${w}` : s) });
  link.open(d).catch(() => {});
  await new Promise((r) => setTimeout(r, 150));
  assert.equal(hangups, 1); assert.ok(steps.includes('slow:notifications'));
});
