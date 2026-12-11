// Structural test for the focused transit reports (functions/api/transit-report.js).
// Verifies routing, the 8-heading customer-centric template, the three enrichments
// (MD-in-Brief, Saturn↔Sade Sati, Rahu–Ketu dual Moon/Lagna), and the validity note.
import { pickTransit, buildFocusedSystemPrompt, buildFocusedUserPrompt }
  from "../functions/api/transit-report.js";

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log("  ✗ " + m); } };

// ── Routing ─────────────────────────────────────────────────────────────────
ok(pickTransit({ item: "transit_saturn" }).planet === "saturn", "item transit_saturn → saturn");
ok(pickTransit({ item: "transit_jupiter" }).planet === "jupiter", "item transit_jupiter → jupiter");
ok(pickTransit({ item: "transit_rahuketu" }).planet === "rahuketu", "item transit_rahuketu → rahuketu");
ok(pickTransit({ transit: "rahu" }).item === "transit_rahuketu", "transit:rahu → transit_rahuketu");
ok(pickTransit({}).planet === "all", "no hint → legacy all-planet report");
ok(pickTransit({ item: "transit_report" }).planet === "all", "transit_report → legacy");

// ── The 8 approved headings appear in every focused prompt ─────────────────────
const H = ["'The Brief'", "'At a glance'", "'What this transit means for you now'",
  "'Where you'll feel it most'", "'The sensitive stretches'",
  "'Alongside your current life-phase (Dasha)'", "'What helps'", "'Your top questions'"];
for (const planet of ["saturn", "jupiter", "rahuketu"]) {
  const sys = buildFocusedSystemPrompt(planet);
  for (const h of H) ok(sys.includes(h), planet + " prompt has heading " + h);
  // Common guarantees
  ok(/STRONG PROBABILITY|strong probability/i.test(sys), planet + ": strong-probability language required");
  ok(sys.includes("never write the bare word 'period'") || sys.includes("never write the bare word ‘period’") || /menstruation/i.test(sys), planet + ": translation-safe 'period' rule present");
  ok(/MATURATION|constructively|never predict death/i.test(sys), planet + ": safety framing present");
  ok(sys.includes("Mahadasha") && sys.includes("IN THE BRIEF"), planet + ": MD connection required in the Brief (enrichment 1)");
  ok(sys.includes("transparency question"), planet + ": Q&A transparency question required");
}

// ── Enrichment 2: Saturn ↔ Sade Sati ───────────────────────────────────────────
const sat = buildFocusedSystemPrompt("saturn");
ok(/SADE SATI/i.test(sat) && /KANTAKA/i.test(sat) && /ASHTAMA/i.test(sat), "Saturn: Sade Sati/Kantaka/Ashtama wired");
ok(/Rising|Peak|Setting/.test(sat), "Saturn: names the three Sade Sati phases");
ok(buildFocusedSystemPrompt("jupiter").includes("NEVER add a health watch-out for Jupiter"), "Jupiter: no health line rule");

// ── Enrichment 3: Rahu–Ketu dual Moon/Lagna ────────────────────────────────────
const nodes = buildFocusedSystemPrompt("rahuketu");
ok(/houseFromMoon/.test(nodes) && /houseFromLagna/.test(nodes), "Rahu–Ketu: both Moon and Lagna house counts wired");
ok(/opposite signs/i.test(nodes) && /pull/i.test(nodes), "Rahu–Ketu: axis pull/opposite framing");
ok(/NO Ashtakavarga strength/i.test(nodes), "Rahu–Ketu: no bindus for nodes");
ok(!/houseFromLagna/.test(sat), "Saturn prompt does not force Lagna dual-read (planet-specific)");

// ── Validity note (user prompt) ────────────────────────────────────────────────
// Far-off boundary → no 60-day preview line.
const factsFar = { current: { sign: "Pisces", since: "Mar 2023", until: "Mar 2035", nextSign: "Aries" },
  transits: { jupiter: { sign: "Gemini", since: "Apr 2024", until: "Apr 2035", nextSign: "Cancer" },
              rahu: { sign: "Pisces", since: "Oct 2023", until: "Apr 2035", nextSign: "Aquarius" } } };
let up = buildFocusedUserPrompt(factsFar, "jupiter");
ok(up.includes("VALIDITY") && up.includes("Apr 2024 – Apr 2035"), "validity note states the window");
ok(!/next reading opens about 60 days/.test(up), "no 60-day line when boundary is far off");
ok(up.includes("Focus the report ONLY on Jupiter"), "user prompt scopes to the target planet");

// Near boundary (within 60 days) → preview line appears.
const soon = new Date(Date.now() + 20 * 86400000);
const soonStr = soon.toLocaleString("en-US", { month: "short" }) + " " + soon.getFullYear();
const factsSoon = { current: { sign: "X" }, transits: { jupiter: { sign: "Gemini", since: "Apr 2024", until: soonStr, nextSign: "Cancer" } } };
up = buildFocusedUserPrompt(factsSoon, "jupiter");
ok(/next reading opens about 60 days/.test(up), "60-day preview line appears when boundary is near");

console.log("\n" + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
