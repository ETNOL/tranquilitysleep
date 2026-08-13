// node functions/api/contact.test.mjs
import assert from 'node:assert/strict';
import { onRequestPost } from './functions/api/contact.js';

let sends = [];
let mailerStatus = 204;
const env = {
  MAILER: {
    fetch: async (url, init) => {
      sends.push(JSON.parse(init.body));
      return new Response(null, { status: mailerStatus });
    },
  },
};

const post = (fields) => {
  const body = new FormData();
  for (const [k, v] of Object.entries(fields)) { body.set(k, v); }
  return new Request('https://site.test/api/contact', { method: 'POST', body });
};

const valid = { name: 'Pat', email: 'pat@example.com', message: 'hi' };

let res = await onRequestPost({ request: post(valid), env });
assert.equal(res.status, 200);
assert.equal(sends.length, 1);
assert.equal(sends[0].replyTo, 'pat@example.com');
assert.match(sends[0].text, /name: Pat/);

sends = [];
res = await onRequestPost({ request: post({ ...valid, website: 'spam' }), env });
assert.equal(res.status, 200);           // bots get a fake success
assert.equal(sends.length, 0);           // but nothing is relayed

for (const bad of [{ ...valid, name: '' }, { ...valid, email: 'nope' }]) {
  res = await onRequestPost({ request: post(bad), env });
  assert.equal(res.status, 400);
}
assert.equal(sends.length, 0);

mailerStatus = 500;
res = await onRequestPost({ request: post(valid), env });
assert.equal(res.status, 502);

console.log('ok');
