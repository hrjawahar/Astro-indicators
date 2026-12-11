// ─────────────────────────────────────────────────────────────────────────────
//  FILE: functions/api/_paidgate.js   (underscore = shared helper, not a route)
//  Server-side payment gate for the paid-content GENERATION endpoints
//  (domain-report.js, transit-report.js). The client enforces the paywall in the
//  UI, but the UI can be bypassed with a direct API call — so the server must
//  independently refuse to generate a paid report unless the caller has paid.
//
//  A request is allowed to generate a paid item when ANY holds:
//    1. A paid_reports row already exists for (chartId, item) — created by
//       verify.js at payment time after a real Razorpay signature check.
//    2. A paymentId is supplied that Razorpay confirms is captured and whose
//       order was created for this item (self-heal for a rare missed row).
//  Owner mode (X-Owner-Key) is handled separately by the endpoint and bypasses this.
// ─────────────────────────────────────────────────────────────────────────────

// Constant-time string compare (avoids timing side-channels on secret keys).
export function safeEqual(a, b) {
  a = String(a == null ? "" : a); b = String(b == null ? "" : b);
  if (a.length !== b.length) return false;
  let out = 0;
  for (let i = 0; i < a.length; i++) out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return out === 0;
}

// Does a paid_reports row exist for this chart + item? (Primary gate — the row is
// created by verify.js only after a verified payment.)
export async function isPaidRow(env, chartId, item) {
  if (!env || !env.DB || !chartId || !item) return false;
  try {
    const row = await env.DB
      .prepare("SELECT 1 AS ok FROM paid_reports WHERE chart_id = ? AND item = ?")
      .bind(String(chartId), String(item)).first();
    return !!row;
  } catch (_) { return false; }
}

// Re-verify a Razorpay payment server-to-server: it must exist, be captured, and
// belong to an order created for this item (single-item notes.item, or one of a
// bundle's notes.items). The browser cannot forge any of this.
export async function paymentCoversItem(env, paymentId, item) {
  const keyId = env.RAZORPAY_KEY_ID, secret = env.RAZORPAY_KEY_SECRET;
  if (!keyId || !secret || !paymentId || !item) return false;
  try {
    const headers = { "Authorization": "Basic " + btoa(keyId + ":" + secret) };
    const pRes = await fetch("https://api.razorpay.com/v1/payments/" + encodeURIComponent(paymentId), { headers });
    if (!pRes.ok) return false;
    const pay = await pRes.json();
    if (!pay || pay.status !== "captured" || !pay.order_id) return false;
    const oRes = await fetch("https://api.razorpay.com/v1/orders/" + encodeURIComponent(pay.order_id), { headers });
    if (!oRes.ok) return false;
    const order = await oRes.json();
    const notes = (order && order.notes) || {};
    if (notes.item && String(notes.item) === String(item)) return true;
    if (notes.items) {                                   // bundle: comma-separated item list
      const set = String(notes.items).split(",").map(s => s.trim());
      if (set.indexOf(String(item)) !== -1) return true;
    }
    return false;
  } catch (_) { return false; }
}

// Full gate used by a generation endpoint. Returns true if the caller may generate.
// ─────────────────────────────────────────────────────────────────────────────
//  PERIOD-SCOPED ENTITLEMENT  (the "pay again when the reading changes" model)
//
//  A paid report is no longer a one-time, forever unlock. It is tied to the LIVE
//  astrological period the reading is built from:
//    • DOMAIN reports  → the running Mahadasha (MD). Valid for the whole MD; when
//      the MD rolls over, the reading materially changes → a fresh purchase.
//    • TRANSIT reports → each slow planet's current sign-transit passage. Valid
//      for that passage; flips to the INCOMING passage 60 days early so the user
//      can buy/read the next one ahead of time.
//
//  The period is decided SERVER-SIDE from the very facts the report is generated
//  from, so the browser cannot fake it: faking an older period would only yield
//  an older report, never the fresh one the buyer wants.
//
//  STORAGE: paid_reports gains a nullable `period` column.
//    • period IS NULL  → an unclaimed credit (a payment that has not yet been
//      bound to a period). The FIRST generation claims it to the then-current
//      period. (verify.js/redeem.js write the row with period reset to NULL.)
//    • period = <key>  → entitlement for exactly that period.
//  A generation is allowed when the row's period matches the current period, or
//  the row is an unclaimed credit (then claimed). An OLDER period means the
//  reading has moved on → 402, pay again. A replay of the SAME payment id that is
//  already recorded cannot re-arm a new period (only a genuinely new payment can).
//
//  SAFE DEGRADE: if the `period` column does not exist yet (migration not run),
//  every period query throws "no such column: period" — caught here, and the gate
//  falls back to the legacy one-time behaviour so the live site never breaks
//  between a deploy and the migration.
// ─────────────────────────────────────────────────────────────────────────────

const TRANSIT_LEAD_DAYS = 60;   // flip to the incoming transit this many days early

function _isNoPeriodColumn(e) {
  const m = (e && e.message) ? String(e.message) : String(e || "");
  return /no such column/i.test(m) && /period/i.test(m);
}
function _normWhen(s) { return String(s == null ? "" : s).replace(/\s+/g, ""); }
// Parse "Mon YYYY", a full date, or ISO into ms since epoch; null if unparseable.
function _parseWhen(s) {
  if (!s) return null;
  const t = Date.parse(s);
  if (!isNaN(t)) return t;
  const m = String(s).match(/([A-Za-z]{3,})\s+(\d{4})/);
  if (m) { const t2 = Date.parse(m[1] + " 1, " + m[2]); if (!isNaN(t2)) return t2; }
  return null;
}

// DOMAIN period key: the running Mahadasha (lord + its year span). No lead flip —
// MDs are years long and the user asked for MD-only, no early refresh.
export function mdPeriodKey(facts) {
  const c = facts && facts.dashaTiming && facts.dashaTiming.current;
  if (!c || !c.lord) return null;
  return "md:" + c.lord + ":" + _normWhen(c.years);
}

// TRANSIT period key for one planet's passage. Anchored ONLY to the passage's
// START (not its sign), so the 60-day PREVIEW of the incoming passage and the
// LIVE reading of that same passage share one key — one payment covers both.
//   passage: { sign, since, until }  (since/until as the engine formats them)
// Within TRANSIT_LEAD_DAYS of `until`, the active passage becomes the incoming
// one, whose start == the current passage's `until`.
export function transitPeriodKey(passage, planetLabel, now) {
  if (!passage) return null;
  if (now == null) now = Date.now();
  const untilMs = _parseWhen(passage.until);
  const flip = untilMs != null && (untilMs - now) <= TRANSIT_LEAD_DAYS * 86400000;
  const start = flip ? passage.until : passage.since;
  if (!start) return null;
  return "tr:" + planetLabel + ":" + _normWhen(start);
}

// Resolve the transit period key for a given transit item from the facts packet.
//   transit_saturn   ← facts.current            (the Saturn window)
//   transit_jupiter  ← facts.transits.jupiter
//   transit_rahuketu ← facts.transits.rahu      (Ketu is always opposite, same cadence)
export function transitKeyForItem(facts, item, now) {
  if (!facts) return null;
  if (item === "transit_saturn") {
    const c = facts.current;
    return c ? transitPeriodKey({ sign: c.sign, since: c.since, until: c.until }, "saturn", now) : null;
  }
  const tr = facts.transits || {};
  if (item === "transit_jupiter") return tr.jupiter ? transitPeriodKey(tr.jupiter, "jupiter", now) : null;
  if (item === "transit_rahuketu") return tr.rahu ? transitPeriodKey(tr.rahu, "rahuketu", now) : null;
  return null;
}

// The period key for ANY paid item from its facts (domain_* → MD; transit_* → passage).
export function periodKeyFor(facts, item, now) {
  if (!item) return null;
  if (item.indexOf("domain_") === 0) return mdPeriodKey(facts);
  if (item.indexOf("transit_") === 0) return transitKeyForItem(facts, item, now);
  return null;
}

// Read the stored row's period + payment_id (throws if the column is missing).
async function getPaidRow(env, chartId, item) {
  return await env.DB
    .prepare("SELECT period, payment_id FROM paid_reports WHERE chart_id = ? AND item = ?")
    .bind(String(chartId), String(item)).first();
}
// Bind the row's period (claim an unclaimed credit, or re-arm after a new payment).
async function claimPeriod(env, chartId, item, periodKey, paymentId) {
  const now = Date.now();
  if (paymentId) {
    await env.DB.prepare(
      "UPDATE paid_reports SET period = ?, payment_id = ?, updated_at = ? WHERE chart_id = ? AND item = ?"
    ).bind(periodKey, String(paymentId), now, String(chartId), String(item)).run();
  } else {
    await env.DB.prepare(
      "UPDATE paid_reports SET period = ?, updated_at = ? WHERE chart_id = ? AND item = ?"
    ).bind(periodKey, now, String(chartId), String(item)).run();
  }
}
// Insert a fresh entitlement row already bound to a period (self-heal when a
// verified payment exists but verify.js never wrote the row).
async function insertClaim(env, chartId, item, periodKey, paymentId) {
  const now = Date.now();
  await env.DB.prepare(
    "INSERT INTO paid_reports (chart_id, item, payment_id, period, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?) " +
    "ON CONFLICT(chart_id, item) DO UPDATE SET period = excluded.period, payment_id = excluded.payment_id, updated_at = excluded.updated_at"
  ).bind(String(chartId), String(item), String(paymentId || ""), periodKey, now, now).run();
}

// Full gate used by a generation endpoint. Returns true if the caller may generate.
//   - periodKey present → period-scoped entitlement (domain MD / transit passage).
//   - periodKey absent  → legacy one-time behaviour (any paid row unlocks).
export async function mayGenerate(env, { chartId, item, paymentId, periodKey }) {
  if (!env || !env.DB) {
    return !!(paymentId && await paymentCoversItem(env, paymentId, item));
  }
  // Legacy path: no period to scope to (or caller didn't supply one).
  if (!periodKey) {
    if (await isPaidRow(env, chartId, item)) return true;
    if (paymentId && await paymentCoversItem(env, paymentId, item)) return true;
    return false;
  }
  // Period-scoped path.
  let row;
  try { row = await getPaidRow(env, chartId, item); }
  catch (e) {
    if (_isNoPeriodColumn(e)) {           // migration not run yet → degrade safely
      if (await isPaidRow(env, chartId, item)) return true;
      if (paymentId && await paymentCoversItem(env, paymentId, item)) return true;
      return false;
    }
    return false;                          // unexpected DB error → deny (fail closed)
  }
  if (row) {
    if (row.period == null) {              // unclaimed credit → claim to this period
      try { await claimPeriod(env, chartId, item, periodKey); } catch (_) {}
      return true;
    }
    if (safeEqual(row.period, periodKey)) return true;   // already paid for this period
    // Row is bound to an OLDER period → the reading has moved on. Only a genuinely
    // NEW verified payment (not the id already on the row) re-arms the new period.
    if (paymentId && !safeEqual(paymentId, row.payment_id || "") && await paymentCoversItem(env, paymentId, item)) {
      try { await claimPeriod(env, chartId, item, periodKey, paymentId); } catch (_) {}
      return true;
    }
    return false;
  }
  // No row at all: only a fresh verified payment creates entitlement.
  if (paymentId && await paymentCoversItem(env, paymentId, item)) {
    try { await insertClaim(env, chartId, item, periodKey, paymentId); } catch (_) {}
    return true;
  }
  return false;
}
