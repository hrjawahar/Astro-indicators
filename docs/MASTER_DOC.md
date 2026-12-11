# AstroIndicators — Master Build Document

*A plain-language guide to what AstroIndicators is, how it works, how every decision
was made, and how to run it. Written for the builder, not for engineers. Keep this
as the single source of truth; when something changes, change it here too.*

Last updated: 11 December 2026 · Repo: `hrjawahar/astro-indicators` · Live site: `astroindicators.com`

---

## 0. How to read this document

You do not need to be technical to use this document. Each section starts with
*what it is* in plain words, then *why we did it that way*, and only then any detail.
Where a number or rule matters (a price, a condition), it is stated exactly as the
live site enforces it. A **Glossary** at the end explains every astrology and
technical term in everyday language — if a word is unfamiliar, look there first.

Three words you will see constantly:

- **Engine** — the part of the site that does the actual astrology maths (planets,
  houses, charts, dasha periods). It is the "rock-solid" core. We agreed never to
  change it; everything we built sits *on top* of it.
- **Report** — the written reading a customer buys (a Domain report or a Transit report).
- **Period** — the live astrological window a report is tied to (see Section 6).

---

## 1. What AstroIndicators is

AstroIndicators turns a person's Vedic birth chart into **plain-English readings**
about specific areas of their life. A visitor enters their birth details, instantly
sees their free birth charts, and can then buy a deep, focused reading on the one
area they care about — marriage, career, health, money, and so on — or a reading on
a current planetary transit.

**What makes it different** (and this is the heart of the brand):

- **Focused, not a 150-page dump.** One deep ~14-page reading on the area that
  matters now, instead of an overwhelming bundle where the real answer is buried.
- **Plain English first.** Every insight is written in everyday words. The chart
  detail sits in small "why this reading" boxes and a technical appendix, there
  only for the curious.
- **Honest, zero-selling.** We never push doshas, never sell gemstones or pujas,
  never upsell, and never use fear to sell. This is a promise stated on the site.
- **Precision by convergence.** Each reading cross-checks several independent charts
  (see Section 4); where they agree, the reading is far more reliable than any
  single chart.

---

## 2. The non-negotiable rules (the project's conscience)

These rules override everything. Any future change must respect all of them.

1. **The engine is sacred.** "We have built a rock-solid engine. Any further
   refinement should not have an impact on the structural foundations of the engine."
   Every feature in this document was built *around* the engine, reading values it
   already produces — never by changing how it calculates.

2. **Language of probability, never certainty.** Readings always say "you may find…",
   "this stretch tends to…", "a strong probability" — never "this will happen".
   Astrology here informs; it does not predict fate.

3. **Child safety is absolute.** No romantic or sexual content involving minors, ever.

4. **Marriage is handled gently.** Difficult themes (an affair, a separation) are
   framed with care and constructiveness, never bluntly or alarmingly.

5. **No fear-selling, no diagnosis.** We never predict death, disease, divorce,
   financial ruin or disaster. Health themes get gentle, everyday self-care wording,
   never a medical claim.

6. **Plain English before jargon.** Sanskrit and chart codes live in the "why this
   reading" boxes and the appendix, not in the main prose.

7. **A word on wording for translation.** Because many readers machine-translate the
   reports, the writing avoids figurative words that translate badly, and never uses
   the bare word "period" in prose (it mistranslates) — it uses "phase", "stretch",
   "span", or "window" instead.

---

## 3. The customer journey (how the site is used)

1. **Enter birth details** — name, gender, marital status, date, time, and place of
   birth. (Place uses a city lookup; see Section 9 on the geocoder.)
2. **See the free chart** — the D1 (birth chart) and D9 (Navamsha) are shown
   instantly, with a plain-language explainer card.
3. **Pick a reading** — choose a Domain report (a life area) or a Transit report
   (a current planetary movement), or build a bundle.
4. **Pay once** — UPI, cards, GPay, PhonePe via Razorpay. No account, no subscription.
5. **Read on screen** — the report is generated and shown as a flip-book, in the
   chosen language.
6. **Download the PDF** — to keep forever.
7. **Optional: request a consultation** — a one-to-one audio call; the fee is quoted
   by email, with no upfront payment.

---

## 4. The reports (what a customer can buy)

### 4.1 Domain reports — ten life areas

Each is a deep reading of one area of life. The ten areas:

| Area | What it covers | Confirming chart |
|---|---|---|
| Self & Character | Soul, character, life-direction | D1 + D9 |
| Career | Career path, timing, direction | D10 |
| Siblings & Courage | Siblings, courage, initiative | D3 |
| Mother & Home | Mother, home, inner security | D4 |
| Children & Progeny | Children, creativity, progeny | D7 |
| Health, Vitality & Well-Being | Health, vitality, resilience | D1 (6th & 8th) + D9 |
| Marriage | Marriage, partnership, timing | D9 |
| Wealth, Assets & Financial Flow | Wealth, assets, money flow | D2 (Hora), D4, D9 |
| Father, Fortune & Life Purpose | Fortune, father, purpose | 9th house + D12 + D9 |
| Foreign Settlement & Global Life | Living/working abroad | 4-9-12 + D4, D9, D10, D12 |

**The convergence method (the unique bit):** each reading brings together the D1
birth chart, the D9 Navamsha, and the sub-divisional chart built for that specific
area (D10 for career, D7 for children, etc.). Where these independent charts agree,
the reading gives a precision no single chart can offer.

### 4.2 Transit reports — three slow planets

A transit report reads where a slow-moving planet currently sits relative to the
person's chart, and what that means for the stretch ahead. Three reports:

| Report | Planet(s) | How long each passage lasts |
|---|---|---|
| Saturn Transit | Saturn | ~2.5 years per sign |
| Jupiter Transit | Jupiter | ~1 year per sign |
| Rahu–Ketu Transit | Rahu + Ketu (the nodal axis, always opposite) | ~18 months per sign |

Each transit report follows a customer-centric template of eight sections: The Brief
· At a glance (with the validity window) · What this transit means for you now ·
Where you'll feel it most · The sensitive stretches · Alongside your current
life-phase (Dasha) · What helps · Your top questions. Three value-adds live inside:

- The **running Mahādashā** is named in the Brief and in its own section, so the
  reading is personal, not a generic horoscope.
- **Saturn** connects to **Sade Sati / Kantaka / Ashtama** when one is active.
- **Rahu–Ketu** is read on **both** the Moon axis and the Lagna (ascendant) axis.

---

## 5. Pricing — exactly how it is fixed

Prices are set in two places that must always agree: `config.js` (what the customer
sees) and `functions/api/order.js` (the server, which is the real authority — it
re-calculates every price before charging, so the amount can never be tampered with
in the browser).

### 5.1 Domain reports

- **₹1,199** per report.
- **Bundle tiers** (pick any reports to combine):

  | Reports chosen | Price | Effective saving |
  |---|---|---|
  | 1 | ₹1,199 | — |
  | 2 | ₹2,398 | none (just two singles) |
  | 3 | ₹2,999 | ~₹598 |
  | 4 | ₹3,699 | ~₹1,097 |
  | 5+ | packs of 4 at ₹3,699 + the remainder at the tier above | — |

- **Ready-made 4-packs** (all ₹3,699): *Settlement & Family* (marriage, children,
  mother, wealth) · *Global & Career* (career, wealth, foreign, fortune) ·
  *Self & Wellbeing* (self, health, siblings, fortune).

### 5.2 Transit reports

- **₹499** per report.
- **Two for ₹699** (save ₹299), **all three for ₹999** (save ₹498). A clean ladder
  — ₹499 → ₹699 → ₹999 — so every step adds real value.

### 5.3 How these numbers were decided

- Domain reports were **locked at ₹1,199** as the single-report anchor; the 3- and
  4-report tiers (₹2,999 / ₹3,699) were set to reward combining without discounting
  so deeply that a single report looks overpriced.
- Transit reports were set **lower (₹499)** than domains on purpose: a transit reading
  is more perishable and narrower than a full life-domain reading, so it sits at a
  lighter, more impulse-friendly price. The ₹999 all-three bundle was chosen so the
  third report is essentially free — an easy "take everything" nudge. *(The earlier
  single all-planet transit report at ₹299 is now superseded by these three.)*
- Consultations carry **no upfront price** on the site; the fee is quoted personally
  by email after a request. This keeps the consultation flexible and human.

### 5.4 Discounts

Discount codes (`AI-SAVE-XXXX-XXXX`) apply to reports at checkout. Codes are stored
hashed, are rate-limited against guessing, and are created only with an admin key.

---

## 6. The repayment model — pay once, pay again only when the reading genuinely changes

This is the feature you asked to have written down carefully. It is what makes the
pricing fair and is a selling point in its own right.

### 6.1 The idea in one sentence

**A reading is tied to the live astrological window it was written for. You read it
freely for that whole window. When the window turns over — and the astrology
genuinely changes — the fresh reading for the new window is a new one-time payment.**
You only ever pay again when you actually want the latest reading.

### 6.2 Domain reports are tied to the **Mahādashā**

- A domain reading is written for your **current Mahādashā** (your running main
  life-phase, which lasts several years).
- It stays open to **re-read for free** for the whole of that Mahādashā.
- When your Mahādashā turns over to the next planet, the reading materially changes,
  so a **fresh reading is a new ₹1,199 one-time payment**.
- **No early refresh for domains** — a Mahādashā change is a slow, major event; there
  is no "60-day-ahead" behaviour here. (This distinction matters; see 6.4.)

### 6.3 Transit reports are tied to each planet's **current transit passage**

- A transit reading is written for a planet's **current sign-transit**.
- When that planet moves to its next sign, the reading changes, so the fresh reading
  is a **new ₹499 one-time payment**.
- **The 60-day-ahead rule:** a transit report *refreshes about 60 days before* the
  planet actually changes sign. This does two things at once — it lets the customer
  read what's coming a couple of months early, and it moves the repayment point 60
  days ahead so they're never caught by surprise.

### 6.4 Why the two are deliberately different

Domains follow the Mahādashā (years-long, no lead). Transits follow sign-changes
(months-long, with a 60-day lead). We keep them separate so the 60-day transit rule
never gets wrongly applied to domain reports. The landing FAQ explains each in its
own paragraph for exactly this reason.

### 6.5 How it is enforced (and why it can't be cheated)

- The server works out *which window a report belongs to* from the **very birth-chart
  facts the report is generated from** — not from anything the browser sends. So
  faking an older window would only ever produce an *older* report, never the fresh
  one a person actually wants. There is no incentive and no way to cheat it.
- A payment **arms a credit**. The first time the report is generated, the server
  **stamps that credit with the window it was built for**. While that window is
  current, re-reads are free. When the window rolls over, the stamp no longer
  matches, so the system asks for a fresh payment.
- An **old payment cannot be replayed** to unlock a new window — the used payment is
  bound to its record.
- Domain reports are **cached** (saved after first generation). The cache is
  **window-aware**: a saved report is re-served only while its Mahādashā is still
  current; once it rolls over, the site regenerates (and asks for payment for the
  new phase). Transit reports are never cached — they're always generated fresh.

### 6.6 The one database change this required

The payment table (`paid_reports` in the `astro_paid` database) gained one new
column, `period`, to remember which window each payment covers. This was applied
once in the Cloudflare D1 console:
```sql
ALTER TABLE paid_reports ADD COLUMN period TEXT;
```
*(Status: done — executed successfully.)* Until it was run, the code safely fell back
to the older "pay once, forever" behaviour, so the site never broke during rollout.

### 6.7 What the customer sees

- Transit reports print their **validity window** ("Jupiter in Gemini, Apr 2024 –
  Apr 2025") and, within 60 days of a change, lead with the incoming transit.
- Every report's Q&A carries a **transparency question** explaining this model.
- The landing page "Common Questions" explains it up front, before anyone buys.

---

## 7. Security (the guardrail pass)

The single most important protection: **paid reports cannot be generated without a
verified payment.** Before this was added, a technically-minded visitor could have
called the report-generating address directly and obtained unlimited paid reports
for free — exposing the hard-won "writer prompt" and burning the AI bill. That hole
is closed by a shared server-side gate (`functions/api/_paidgate.js`).

Other protections in place:

- **Security headers** on every page (`_headers`): a Content-Security-Policy that
  only allows the site's own code plus Razorpay and Google Fonts, blocking injected
  scripts, click-jacking, and data leaks; plus standard hardening (no-sniff,
  referrer policy, HSTS). *(Note: this CSP is also what required the geocoder proxy
  in Section 9 — the browser can no longer call outside services directly.)*
- **No secrets in the browser.** Only the publishable Razorpay key (which is safe to
  expose) is in client code. All real keys live in Cloudflare's environment settings.
- **Owner-only content is enforced on the server**, not just hidden with styling.
- **Free-unlock paths are safe:** test codes are rate-limited and hashed; discount
  and test-code admin tools require an admin key; the money path verifies Razorpay's
  signature server-side.

**One documented limitation (deliberately accepted):** a report is identified by a
fingerprint of the exact birth details (date, time, place). This means someone who
knows another person's *exact* birth details could, in theory, open a reading that
person paid for. The risk is narrow (needs precise birth time; exposes only the
reading, never payment data) and fixing it would break every existing paid record,
so it was left as-is and noted here. A future option is a random per-chart token.

**Recommended (your action, in the Cloudflare dashboard, no code):** turn on
**Rate Limiting Rules** for the `/api/*` addresses — especially the contact,
consultation and analysis endpoints — to stop spam and abuse of the free endpoints.

---

## 8. Languages (how the site speaks six languages)

The site is fully available in **English, Tamil, Telugu, Hindi, Kannada, and
Malayalam.** When a visitor switches language, the whole interface — hero, 5-step
guide, birth-details form, domain storefront, transit cards, consultation form,
footer, and the "Common Questions" — switches with it.

- **Interface text** lives in `i18n.js` as a dictionary per language. Every on-page
  label is keyed, and the storefront (which is drawn by code) re-draws itself in the
  chosen language on switch.
- **The report content itself** is translated on the fly by the writer as it is
  generated, in the chosen language.
- **Known boundary:** the small *chart-term glossary inside a generated report* (the
  table of planet/house terms) currently exists only in English and Tamil. Nothing
  else is limited. Extending that glossary to the other four languages is a clean,
  self-contained future task.

The goal of this whole language effort is explicit: **maximise reach and sales to
non-English-speaking customers.**

---

## 9. The city lookup (geocoder) — and a lesson worth remembering

The "Place of birth" field looks up cities through OpenStreetMap. When the security
headers (Section 7) were added, they blocked the browser from calling OpenStreetMap
directly, which broke the field ("Could not reach location service"). The fix was a
small **same-origin proxy** (`functions/api/geocode.js`): the browser asks our own
site, and our site asks OpenStreetMap on the server side (with proper identification
and a day of caching). This keeps the security headers strict *and* keeps the field
working — and it no longer leaks visitors' birth-place searches straight to a third
party. **Lesson:** a strict security policy can quietly break outside integrations;
route them through the site's own server.

---

## 10. The design system (the look and feel)

- **Mood:** a dark, luminous night-sky backdrop with gold accents — classical but modern.
- **Display font:** Cinzel, a serif used for headings. *Important quirk:* Cinzel is
  **capitals-only** — it has no lowercase letters. Headings are designed with this in
  mind. (In some preview/test tools it falls back to a plain serif that shows
  lowercase; the real site shows the caps.)
- **Hero:** a two-column layout — the pitch and the 5-step guide on the left, the
  birth-details form on the right — so a visitor can start immediately.
- **Trust cues:** a free/no-signup badge, payment-method row, and a "Common Questions"
  rail that justifies the value before anyone pays.
- **Footer tagline** (kept consistent everywhere): *"Built with classical precision
  for a modern purpose."* and *"Proudly built in India"* (with a small India flag).
- **Novice help:** hovering the charts before entering birth details shows an instant
  tooltip guiding the person to fill their details first.

---

## 11. Full feature log (everything built, in one place)

*A complete inventory so nothing is forgotten. Grouped by area.*

**Landing & storefront**
- Two-column hero with the pitch, a 5-step "how it works" guide, and the compact
  birth-details form (now including gender and marital status).
- Trust badges (free · no signup · six languages) and a payment-methods row.
- "Common Questions" value Q&A on the landing (six questions, all six languages),
  including the one-time-payment / repay-when-the-period-changes explanation and a
  one-tap "see a sample report" opener.
- Footer tagline and "Built in India" mark.

**Reports**
- Ten Domain reports with the D1 + D9 + sub-divisional-chart convergence method.
- Three focused Transit reports (Saturn, Jupiter, Rahu–Ketu) on a customer-centric
  eight-section template, with the Mahādashā bridge, Saturn↔Sade Sati link, and the
  Rahu–Ketu dual (Moon + Lagna) reading. (A legacy all-planet transit report remains
  available but is superseded.)
- Validity window and 60-day incoming-transit preview inside transit reports.
- A transparency Q&A card inside both domain and transit reports.

**Sample gallery**
- A blurred per-domain sample gallery built from real pre-generated reports, with
  personal details redacted, so visitors can preview before buying.

**Money path**
- Razorpay checkout (live), with the server as the single pricing authority.
- Single purchases, domain bundles (tiers + ready-made 4-packs), and the transit
  all-three bundle.
- Mock checkout for previews so the flow can be tested without real payment.

**The repayment model (Section 6)**
- Mahādashā-tied domain reports and transit-passage-tied transit reports.
- Server-side period enforcement, claim-on-generation, no-replay, window-aware cache.
- The one-time D1 `period` column migration.

**Consultation**
- A rebuilt request form (birth details, specific questions, preferred call date/time,
  whether a domain report was generated) that emails the owner; fee quoted by reply.

**Security**
- The payment gate, security headers/CSP, server-enforced owner content, rate-limited
  and hashed test codes, and the geocoder proxy.

**Languages**
- Full six-language interface across every surface, with the storefront re-drawing on
  language switch.

**Quality & safety nets**
- An engine audit suite and new tests for the payment gate, transit reports, and the
  window-aware cache (see Section 13).

---

## 12. Operations & runbook (how to run and change the site)

**Where it lives and how it deploys**
- Code is on GitHub: `hrjawahar/astro-indicators`.
- Hosting is **Cloudflare Pages**, which rebuilds automatically on every push.
- **Production** (`astroindicators.com`) deploys from the **`main`** branch.
- **Preview** deploys from the **`feat/report-refactor`** branch — every push there
  creates a fresh `*.astro-indicators.pages.dev` preview link. *(All current work has
  been on the preview branch; promoting to production means merging it into `main`.)*

**The database**
- Cloudflare **D1** database named **`astro_paid`**, table `paid_reports`
  (one row per chart + item), managed from the Cloudflare D1 console.

**Settings that must be present** (Cloudflare → your Pages project → Settings →
Environment variables). Plain-language purpose of each:

| Setting | What it's for |
|---|---|
| `ANTHROPIC_API_KEY` | The AI that writes the reports |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | Taking payments |
| `OWNER_EMAIL` / `RESEND_API_KEY` | Sending contact & consultation emails |
| `OWNER_REPORT_KEY` | Your "owner mode" master key (generate reports free) |
| `DISCOUNT_ADMIN_KEY` / `DISCOUNT_PEPPER` | Creating & securing discount codes |
| `TESTCODE_ADMIN_KEY` / `TESTCODE_PEPPER` | Creating & securing test-unlock codes |
| `DB` | The link to the `astro_paid` database (a binding, not a secret) |
| `WHATSAPP_*` | Optional WhatsApp delivery settings (if used) |

**Owner mode** — to view any report free for checking, set your owner key in the
browser (the site stores `ai_owner_key`) or send it as the `X-Owner-Key` header. The
server honours it and bypasses the paywall. This is how you QA paid reports without
paying, and it works right now even before test keys arrive.

**Still outstanding (small):**
- **Razorpay test keys** — to run a full sandbox purchase. (Owner mode covers testing
  meanwhile.)
- **Cloudflare rate-limiting** on `/api/*` — recommended, dashboard-only (Section 7).

---

## 13. Pre-launch QA checklist

- [ ] On the preview, switch through all six languages; confirm hero, form,
      storefront, transit cards, consultation and "Common Questions" all translate.
- [ ] Generate a free chart; confirm D1 and D9 show and the place lookup autocompletes.
- [ ] As owner, open one Domain report and one Transit report; confirm they read
      well, show the validity window (transit), and include the transparency Q&A.
- [ ] Buy a single report with real/test keys; confirm it unlocks and the PDF downloads.
- [ ] Buy a 3-report domain bundle (₹2,999) and the 3-transit bundle (₹999); confirm
      pricing and unlock.
- [ ] Submit the consultation form; confirm the email arrives at `OWNER_EMAIL`.
- [ ] Confirm the D1 `period` column exists (it does) so the repayment model is live.
- [ ] Confirm all environment settings in Section 12 are present.
- [ ] Turn on Cloudflare rate-limiting for `/api/*`.
- [ ] When ready, merge `feat/report-refactor` into `main` to go live.

---

## 14. Known limitations & future enhancements

- **Birth-detail fingerprint** (Section 7): a future random per-chart token would
  close the narrow "someone with your exact birth details" gap.
- **In-report chart glossary** (Section 8): extend from English + Tamil to the other
  four languages.
- **Exact incoming-transit end-dates:** during the 60-day preview a transit's *start*
  is exact but its *end* is given as an approximate span; computing the exact next
  sign-change would touch the engine, so it was left.
- **Mars transit:** deliberately excluded from the paid transit set (too fast/short).

---

## 15. Glossary (plain-language)

- **Vedic astrology / Jyotish** — the Indian system of astrology this site uses.
- **Birth chart (D1 / Rashi)** — the map of the sky at the exact moment of birth; the
  outer, visible self. *(Like seeing a house from the street.)*
- **Navamsha (D9)** — a finer chart showing inner strength and durability, especially
  for relationships and character. *(Like walking inside that house.)*
- **Sub-divisional / Varga charts (D2, D3, D4, D7, D10, D12…)** — specialised charts,
  each focused on one area of life (D10 career, D7 children, and so on).
- **House** — one of twelve life-areas in a chart.
- **Dasha / Mahādashā** — planetary life-periods. The Mahādashā is the current *main*
  period, lasting several years; it sets the big backdrop of a phase of life.
- **Antardasha** — a shorter sub-period within a Mahādashā.
- **Transit (Gochara)** — where a planet is *moving* right now, relative to the birth
  chart (as opposed to where it was *at birth*).
- **Sade Sati / Kantaka / Ashtama** — specific, well-known Saturn-transit phases.
- **Rahu / Ketu (the nodes)** — two always-opposite points; Rahu pulls and amplifies,
  Ketu detaches and releases.
- **Ashtakavarga (bindus)** — a 0–8 strength score for how well a sign supports a
  planet.
- **Lagna** — the ascendant; the sign rising at birth, the starting point of the chart.
- **CSP (Content-Security-Policy)** — a browser rule-set that blocks unapproved code
  from running on the site; a core security protection.
- **D1 (Cloudflare)** — the small database that stores who has paid for what. *(Not to
  be confused with the D1 birth chart above — same name, different thing.)*
- **Proxy** — the site's own server making an outside request on the browser's behalf.
- **Owner mode** — a master-key mode that lets you view paid reports free for checking.

---

*End of master document. When the site changes, update the relevant section here so
this stays the single source of truth.*
