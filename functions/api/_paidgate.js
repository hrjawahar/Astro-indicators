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
export async function mayGenerate(env, { chartId, item, paymentId }) {
  if (await isPaidRow(env, chartId, item)) return true;
  if (paymentId && await paymentCoversItem(env, paymentId, item)) return true;
  return false;
}
