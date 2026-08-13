// Cloudflare Pages Function — POST /api/contact
//
// Validates the contact form, then hands the message to the tranquility-mailer
// Worker through the MAILER service binding (Pages → Settings → Functions →
// Service bindings). The mailer owns the `send_email` binding, which Pages
// Functions cannot hold themselves.

const FIELDS = ['name', 'email', 'phone', 'insurance', 'location', 'message'];
const MAX = 4000;

const json = (body, status) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

export async function onRequestPost({ request, env }) {
  let form;
  try {
    form = await request.formData();
  } catch {
    return json({ ok: false, error: 'Malformed request.' }, 400);
  }

  // Honeypot: real browsers leave it empty, bots fill it in.
  if (form.get('website')) { return json({ ok: true }, 200); }

  const values = {};
  for (const key of FIELDS) {
    values[key] = String(form.get(key) || '').trim().slice(0, MAX);
  }

  if (!values.name) { return json({ ok: false, error: 'Name is required.' }, 400); }
  if (!/^[^@\s]+@[^@\s.]+\.[^@\s]+$/.test(values.email)) {
    return json({ ok: false, error: 'A valid email address is required.' }, 400);
  }

  const text = FIELDS.map((key) => `${key}: ${values[key] || '—'}`).join('\n');

  const sent = await env.MAILER.fetch('https://mailer/send', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      replyTo: values.email,
      subject: `Website contact form — ${values.name}`,
      text: `${text}\n\nSent from ${new URL(request.url).origin}/contacts.html`,
    }),
  });

  if (!sent.ok) {
    console.error('mailer failed', sent.status, await sent.text());
    return json({ ok: false, error: 'The message could not be sent.' }, 502);
  }

  return json({ ok: true }, 200);
}
