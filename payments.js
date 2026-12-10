// ─────────────────────────────────────────────────────────────────────────────
//  FILE: payments.js
//  AstroIndicators — Razorpay payment flow (frontend).
//  Opens checkout, creates the order via our secure backend, verifies the result,
//  then unlocks the paid report or confirms the consultation booking.
//
//  Works with config.js (prices) and the backend functions order.js + verify.js.
//
//  REFERRAL & REWARD (added):
//  • The Referral ID and Mobile typed on the birth form (referral-ui.js) are
//    picked up automatically — existing callers of startPayment() need NO
//    changes. opts.referralCode / opts.mobile override if a caller passes them.
//  • Mobile from the form prefills Razorpay checkout (like email already does).
//  • On success the Promise resolves with { paymentId, item, clientCode } and,
//    if referral-ui.js is present, shows the activation message:
//    "✓ Your Client ID AI-XXXX-XXXX is now active for referrals — share it!"
// ─────────────────────────────────────────────────────────────────────────────

(function () {
  "use strict";

  // Tracks which paid items the user has unlocked this session.
  const unlocked = {};
  if (typeof window !== "undefined") window.AI_unlocked = unlocked;

  // Read a value from opts first, then from the referral UI module if loaded.
  function fromRefUI(optVal, getterName) {
    if (optVal) return optVal;
    if (window.AIref && typeof window.AIref[getterName] === "function") {
      try { return window.AIref[getterName]() || ""; } catch (e) { return ""; }
    }
    return "";
  }

  // ── Mock checkout (preview/testing only) ───────────────────────────────────
  // On any non-production host the payment is SIMULATED: no Razorpay call, no
  // money, no DB write — just enough to click through the cart and see the
  // unlock. Production (astroindicators.com) always uses the real flow. To force
  // the real Razorpay flow on a preview host (e.g. once test keys are set), set
  // localStorage.ai_realpay = "1".
  const PROD_HOSTS = ["astroindicators.com", "www.astroindicators.com"];
  function isMockPay() {
    try { if (localStorage.getItem("ai_realpay") === "1") return false; } catch (e) {}
    const h = (typeof location !== "undefined" && location.hostname) || "";
    return PROD_HOSTS.indexOf(h) === -1;
  }

  // Normalise opts.item / opts.items into a de-duped list of items to unlock.
  function itemList(opts) {
    const list = Array.isArray(opts.items) ? opts.items.slice() : (opts.item ? [opts.item] : []);
    return list.filter(function (v, i) { return v && list.indexOf(v) === i; });
  }

  // Main entry: start a payment. Returns a Promise that resolves on success.
  //   opts = { item | items[], amount, label, booking?, chartId?, email?, referralCode?, mobile? }
  window.startPayment = function (opts) {
    return new Promise(function (resolve, reject) {
      const cfg = window.APP_CONFIG;
      if (!cfg) { reject("config missing"); return; }

      const items = Array.isArray(opts.items) && opts.items.length ? opts.items.slice() : null;
      let chartIdEarly = opts.chartId || window.AI_chartId || null;
      if (typeof chartIdEarly === "function") { try { chartIdEarly = chartIdEarly(); } catch (e) { chartIdEarly = null; } }
      chartIdEarly = chartIdEarly ? String(chartIdEarly) : null;

      // ── MOCK PATH: simulate the payment on preview/test hosts ──
      if (isMockPay()) {
        const body = items
          ? { items: items, preview: true }
          : { item: opts.item, preview: true, discountCode: opts.discountCode || "" };
        fetch("/api/order", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
          .then(function (r) { return r.json(); })
          .then(function (p) {
            const amt = (p && (p.amount != null ? p.amount : p.amountRupees)) || opts.amount || 0;
            const what = opts.label || (items ? items.length + " reports" : opts.item);
            const ok = window.confirm("🧪 TEST MODE — no real payment\n\nSimulate paying ₹" + amt + " for:\n" + what + "\n\n(On the live site this opens Razorpay.)");
            if (!ok) { reject("dismissed"); return; }
            itemList(opts).forEach(function (it) { unlocked[it] = true; });
            resolve({ paymentId: "MOCK-" + Date.now(), item: opts.item || null, items: items, mock: true, clientCode: null });
          })
          .catch(function () {
            // Even if the price preview fails, let the tester through.
            const ok = window.confirm("🧪 TEST MODE — simulate success?");
            if (!ok) { reject("dismissed"); return; }
            itemList(opts).forEach(function (it) { unlocked[it] = true; });
            resolve({ paymentId: "MOCK-" + Date.now(), item: opts.item || null, items: items, mock: true });
          });
        return;
      }

      if (typeof Razorpay === "undefined") { reject("Razorpay not loaded"); return; }

      // window.AI_chartId is a FUNCTION in this codebase — resolve either form.
      let chartId = opts.chartId || window.AI_chartId || null;
      if (typeof chartId === "function") { try { chartId = chartId(); } catch (e) { chartId = null; } }
      chartId = chartId ? String(chartId) : null;
      const referralCode = fromRefUI(opts.referralCode, "getReferralCode");
      const mobile       = fromRefUI(opts.mobile, "getMobile");
      // Discount code (optional): from opts, or an "applied" code the paid-products
      // UI exposes via window.AI_getDiscountCode. order.js validates it server-side
      // and recomputes the price — the browser never dictates the amount.
      const discountCode = opts.discountCode ||
        (typeof window.AI_getDiscountCode === "function" ? (window.AI_getDiscountCode() || "") : "");

      // 1. Ask our backend to create an order (secret stays server-side).
      //    referralCode + chartId ride along so order.js can validate the
      //    referral authoritatively and stamp it into the order notes.
      fetch("/api/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: opts.amount,
          item: opts.item,
          items: items,
          chartId: chartId,
          referralCode: referralCode,
          discountCode: discountCode,
        }),
      })
      .then(function (r) { return r.json(); })
      .then(function (order) {
        if (!order.orderId) { reject(order.error || "order failed"); return; }

        // 2. Open Razorpay checkout. Mobile from the birth form pre-populates
        //    the contact field, exactly like email — the buyer just confirms.
        const rzp = new Razorpay({
          key: order.keyId,
          amount: order.amount,
          currency: order.currency || "INR",
          name: cfg.razorpay.businessName,
          description: opts.label || opts.item,
          order_id: order.orderId,
          prefill: { email: opts.email || "", contact: mobile || "" },
          theme: { color: cfg.razorpay.themeColor },
          handler: function (response) {
            // 3. Verify the payment on our backend before trusting it.
            fetch("/api/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                razorpay_order_id:   response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature:  response.razorpay_signature,
                booking: opts.booking || null,
                chartId: chartId,                 // pay-once key for the paid-report DB record
                item:    opts.item || null,
                items:   items,                   // bundle: unlock every domain in the set
                email:   opts.email || null,      // for the customers (invoicing) table
                mobile:  mobile || null,          // form value; verify.js falls back to
                                                  // the checkout-typed contact if blank
              }),
            })
            .then(function (r) { return r.json(); })
            .then(function (v) {
              if (v.verified) {
                itemList(opts).forEach(function (it) { unlocked[it] = true; });
                // Referral activation message (no-op if referral-ui.js absent).
                if (v.clientCode && window.AIref && window.AIref.showActivation) {
                  try { window.AIref.showActivation(v.clientCode); } catch (e) {}
                }
                resolve({ paymentId: v.paymentId, item: opts.item, items: items, clientCode: v.clientCode || null });
              } else {
                reject(v.error || "verification failed");
              }
            })
            .catch(reject);
          },
          modal: { ondismiss: function () { reject("dismissed"); } },
        });
        rzp.open();
      })
      .catch(reject);
    });
  };

})();
