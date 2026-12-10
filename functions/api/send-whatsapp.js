// ─────────────────────────────────────────────────────────────────────────────
//  FILE: functions/api/send-whatsapp.js
//  Sends a customer their report link on WhatsApp the moment the report is ready.
//  Uses the official Meta WhatsApp Cloud API (free tier covers the first
//  conversations each month). Business-initiated messages MUST use a pre-approved
//  TEMPLATE, so this sends a template by default and passes the link as a button
//  URL parameter (or a body parameter, depending on how the template is built).
//
//  Input : { to:"+9198…", link:"https://…", name?:"Meera", domain?:"Marriage" }
//  Output: { success, configured, id?, error? }
//
//  SETUP (Cloudflare → Settings → Environment variables):
//    WHATSAPP_TOKEN      = permanent access token from Meta (System User token)
//    WHATSAPP_PHONE_ID   = the Phone Number ID of your WhatsApp Business number
//    WHATSAPP_TEMPLATE   = approved template name  (e.g. "report_ready")
//    WHATSAPP_LANG       = template language code  (default "en")
//    WHATSAPP_PLAIN      = "1" to send a plain text message instead of a template
//                          (only works inside the 24-hour customer-service window;
//                           handy for testing with your own number)
//
//  TEMPLATE SHAPE this function assumes (create it in Meta → WhatsApp Manager):
//    Body:   "Namaste {{1}} 🙏  Your {{2}} report is ready."
//    Button: a dynamic URL button whose URL suffix is {{1}}  → the report link
//  If your template differs, adjust buildTemplatePayload() below.
//
//  Using an Indian BSP instead (Interakt / AiSensy / Gupshup / WATI)? Keep this
//  endpoint and swap the fetch() in sendViaCloudApi() for the provider's send API
//  — the input/output contract above stays the same.
// ─────────────────────────────────────────────────────────────────────────────

const GRAPH = "https://graph.facebook.com/v21.0";

function json(obj, status) {
  return new Response(JSON.stringify(obj), {
    status: status || 200,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

// WhatsApp wants E.164 digits with no "+", spaces or dashes. Assume India (+91)
// when a bare 10-digit mobile is given.
function normalizeNumber(raw) {
  let d = String(raw || "").replace(/[^\d]/g, "");
  if (d.length === 10) d = "91" + d;              // bare Indian mobile
  if (d.length === 11 && d[0] === "0") d = "91" + d.slice(1);
  return d;
}

function buildTemplatePayload(to, env, { link, name, domain }) {
  const safeLink = String(link || "").replace(/^https?:\/\//, ""); // button URL suffix is the path/rest
  return {
    messaging_product: "whatsapp",
    to,
    type: "template",
    template: {
      name: env.WHATSAPP_TEMPLATE,
      language: { code: env.WHATSAPP_LANG || "en" },
      components: [
        {
          type: "body",
          parameters: [
            { type: "text", text: name || "there" },
            { type: "text", text: domain || "astrology" },
          ],
        },
        {
          type: "button",
          sub_type: "url",
          index: "0",
          parameters: [{ type: "text", text: safeLink }],
        },
      ],
    },
  };
}

function buildPlainPayload(to, { link, name, domain }) {
  const body =
    `Namaste ${name || "there"} 🙏\n\n` +
    `Your ${domain || "astrology"} report is ready.\n\n` +
    `Open it here: ${link}\n\n` +
    `— AstroIndicators (no marketing, ever)`;
  return { messaging_product: "whatsapp", to, type: "text", text: { preview_url: true, body } };
}

async function sendViaCloudApi(env, to, data) {
  const usePlain = String(env.WHATSAPP_PLAIN || "") === "1";
  const payload = usePlain ? buildPlainPayload(to, data) : buildTemplatePayload(to, env, data);
  const res = await fetch(`${GRAPH}/${env.WHATSAPP_PHONE_ID}/messages`, {
    method: "POST",
    headers: { "Authorization": `Bearer ${env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (out && out.error && out.error.message) || `WhatsApp API error (${res.status})`;
    return { ok: false, error: msg };
  }
  const id = out && out.messages && out.messages[0] && out.messages[0].id;
  return { ok: true, id: id || null };
}

export async function onRequestPost(context) {
  const { request, env } = context;

  let body;
  try { body = await request.json(); }
  catch { return json({ error: "Invalid request body." }, 400); }

  const to = normalizeNumber(body.to);
  const link = String(body.link || "").trim();
  if (!to || to.length < 11) return json({ success: false, error: "A valid WhatsApp number is required." }, 400);
  if (!/^https?:\/\//.test(link)) return json({ success: false, error: "A valid report link is required." }, 400);

  // Not configured yet → say so plainly instead of failing the whole order. The
  // caller should fall back to the email link and surface this to the owner.
  const needsTemplate = String(env.WHATSAPP_PLAIN || "") !== "1";
  if (!env.WHATSAPP_TOKEN || !env.WHATSAPP_PHONE_ID || (needsTemplate && !env.WHATSAPP_TEMPLATE)) {
    return json({ success: false, configured: false,
      error: "WhatsApp delivery is not configured (set WHATSAPP_TOKEN, WHATSAPP_PHONE_ID, WHATSAPP_TEMPLATE)." }, 200);
  }

  try {
    const r = await sendViaCloudApi(env, to, { link, name: body.name, domain: body.domain });
    if (!r.ok) return json({ success: false, configured: true, error: r.error }, 502);
    return json({ success: true, configured: true, id: r.id });
  } catch (e) {
    return json({ success: false, configured: true, error: String(e && e.message || e) }, 502);
  }
}
