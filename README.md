# Tranquility Sleep Specialists — static recreation

A dependency-free static rebuild of [tranquilitysleep.com](https://tranquilitysleep.com/)
(originally WordPress + Divi 4.27). All 14 pages, copy, images, and PDFs are local — the
only external requests are Google Fonts and the third-party embeds the original uses
(YouTube, Wistia, Google Maps).

## Run it

Any static server works for the pages:

```bash
cd public && python3 -m http.server 8000
# → http://localhost:8000/
```

To exercise the contact form too, run the Worker instead — see below.

## Layout

```
public/                    the deployed site; everything outside it is tooling
index.html                 obstructive-sleep-apnea.html
cpap-help.html             central-sleep-apnea.html
inspire-cpap-alternative-sleep-apnea-treatment.html
our-sleep-experts.html     narcolepsy.html
videos.html                insomnia.html
our-locations.html         parasomnias.html
contacts.html              restless-legs-syndrome.html
licenses-and-certifications.html

assets/css/style.css       hand-written; no framework
assets/js/main.js          mobile nav, bio modals, back-to-top, form handling
assets/img/                40 images pulled from the original media library
assets/docs/               referral form, HIPAA notice, patient rights (PDFs)

build.py                   generates the 14 HTML files into public/
worker.js                  serves public/ and handles POST /api/contact
wrangler.toml              deploy config, including the email binding
test-contact.mjs           the Worker's contact-form paths
check-dns.sh               asserts the practice's M365 mail records are untouched
```

## Editing

Every page shares the same chrome (utility bar, location strip, nav, referral CTA,
locations footer, colophon), so that markup lives once in `build.py`. Edit there and
regenerate:

```bash
python3 build.py
```

Editing the `public/*.html` files directly also works, but a rebuild will overwrite them.
`public/assets/css/style.css` and `public/assets/js/main.js` are hand-maintained and never
generated.

**`build.py` does not currently run** — its `SCHEMA` assignment and the `PAGES` list are
truncated (`SyntaxError` at line 446), so the committed HTML is the only source of truth
for page markup until that is restored.

## Contact form backend

`contacts.html` posts to `/api/contact`, which emails the submission through
Cloudflare's own Email Service. No third-party mail provider, no API keys.

```
worker.js                  validation, honeypot, and the send
wrangler.toml              the send_email binding and both addresses
test-contact.mjs           node test-contact.mjs
```

A Worker with static assets, not a Pages project — Pages Functions cannot bind
`send_email`, which is how the form delivers.

### Deploy

```bash
npx wrangler deploy      # needs Node 22+
```

**This is production.** `tranquilitysleep.com` is already served by a Worker named
`tranquilitysleep` in this account — the live pages are byte-identical to `public/`
— but that Worker has no bindings and no `/api/contact` route, so the live form
posts into a 404 and the submission is lost. `wrangler deploy` updates that Worker
in place, which is why `name` in `wrangler.toml` must stay `tranquilitysleep`.

Do the Email Sending onboarding *before* deploying. Deploying first only changes
the failure from a silent 404 to a 502 with the office phone numbers.

URL behavior is unchanged by the deploy: `/contacts` serves the page and
`/contacts.html` 307s to it, matching production today. That parity is checked by
running `wrangler dev` and comparing status codes against the live site.

### One-time Cloudflare setup

**Read "Their existing email" below first.** The practice's mail is Microsoft 365 on
the apex, and two of the obvious ways to set this up would take it down.

1. **Compute → Email Service → Email Sending → Onboard Domain.** Onboard the
   subdomain `send.tranquilitysleep.com`, **not the apex.** Onboarding writes
   `_dmarc.<the domain you onboard>` with `v=DMARC1; p=reject;`. At the apex that
   policy would judge the practice's own mail; on a subdomain it cannot — a DMARC
   record on a subdomain is never consulted for the parent. Email Sending treats a
   subdomain as its own sending domain, so the `cf-bounce` MX, SPF, DKIM, and DMARC
   records all land under `send.`.
2. **Add and verify `CONTACT_TO` as a destination address.** Verification is a link
   in an email to that inbox; an unverified address makes every send fail. No DNS
   change is needed, and none is needed on the destination's domain either — it
   being an address on this same domain changes nothing.

   **Do not onboard tranquilitysleep.com to Email *Routing*, and decline any prompt
   to change its MX records.** Email Routing is inbound, and onboarding it points
   the apex MX at `route1/2/3.mx.cloudflare.net`, replacing Microsoft 365 and
   killing all mail to the practice. Sending to a verified destination is free
   without it. (An earlier version of this file told you to enable Email Routing.
   It was wrong.)
3. `./check-dns.sh` before and after step 1, and diff the two. The apex MX, apex
   SPF, and the absence of `_dmarc.tranquilitysleep.com` must all be unchanged.
4. Set `CONTACT_FROM` and `CONTACT_TO` in `wrangler.toml` — `CONTACT_TO` in both
   `[vars]` and `send_email.destination_address` — then redeploy.

Leave `destination_address` pinned. It stops a bug from turning the binding into
an open relay, and sending to a verified destination is free on every plan while
an unrestricted recipient list needs a paid Workers plan.

`CONTACT_TO` currently points at `michelle@tranquilitysleep.com`. Change it in
both places and redeploy to send elsewhere.

### Their existing email

Everything the form does has to stay clear of this. As of 2026-08-25:

| Record | Value | Why it matters |
| --- | --- | --- |
| apex MX | `tranquilitysleep-com.mail.protection.outlook.com` | Microsoft 365. Inbound mail for every staff mailbox. |
| apex SPF | `v=spf1 include:spf.protection.outlook.com -all` | Hard fail, and it authorizes M365 only. |
| apex DKIM | **not published** — `selector1`/`selector2._domainkey` are both empty | M365 outbound is authenticated by SPF alone. |
| apex DMARC | **no record at all** | Nothing is enforced today. |

Those last two are why the apex must never be onboarded. A `p=reject` DMARC record
on a domain with no DKIM and an SPF that lists one sender would immediately reject:

- **legitimate mail that was forwarded.** Forwarding breaks SPF, and with no DKIM
  there is no second signal to fall back on.
- **every third-party sender using an `@tranquilitysleep.com` from-address** —
  scheduling, reminders, e-fax, a newsletter. Each already fails that `-all` SPF
  today and is delivered anyway because nothing enforces a policy. `p=reject` turns
  all of them into bounces at once.

`CONTACT_FROM` is on the `send.` subdomain for exactly this reason. Pointing it at
the apex (as `mailer/wrangler.toml` used to, with `forms@tranquilitysleep.com`)
would force the apex onboarding above, and would also hard-fail that `-all` SPF
until someone edited the practice's own SPF record.

One thing to watch on the first real send: the mail is from a subdomain of the
recipient's own domain, and Microsoft 365 anti-spoofing sometimes quarantines that
until it has seen a few. Check the Junk folder and Defender quarantine before
concluding a send failed.

Two pre-existing issues, neither caused by the form and neither blocking it:

- **No DKIM and no DMARC on the apex.** Worth fixing on its own — publish the M365
  `selector1`/`selector2` CNAMEs, then add `_dmarc.tranquilitysleep.com` as
  `v=DMARC1; p=none; rua=mailto:…`, read the reports for a few weeks, and only then
  consider tightening. Do that deliberately, not as a side effect of onboarding.
- `smtp.tranquilitysleep.com` and `autodiscover.tranquilitysleep.com` resolve to
  Cloudflare proxy IPs rather than Microsoft's endpoints. Outlook autodiscover
  expects a CNAME to `autodiscover.outlook.com`.

### Locally

```bash
npx wrangler dev --port 8787      # needs Node 22+
```

Nothing is actually emailed. Wrangler prints the headers it built and writes the
body under `.wrangler/tmp/email/`.

```bash
node test-contact.mjs             # validation, honeypot, send failure, 405, asset fallthrough

curl -X POST localhost:8787/api/contact -F name=A -F email=a@b.co -F message=hi   # 200
curl -X POST localhost:8787/api/contact -F name=A                                 # 400
curl -X POST localhost:8787/api/contact -F name=A -F email=nope -F message=hi     # 400
```

To send one real email from a local run, add `remote = true` to the `[[send_email]]`
binding, run `wrangler dev` again, and submit the form. That is also the only way
to confirm the `Reply-To` header and DKIM signing, which the local simulation does
not show. Take the flag back out afterwards.

Spam control is a honeypot field only. If that stops being enough, Turnstile is
the next step — free and Cloudflare-native.

## Design tokens

Lifted from the original Divi configuration:

| Token | Value | Use |
| --- | --- | --- |
| navy | `#124884` | headings, nav bar, footer |
| cyan | `#17b1e7` | links, primary buttons, accents |
| teal | `#54ced4` | secondary accent |
| orange | `#ff9e21` | eyebrow labels, icons, referral button |
| body | `#3b4964` | body copy |

Ubuntu (headings) · Nunito (body) · Mulish (buttons) · Open Sans (nav). Content max-width
1200px. Interior page-title bands are 80px tall over a photo with a navy heading.

## Differences from the original

- **Contact form posts to Cloudflare, not Ninja Forms.** `worker.js` validates the
  submission, drops honeypot hits, and sends the email through Cloudflare's Email
  Service. See "Contact form backend" above. The message field is required here; the
  original did not require it.
- **Divi's scroll-reveal animations are not reproduced.** Content is visible immediately.
- **Icons are inline SVG** rather than Divi's `ETmodules` icon font, so there is no
  webfont to load for the map pin, phone, and document glyphs.
- **The utility bar is visible.** On the live desktop homepage the branding block is
  absolutely positioned at `top: 0` and the navy header (`z-index: 99999`) covers its
  first row, hiding the welcome text, Facebook link, appointment button, and Inspire logo.
  Those elements are kept visible here.
- **`videos.html` and `licenses-and-certifications.html` gained an `h1`.** Neither page
  has one on the original (no page-title band, headings start at `h2`), so a visible
  heading was added to each for document structure.
- **Jenna Peters' "Read Full Bio" shows Becca Crum's bio.** This is inherited from the
  original — its button targets `#popup3`, which holds Becca's bio. Add Jenna's real bio
  to `build.py` and point her card at it to fix.
- **Michelle Dobreski has no bio link,** matching the original (its unused `#popup4`
  contains the placeholder text "Michelle's Bio here").
