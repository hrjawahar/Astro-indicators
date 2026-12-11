// ─────────────────────────────────────────────────────────────────────────────
//  FILE: functions/api/geocode.js   → GET /api/geocode?q=<city>
//  Same-origin proxy for the birth-place city lookup (Nominatim / OpenStreetMap).
//
//  WHY A PROXY: the browser can no longer call Nominatim directly —
//    1. the site CSP restricts connect-src to self + Razorpay (so a direct
//       browser fetch to nominatim.openstreetmap.org is blocked), and
//    2. Nominatim's usage policy requires a real User-Agent, which browsers
//       forbid setting on fetch.
//  Proxying here keeps the CSP tight (the page calls /api/geocode, which is
//  'self'), sends a proper User-Agent, caches at the edge, and avoids leaking
//  the visitor's IP and birth-place query straight to OSM.
//
//  Returns Nominatim's JSON array verbatim, so the existing client mapping in
//  app.js (fetchCitySuggestions) works unchanged — only the URL changes.
// ─────────────────────────────────────────────────────────────────────────────

const NOMINATIM_HEADERS = {
  "User-Agent": "AstroIndicators/3.0 (vedic chart calculator; support@astroindicators.com)",
  "Accept": "application/json",
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export async function onRequestGet(context) {
  const { request } = context;
  let q = "";
  try { q = (new URL(request.url).searchParams.get("q") || "").trim(); } catch (_) {}
  if (q.length < 2) return json([]);                 // too short → empty, matches client
  if (q.length > 120) return json({ error: "Query too long." }, 400);

  const url = "https://nominatim.openstreetmap.org/search?q=" + encodeURIComponent(q) +
    "&format=json&limit=8&addressdetails=1&accept-language=en";

  // One retry for a transient blip, mirroring chart.js's geocode().
  let data = null, lastStatus = 0;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, {
        headers: NOMINATIM_HEADERS,
        cf: { cacheTtl: 86400, cacheEverything: true },  // edge-cache identical lookups for a day
      });
      lastStatus = res.status;
      if (res.ok) { data = await res.json(); break; }
    } catch (_) { /* retry */ }
    await new Promise(r => setTimeout(r, 400));
  }

  if (!Array.isArray(data)) return json({ error: "Geocoder unavailable (" + (lastStatus || "no response") + ")." }, 502);
  return json(data);
}
