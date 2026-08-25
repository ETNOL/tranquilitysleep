#!/usr/bin/env python3
"""Generate the static Tranquility Sleep Specialists site.

Every page shares the same chrome (utility bar, location strip, navigation,
referral CTA, locations footer, colophon), so the markup lives here once and
each page contributes only its own body. Run `python3 build.py` to rewrite the
HTML files in this directory.
"""

import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
# The deployed site. Everything outside public/ is tooling and is never uploaded.
PUBLIC = os.path.join(HERE, "public")

SITE_URL = "https://tranquilitysleep.com/"

PHONE_NORTH = "865-859-7800"
PHONE_WEST = "865-218-7463"
PHONE_TELEHEALTH = "865.862.5460"
REFERRAL_PDF = "assets/docs/TSS-referal-form.pdf"
HIPAA_PDF = "assets/docs/HIPAA_Notice_of_Privacy_Practices_Tranquility_Sleep.pdf"
PATIENT_RIGHTS_PDF = "assets/docs/Patient-RR-HIPAA-for-website.pdf"

# Screen-reader-only hints for links that leave the page or open a document
# (3.2.5). `.sr-only` is the visually-hidden utility in style.css.
NEW_TAB = '<span class="sr-only"> (opens in a new tab)</span>'
PDF_HINT = '<span class="sr-only"> (PDF)</span>'

# --------------------------------------------------------------------------- #
# icons
# --------------------------------------------------------------------------- #

ICON_PIN = (
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 '
    '5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 14.5 9 2.5 '
    '2.5 0 0 1 12 11.5z"/></svg>'
)
ICON_PHONE = (
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 '
    '0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 '
    '1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1 11.4 11.4 0 0 0 '
    '.57 3.6 1 1 0 0 1-.25 1z"/></svg>'
)
ICON_DOC = (
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 '
    '2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zm-1 7V3.5L18.5 9zM8 13h8v2H8zm0 4h8v2H8z"/></svg>'
)
ICON_FACEBOOK = (
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 22v-8h2.7l.4-3.1h-3.1V8.8c0-.9'
    '.25-1.5 1.55-1.5H16.7V4.5A21 21 0 0 0 14.3 4.4c-2.4 0-4 1.45-4 4.1v2.4H7.6V14h2.7v8z"/></svg>'
)
ICON_ARROW_UP = (
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5l7 7-1.4 1.4L13 '
    '8.8V20h-2V8.8l-4.6 4.6L5 12z"/></svg>'
)

# --------------------------------------------------------------------------- #
# navigation
# --------------------------------------------------------------------------- #

DISORDERS = [
    ("obstructive-sleep-apnea", "Obstructive Sleep Apnea", "Obstructive<br>Sleep Apnea"),
    ("central-sleep-apnea", "Central Sleep Apnea", "Central Sleep<br>Apnea"),
    ("narcolepsy", "Narcolepsy", "Narcolepsy"),
    ("insomnia", "Insomnia", "Insomnia"),
    ("parasomnias", "Parasomnias", "Parasomnias"),
    ("restless-legs-syndrome", "Restless Legs Syndrome", "Restless Legs<br>Syndrome"),
]

NAV = [
    ("Home", "index.html", None),
    ("Sleep Disorders", None, [(label, slug + ".html") for slug, label, _ in DISORDERS]),
    ("CPAP Help", "cpap-help.html", None),
    ("Alternatives to CPAP", "inspire-cpap-alternative-sleep-apnea-treatment.html", None),
    ("Our Sleep Team", "our-sleep-experts.html", None),
    ("Physician Referrals", "index.html#physician-referrals", None),
    ("Videos", "videos.html", None),
    ("Our Locations", "our-locations.html", None),
    ("Contact", "contacts.html", None),
]


def nav_html(current):
    """Primary nav. The parent of the "Sleep Disorders" submenu is a real
    <button> so its aria-expanded can be driven by main.js, and the link for the
    page being viewed carries aria-current."""
    items = []
    for label, href, children in NAV:
        current_attr = ' aria-current="page"'
        if children:
            sub_id = "nav-" + label.lower().replace(" ", "-")
            subs = "".join(
                '<li><a href="{}"{}>{}</a></li>'.format(
                    h, current_attr if h == current else "", t
                )
                for t, h in children
            )
            active = " is-current" if current in [h for _, h in children] else ""
            items.append(
                '<li class="nav__item--has-children{}">'
                '<button class="nav__disclosure" type="button" aria-expanded="false" '
                'aria-controls="{sid}">{}</button>'
                '<ul class="nav__sub" id="{sid}">{}</ul></li>'.format(
                    active, label, subs, sid=sub_id
                )
            )
        else:
            active = ' class="is-current"' if href == current else ""
            items.append(
                '<li{}><a href="{}"{}>{}</a></li>'.format(
                    active, href, current_attr if href == current else "", label
                )
            )
    return "\n        ".join(items)


# --------------------------------------------------------------------------- #
# shared chrome
# --------------------------------------------------------------------------- #

# The utility bar, info bar and mobile brand bar are wrapped in a labelled
# <aside> so all of that content sits inside a landmark (1.3.1). It cannot join
# the <header class="masthead"> below it: that bar is `position: sticky` and a
# sticky element can only travel inside its own parent box, so nesting the two
# would kill the sticky behaviour. <header> stays on the masthead, which keeps
# exactly one banner landmark per page and leaves the nav toggle inside it.
UTILITY_BAR = """  <aside aria-label="Contact information">
    <div class="utilitybar">
      <div class="utilitybar__inner">
        <p class="utilitybar__welcome">Welcome to Tranquility Sleep Specialists</p>
        <a class="utilitybar__social" href="https://www.facebook.com/tranquilitysleepspecialists/"
           target="_blank" rel="noopener">{facebook}<span class="sr-only">Tranquility Sleep Specialists on Facebook (opens in a new tab)</span></a>
        <a class="btn utilitybar__cta" href="contacts.html">Book an Appointment</a>
        <div class="utilitybar__offer">
          <p>Now Offering:</p>
          <a href="inspire-cpap-alternative-sleep-apnea-treatment.html">
            <img src="assets/img/inspire-sleep-logo.png" alt="Inspire Sleep Apnea Innovation" width="200" height="53">
          </a>
        </div>
      </div>
    </div>

    <div class="infobar">
      <div class="infobar__inner container">
        <div class="infobar__cell">
          <a href="index.html"><img class="infobar__logo" src="assets/img/logo-3.png"
             alt="Tranquility Sleep Specialists, PLC" width="400" height="112"></a>
        </div>
        <div class="infobar__cell">
          <div class="icontext">
            <span class="icontext__icon">{pin}</span>
            <div class="icontext__body">
              <p class="icontext__title">North</p>
              <address><p>7557 Dannaher Way Suite 240<br>Powell, TN 37849</p></address>
            </div>
          </div>
          <div class="icontext">
            <span class="icontext__icon">{phone}</span>
            <div class="icontext__body"><p><a href="tel:+18658597800">{north}</a></p></div>
          </div>
        </div>
        <div class="infobar__cell">
          <div class="icontext">
            <span class="icontext__icon">{pin}</span>
            <div class="icontext__body">
              <p class="icontext__title">West</p>
              <address><p>10800 Parkside Drive, Suite 202<br>Knoxville, TN 37934</p></address>
            </div>
          </div>
          <div class="icontext">
            <span class="icontext__icon">{phone}</span>
            <div class="icontext__body"><p><a href="tel:+18652187463">{west}</a></p></div>
          </div>
        </div>
        <div class="infobar__cell">
          <div class="icontext">
            <span class="icontext__icon">{pin}</span>
            <div class="icontext__body">
              <p class="icontext__title">Telehealth</p>
              <address><p>3232 Tazewell Pike<br>Knoxville, TN 37918</p></address>
            </div>
          </div>
          <div class="icontext">
            <span class="icontext__icon">{phone}</span>
            <div class="icontext__body"><p><a href="tel:+18658625460">{tele}</a></p></div>
          </div>
        </div>
        <div class="infobar__cell">
          <img class="infobar__badge" src="assets/img/achc-accredited.jpg"
               alt="ACHC Accredited" width="300" height="253">
        </div>
      </div>
    </div>

    <div class="mobilebar">
      <div class="mobilebar__inner">
        <a href="index.html"><img src="assets/img/logo-3.png"
           alt="Tranquility Sleep Specialists, PLC" width="400" height="112"></a>
        <a class="btn" href="contacts.html">Book an Appointment</a>
      </div>
    </div>
  </aside>
""".format(
    facebook=ICON_FACEBOOK,
    pin=ICON_PIN,
    phone=ICON_PHONE,
    north=PHONE_NORTH,
    west=PHONE_WEST,
    tele=PHONE_TELEHEALTH,
)

REFERRALS = """  <section class="referrals" id="physician-referrals">
    <div class="container">
      <h2>Physician Referrals</h2>
      <p>Tranquility Sleep Specialists can provide your patients with expert care for all
         their sleep problems. Dr. Dewey McWhirter is board certified in Sleep Medicine.
         He sees patients as young as three years.</p>
      <a class="btn btn--orange" href="{pdf}" target="_blank" rel="noopener">Download Our Referral
         Form{pdf_hint}{newtab}</a>
    </div>
  </section>
""".format(pdf=REFERRAL_PDF, pdf_hint=PDF_HINT, newtab=NEW_TAB)

LOCATIONS = """  <section class="locations" id="our-locations">
    <div class="container">
      <div class="banner">
        <div class="banner__copy">
          <h2>Schedule a consultation</h2>
          <p>or Call a Location:<br>
             <strong>North</strong>: <a href="tel:+18658597800">{north}</a><br>
             <strong>West</strong>: <a href="tel:+18652187463">{west}</a></p>
        </div>
        <div class="banner__cta">
          <a class="btn" href="contacts.html">Book an appointment</a>
        </div>
      </div>

      <div class="locations__cols">
        <div>
          <h2>Our Contacts</h2>
          <div class="icontext">
            <span class="icontext__icon">{pin}</span>
            <div class="icontext__body">
              <p class="icontext__title">North</p>
              <address><p>7557 Dannaher Way Suite 240<br>Powell, TN 37849</p></address>
            </div>
          </div>
          <div class="icontext">
            <span class="icontext__icon">{phone}</span>
            <div class="icontext__body">
              <p><a href="tel:+18658597800">{north}</a></p>
            </div>
          </div>
          <div class="icontext">
            <span class="icontext__icon">{pin}</span>
            <div class="icontext__body">
              <p class="icontext__title">West</p>
              <address><p>10800 Parkside Drive, Suite 202<br>Knoxville, TN 37934</p></address>
            </div>
          </div>
          <div class="icontext">
            <span class="icontext__icon">{phone}</span>
            <div class="icontext__body">
              <p><a href="tel:+18652187463">{west}</a></p>
            </div>
          </div>
        </div>

        <div class="hours">
          <h2>Open Hours</h2>
          <dl>
            <dt>Monday</dt>
            <dd>8:30AM - 4:30PM</dd>
            <dt>Tuesday</dt>
            <dd>8:30AM - 4:30PM</dd>
            <dt>Wednesday</dt>
            <dd>8:30AM - 4:30PM</dd>
            <dt>Thursday</dt>
            <dd>8:30AM - 4:30PM</dd>
            <dt>Friday</dt>
            <dd>8:30AM - 4:30PM</dd>
            <dt>Saturday</dt>
            <dd>Closed</dd>
            <dt>Sunday</dt>
            <dd>Closed</dd>
          </dl>
        </div>

        <div>
          <img class="locations__logo" src="assets/img/logo-3.png"
               alt="Tranquility Sleep Specialists, PLC" width="400" height="112">
          <div class="icontext">
            <span class="icontext__icon">{doc}</span>
            <div class="icontext__body">
              <p><a href="{rights}" target="_blank" rel="noopener">Patient Rights &amp;
                 Responsibilities, HIPAA{pdf_hint}{newtab}</a></p>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
""".format(
    north=PHONE_NORTH,
    west=PHONE_WEST,
    pin=ICON_PIN,
    phone=ICON_PHONE,
    doc=ICON_DOC,
    rights=PATIENT_RIGHTS_PDF,
    pdf_hint=PDF_HINT,
    newtab=NEW_TAB,
)

FOOTER = """  <footer class="sitefooter">
    <div class="container">
      Copyright &copy; 2025 Tranquility Sleep Specialist. All Rights Reserved. View our
      <a href="{hipaa}" target="_blank" rel="noopener">Privacy Policy{pdf_hint}{newtab}</a>.
    </div>
  </footer>

  <button class="to-top" type="button" aria-label="Back to top">{arrow}</button>
""".format(hipaa=HIPAA_PDF, arrow=ICON_ARROW_UP, pdf_hint=PDF_HINT, newtab=NEW_TAB)

# --------------------------------------------------------------------------- #
# bio modals
# --------------------------------------------------------------------------- #

BIO_DEWEY = """      <p>Sleep Medicine has been Dr. McWhirter's passion for decades. He became interested in
         sleep medicine while dealing with his own sleep problems in high school and college.
         He earned degrees in English, Biochemistry, and Chemistry from Bowdoin College and the
         College of Charleston. He focused on sleep medicine in medical school at the Medical
         University of South Carolina and during his residency in Neurology at Emory University.
         During a Sleep Medicine fellowship at the Cleveland Clinic, he trained under some of the
         world's leading experts in the field of sleep medicine. Dr. McWhirter is board certified
         in Sleep Medicine. He has been treating patients with sleep disorders in east Tennessee
         since 2007. He is interested in all areas of sleep medicine but he has a special interest
         in narcolepsy and delayed sleep phase syndrome.
         <strong>Dr. Dewey McWhirter is board certified in neurology &amp; sleep medicine by the
         American Board of Psychology and Neurology.</strong></p>"""

BIO_KAITLYN = """      <p>Kaitlyn is a family nurse practitioner who earned her BSN from the University of TN,
         Knoxville, and her MSN from East TN State University.</p>
      <p>With a background in high-risk maternal-newborn nursing, Kaitlyn brings empathy,
         attention to detail, and a passion for improving her patients' well-being to her work
         in sleep medicine. She enjoys partnering with patients to find personalized solutions
         that promote healthy sleep and overall wellness.</p>
      <p>Outside of work, Kaitlyn loves spending time outdoors with her husband, crafting and
         taking on new adventures-her favorite so far has been skydiving!</p>"""

BIO_BECCA = """      <p>Becca is a Family Nurse Practitioner who obtained both her BSN and MSN degrees from
         Lincoln Memorial University. She is a lifelong resident of Knoxville, Tennessee and is
         passionate about helping patients in her community.</p>
      <p>Becca's experience as a psychiatric nurse has given her a compassionate perspective and
         a unique understanding of the complex challenges patients face. Becca is an advocate for
         consistent restorative sleep, seeing firsthand how sleep can affect a person's mental,
         physical, and emotional health and well-being.</p>
      <p>In her free time, Becca enjoys reading, spending time with her family and friends and
         playing with her many pets!</p>"""


def modal(modal_id, photo, name, body):
    """Native <dialog>: showModal() supplies the dialog role, the modal
    semantics and the focus trap, so no role/aria-modal here. The photo is
    decorative -- the title beside it names the person."""
    return """  <dialog class="modal" id="{mid}" aria-labelledby="{mid}-title">
    <div class="modal__dialog">
      <button class="modal__close" type="button" aria-label="Close">&times;</button>
      <div class="modal__photo">
        <img src="assets/img/{photo}" alt="">
      </div>
      <div class="modal__body">
        <h2 class="modal__title" id="{mid}-title">{name}</h2>
{body}
      </div>
    </div>
  </dialog>
""".format(mid=modal_id, photo=photo, name=name, body=body)


MODALS = (
    modal("bio-mcwhirter", "mcwhirter-final.jpg", "Dewey McWhirter, MD", BIO_DEWEY)
    + modal("bio-alex", "kaitlin-alex-better.jpg", "Kaitlyn Alex, FNP-C", BIO_KAITLYN)
    + modal("bio-crum", "becca.png", "Becca Crum, FNP-C", BIO_BECCA)
)

# --------------------------------------------------------------------------- #
# page shell
# --------------------------------------------------------------------------- #

SHELL = """<!DOCTYPE html>
<html lang="en-US">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{title}</title>
  <meta name="description" content="{description}">
  <link rel="canonical" href="{canonical}">
  <meta property="og:locale" content="en_US">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Tranquility Sleep Specialists, PLC">
  <meta property="og:title" content="{title}">
  <meta property="og:description" content="{description}">
  <meta property="og:url" content="{canonical}">
  <meta property="og:image" content="assets/img/Screen-Shot-2020-10-13-at-2.34.46-PM.png">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="{title}">
  <meta name="twitter:description" content="{description}">
  <meta name="twitter:image" content="assets/img/Screen-Shot-2020-10-13-at-2.34.46-PM.png">
  <link rel="icon" href="assets/img/favicon.png" sizes="32x32">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Nunito:ital,wght@0,300..900;1,300..900&amp;family=Ubuntu:ital,wght@0,300;0,400;0,500;0,700;1,400&amp;family=Mulish:ital,wght@0,300..900;1,300..900&amp;family=Open+Sans:ital,wght@0,300..800;1,300..800&amp;display=swap">
  <link rel="stylesheet" href="assets/css/style.css">
  <script type="application/ld+json">{schema}</script>
</head>
<body>
  <a class="skip-link" href="#main">Skip to content</a>
{chrome}
  <header class="masthead">
    <div class="masthead__inner">
      <button class="nav-toggle" type="button" aria-controls="site-nav" aria-expanded="false">
        <span class="nav-toggle__bars" aria-hidden="true"></span> Select Page
      </button>
      <nav class="nav" id="site-nav" aria-label="Primary">
        <ul class="nav__list">
        {nav}
        </ul>
      </nav>
    </div>
  </header>

  <main id="main">
{body}
  </main>

{footer}
{modals}
  <script src="assets/js/main.js"></script>
</body>
</html>
"""


SCHEMA = json.dumps(
]

for slug, cfg in DISORDER_PAGES.items():
    PAGES.append(
        {
            "file": slug + ".html",
            "title": cfg["title"],
            "description": cfg["description"],
            "body": disorder_body(cfg),
        }
    )


def build():
    for page in PAGES:
        body = page["body"] + "\n" + REFERRALS + "\n" + LOCATIONS
        canonical = SITE_URL + ("" if page["file"] == "index.html" else page["file"])
        html = SHELL.format(
            title=page["title"],
            description=page["description"],
            canonical=canonical,
            schema=SCHEMA,
            chrome=UTILITY_BAR,
            nav=nav_html(page["file"]),
            body=body,
            footer=FOOTER,
            modals=("\n" + MODALS) if page.get("modals") else "",
        )
        path = os.path.join(PUBLIC, page["file"])
        with open(path, "w", encoding="utf-8") as handle:
            handle.write(html)
        print("wrote", page["file"])


if __name__ == "__main__":
    build()
