// The supported scooters: the list with how sure we are of each, a demo of each, and the box to ask for another one.
import { $ } from './util.js';
import { t } from './i18n.js';
import { DRIVERS } from './drivers.js';
import { startSim } from './link.js';
import { FORM, sendRequest } from './request.js';

/* ---------------- the list ---------------- */
const SHOWS = ['mode', 'light', 'odo', 'voltage', 'power', 'temp'], CHANGES = ['light', 'mode', 'lock', 'cruise', 'vmax'];
const words = (keys) => keys.map((k) => t(`sup.${k}`)).join(', ');
function row(d, m) {
  const li = document.createElement('li'), add = (tag, cls, text) => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
  const box = document.createElement('div'), can = CHANGES.filter((k) => d.commands[k]);
  box.append(add('b', '', m.name), add('span', `sure ${m.sure}`, t(`sup.sure.${m.sure}`)),
    add('p', 'note', t('sup.shows', { l: words(['speed', 'battery', ...SHOWS.filter((k) => d.reads.includes(k))]) })),
    add('p', 'note', can.length ? t('sup.changes', { l: words(can) }) : t('sup.readOnly')));
  const b = add('button', 'btn', t('sup.demo')); b.type = 'button'; b.dataset.demo = m.id; b.setAttribute('aria-label', `${t('sup.demo')}: ${m.name}`);
  b.onclick = () => { $('supDlg').close(); startSim(m.id); };
  li.append(box, b); return li;
}
export function openScooters() {
  $('supList').replaceChildren(...DRIVERS.flatMap((d) => d.models.map((m) => row(d, m))));
  $('supDlg').showModal(); $('supDlg').scrollTop = 0; $('supDlg').focus();
}
$('supDlg').addEventListener('click', (e) => { if (e.target === $('supDlg')) $('supDlg').close(); }); // a tap outside closes it
$('supMenu').onclick = openScooters; $('askList').onclick = openScooters;

/* ---------------- the request ---------------- */
const status = (key) => { const e = $('askMsg'); e.hidden = !key; if (key) { e.dataset.i18n = key; e.textContent = t(key); } };
/** Shown when the app doesn't know the scooter that was chosen. What was typed stays until it is sent. */
export function askScooter(on) {
  $('askBox').hidden = !on; $('askForm').hidden = !FORM; status(null);
}
$('askForm').onsubmit = async (e) => {
  e.preventDefault();
  const brand = $('askBrand').value, model = $('askModel').value, b = $('askSend');
  if (!brand.trim() || !model.trim()) return status('ask.both');
  b.disabled = true; status('ask.sending');
  try {
    await sendRequest({ brand, model });
    $('askBrand').value = $('askModel').value = ''; $('askForm').hidden = true; status('ask.sent');
  } catch { status('ask.failed'); } finally { b.disabled = false; }
};
