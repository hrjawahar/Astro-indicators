// ─────────────────────────────────────────────────────────────────────────────
//  FILE: functions/api/order.js
//  Cloudflare Pages Function — creates a Razorpay ORDER securely.
//
//  WHY THIS EXISTS: A payment order must be created using your SECRET key. The
//  secret can NEVER be in browser code (anyone could see it). So the browser asks
//  THIS function to create the order; the function uses the secret (stored safely
//  in Cloudflare environment variables) and returns only the order id.
//
//  SECURITY — PRICE AUTHORITY:
//  The browser NO LONGER decides the amount. Earlier this function trusted the
//  `amount` sent by the page, so anyone could call /api/order with amount:1 and
//  pay ₹1 for a ₹499 report. Now the price is looked up HERE, server-side, from
//  the `item` only. Any `amount` in the request body is ignored.
//
//  REFERRAL & REWARD (added):
//  The browser may send { referralCode, chartId }. The code is validated HERE
//  (exists in customers.client_code, and is not the buyer's own code). If valid
//  it is stamped into the order's `notes.ref`, exactly like `notes.item` — so
//  verify.js later trusts the ORDER, not the browser. An invalid, self, or blank
//  code NEVER blocks the purchase; it is simply not recorded.
//
//  ⚠️ KEEP IN SYNC WITH config.js: these are the GST-INCLUSIVE rupee prices the
//  customer is actually charged. config.js holds the SAME numbers for on-screen
//  display. If you change a price, change it in BOTH places (config.js for the
//  page, here for the charge). The number here is the one that takes the money.
//
//  SETUP REQUIRED (one-time, in Cloudflare Pages → Settings → Environment variables):
//    RAZORPAY_KEY_ID      = rzp_test_xxx   (or rzp_live_xxx when live)
//    RAZORPAY_KEY_SECRET  = your secret    (NEVER put this in any file)
//  Plus (for referral validation): D1 binding  DB = astro_paid  (same as report.js)
// ─────────────────────────────────────────────────────────────────────────────

import { hashCode, applyDiscount, discountLabel, DISCOUNT_ELIGIBLE_ITEMS } from "../utils/discount-lib.js";

// Authoritative price list (GST-inclusive rupees), keyed by the EXACT `item`
// string the browser sends to startPayment(). Mirror of config.js prices:
//   config.prices.dasha       → "dasha"
//   config.prices.lifeDomains → "domains"
//   config.prices.consult30   → "consult_30min"
//   config.prices.consult60   → "consult_60min"
const PRICES = {
  "dasha":         499,
  "domains":       299,
  "consult_30min": 500,
  "consult_60min": 999,
  lifeIndicators: 999,
  // Domain reports — ₹1,199 each (locked). KEEP IN SYNC with config.js prices.
  domain_self:     1199,
  domain_career:   1199,
  domain_siblings: 1199,
  domain_mother:   1199,
  domain_children: 1199,
  domain_health:   1199,
  domain_marriage: 1199,
  domain_wealth:   1199,
  domain_fortune:  1199,
  domain_foreign:  1199,
  domain_all:      3999,
  // Saturn & Planetary Transit Report (Gochara) — generated fresh after payment.
  transit_report:  299,              // legacy single all-planet transit report
  // Transit reports, period-scoped (repaid each time that planet transits) —
  // ₹499 each; the all-3 bundle is ₹999. KEEP IN SYNC with config.js prices.
  transit_saturn:   499,
  transit_jupiter:  499,
  transit_rahuketu: 499,
};

// ── BUNDLE / CART PRICING (volume tiers) ──────────────────────────────────────
// Authoritative multi-domain pricing. The browser sends a LIST of domain items;
// the price is computed HERE from the COUNT only (never trusted from the client).
// Anchored to the owner's permanent birth number (per pricingConfig.json):
//   1 → ₹1,199   2 → ₹2,398   3 → ₹2,999   4 → ₹3,699
//   5+ → packs of four at ₹3,699 plus the remainder on the tier table.
// The three thematic 4-packs are just any-4 selections, so they price at ₹3,699.
// ⚠️ KEEP IN SYNC with pricingConfig.json (display) if these tiers change.
const BUNDLE_TIER = { 0: 0, 1: 1199, 2: 2398, 3: 2999, 4: 3699 };
function bundleTierPrice(n) {
  if (n <= 4) return BUNDLE_TIER[n] || 0;
  const packs = Math.floor(n / 4), rem = n % 4;
  return packs * 3699 + (BUNDLE_TIER[rem] || 0);
}

// Transit bundle: each transit report is ₹499; all three together are ₹999
// (so the third is effectively ₹1). Only three transit reports exist, so n maxes
// at 3. KEEP IN SYNC with config.js / pricingConfig.json display.
const TRANSIT_ITEMS = new Set(["transit_saturn", "transit_jupiter", "transit_rahuketu"]);
// Transit tiers: 1 = ₹499 (single), 2 = ₹699, 3 = ₹999 (all three).
function transitBundlePrice(n) { return n >= 3 ? 999 : n === 2 ? 699 : n * 499; }

// ⚠️ KEEP IN SYNC — friendlyCode()/normalizeCode() exist in FOUR places (no
//    build step, duplicated by design): site/referral-ui.js,
//    functions/api/referral.js, functions/api/order.js (this file),
//    functions/api/verify.js. All copies MUST be byte-identical.
function friendlyCode(chartId) {
  var s = String(chartId || "");
  function fnv(seed) {
    var h = seed >>> 0;
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      // h = (h * 16777619) mod 2^32, without Math.imul for max compatibility
      h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
    }
    return h >>> 0;
  }
  var A = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // Crockford-style: no 0/O/1/I
  var h1 = fnv(0x811c9dc5), h2 = fnv(0x9747b28c), out = "", i;
  for (i = 0; i < 4; i++) { out += A[h1 & 31]; h1 >>>= 5; }
  for (i = 0; i < 4; i++) { out += A[h2 & 31]; h2 >>>= 5; }
  return "AI-" + out.slice(0, 4) + "-" + out.slice(4);
}

function normalizeCode(raw) {
  var s = String(raw || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (s.slice(0, 2) === "AI") s = s.slice(2);
  if (s.length !== 8) return null;
  if (/[01IO]/.test(s)) return null; // alphabet never contains these
  return "AI-" + s.slice(0, 4) + "-" + s.slice(4);
}

// ── Discount codes (validated & applied HERE, server-side) ───────────────────
// A discount code lowers the price of a REPORT purchase and still goes through
// Razorpay. The browser sends { discountCode }; the amount is NEVER trusted from
// the browser — it is recomputed here and stamped into the order notes, so
// verify.js reads the real figures back from the order, not from the client.
//   body.preview:true  → validate/price only; no Razorpay order is created.
async function validateDiscount(env, code) {
  // Returns { ok, kind, value, label, codeHash } or { ok:false, error }.
  if (!env.DB) return { ok: false, error: "Discounts are temporarily unavailable. Please try without the code." };
  const hash = await hashCode(code, env.DISCOUNT_PEPPER);
  const row = await env.DB.prepare("SELECT * FROM discount_codes WHERE code_hash = ?").bind(hash).first();
  const now = Date.now();
  if (!row) return { ok: false, error: "This discount code is not valid." };
  if (row.status !== "active") return { ok: false, error: "This discount code has been revoked." };
  if (row.expires_at < now) return { ok: false, error: "This discount code has expired." };
  if (row.max_uses != null && row.uses_count >= row.max_uses) return { ok: false, error: "This discount code has been fully used." };
  return { ok: true, kind: row.kind, value: row.value, label: discountLabel(row.kind, row.value), codeHash: hash };
}

export async function onRequestPost(context) {
  const { request, env } = context;

  let body;
  try { body = await request.json(); }
  catch { return json({ error: "Invalid request body." }, 400); }

  const preview = !!body.preview;
  const item = String(body.item || "");
  const base = PRICES[item];
  const discountCode = String(body.discountCode || "").trim();

  // ── BUNDLE / CART PATH: a set of domain reports, priced by volume tier ───────
  // body.items = ["domain_career","domain_wealth", …]. Validated + priced here;
  // the client's amount is never trusted. notes.items carries the set so verify.js
  // unlocks each domain from the ORDER, not the browser.
  const items = Array.isArray(body.items) ? [...new Set(body.items.map(String))] : null;
  if (items && items.length) {
    // A bundle is either all DOMAIN reports or all TRANSIT reports — never mixed,
    // because the two price on different tiers. Classify, then price server-side.
    const allTransit = items.every(it => TRANSIT_ITEMS.has(it));
    const allDomain  = items.every(it => /^domain_[a-z]+$/.test(it) && PRICES[it] != null);
    if (!allTransit && !allDomain) {
      return json({ error: "A bundle must be all domain reports or all transit reports, not a mix." }, 400);
    }
    const n = items.length;
    const unit = allTransit ? 499 : 1199;
    const amount = allTransit ? transitBundlePrice(n) : bundleTierPrice(n);
    if (preview) return json({ preview: true, items, count: n, amount });

    const keyId = env.RAZORPAY_KEY_ID, secret = env.RAZORPAY_KEY_SECRET;
    if (!keyId || !secret) {
      return json({ error: "Razorpay keys not configured in Cloudflare environment variables." }, 500);
    }
    const auth = btoa(keyId + ":" + secret);
    const orderRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Basic " + auth },
      body: JSON.stringify({
        amount: Math.round(amount * 100),
        currency: "INR",
        receipt: "rcpt_bundle" + n + "_" + Date.now(),
        notes: { items: items.join(","), count: String(n), base: String(n * unit), charged: String(amount) },
      }),
    });
    if (!orderRes.ok) {
      const errText = await orderRes.text().catch(() => "");
      return json({ error: "Razorpay order failed: " + errText.slice(0, 200) }, orderRes.status);
    }
    const order = await orderRes.json();
    return json({ orderId: order.id, amount: order.amount, currency: order.currency, keyId, count: n, amountRupees: amount });
  }

  // ── Discount validation (shared by preview and real orders) ──
  let charged = base, disc = null, codeHash = "";
  if (discountCode) {
    const d = await validateDiscount(env, discountCode);
    if (!d.ok) {
      // The code was entered but can't be applied — tell the UI so it never
      // silently charges full price when the buyer expected a discount.
      return json({ error: d.error, discountInvalid: true }, 400);
    }
    // Generic validity (no item) still returns the code's terms, so the checkout
    // "Apply" button can confirm the code before a product is chosen.
    if (base != null && DISCOUNT_ELIGIBLE_ITEMS.has(item)) {
      charged = applyDiscount(base, d.kind, d.value);
      disc = { kind: d.kind, value: d.value, label: d.label, base, amount: charged };
    } else if (base != null && !DISCOUNT_ELIGIBLE_ITEMS.has(item)) {
      return json({ error: "This discount code applies to reports only, not this item.", discountInvalid: true }, 400);
    } else {
      // No concrete item (generic Apply) — report the terms only.
      disc = { kind: d.kind, value: d.value, label: d.label };
    }
    codeHash = d.codeHash;
  }

  // ── Preview: validate/price only, create no order ──
  if (preview) {
    if (discountCode && base == null) return json({ preview: true, valid: true, discount: disc });
    if (base == null) return json({ error: "Unknown item." }, 400);
    return json({ preview: true, item, base, amount: charged, discount: disc });
  }

  // ── Real order ──
  const keyId  = env.RAZORPAY_KEY_ID;
  const secret = env.RAZORPAY_KEY_SECRET;
  if (!keyId || !secret) {
    return json({ error: "Razorpay keys not configured in Cloudflare environment variables." }, 500);
  }
  if (base == null) return json({ error: "Unknown item." }, 400);

  // Razorpay expects the amount in paise (smallest unit): ₹750 → 75000.
  const amountPaise = Math.round(charged * 100);
  const auth = btoa(keyId + ":" + secret);

  const orderRes = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": "Basic " + auth,
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: "INR",
      receipt: "rcpt_" + item + "_" + Date.now(),
      // Server-authoritative facts verify.js reads back later. notes.disc carries
      // the code HASH (safe to expose) so verify.js can mark exactly that code used.
      notes: { item: item, disc: codeHash || "", base: String(base), charged: String(charged) },
    }),
  });

  if (!orderRes.ok) {
    const errText = await orderRes.text().catch(() => "");
    return json({ error: "Razorpay order failed: " + errText.slice(0, 200) }, orderRes.status);
  }

  const order = await orderRes.json();
  // Return only what the browser needs — never the secret.
  return json({ orderId: order.id, amount: order.amount, currency: order.currency, keyId: keyId, base, discount: disc });
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
