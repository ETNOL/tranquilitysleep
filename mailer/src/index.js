// tranquility-mailer — private Worker reached only through the Pages service
// binding (no workers.dev, no route). It exists because Pages Functions cannot
// hold a `send_email` binding; this Worker can.
//
// POST { subject, text, replyTo } -> sends one email via Cloudflare Email Routing.
import { EmailMessage } from 'cloudflare:email';

const b64 = (value) =>
  btoa(String.fromCharCode.apply(null, new TextEncoder().encode(value)));

// RFC 2047 for the header, base64 body — safe for accented names and smart quotes.
const encodeHeader = (value) =>
  /^[\x20-\x7e]*$/.test(value) ? value : `=?UTF-8?B?${b64(value)}?=`;

const mime = ({ from, to, replyTo, subject, text }) =>
  [
    `From: ${from}`,
    `To: ${to}`,
    replyTo ? `Reply-To: ${replyTo}` : null,
    `Subject: ${encodeHeader(subject)}`,
    `Message-ID: <${crypto.randomUUID()}@${from.split('@').pop().replace(/>$/, '')}>`,
    `Date: ${new Date().toUTCString()}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=utf-8',
    'Content-Transfer-Encoding: base64',
    '',
    b64(text).replace(/(.{76})/g, '$1\r\n'),
  ]
    .filter((line) => line !== null)
    .join('\r\n');

export default {
  async fetch(request, env) {
    if (request.method !== 'POST') { return new Response('Method not allowed', { status: 405 }); }

    const { subject, text, replyTo } = await request.json();
    const from = env.CONTACT_FROM;
    const to = env.CONTACT_TO;

    try {
      await env.EMAIL.send(
        new EmailMessage(from, to, mime({ from, to, replyTo, subject, text })),
      );
    } catch (error) {
      console.error('send_email failed', error.message);
      return new Response(error.message, { status: 502 });
    }

    return new Response(null, { status: 204 });
  },
};
