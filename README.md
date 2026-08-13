# Tranquility Sleep Specialists — static recreation

A dependency-free static rebuild of [tranquilitysleep.com](https://tranquilitysleep.com/)
(originally WordPress + Divi 4.27). All 14 pages, copy, images, and PDFs are local — the
only external requests are Google Fonts and the third-party embeds the original uses
(YouTube, Wistia, Google Maps).

## Run it

Any static server works:

```bash
python3 -m http.server 8000
# → http://localhost:8000/
```

## Layout

```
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

build.py                   generates the 14 HTML files
```

## Editing

Every page shares the same chrome (utility bar, location strip, nav, referral CTA,
locations footer, colophon), so that markup lives once in `build.py`. Edit there and
regenerate:

```bash
python3 build.py
```

Editing the `.html` files directly also works, but a rebuild will overwrite them.
`assets/css/style.css` and `assets/js/main.js` are hand-maintained and never generated.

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

- **Contact form has no backend.** The original posts to Ninja Forms. Here the form
  validates client-side and then tells the visitor to call the office instead of silently
  dropping the message. Wire `#contact-form` to a real endpoint before using this live.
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
