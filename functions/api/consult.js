// ─────────────────────────────────────────────────────────────────────────────
//  FILE: functions/api/consult.js
//  Cloudflare Pages Function — Personal Consultation request.
//  Emails the request to the app owner (via Resend). No payment is taken here;
//  the owner replies with the fee and available times. Fail-soft + validated.
//
//  SETUP (Cloudflare → Settings → Environment variables) — same as contact.js:
//    OWNER_EMAIL     = where consultation requests are emailed to you
//    RESEND_API_KEY  = your Resend API key
// ─────────────────────────────────────────────────────────────────────────────

export async function onRequestPost(context) {
  const { request, env } = context;

  let b;
  try { b = await request.json(); }
  catch { return json({ error: "Invalid request body." }, 400); }

  const name    = String(b.name    || "").trim().slice(0, 120);
  const email   = String(b.email   || "").trim().slice(0, 160);
  const phone   = String(b.phone   || "").trim().slice(0, 40);
  const dob     = String(b.dob     || "").trim().slice(0, 40);
  const tob     = String(b.tob     || "").trim().slice(0, 40);
  const place   = String(b.place   || "").trim().slice(0, 160);
  const prefDate= String(b.prefDate|| "").trim().slice(0, 40);
  const prefTime= String(b.prefTime|| "").trim().slice(0, 40);
  const report  = String(b.report  || "").trim().slice(0, 80);
  const query   = String(b.query   || "").trim().slice(0, 4000);

  // Need a name and a way to reply (email), plus a mobile for the call.
  if (!name) return json({ error: "Please enter your name." }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "Please enter a valid email — we reply there with the fee." }, 400);
  if (!phone) return json({ error: "Please enter a WhatsApp / mobile number for the call." }, 400);

  const ownerEmail = env.OWNER_EMAIL;
  const resendKey  = env.RESEND_API_KEY;

  // If email isn't configured, don't hard-fail the user — accept the request.
  if (!ownerEmail || !resendKey) {
    return json({ ok: true, note: "received" });
  }

  const subject = "AstroIndicators — Consultation request from " + name;
  const text =
    "A new Personal Consultation request was submitted.\n\n" +
    "Name: "  + name + "\n" +
    "Email: " + email + "\n" +
    "WhatsApp / mobile: " + phone + "\n" +
    "\nBirth details:\n" +
    "  Date of birth: "  + (dob   || "-") + "\n" +
    "  Time of birth: "  + (tob   || "-") + "\n" +
    "  Place of birth: " + (place || "-") + "\n" +
    "\nPreferred call time:\n" +
    "  Date: " + (prefDate || "-") + "\n" +
    "  Time: " + (prefTime || "-") + "\n" +
    "\nGenerated a Domain Report? " + (report || "-") + "\n" +
    "\nQuestions:\n" + (query || "-") + "\n" +
    "\n— Reply to this email with the consultation fee and available times.\n";

  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + resendKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "AstroIndicators <bookings@astroindicators.com>",
        to: [ownerEmail],
        reply_to: email,
        subject: subject,
        text: text,
      }),
    });
    if (!r.ok) {
      return json({ error: "Could not send right now. Please try again." }, 502);
    }
    return json({ ok: true });
  } catch (e) {
    return json({ error: "Could not send right now. Please try again." }, 502);
  }
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status, headers: { "Content-Type": "application/json" },
  });
}
