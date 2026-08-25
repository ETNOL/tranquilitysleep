/**
 * Serves the static site from public/ and handles the one dynamic route it
 * needs: POST /api/contact, which emails the contact form to the practice.
 *
 * A Worker with static assets rather than a Pages project, because the
 * `send_email` binding is Workers-only — Pages Functions cannot hold it. That
 * is also why the mailer no longer lives in its own Worker behind a service
 * binding: one Worker can do both jobs.
 *
 * Delivery is Cloudflare's own Email Service — no third-party mail provider and
 * no API keys. Two things have to be true in the dashboard or every send fails:
 *
 *   1. CONTACT_FROM is on a domain onboarded to Email Sending. That is
 *      send.tranquilitysleep.com, a subdomain — NOT the apex. The practice's own
 *      mailboxes are on the apex, and onboarding writes a DMARC record there
 *      that would judge their mail too. See the README.
 *   2. CONTACT_TO is a *verified* destination address in the account, and is the
 *      `destination_address` pinned on the binding in wrangler.toml. Pinning one
 *      recipient is what stops a bug from turning this into an open relay, and
 *      sending to a verified destination is free on every plan.
 *
 * Both are vars, not constants, so switching the recipient is a config change
 * and a redeploy — not a code change.
 */

// Field name -> label in the email body. The `name` attributes in the contact
// form markup (built by build.py) must match these keys.
const FIELDS = {
  name: 'Name',
  email: 'Email',
  phone: 'Phone',
  insurance: 'Insurance',
  location: 'Location',
  message: 'Message',
};
const REQUIRED = ['name', 'email', 'message'];

// Deliberately stricter than the RFC: no whitespace and no address-header
// punctuation, which is what keeps the submitted address safe to use as
// replyTo. Everything else the visitor types goes in the body, which is a field
// rather than raw MIME, so it cannot forge a header either way.
const EMAIL = /^[^\s@,;:<>"()[\]\\]+@[^\s@,;:<>"()[\]\\]+\.[a-z]{2,}$/i;

// Kept in step with maxlength on the textarea in public/contacts.html.
const MAX_MESSAGE = 4000;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/contact') {
      if (request.method !== 'POST') {
        return json({ ok: false, error: 'Method not allowed.' }, 405, { allow: 'POST' });
      }
      return submit(request, env);
    }

    // Everything else is the static site. Assets that exist are served before
    // the Worker ever runs, so this only covers the misses.
    return env.ASSETS.fetch(request);
  },
};

async function submit(request, env) {
  let form;
  try {
    form = await request.formData();
  } catch {
    return json({ ok: false, error: 'Could not read the form.' }, 400);
  }

  const value = (key) => String(form.get(key) ?? '').trim();

  // Honeypot. Bots fill every field they find; humans never see this one. Answer
  // as if it worked so the bot has nothing to tune against.
  if (value('website')) { return json({ ok: true }); }

  const values = {};
  for (const key of Object.keys(FIELDS)) { values[key] = value(key); }

  if (REQUIRED.some((key) => !values[key])) {
    return json({ ok: false, error: 'Please fill in your name, email address, and message.' }, 400);
  }
  if (!EMAIL.test(values.email)) {
    return json({ ok: false, error: 'Please enter a valid email address.' }, 400);
  }
  if (values.message.length > MAX_MESSAGE) {
    return json({ ok: false, error: `Please keep your message under ${MAX_MESSAGE} characters.` }, 400);
  }

  const text = Object.entries(FIELDS)
    .map(([key, label]) => `${label}: ${values[key] || '—'}`)
    .join('\n\n');

  try {
    await env.EMAIL.send({
      to: env.CONTACT_TO,
      from: { name: 'tranquilitysleep.com contact form', email: env.CONTACT_FROM },
      replyTo: values.email,
      subject: `Website contact form — ${values.name}`,
      text: `${text}\n\nSent from ${new URL(request.url).origin}/contacts.html`,
    });
  } catch (err) {
    // .code is the useful half — E_SENDER_NOT_VERIFIED and friends. Visitors get
    // the phone numbers instead of a stack trace.
    console.error('contact form send failed', err.code ?? '', err.message);
    // assets/js/main.js appends the office phone numbers to whatever comes back,
    // so this message must not repeat them.
    return json({ ok: false, error: 'Sorry — we could not send your message.' }, 502);
  }

  return json({ ok: true });
}

function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...headers },
  });
}
