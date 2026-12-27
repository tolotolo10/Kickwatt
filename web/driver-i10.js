// Scooter driver: iScooter i10 Max, and the i10 if it speaks the same way (service 6d581e70…).
// Sources: ESCive by Johan (MIT, github.com/johan-perso/escive), checked against github.com/Wadjinny/iscooter-i10max-ble.
// Never tried on a real scooter with this app. Two kinds of messages share one channel:
//   text for the login:  +PM?  →  +PM>nonce  →  +PM<answer  →  +PM>OK  →  CODE=password  →  CODE_OK
//   binary for the data: AA | type | length | data… | XOR | BB
const uuid = (n) => `6d581e${n}-15c6-11ec-82a8-0002a5d5c51b`;

/* ---------------- login: the answer the official app gives to the scooter's challenge ---------------- */
// The two constants are the official app's, the first one already through the AES S-box and rotated by 4 bytes.
const KEY = [0x03, 0x37, 0x5b, 0x7d, 0x75, 0x80, 0xb4, 0x9d, 0x5c, 0x7d, 0xf1, 0x1b, 0x46, 0xec, 0x93, 0x71];
const IV = [0x9e, 0x71, 0x6e, 0x81, 0xe1, 0xa7, 0x1c, 0xb5, 0x24, 0x88, 0x49, 0x53, 0xb2, 0x27, 0x5b, 0xbd];

/** 12 hex digits from the scooter → 8 hex digits, or null if the challenge isn't one. */
export function answer(nonce) {
  if (!/^[0-9a-f]{12}$/i.test(nonce)) return null;
  const n = nonce.match(/../g).map((h) => parseInt(h, 16));
  const a = Array.from({ length: 16 }, (_, i) => n[i % 6]), b = [...a.slice(1), a[0]]; // the nonce repeated, then shifted by one
  const mix = (x) => { let prev = 0; return x.map((v, i) => (prev ^= v ^ KEY[i] ^ IV[i])); };
  const p = mix(a), q = mix(b);
  return [0, 1, 2, 3].map((i) => ((p[i] ^ p[i + 4] ^ p[i + 8] ^ (p[i + 12] + q[i]) ^ q[i + 4] ^ q[i + 8] ^ q[i + 12]) & 0xff).toString(16).padStart(2, '0')).join('').toUpperCase();
}

const text = (s) => new TextEncoder().encode(s);
export const DEFAULT_PIN = '000000';
/**
 * io: send(bytes), wait(regex, ms) → the text or null, pin() → the saved password or null, askPin() → what the rider types or null,
 * accepted(password) → called once the scooter took one that isn't the factory's.
 * Throws { key: 'login' } when the scooter refuses.
 */
async function login({ send, wait, pin, askPin, accepted }) {
  const refuse = () => { throw Object.assign(new Error('login refused'), { key: 'login' }); };
  await send(text('+VER?'));
  let ok = false;
  for (let i = 0; i < 3 && !ok; i++) {
    await send(text('+PM?'));
    const m = await wait(/^\+PM>/, 2000); if (!m) continue;
    const c = m.slice(4).trim();
    if (c === 'OK') { ok = true; break; }
    const a = answer(c); if (!a) continue;
    await send(text(`+PM<${a}`));
    ok = /^\+PM>OK/.test(await wait(/^\+PM>/, 2000) ?? '');
  }
  if (!ok) refuse();
  const mine = Array.from({ length: 6 }, () => Math.floor(Math.random() * 256).toString(16).padStart(2, '0')).join('').toUpperCase();
  await send(text(`+PA<${mine}`)); await wait(/^\+PA>/, 500);
  for (let code = pin() ?? DEFAULT_PIN; ;) {
    await send(text(`CODE=${code}`));
    const m = await wait(/^CODE_/, 3000);
    if (m && !/NG/.test(m)) { if (code !== DEFAULT_PIN) accepted?.(code); break; }
    if (!m) refuse();
    code = await askPin(); if (!code) refuse();
  }
  await send(text('GETDEVID'));
}

/* ---------------- data ---------------- */
/** A text message of the login, or null for binary data. */
const readText = (u8) => (u8[0] === 0x2b || u8[0] === 0x43 ? new TextDecoder().decode(u8).replace(/\0/g, '').trim() : null); // "+…" or "CODE…"

function decode(u8) {
  if (u8.length < 10 || u8[0] !== 0xaa || u8[2] !== 6 || u8[9] !== 0xbb) return null;
  if (u8[1] === 0xa1) {
    const speed = ((u8[4] << 8) | u8[5]) / 10, f = u8[6], m = u8[7];
    if (u8[3] > 100) return null;
    return { report: { battery: u8[3], speed, ...(m & 3 ? { mode: m & 3 } : {}), light: !!(m & 0x40), cruise: !!(m & 0x20), kickStart: !!(f & 4), locked: !!(f & 1) } };
  }
  // Total distance. The trip next to it is left out: the two sources read its bytes in opposite orders.
  if (u8[1] === 0xa2) return { report: { odo: ((u8[5] << 16) | (u8[6] << 8) | u8[7]) / 10 } };
  return null;
}

/* ---------------- commands: only the two both sources send the same way ---------------- */
function frame(id, value) {
  const f = [0xaa, 0x03, 0x04, id, 0x88, value, 0x00];
  return Uint8Array.from([...f, f.reduce((a, b) => a ^ b), 0xbb]);
}
const need = (ok) => { if (!ok) throw new Error('value not allowed'); };

export const i10 = {
  id: 'iscooter-i10',
  models: [
    { id: 'i10max', name: 'iScooter i10 Max', match: /i10\s*-?_?\s*max/i, sure: 'should', pack: { cells: 13, ah: 15.6 } },
    { id: 'i10', name: 'iScooter i10', match: /\bi10\b/i, sure: 'may', pack: { cells: 13, ah: 15.6 } }, // its own size isn't known: the rider can set it
  ],
  fallbackModel: 'i10max',
  services: [uuid('70')], notify: uuid('74'), write: uuid('71'),
  reads: ['odo', 'mode', 'light', 'locked'],
  modeIds: [1, 2, 3], modeNames: { 2: 'mode.drive' },
  parkedOnly: true, // its mode speeds aren't known here, so nothing is changed on the move except the light
  capOf: () => null,
  decode, readText,
  session: { login },
  commands: {
    light: (on) => { need(typeof on === 'boolean'); return frame(0x02, on ? 1 : 0); },
    mode: (m) => { need([1, 2, 3].includes(m)); return frame(0x01, m); },
  },
  confirm: { light: (s, v) => s.light === v, mode: (s, v) => s.mode === v },
  background: { onConnect: true, speed: { head: 'aaa106', hi: 4, lo: 5, div: 10 } },
};
