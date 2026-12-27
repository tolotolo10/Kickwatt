// "Want your scooter added?": the brand and model a rider types go to a Google Form. Nothing else is sent.
// The one setting: the form's pre-filled link ("Get pre-filled link"), with the word Brand in the brand question and
// Model in the model question. Empty: the box isn't shown.
export const REQUEST_FORM = 'https://docs.google.com/forms/d/e/1FAIpQLSeTvz5RZnorrhse44M1STxm5FzcJdn5zjInk7B3bmZEij0OEw/viewform?usp=pp_url&entry.151723638=Brand&entry.1647116052=Model';

/** Pre-filled link → { url, brand, model } (where to send, and the two field names), or null if it isn't one. */
export function parseForm(link) {
  let u; try { u = new URL(link); } catch { return null; }
  const id = u.pathname.match(/^\/forms\/(?:u\/\d+\/)?d\/e\/([\w-]+)\/viewform$/)?.[1];
  const fields = [...u.searchParams].filter(([k]) => /^entry\.\d+$/.test(k));
  if (u.origin !== 'https://docs.google.com' || !id || fields.length !== 2) return null;
  const brand = fields.find(([, v]) => /brand/i.test(v))?.[0], model = fields.find(([, v]) => /model/i.test(v))?.[0];
  if (!brand || !model || brand === model) return null; // never guess which question is which
  return { url: `https://docs.google.com/forms/d/e/${id}/formResponse`, brand, model };
}
export const FORM = parseForm(REQUEST_FORM);

/**
 * Resolves once the request has left the phone; rejects if it could not (no internet, form that asks to sign in).
 * Google doesn't let another site read its answer, so a form that is closed or was changed can't be noticed here.
 */
export async function sendRequest({ brand, model }, { form = FORM, send = fetch, ms = 15000 } = {}) {
  const cut = (s) => s.trim().slice(0, 60);
  const body = new URLSearchParams({ [form.brand]: cut(brand), [form.model]: cut(model) });
  await send(form.url, { method: 'POST', mode: 'no-cors', credentials: 'omit', referrerPolicy: 'no-referrer', body, signal: AbortSignal.timeout(ms) });
}
