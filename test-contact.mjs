// node test-contact.mjs — exercises worker.js's /api/contact paths with a stub
// EMAIL binding. Nothing is sent and no Cloudflare account is needed.
import assert from 'node:assert/strict';
import worker from './worker.js';

let sent = [];
let fail = null;
const env = {
  CONTACT_FROM: 'noreply@send.tranquilitysleep.com',
  CONTACT_TO: 'office@tranquilitysleep.com',
  EMAIL: {
    send: async (message) => {
      if (fail) { throw Object.assign(new Error(fail), { code: fail }); }
      sent.push(message);
    },
  },
  ASSETS: { fetch: async (req) => new Response(new URL(req.url).pathname, { status: 200 }) },
};

const post = (fields) => {
  const body = new FormData();
  for (const [key, value] of Object.entries(fields)) { body.set(key, value); }
  return worker.fetch(new Request('https://site.test/api/contact', { method: 'POST', body }), env);
};

const valid = { name: 'Pat', email: 'pat@example.com', message: 'hi' };

// Happy path: relayed once, reply-to is the visitor, body carries the fields.
let res = await post(valid);
assert.equal(res.status, 200);
assert.deepEqual(await res.json(), { ok: true });
assert.equal(sent.length, 1);
assert.equal(sent[0].to, env.CONTACT_TO);
assert.equal(sent[0].from.email, env.CONTACT_FROM);
assert.equal(sent[0].replyTo, 'pat@example.com');
assert.match(sent[0].subject, /Pat$/);
assert.match(sent[0].text, /Name: Pat/);
assert.match(sent[0].text, /Phone: —/);          // blank optional fields still labelled

// Optional fields make it through under their labels.
sent = [];
await post({ ...valid, phone: '865-555-0100', location: 'Powell', insurance: 'BCBS' });
assert.match(sent[0].text, /Phone: 865-555-0100/);
assert.match(sent[0].text, /Location: Powell/);
assert.match(sent[0].text, /Insurance: BCBS/);

// Honeypot: bots get a fake success, nothing is relayed.
sent = [];
res = await post({ ...valid, website: 'spam' });
assert.equal(res.status, 200);
assert.equal(sent.length, 0);

// Validation.
for (const bad of [
  { ...valid, name: '' },
  { ...valid, message: '' },
  { ...valid, email: 'nope' },
  { ...valid, email: 'a b@example.com' },        // whitespace would forge a header
  { ...valid, email: 'a@example.com,b@evil.test' },
  { ...valid, message: 'x'.repeat(4001) },
]) {
  res = await post(bad);
  assert.equal(res.status, 400, JSON.stringify(bad).slice(0, 60));
  assert.equal((await res.json()).ok, false);
}
assert.equal(sent.length, 0);

// A send failure surfaces as 502 with the office phone numbers, not a stack trace.
fail = 'E_SENDER_NOT_VERIFIED';
res = await post(valid);
assert.equal(res.status, 502);
assert.match((await res.json()).error, /could not send/);
fail = null;

// GET /api/contact is not the form.
res = await worker.fetch(new Request('https://site.test/api/contact'), env);
assert.equal(res.status, 405);
assert.equal(res.headers.get('allow'), 'POST');

// Everything else falls through to the static assets untouched — the asset
// binding resolves /, /contacts, and /contacts.html itself.
res = await worker.fetch(new Request('https://site.test/contacts.html'), env);
assert.equal(await res.text(), '/contacts.html');

console.log('ok');
