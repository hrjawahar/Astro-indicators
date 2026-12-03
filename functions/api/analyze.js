import { PLANET_REMEDIES, GENERAL_TEMPLES, DOMAIN_TEMPLES } from "./remedies-data.js";
import { computeMarriageTimingWindows, computeMarriageADWindows, computeDelayGate, computeMarriageLifecycle, computeSeparationTiming } from "./marriage-timing.js";

// ── TIMING SWITCHES ────────────────────────────────────────────────────────────────
// PD precision (Pratyantardasha + Upapada + Double Transit + Chara): validated against 6
// real marriage dates and found UNRELIABLE for sub-year pinpointing (it mis-ranked; the
// slow-planet transits are noise). Left OFF; flip true only to resume that R&D.
const ENABLE_PD_TIMING = false;
// AD-level tightening: ranks the significator Mahadasha/Antardasha windows (1–3 yr) by
// 7th-house connection + age and returns a shortlist with an honest confidence tag. This is
// the reliable layer (the marriage always falls in a significator MD/AD). Set false to fall
// back to the plain AD-level likelyFruitionWindows.
const ENABLE_AD_TIGHTEN = true;
// Delay Gate + Romance/Marriage conversion filter (Phase 1): a Restriction Index (Saturn/Ketu
// pressure on the 1–7 axis) sets an astronomy-anchored age gate (~Saturn return when locked);
// windows before the gate are relationship/proposal windows, the first primary-significator
// window after it is the legal-marriage window. Classical rule only — constants NOT fitted to
// any case. Set false to fall back to flat AD windows (flags.marriageADWindows).
const ENABLE_AGE_GATE = true;
// Separation / dissolution timing (Phase 2): ONLY when the structural separation severity graded
// upstream is notable+ (a real separative core), finds the first 6th/8th/12th-lord sub-period
// at/after the marriage window as the dissolution trigger. Strong probability, minority of charts.
// Set false to remove all separation-timing output.
const ENABLE_SEPARATION = true;
// SOP-depth modules (classical, switch-gated, reversible; constants never tuned to known charts):
//  • D10 lens + Karakamsha + AK–AmK for career (D10 presented separately, with a birth-time note)
//  • Marriage classifiers: love-vs-arranged, foreign/cross-cultural spouse, wealth-through-marriage
//  • Owner-only ADULT intimacy temperament + affair-ignition timing (gated off for public + minors)
const ENABLE_D10_LENS = true;
const ENABLE_MARRIAGE_CLASSIFIERS = true;
// Marriage depth (SOP D7): Neecha-Bhanga mitigation of debilitated Venus/7th-lord penalties, the
// D1->D9 dignity-upgrade durability read (a weak D1 significator reaching exaltation/own-sign in the
// navamsha = second-half strengthening, incl. the Mars+Exalted-Saturn D9-7th friction/durability
// split and the D9-2nd exalted-benefic stability amplifier), and the client-safe karmic-relationship
// signature (Ketu/Rahu/Saturn on the 7th, the 1-7 nodal axis). Off -> marAff scores exactly as the
// prior base and flags.marriageDurability / flags.marriageKarmic are null.
const ENABLE_MARRIAGE_DEPTH = true;
const ENABLE_OWNER_INTIMATE = true;
// Client-safe sensitive reframe (paid edition gets relationshipResilience: a score-free, agency-
// anchored version of the intimacy/affair/separation strands). Off → relationshipResilience is null
// and the paid edition carries no sensitive line (the conservative fully-gated fallback).
const ENABLE_SENSITIVE_REFRAME = true;
// Foreign SETTLEMENT depth (V9): separates permanent relocation from remote/temporary work using
// the 4th-house axis, the 4th-lord-as-9th-lord/Badhakesh signature, Rahu on the 4/8/12 axis, sign
// modality, retrograde pull-home, a D10 4th/9th cross-check and relocation dasha windows. Set false
// to fall back to the prior remote-only foreign reading (existing fields are always preserved).
const ENABLE_FOREIGN_SETTLEMENT = true;
// Child TEMPERAMENT, sensitivity & special-care module (SOP D5 Step 1.3). On → childrenDepth carries
// the temperament profiles + gentle special-care touch, and the candid special-care read is lifted to
// the OWNER-ONLY flag childTemperamentOwner. Off → childrenDepth has no temperament layer and no
// childTemperamentOwner is produced (identical to the prior children build — the conservative,
// fully-gated fallback). The raw special-care fact is ALWAYS owner-only; the paid edition only ever
// gets the brief, non-clinical touch.
const ENABLE_CHILD_TEMPERAMENT = true;
// Health & Well-Being depth (SOP D6): auto-computed Ayurvedic Tri-Dosha (Prakriti), sign-modality
// duration, the 1st-lord immune shield, D1->D9 maturation shift, D3 body-zone + 22nd Drekkana,
// 64th-Navamsha trigger, a light D12 family-pattern awareness note, and the convergence archetype.
// Off -> flags.healthDepth is null and the report falls back to the prior general health reading.
// NEVER a diagnosis, disease name, or life-span statement in ANY edition — constitutional
// tendencies, anatomical stress zones and preventive windows only.
const ENABLE_HEALTH_DEPTH = true;
// NAISARGIKA (natural) significator fix. The domain "natural significator" must be the FIXED
// naisargika karaka, NOT the Jaimini CHARA karaka (which is degree-ranked and varies per chart).
// Using the chara karaka mislabels e.g. the Lagna lord as "the Putrakaraka / significator for
// children". Applied ONLY to domains with ONE unambiguous natural karaka: children=Jupiter,
// siblings=Mars, mother=Moon, marriage=Venus. SELF keeps its Atmakaraka (the soul planet genuinely
// IS the self significator), and CAREER/HEALTH keep their chara karaka (their natural karaka is
// multi-planet, and Amatyakaraka/Gnathikaraka are accepted significators there). Off -> prior
// chara-karaka behaviour for every domain (clean revert).
const ENABLE_NAISARGIKA_KARAKA = true;
// Wealth, Assets & Financial Flow depth (SOP D8): Dhana yogas, earning/retention balance, investment
// temperament, D2 Hora polarity, D4 asset gate, D1->D9 maturation, Indu Lagna, the 2-8/6-12 money
// axes. Off -> flags.wealthDepth null (general 2nd/11th reading). NEVER a guaranteed return, a stock
// tip, or a specific amount — classical tendencies and financial-hygiene guidance only.
const ENABLE_WEALTH_DEPTH = true;
// Father, Fortune & Life Purpose depth (SOP D9): 9th house/lord Bhagya matrix, Sun (Pitrukaraka)
// paternal-bond read (Sun-Saturn / Sun-Rahu-Ketu patterns), Dharma-Karmadhipati yoga (9+10 lords),
// D12 (Dwadashamsha) lineage lens + D9 dharma maturation, the 3-9 & Sun-Saturn lineage axes, the
// fixed-lagna Badhaka "earned grace" note, Bhagyodaya timing drivers, convergence archetype. Off ->
// flags.fortuneDepth null (general 9th-house reading). NEVER a certainty about the father's health,
// lifespan, or death, and never a dated mortality window — paternal-CARE awareness only.
const ENABLE_FORTUNE_DEPTH = true;
// Foreign Settlement & Global Life depth (SOP D10): the 4-9-12 relocation triangle, permanent-vs-
// temporary differentiator, Rahu/Moon/Saturn foreign karakas, D4 (Chaturthamsha) PR/visa gate, D9
// second-half roots, D10 overseas career engine, D12 parental-distance lens, the belonging-vs-
// expansion / 6-12 visa-patience / D12 parental-duty axes, 4-trajectory classification and timing
// drivers. Off -> flags.foreignDepth null (general 12th-house reading). NEVER a guaranteed visa, PR,
// citizenship or immigration OUTCOME — strong-probability trajectories and preparation guidance only.
const ENABLE_FOREIGN_DEPTH = true;
// Self & Character depth (Domain Patch 1): the Lagna–Sun–Moon–Atmakaraka identity triad across D1/D9,
// the D1→D9 self-maturation shift, Paka Lagna, Karakamsha, Chandra Lagna and the nodal/dominant axis.
// Off -> flags.selfContext null (general Lagna/Sun/Moon identity reading). Additive; no scoring change.
const ENABLE_SELF_DEPTH = true;
// Career & Ambition SOP context (Domain Patch 2): the AK–AmK alignment angle, the D1→D9 dignity /
// Vargottama shift for career planets, the Karakamsha, and the D10 cross-link extras (where the D10
// Lagna falls in D1, Sun & Saturn in D10, boundary-sensitivity). Off -> flags.careerSopContext null
// (the existing careerCompass reading still stands). Additive; no scoring change.
const ENABLE_CAREER_DEPTH = true;
// Siblings & Courage depth (Domain Patch 3): the 3rd/Mars/11th convergence across D1, D9 AND D3
// (Drekkana), the self-effort-vs-friction differentiator (1st–3rd lord 6-8 angle, Saturn/Rahu/Ketu
// on the courage axis), and the action/initiative timing drivers. Off -> flags.siblingsDepth null.
const ENABLE_SIBLINGS_DEPTH = true;
// Mother & Home depth (Domain Patch 4): the 4th/Moon/Mars-Bhumikaraka/Venus convergence across D1,
// D4, D9 AND D12 (maternal lineage), the Paksha Bala (waxing/waning Moon), 4th-house aspects + Jupiter
// grace, the roots-vs-responsibility differentiator (Neecha Bhanga aware), and home/property timing.
// Off -> flags.motherDepth null. NEVER a mother health/loss/lifespan prediction — care and roots only.
const ENABLE_MOTHER_DEPTH = true;
const NAISARGIKA_KARAKA = { children:"Jupiter", siblings:"Mars", mother:"Moon", marriage:"Venus", wealth:"Jupiter", fortune:"Sun", foreign:"Rahu" };
const NAISARGIKA_ROLE   = { children:"Putrakaraka", siblings:"Bhratrukaraka", mother:"Matrukaraka", marriage:"Kalatrakaraka", wealth:"Dhanakaraka", fortune:"Pitrukaraka", foreign:"Videsha karaka" };
// The single list of OWNER-ONLY flags the public (paid-user) packet must never carry. The gate in
// the report writer strips exactly these; add any future sensitive flag here, nowhere else.
const OWNER_ONLY_FLAGS = ["ownerSensitive","intimacyProfile","affairTiming"];
//  Jyotish Precision Analyzer  |  analyze.js  |  v3.0
//  All four scoring tiers applied against computed chart data from chart.js
//
//  Tier 1 : Functional benefic/malefic by lagna + dignity modifier
//  Tier 2 : Normalised per-domain thresholds + domain-weighted summary
//  Tier 3 : Combustion + planetary war + Parashari special aspects
//  Tier 4 : Yoga detection override + score-delta reason ranking
// ─────────────────────────────────────────────────────────────────────────────

const SIGNS = [
  "Aries","Taurus","Gemini","Cancer","Leo","Virgo",
  "Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"
];

const signLord = {
  Aries:"Mars", Taurus:"Venus", Gemini:"Mercury", Cancer:"Moon",
  Leo:"Sun", Virgo:"Mercury", Libra:"Venus", Scorpio:"Mars",
  Sagittarius:"Jupiter", Capricorn:"Saturn", Aquarius:"Saturn", Pisces:"Jupiter"
};

const HOUSE_SIGN_BY_LAGNA = {};
SIGNS.forEach((lagna, idx) => {
  HOUSE_SIGN_BY_LAGNA[lagna] = {};
  for (let h = 1; h <= 12; h++) {
    HOUSE_SIGN_BY_LAGNA[lagna][h] = SIGNS[(idx + h - 1) % 12];
  }
});

// ── TIER 1-A  Functional status (B=+2, M=−2, N=0, Y=+3) ─────────────────────
const FUNCTIONAL_STATUS = {
  //           Sun   Moon  Mars  Merc  Jup   Venus Saturn Rahu  Ketu
  Aries:      ["N",  "B",  "Y",  "N",  "N",  "N",  "M",   "N",  "N"],
  Taurus:     ["M",  "N",  "M",  "N",  "N",  "B",  "Y",   "N",  "N"],
  Gemini:     ["M",  "M",  "M",  "Y",  "B",  "M",  "N",   "N",  "N"],
  Cancer:     ["B",  "N",  "Y",  "M",  "N",  "N",  "M",   "N",  "N"],
  Leo:        ["N",  "M",  "Y",  "B",  "N",  "M",  "M",   "N",  "N"],
  Virgo:      ["M",  "M",  "M",  "N",  "B",  "M",  "N",   "N",  "N"],
  Libra:      ["M",  "M",  "M",  "B",  "N",  "N",  "Y",   "N",  "N"],
  Scorpio:    ["M",  "B",  "Y",  "N",  "M",  "M",  "M",   "N",  "N"],
  Sagittarius:["N",  "M",  "M",  "M",  "N",  "N",  "M",   "N",  "N"],
  Capricorn:  ["M",  "M",  "Y",  "B",  "N",  "Y",  "N",   "N",  "N"],
  Aquarius:   ["M",  "M",  "N",  "B",  "N",  "Y",  "N",   "N",  "N"],
  Pisces:     ["M",  "N",  "M",  "N",  "B",  "N",  "M",   "N",  "N"],
};
const FS_PLANETS = ["Sun","Moon","Mars","Mercury","Jupiter","Venus","Saturn","Rahu","Ketu"];
const FS_SCORE   = { B: 2, M: -2, N: 0, Y: 3 };

function functionalStatus(planet, lagna) {
  const row = FUNCTIONAL_STATUS[lagna];
  if (!row) return "N";
  const idx = FS_PLANETS.indexOf(planet);
  return idx >= 0 ? row[idx] : "N";
}
function functionalScore(planet, lagna) { return FS_SCORE[functionalStatus(planet, lagna)] ?? 0; }

// ── TIER 1-B  Dignity ────────────────────────────────────────────────────────
const EXALTATION = {
  Sun:"Aries", Moon:"Taurus", Mars:"Capricorn", Mercury:"Virgo",
  Jupiter:"Cancer", Venus:"Pisces", Saturn:"Libra",
  Rahu:"Gemini", Ketu:"Sagittarius"
};
const DEBILITATION = {
  Sun:"Libra", Moon:"Scorpio", Mars:"Cancer", Mercury:"Pisces",
  Jupiter:"Capricorn", Venus:"Virgo", Saturn:"Aries",
  Rahu:"Sagittarius", Ketu:"Gemini"
};
const OWN_SIGNS = {
  Sun:["Leo"], Moon:["Cancer"], Mars:["Aries","Scorpio"],
  Mercury:["Gemini","Virgo"], Jupiter:["Sagittarius","Pisces"],
  Venus:["Taurus","Libra"], Saturn:["Capricorn","Aquarius"],
  Rahu:[], Ketu:[]
};
// Naisargika (natural permanent) planetary friendship — used to report a planet's sign
// relationship (friend/enemy/neutral) so the engine matches the birth-chart sheet instead of
// flatly calling a friend-sign placement "neutral". (The nodes have no standard rulership.)
const NAT_FRIEND = {
  Sun:["Moon","Mars","Jupiter"], Moon:["Sun","Mercury"], Mars:["Sun","Moon","Jupiter"],
  Mercury:["Sun","Venus"], Jupiter:["Sun","Moon","Mars"], Venus:["Mercury","Saturn"], Saturn:["Mercury","Venus"]
};
const NAT_ENEMY = {
  Sun:["Venus","Saturn"], Moon:[], Mars:["Mercury"], Mercury:["Moon"],
  Jupiter:["Mercury","Venus"], Venus:["Sun","Moon"], Saturn:["Sun","Moon","Mars"]
};
function natRelation(planet, sign){
  const lord = V_LORD[sign];
  if(!lord || !NAT_FRIEND[planet]) return null;   // nodes / unknown
  if(lord === planet) return "own";
  if(NAT_FRIEND[planet].includes(lord)) return "friend";
  if((NAT_ENEMY[planet]||[]).includes(lord)) return "enemy";
  return "neutral";
}

function dignityModifier(planet, sign) {
  if (!planet || !sign) return 0;
  if (EXALTATION[planet] === sign) return 1;
  if (DEBILITATION[planet] === sign) return -1;
  if ((OWN_SIGNS[planet] || []).includes(sign)) return 1;
  return 0;
}

function dignityLabel(planet, sign) {
  if (EXALTATION[planet] === sign) return "Exalted";
  if (DEBILITATION[planet] === sign) return "Debilitated";
  if ((OWN_SIGNS[planet] || []).includes(sign)) return "Own sign";
  return "";
}

// ── TIER 2-A  Per-domain max scores ──────────────────────────────────────────
// DOMAIN_MAX recalibrated for weighted aspect scoring (Jupiter trinal = ±2.5,
// Mars special = ±2.0, Saturn upachaya = ±1.5). Old maxes were set for flat ±1
// which caused Strong threshold to be breached by a single Jupiter aspect alone.
// New maxes restore meaningful discrimination between Developing/Strong/Weak.
const DOMAIN_MAX = {
  "Identity & Personality":    9,
  "Wealth & Family":          12,
  "Marriage & Relationship":  14,
  "Career & Ambition":        16,
  "Emotional Fidelity":       12,
  "Health & Vitality":        16,
};
function getStrength(score, domainTitle) {
  const max = DOMAIN_MAX[domainTitle] || 8;
  if (score >= 0.40 * max) return "Strong";
  if (score <= -0.15 * max) return "Weak";
  return "Developing";
}

// ── TIER 2-B  Domain salience weights ────────────────────────────────────────
const DOMAIN_WEIGHT = {
  "Career & Ambition":        1.5,
  "Wealth & Family":          1.5,
  "Marriage & Relationship":  1.3,
  "Health & Vitality":        1.2,
  "Identity & Personality":   1.0,
  "Emotional Fidelity":       0.8,
};
const MAJOR_DOMAINS = ["Career & Ambition","Wealth & Family","Marriage & Relationship"];

// ── Domain configs ────────────────────────────────────────────────────────────
const DOMAIN_CONFIG = [
  {
    title: "Identity & Personality",
    houses: [1],
    karakas: ["Sun","Moon"],
    overview: "Your 1st house (Lagna) is your cosmic fingerprint — it shows the face you show the world, your physical constitution, and the core pattern of how you engage with life. The Sun defines your soul authority and confidence; the Moon shapes your emotional nature and instinctive responses. Together they form the foundation from which all other life areas are read.",
    flagLogic: "When the Lagna and its lord are under pressure, or the Sun and Moon are weakened, the native may struggle with self-confidence, direction, or a fragmented sense of identity. Developing means the pattern exists but fluctuates — circumstances can either build or erode the core self depending on timing.",
    beginner: "Think of this as your 'who am I' chart area. It reflects your personality, first impressions, physical body, and life force."
  },
  {
    title: "Wealth & Family",
    houses: [2, 11],
    karakas: ["Jupiter","Venus","Mercury"],
    overview: "The 2nd house covers family of origin, accumulated wealth, speech, and food. The 11th house covers gains, income, elder siblings, and social networks. Jupiter brings wisdom and expansion to wealth; Venus adds harmony and material refinement; Mercury manages transactions and communication of resources. The D9 chart confirms whether these material promises mature and sustain over the later half of life.",
    flagLogic: "Vulnerabilities arise when 2nd and 11th lords are placed in dusthana houses (6, 8, 12) or are afflicted by malefics without counterbalancing support. A Developing verdict means earning potential exists but retention, family harmony, or gains remain inconsistent.",
    beginner: "This area covers your finances, earning ability, family relationships, and whether the money you make stays with you."
  },
  {
    title: "Marriage & Relationship",
    houses: [7, 8, 12],
    karakas: ["Venus","Jupiter","Moon"],
    overview: "The 7th house is the primary house of partnership, marriage, and the nature of the spouse. The 8th extends into the depth, longevity, and transformation of the bond — including shared resources. The 12th speaks to bedroom intimacy, emotional withdrawal, and the dissolution dimension of any union. Venus is the primary karaka of love and harmony; Jupiter of wisdom in partnership; Moon of emotional resonance and compatibility.",
    flagLogic: "Vulnerable verdicts arise when 7th lord, Venus, and the 7th house in D9 are all simultaneously under pressure. Developing reflects attraction and intent without stable continuity. D9 confirmation is essential — a strong D1 with a weak D9 means early promise that fades.",
    beginner: "This covers your marriage, romantic relationships, the quality of your bond with your partner, and whether partnerships tend to be harmonious or challenging."
  },
  {
    title: "Career & Ambition",
    houses: [10, 11, 6],
    karakas: ["Sun","Saturn","Mercury","Jupiter"],
    overview: "The 10th house is the apex of the chart — karma, career, reputation, and your visible contribution to the world. The 6th house governs service, competition, daily effort, and the discipline required to sustain a career. The 11th brings gains and recognition. Saturn brings structure and longevity to career; Mercury communication and analytical skill; Sun authority and recognition; Jupiter expansion and wisdom in professional fields.",
    flagLogic: "Pressure on the 10th lord, Sun, or Saturn with weak D9 support produces delays, obstacles, or a career that never quite reaches its visible potential. Developing means the talent is real but the path is longer or harder than average.",
    beginner: "This is about your career, professional reputation, ambition, and whether your hard work translates into visible success and recognition."
  },
  {
    title: "Emotional Fidelity",
    houses: [12, 8],
    karakas: ["Saturn","Ketu","Moon"],
    overview: "The 12th house governs withdrawal, hidden life, subconscious patterns, and what happens away from the public eye — including secret relationships, foreign connections, and bed pleasures. The 8th house rules hidden matters, sudden changes, deep psychological drives, and the transformative forces that operate beneath the surface of life. Saturn governs restraint and karmic discipline; Ketu brings detachment and past-life patterns; Moon reveals emotional vulnerability and susceptibility to unseen impulses.",
    flagLogic: "When the 12th and 8th houses have afflicted lords combined with a pressured Moon, the chart shows difficulty in maintaining emotional boundaries, susceptibility to secret liaisons, or hidden emotional needs that drive behaviour outside the primary relationship. Developing here suggests the impulse exists but has not yet manifested or is being consciously contained.",
    beginner: "This area reflects your inner emotional world, hidden desires, capacity for discretion, and the patterns around secret or private aspects of your personal life — including fidelity and impulse control in intimate matters."
  },
  {
    title: "Health & Vitality",
    houses: [6, 8, 12],
    karakas: ["Sun","Moon","Saturn","Mars"],
    overview: "The dusthana triad of 6th (disease, immune system), 8th (chronic and hidden illness, surgery), and 12th (hospitalisation, confinement, long-term drain) together map the health axis. The Sun represents vitality and the heart; Moon the mind and fluids; Saturn chronic conditions and aging; Mars inflammation, injuries, and fevers. D9 confirmation reveals whether health pressures resolve or deepen with age.",
    flagLogic: "Multiple dusthana planets plus a weakened Sun and Moon indicates a chart carrying genuine health burden. Developing means sensitivity and periodic strain but not a uniformly compromised constitution.",
    beginner: "This reveals your physical vitality, vulnerability to illness, recovery capacity, and long-term health patterns — whether your constitution is robust or needs careful maintenance."
  }
];

// ── Helpers ───────────────────────────────────────────────────────────────────
function normalizeHouses(houses) {
  const out = {};
  for (let i = 1; i <= 12; i++) {
    out[i] = Array.isArray(houses?.[i]) ? houses[i]
           : Array.isArray(houses?.[String(i)]) ? houses[String(i)]
           : [];
  }
  return out;
}

function getPlanetHouse(houses, planet) {
  for (let i = 1; i <= 12; i++) {
    if ((houses[i] || []).includes(planet)) return i;
  }
  return null;
}

function houseSign(lagnaSign, houseNum) {
  return HOUSE_SIGN_BY_LAGNA[lagnaSign]?.[houseNum] || null;
}

function getSupportBucket(houseNum) {
  if ([1,4,5,7,9,10,11].includes(houseNum)) return "supportive";
  if ([6,8,12].includes(houseNum)) return "stress";
  return "neutral";
}

// ── TIER 3-A  Combustion ─────────────────────────────────────────────────────
const COMBUSTION_ORB = { Moon:7, Mars:17, Mercury:14, Jupiter:11, Venus:10, Saturn:15 };

function buildCombustFlags(planetDegrees) {
  const combust = new Set();
  if (!planetDegrees || planetDegrees.Sun == null) return combust;
  const sunDeg = planetDegrees.Sun;
  for (const [planet, orb] of Object.entries(COMBUSTION_ORB)) {
    if (planetDegrees[planet] == null) continue;
    let diff = Math.abs(planetDegrees[planet] - sunDeg);
    if (diff > 180) diff = 360 - diff;
    if (diff <= orb) combust.add(planet);
  }
  return combust;
}

// ── TIER 3-B  Planetary war ───────────────────────────────────────────────────
const WAR_PLANETS = ["Mars","Mercury","Jupiter","Venus","Saturn"];

function buildWarLosers(planetDegrees, planetLatitudes) {
  const losers = new Set();
  if (!planetDegrees || !planetLatitudes) return losers;
  for (let i = 0; i < WAR_PLANETS.length; i++) {
    for (let j = i + 1; j < WAR_PLANETS.length; j++) {
      const p1 = WAR_PLANETS[i], p2 = WAR_PLANETS[j];
      if (planetDegrees[p1] == null || planetDegrees[p2] == null) continue;
      let diff = Math.abs(planetDegrees[p1] - planetDegrees[p2]);
      if (diff > 180) diff = 360 - diff;
      if (diff <= 1.0) losers.add((planetLatitudes[p1] ?? 0) < (planetLatitudes[p2] ?? 0) ? p1 : p2);
    }
  }
  return losers;
}

// ── TIER 3-C  Aspects — Weighted Parashari Graha Drishti ─────────────────────
//
// Classical weights (Parashari tradition):
//
//  Jupiter 5th / 9th (trinal aspects) — STRONGEST: grace flows through dharmic houses.
//    Benefic/Yogakaraka Jupiter: +2.5  |  Malefic Jupiter: −1.5
//    Even a neutral Jupiter on 5th/9th brings some uplift to the domain.
//
//  Jupiter 7th (full drishti) — STRONG:
//    Benefic/Yogakaraka: +1.5  |  Malefic: −1.0
//
//  Mars 4th / 8th (special aspects) — FORCEFUL:
//    4th (kendra): active energy, can build or disrupt.
//    8th (dusthana): most destructive special aspect when malefic.
//    Benefic/Yogakaraka Mars: +1.5  |  Malefic Mars: −2.0
//
//  Saturn 3rd / 10th (upachaya aspects) — CHRONIC:
//    Grows slowly; results compound over time.
//    Benefic/Yogakaraka Saturn: +1.0  |  Malefic Saturn: −1.5
//
//  All planets 7th — STANDARD full drishti:
//    Benefic/Yogakaraka: +1.0  |  Malefic: −1.0
//
// The offsets below are from the PLANET'S house number, matching the
// South Indian Parashari reckoning (wrap-around within 1–12):
//   +6 = 7th from planet  (all planets)
//   +3 = 4th from planet, +7 = 8th from planet  (Mars only)
//   +4 = 5th from planet, +8 = 9th from planet  (Jupiter only)
//   +2 = 3rd from planet, +9 = 10th from planet (Saturn only)

function getAspects(planet, planetHouseNum) {
  const h    = planetHouseNum;
  const wrap = n => ((n - 1 + 12) % 12) + 1;
  // Returns array of { house, weight_benefic, weight_malefic, label }
  const aspects = [{ house: wrap(h + 6), wb: 1.0, wm: -1.0, label: '7th (full)' }];
  if (planet === 'Mars') {
    aspects.push({ house: wrap(h + 3), wb: 1.5, wm: -2.0, label: '4th (special)' });
    aspects.push({ house: wrap(h + 7), wb: 1.5, wm: -2.0, label: '8th (special)' });
  }
  if (planet === 'Jupiter') {
    aspects.push({ house: wrap(h + 4), wb: 2.5, wm: -1.5, label: '5th trinal (strongest)' });
    aspects.push({ house: wrap(h + 8), wb: 2.5, wm: -1.5, label: '9th trinal (strongest)' });
  }
  if (planet === 'Saturn') {
    aspects.push({ house: wrap(h + 2), wb: 1.0, wm: -1.5, label: '3rd upachaya' });
    aspects.push({ house: wrap(h + 9), wb: 1.0, wm: -1.5, label: '10th upachaya' });
  }
  return aspects;
}

// Keep backward-compatible helper (used only for retro-detection, not scoring)
function getAspectedHouses(planet, planetHouseNum) {
  return getAspects(planet, planetHouseNum).map(a => a.house);
}

// ── TIER 4-A  Yoga detection ─────────────────────────────────────────────────
const KENDRA_HOUSES  = [1,4,7,10];
const TRIKONA_HOUSES = [1,5,9];

function detectYogas(chart) {
  const houses = normalizeHouses(chart.houses);
  const lagna  = chart.lagnaSign;
  const yogas  = [];
  const ph = p => getPlanetHouse(houses, p);
  const ps = p => { const h = ph(p); return h ? houseSign(lagna, h) : null; };

  // Pancha Mahapurusha
  const pmp = [
    { name:"Hamsa Yoga",   planet:"Jupiter", affects:["Marriage & Relationship","Career & Ambition"] },
    { name:"Malavya Yoga", planet:"Venus",   affects:["Marriage & Relationship","Wealth & Family"] },
    { name:"Ruchaka Yoga", planet:"Mars",    affects:["Career & Ambition","Health & Vitality"] },
    { name:"Sasa Yoga",    planet:"Saturn",  affects:["Career & Ambition","Emotional Fidelity"] },
    { name:"Bhadra Yoga",  planet:"Mercury", affects:["Career & Ambition","Wealth & Family"] },
  ];
  for (const { name, planet, affects } of pmp) {
    const h = ph(planet); const sign = ps(planet);
    if (!h || !sign) continue;
    if (KENDRA_HOUSES.includes(h) && dignityModifier(planet, sign) >= 1) {
      yogas.push({ name, type:"BOOST", domains: affects,
        reason:`${name}: ${planet} is exalted or in own sign in a kendra — elevates ${affects.join(" and ")}.` });
    }
  }

  // Raja Yoga
  const kendraLords  = [...new Set(KENDRA_HOUSES.map(h => { const s=houseSign(lagna,h); return s?signLord[s]:null; }).filter(Boolean))];
  const trikonaLords = [...new Set(TRIKONA_HOUSES.map(h => { const s=houseSign(lagna,h); return s?signLord[s]:null; }).filter(Boolean))];
  outer: for (const kl of kendraLords) {
    for (const tl of trikonaLords) {
      if (kl === tl) continue;
      const klH = ph(kl), tlH = ph(tl);
      if (!klH || !tlH) continue;
      if (klH === tlH) {
        // Name the 9th-lord + 10th-lord conjunction specifically: the Dharma-Karmadhipati Raja Yoga,
        // the strongest career-elevation yoga (values and worldly action fused). Other kendra-trikona
        // conjunctions stay the generic Raja Yoga.
        const l9 = signLord[houseSign(lagna, 9)];
        const l10 = signLord[houseSign(lagna, 10)];
        const isDK = (kl === l10 && tl === l9) || (kl === l9 && tl === l10);
        const yogaName = isDK ? "Dharma-Karmadhipati Raja Yoga" : "Raja Yoga";
        yogas.push({ name:yogaName, type:"BOOST", domains:["Career & Ambition","Wealth & Family","Identity & Personality"],
          reason:`${yogaName}: ${kl} (kendra lord) and ${tl} (trikona lord) conjunct — powerful career and wealth elevation.` });
        break outer;
      }
    }
  }

  // Dhana Yoga
  const dhanaHouses = [2,5,9,11];
  const dhanaLords = [...new Set(dhanaHouses.map(h => { const s=houseSign(lagna,h); return s?signLord[s]:null; }).filter(Boolean))];
  const dhanaCount = dhanaLords.filter(dl => { const h=ph(dl); return h && dhanaHouses.includes(h); }).length;
  if (dhanaCount >= 2) {
    yogas.push({ name:"Dhana Yoga", type:"BOOST", domains:["Wealth & Family","Career & Ambition"],
      reason:`Dhana Yoga: ${dhanaCount} wealth-house lords mutually placed — strong financial signification.` });
  }

  // Viparita Raja Yoga
  const dusthanas = [6,8,12];
  const dusthanaLords = dusthanas.map(h => { const s=houseSign(lagna,h); return s?signLord[s]:null; }).filter(Boolean);
  const viparitaCount = dusthanaLords.filter(dl => { const h=ph(dl); return h && dusthanas.includes(h); }).length;
  if (viparitaCount >= 2) {
    // FIX 6: Viparita RY now BOOSTS the dusthana domains it activates.
    // Classical: when dusthana lords occupy other dusthanas, the negative energy
    // cancels and inverts — producing unexpected gains, resilience and hidden strength
    // particularly for Health, Emotional, and transformative domains (8th/12th).
    // Previous REMOVE_FLAG had no scoring impact; BOOST lifts the domain verdict.
    yogas.push({ name:"Viparita Raja Yoga", type:"BOOST",
      domains:["Health & Vitality","Emotional Fidelity","Marriage & Relationship"],
      reason:`Viparita Raja Yoga: ${viparitaCount} dusthana lords placed in dusthanas — adversity inverts to hidden strength in these domains.` });
  }

  // Kemadruma (negative)
  const moonH = ph("Moon");
  if (moonH) {
    const wrap = n => ((n - 1 + 12) % 12) + 1;
    const h2 = wrap(moonH + 1), h12 = wrap(moonH - 1);
    const allP = ["Sun","Mars","Mercury","Jupiter","Venus","Saturn"];
    if (!allP.some(p => { const h=ph(p); return h===h2||h===h12; })) {
      yogas.push({ name:"Kemadruma Yoga", type:"SUPPRESS", domains:["Identity & Personality","Wealth & Family"],
        reason:`Kemadruma Yoga: Moon has no planets in adjacent houses — emotional instability signal.` });
    }
  }

  // Neecha Bhanga
  for (const planet of FS_PLANETS) {
    const sign = ps(planet);
    if (!sign || DEBILITATION[planet] !== sign) continue;
    const dispositor = signLord[sign];
    const dispH = ph(dispositor);
    if (dispH && KENDRA_HOUSES.includes(dispH)) {
      yogas.push({ name:"Neecha Bhanga", type:"REMOVE_FLAG", domains: DOMAIN_CONFIG.map(d=>d.title), planet,
        targetFlag:`neecha-${planet.toLowerCase()}`,
        reason:`Neecha Bhanga: ${planet} is debilitated but its dispositor ${dispositor} is in a kendra — debilitation cancelled.` });
    }
  }

  // Parivartana Yoga (Mutual Reception) — FIX 7
  // Two planets each placed in the other's own sign = strong mutual exchange.
  // Classical effect: both planets behave as if in own sign → dignity boost.
  // Score impact: each planet in the exchange gains +1 to domain score (via BOOST)
  // when either planet is a karaka or lord relevant to a domain.
  const parivartanaPairs = [];
  for (let i=0; i<FS_PLANETS.length; i++) {
    for (let j=i+1; j<FS_PLANETS.length; j++) {
      const p1 = FS_PLANETS[i], p2 = FS_PLANETS[j];
      if (!p1 || !p2) continue;
      const h1 = ph(p1), h2 = ph(p2);
      if (!h1 || !h2) continue;
      const s1 = houseSign(lagna, h1), s2 = houseSign(lagna, h2);
      if (!s1 || !s2) continue;
      const own1 = OWN_SIGNS[p1] || [], own2 = OWN_SIGNS[p2] || [];
      // p1 in p2's sign AND p2 in p1's sign
      if (own2.includes(s1) && own1.includes(s2)) {
        parivartanaPairs.push({ p1, p2, h1, h2, s1, s2 });
        // Determine which domains benefit from this exchange
        const activeDomains = DOMAIN_CONFIG
          .filter(d => d.houses.includes(h1) || d.houses.includes(h2) ||
                       d.karakas.includes(p1) || d.karakas.includes(p2))
          .map(d => d.title);
        if (activeDomains.length > 0) {
          yogas.push({
            name: "Parivartana Yoga",
            type: "BOOST",
            domains: activeDomains,
            reason: `Parivartana Yoga: ${p1} in ${s1} and ${p2} in ${s2} — mutual reception; both planets act as if in own sign, strengthening the domains they rule and occupy.`
          });
        }
      }
    }
  }

  return yogas;
}

// ── Core domain scoring ────────────────────────────────────────────────────────
function scoreChartDomain(chart, config, combustSet, warLosers) {
  const houses = normalizeHouses(chart.houses);
  const lagna  = chart.lagnaSign;
  let score    = 0;
  const flags   = [];
  const reasons = [];

  config.houses.forEach(houseNum => {
    const sign        = houseSign(lagna, houseNum);
    const housePlanets = houses[houseNum] || [];

    housePlanets.forEach(planet => {
      const fs   = functionalStatus(planet, lagna);
      const base = FS_SCORE[fs] ?? 0;
      const dig  = sign ? dignityModifier(planet, sign) : 0;
      const comb = combustSet.has(planet) ? -1 : 0;
      const war  = warLosers.has(planet)  ? -1 : 0;
      const total = base + dig + comb + war;
      score += total;

      const lbl = fs==="Y"?"yogakaraka":fs==="B"?"benefic":fs==="M"?"malefic":"neutral";
      const extras = [dig>0?"exalted/own":"",dig<0?"debilitated":"",combustSet.has(planet)?"combust":"",warLosers.has(planet)?"war-defeated":""].filter(Boolean);
      const extStr = extras.length ? ` (${extras.join(", ")})` : "";
      reasons.push({ text:`House ${houseNum}: ${planet} is ${lbl}${extStr} — contributes ${total>=0?"+":""}${total} to this domain.`, delta:total, type:dig?"DIGNITY":"HOUSE_PLANET", planet, house:houseNum });

      if (fs==="Y") flags.push(`yogakaraka-${planet.toLowerCase()}`);
      if (combustSet.has(planet)) flags.push(`combust-${planet.toLowerCase()}`);
      if (warLosers.has(planet)) flags.push(`graha-yuddha-${planet.toLowerCase()}`);
      if (fs==="M"||comb||war) flags.push(`house-${houseNum}-pressure`);
    });

    // Lord
    const lord     = sign ? signLord[sign] : null;
    const lordHouse = lord ? getPlanetHouse(houses, lord) : null;
    if (!lord) {
      score -= 1;
      flags.push(`house-${houseNum}-sign-missing`);
      reasons.push({ text:`House ${houseNum} sign could not be resolved.`, delta:-1, type:"LORD", house:houseNum });
    } else if (lordHouse === null) {
      score -= 1;
      flags.push(`house-${houseNum}-lord-missing`);
      reasons.push({ text:`House ${houseNum} lord ${lord} not found in chart.`, delta:-1, type:"LORD", planet:lord, house:houseNum });
    } else {
      const bucket   = getSupportBucket(lordHouse);
      const lordSign = houseSign(lagna, lordHouse);
      const lordDig  = lordSign ? dignityModifier(lord, lordSign) : 0;
      const lordFS   = functionalStatus(lord, lagna);
      // FIX 4: Graduated dusthana lord scoring.
      // Old: all lords in H6/8/12 scored flat -2 regardless of functional status.
      // Classical: a yogakaraka/benefic lord in dusthana is stressed but not destroyed —
      // it partially retains its positive quality (Viparita Yoga tendency).
      // A malefic lord in its own dusthana is even more destructive than flat -2.
      let lordBase;
      if (bucket === "supportive") {
        lordBase = lordFS === "Y" ? 3 : lordFS === "B" ? 2 : 0;
      } else if (bucket === "stress") {
        if (lordFS === "Y")      lordBase = -1;   // YK in dusthana: stressed but dignity buffers
        else if (lordFS === "B") lordBase = -1;   // Benefic in dusthana: partially offset
        else if (lordFS === "M") lordBase = -3;   // Malefic in dusthana: compounded
        else                     lordBase = -2;   // Neutral in dusthana: standard
      } else {
        lordBase = 0;
      }
      const lordTotal = lordBase + lordDig;
      score += lordTotal;
      if (bucket === "supportive") {
        reasons.push({ text:`House ${houseNum} lord ${lord} in house ${lordHouse} — structural support${lordDig>0?" (dignified, bonus)":lordDig<0?" (debilitated, reduced)":""}.`, delta:lordTotal, type:"LORD", planet:lord, house:houseNum });
      } else if (bucket === "stress") {
        const stressNote = lordFS === "Y" || lordFS === "B" ? " (functional status partially offsets stress)" : lordFS === "M" ? " (malefic lord in dusthana — compounded pressure)" : "";
        flags.push(`house-${houseNum}-lord-under-stress`);
        reasons.push({ text:`House ${houseNum} lord ${lord} in house ${lordHouse} (dusthana placement)${stressNote}.`, delta:lordTotal, type:"LORD", planet:lord, house:houseNum });
      } else {
        reasons.push({ text:`House ${houseNum} lord ${lord} in house ${lordHouse} — neutral placement.`, delta:lordTotal, type:"LORD", planet:lord, house:houseNum });
      }
    }
  });

  // Karakas — FIX 5: primary karaka (first in array) scores 1.5x secondary karakas.
  // Classical: Venus is primary karaka for Marriage, Jupiter for Wealth/Children etc.
  // Treating all karakas equally understates the primary's influence on domain verdict.
  config.karakas.forEach((planet, karakaIdx) => {
    const planetHouse = getPlanetHouse(houses, planet);
    if (planetHouse === null) return;
    const sign   = houseSign(lagna, planetHouse);
    const dig    = sign ? dignityModifier(planet, sign) : 0;
    const bucket = getSupportBucket(planetHouse);
    const comb   = combustSet.has(planet) ? -1 : 0;
    const war    = warLosers.has(planet)  ? -1 : 0;
    const bucketBase = bucket==="supportive"?1:bucket==="stress"?-1:0;
    const baseTotal  = bucketBase + Math.trunc(dig * 0.5) + comb + war;
    // Primary karaka (index 0) gets 1.5x multiplier; secondary karakas get 1x
    const karakaWeight = karakaIdx === 0 ? 1.5 : 1.0;
    const total = Math.round(baseTotal * karakaWeight * 10) / 10;
    score += total;
    const primaryLabel = karakaIdx === 0 ? "primary karaka" : "secondary karaka";
    if (bucket==="stress") {
      flags.push(`${planet.toLowerCase()}-under-pressure`);
      reasons.push({ text:`${planet} (${primaryLabel}) in house ${planetHouse} adds strain${combustSet.has(planet)?" — also combust":""}.`, delta:total, type:"KARAKA", planet, house:planetHouse });
    } else if (bucket==="supportive") {
      reasons.push({ text:`${planet} (${primaryLabel}) supports this domain from house ${planetHouse}${dig>0?" — dignified":""}.`, delta:total, type:"KARAKA", planet, house:planetHouse });
    }
  });

  // Aspects (Tier 3-C) — weighted Parashari graha drishti
  const allPlanets = [...FS_PLANETS];
  allPlanets.forEach(planet => {
    const planetH = getPlanetHouse(houses, planet);
    if (!planetH) return;
    const aspectList = getAspects(planet, planetH);
    const fs = functionalStatus(planet, lagna);

    // FIX 1: Dignified-neutral rule — a neutral planet that is exalted or in own
    // sign acts as functionally benefic for ASPECT purposes (not for lordship).
    // Classical Parashari: dignity overrides neutrality when casting aspects.
    const planetSign = houseSign(lagna, planetH); // sign the aspecting planet occupies
    const planetDig  = planetSign ? dignityModifier(planet, planetSign) : 0;
    const effectiveFs = (fs === 'N' && planetDig >= 1) ? 'B' : fs;

    aspectList.forEach(({ house: aspectedHouse, wb, wm, label }) => {
      // Skip if the planet is already IN that house (conjunction, not aspect)
      if ((houses[aspectedHouse] || []).includes(planet)) return;
      // Skip if the aspected house is not one of this domain houses
      if (!config.houses.includes(aspectedHouse)) return;

      if (effectiveFs === 'Y') {
        score += wb;
        reasons.push({
          text: `${planet} (yogakaraka) casts its ${label} aspect on house ${aspectedHouse} — strong uplift.`,
          delta: wb, type: 'ASPECT', planet, house: aspectedHouse
        });
      } else if (effectiveFs === 'B') {
        const dignity_note = (fs === 'N' && planetDig >= 1) ? ' (dignity elevates neutral to benefic)' : '';
        score += wb;
        reasons.push({
          text: `${planet} (benefic${dignity_note}) casts its ${label} aspect on house ${aspectedHouse}.`,
          delta: wb, type: 'ASPECT', planet, house: aspectedHouse
        });
      } else if (effectiveFs === 'M') {
        score += wm;
        flags.push(`malefic-aspect-house-${aspectedHouse}`);
        reasons.push({
          text: `${planet} (malefic) casts its ${label} aspect on house ${aspectedHouse} — puts pressure on this domain.`,
          delta: wm, type: 'ASPECT', planet, house: aspectedHouse
        });
      }
      // Neutral undignified planets cast no scored aspect — standard Parashari practice
    });
  });

  const strength = getStrength(score, config.title);
  const sortedReasons = reasons
    .filter(r => Math.abs(r.delta) > 0)
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
    .map(r => r.text);

  return { score, strength, flags, reasons: sortedReasons };
}

// ── Verdict combination ──────────────────────────────────────────────────────
function combineVerdict(d1, d9) {
  if (d1==="Strong"     && d9==="Strong")     return "In Full Flow";
  if (d1==="Weak"       && d9==="Weak")       return "Needs Tending";
  if (d1==="Strong"     && d9==="Weak")       return "Peak Comes Early";
  if (d1==="Weak"       && d9==="Strong")     return "Deferred, Not Denied";
  if (d1==="Developing" && d9==="Developing") return "Still Forming";
  if (d1==="Strong")                           return "Foundation Holds";
  if (d9==="Strong")                           return "Ripening";
  return "Still Forming";
}

// ── Build domain result with yoga overrides ───────────────────────────────────
function buildDomainResult(d1, d9, config, combustD1, warD1, combustD9, warD9, yogasD1, yogasD9) {
  const d1Result = scoreChartDomain(d1, config, combustD1, warD1);
  const d9Result = scoreChartDomain(d9, config, combustD9, warD9);
  let d1Strength = d1Result.strength;
  let d9Strength = d9Result.strength;
  let verdict    = combineVerdict(d1Strength, d9Strength);
  const allFlags   = [...new Set([...d1Result.flags, ...d9Result.flags])];
  const allReasons = [
    ...d1Result.reasons.slice(0,4).map(r=>`[D1] ${r}`),
    ...d9Result.reasons.slice(0,4).map(r=>`[D9] ${r}`)
  ];

  const relevantYogas = [...yogasD1, ...yogasD9].filter(y => y.domains.includes(config.title));
  for (const yoga of relevantYogas) {
    if (yoga.type==="BOOST") {
      // Boost the strength to Strong, then re-derive verdict so display is always consistent
      if (d1Strength!=="Strong") d1Strength = "Strong";
      verdict = combineVerdict(d1Strength, d9Strength);
      allReasons.unshift(`[YOGA] ${yoga.reason}`);
      allFlags.push(`yoga-${yoga.name.toLowerCase().replace(/\s+/g,"-")}`);
    }
    if (yoga.type==="SUPPRESS") {
      if (d1Result.score<0 || d9Result.score<0) {
        // Reflect underlying weakness in the displayed strengths so Strong/Strong/Vulnerable
        // contradiction cannot appear — the suppressed strength drops to Weak
        if (d1Result.score<0) d1Strength = "Weak";
        if (d9Result.score<0) d9Strength = "Weak";
        verdict = combineVerdict(d1Strength, d9Strength);
        allReasons.unshift(`[YOGA] ${yoga.reason}`);
        allFlags.push(`yoga-negative-${yoga.name.toLowerCase().replace(/\s+/g,"-")}`);
      }
    }
    if (yoga.type==="REMOVE_FLAG") allReasons.push(`[YOGA] ${yoga.reason}`);
  }

  // Final guard: verdict must always be consistent with the displayed d1/d9 strengths.
  // Re-derive once more so no yoga sequencing edge-case can leave an impossible combination.
  verdict = combineVerdict(d1Strength, d9Strength);

  return {
    title: config.title,
    d1Strength, d9Strength, verdict,
    factorOverview: config.overview,
    flagLogic: config.flagLogic,
    beginnerNote: config.beginner,
    flags: allFlags.map(f => f.replace(/-/g," ")),
    reasons: allReasons,
    _d1Result: d1Result,
    _d9Result: d9Result,
  };
}

// ── TIER 2-B  Weighted summary ───────────────────────────────────────────────
function buildSummary(domains) {
  const weightedStable     = domains.filter(d=>d.verdict==="In Full Flow").reduce((s,d)=>s+(DOMAIN_WEIGHT[d.title]||1),0);
  const weightedVulnerable = domains.filter(d=>d.verdict==="Needs Tending").reduce((s,d)=>s+(DOMAIN_WEIGHT[d.title]||1),0);
  const improvingCount     = domains.filter(d=>d.verdict==="Deferred, Not Denied"||d.verdict==="Peak Comes Early").length;

  let overallPattern = "Balanced chart with selective strengths and areas requiring attention.";
  if (weightedStable >= 4.0)      overallPattern = "This chart shows broad structural support across the most important life domains.";
  else if (weightedVulnerable>=3.5) overallPattern = "This chart carries repeated stress signatures across major domains — these areas need careful and conscious handling.";
  else if (improvingCount >= 2)     overallPattern = "This chart shows early unevenness but carries a noticeable pattern of later-life strengthening.";

  const earlyStrongDomains = domains.filter(d=>d.d1Strength==="Strong").map(d=>d.title);
  const lateStrongDomains  = domains.filter(d=>d.d9Strength==="Strong").map(d=>d.title);
  const earlyMajor = earlyStrongDomains.some(t=>MAJOR_DOMAINS.includes(t));
  const lateMajor  = lateStrongDomains.some(t=>MAJOR_DOMAINS.includes(t));

  const earlyLife = (earlyStrongDomains.length>2 && earlyMajor)
    ? "Outer-life promise is clearly visible in the earlier years, especially in key life domains."
    : "The early years may require conscious effort and course correction before momentum builds.";
  const laterLife = (lateStrongDomains.length>2 && lateMajor)
    ? "Later-life results look considerably stronger and more settled — the second half of life brings reward."
    : "Later-life results require deliberate strengthening; natural momentum alone may not deliver stability.";

  return { overallPattern, earlyLife, laterLife };
}

// ── Request handler ───────────────────────────────────────────────────────────
// ═══════════════════════════════════════════════════════════════════════════════
// CHARSTATEMENT ENGINE  — Step 1: Pattern · Indication · Activation · Caution
// ═══════════════════════════════════════════════════════════════════════════════
//
// Replaces flat domain scores with structured chart statements that encode:
//   Pattern     — the actual planetary configuration in the chart
//   Indication  — what that configuration suggests
//   Window      — dasha periods when this domain activates (with ages)
//   Caution     — what complicates, delays, or qualifies the indication
//   Confidence  — how many independent indicators agree (High / Medium / Low)
//
// The scoring engine (Tiers 1-4) remains intact as the evidence layer.
// These functions read its output and translate it into structured statements.

// ── Sign lord lookup ──────────────────────────────────────────────────────────
const SIGN_LORDS = {
  Aries:'Mars', Taurus:'Venus', Gemini:'Mercury', Cancer:'Moon', Leo:'Sun',
  Virgo:'Mercury', Libra:'Venus', Scorpio:'Mars', Sagittarius:'Jupiter',
  Capricorn:'Saturn', Aquarius:'Saturn', Pisces:'Jupiter'
};

// ── Domain activating planets = house lords + karakas ────────────────────────
// Called for D1 lagna. Returns the union of:
//   (a) Lords of each house in the domain
//   (b) Primary and secondary karakas for the domain
function getDomainActivators(config, lagnaSign) {
  const houseToSign = HOUSE_SIGN_BY_LAGNA[lagnaSign] || {};
  const houseLords  = config.houses
    .map(h => SIGN_LORDS[houseToSign[h]])
    .filter(Boolean);
  return [...new Set([...config.karakas, ...houseLords])];
}

// ── Dasha activation windows ─────────────────────────────────────────────────
// Returns ordered array of activation windows within the native's lifespan.
// Each window: { planet, level, within, from_age, to_age, priority }
//   priority: 'primary'   — planet runs its own Mahadasha
//             'strong'    — activator runs AD within another activator's MD
//             'secondary' — activator runs AD within a non-activator's MD
function getDashaActivationWindows(config, dashas, birthDate, lagnaSign, currentAge) {
  if (!dashas || !dashas.length) return [];

  const activators = getDomainActivators(config, lagnaSign);
  const birth = new Date(birthDate);
  // currentAge = the native's age (in years) at report-generation time. Used to
  // classify each window as already-passed, currently-running, or upcoming — so a
  // new customer generating today is shown what's AHEAD (and, as useful context,
  // what they have already moved through) rather than a flat whole-life list that
  // may open on periods already behind them.
  const nowAge = (typeof currentAge === 'number' && isFinite(currentAge)) ? currentAge : null;

  function toAge(dateStr) {
    return parseFloat(((new Date(dateStr) - birth) / (365.25*24*3600*1000)).toFixed(1));
  }

  function phaseOf(fromAge, toAge_) {
    if (nowAge === null) return 'unknown';
    if (toAge_ < nowAge) return 'past';
    if (fromAge > nowAge) return 'upcoming';
    return 'current';
  }

  const windows = [];

  dashas.forEach(md => {
    const mdFrom = toAge(md.startDate);
    const mdTo   = toAge(md.endDate);
    const mdIsActivator = activators.includes(md.lord);

    // Mahadasha itself is an activator → primary window
    if (mdIsActivator && mdTo > 12 && mdFrom < 85) {
      const fa = Math.max(mdFrom, 0), ta = Math.min(mdTo, 90);
      windows.push({
        planet:   md.lord,
        level:    'Mahadasha',
        within:   null,
        from_age: fa,
        to_age:   ta,
        priority: 'primary',
        phase:    phaseOf(fa, ta)
      });
    }

    // Scan antardasas within this MD
    md.antarDasas.forEach(ad => {
      if (!activators.includes(ad.lord)) return;
      const adFrom = toAge(ad.startDate);
      const adTo   = toAge(ad.endDate);
      if (adTo < 12 || adFrom > 85) return; // outside relevant lifespan

      const fa = parseFloat(Math.max(adFrom, 0).toFixed(1));
      const ta = parseFloat(Math.min(adTo, 90).toFixed(1));
      windows.push({
        planet:   ad.lord,
        level:    'Antardasha',
        within:   md.lord,
        from_age: fa,
        to_age:   ta,
        priority: mdIsActivator ? 'strong' : 'secondary',
        phase:    phaseOf(fa, ta)
      });
    });
  });

  // Sort by age, deduplicate near-identical windows
  return windows
    .sort((a, b) => a.from_age - b.from_age)
    .filter((w, i, arr) => {
      if (i === 0) return true;
      const prev = arr[i-1];
      return !(prev.planet === w.planet && Math.abs(prev.from_age - w.from_age) < 1);
    });
}

// ── Confidence assessor ───────────────────────────────────────────────────────
// Counts independent supporting indicators vs conflicting ones.
// Returns { level: 'High'|'Medium'|'Low', reason: string }
function assessConfidence(d1Result, d9Result, yogas, config) {
  const supporting = [];
  const conflicting = [];

  // D1 indicators
  if (d1Result.strength === 'Strong')     supporting.push('D1 strong');
  else if (d1Result.strength === 'Weak')  conflicting.push('D1 weak');

  // D9 indicators
  if (d9Result.strength === 'Strong')     supporting.push('D9 confirms');
  else if (d9Result.strength === 'Weak')  conflicting.push('D9 weak');

  // Relevant yogas
  const boostYogas    = yogas.filter(y => y.type==='BOOST'    && y.domains.includes(config.title));
  const suppressYogas = yogas.filter(y => y.type==='SUPPRESS' && y.domains.includes(config.title));
  boostYogas.forEach(y    => supporting.push(y.name));
  suppressYogas.forEach(y => conflicting.push(y.name));

  // D1/D9 agreement is a strong signal
  if (d1Result.strength === d9Result.strength) supporting.push('D1/D9 agree');

  const s = supporting.length, c = conflicting.length;
  let level, reason;

  if (s >= 3 && c === 0)      { level='High';   reason=`${supporting.slice(0,3).join(', ')} — indicators align cleanly.`; }
  else if (s >= 2 && c <= 1)  { level='High';   reason=`${supporting.slice(0,2).join(' and ')} confirmed; minor counterweight noted.`; }
  else if (s >= 2 && c >= 2)  { level='Medium'; reason=`Supporting and conflicting indicators roughly balanced — outcome depends on dasha timing.`; }
  else if (s >= 1 && c === 0) { level='Medium'; reason=`${supporting[0]} — only one strong indicator; needs dasha confirmation.`; }
  else if (c >= 2 && s <= 1)  { level='Low';    reason=`Multiple conflicting indicators (${conflicting.slice(0,2).join(', ')}) outweigh support.`; }
  else                         { level='Low';    reason=`Mixed indicators without clear dominance — timing-sensitive.`; }

  return { level, reason };
}

// ── Caution builder ──────────────────────────────────────────────────────────
// Reads combustion, war, malefic aspects, dusthana lord placements from reasons
// and converts them to plain-language caution strings.
function buildCautions(d1Result, d9Result, combustSet, warSet, config) {
  const cautions = [];

  // Combust karakas
  config.karakas.forEach(p => {
    if (combustSet.has(p)) {
      const role = p === config.karakas[0] ? 'primary significator' : 'significator';
      cautions.push(`${p} is combust (close to Sun) — its capacity to fully deliver in this domain is reduced; clarity in this area may feel inconsistent, particularly during ${p} dasha periods.`);
    }
  });

  // Malefic planets in domain houses
  const maleficInDomain = d1Result.reasons
    .filter(r => r.includes('[D1]') && r.includes('malefic') && !r.includes('aspect'))
    .slice(0, 2);
  maleficInDomain.forEach(r => {
    const planet = r.match(/(Sun|Moon|Mercury|Venus|Mars|Jupiter|Saturn|Rahu|Ketu)/)?.[1];
    if (planet) cautions.push(`${planet}'s placement applies pressure to this domain — results may come with difficulty, delay, or require extra sustained effort.`);
  });

  // Malefic aspects on domain houses
  const maleficAspects = d1Result.reasons
    .filter(r => r.includes('malefic') && r.includes('aspect'))
    .slice(0, 2);
  maleficAspects.forEach(r => {
    const planet = r.match(/(Sun|Moon|Mercury|Venus|Mars|Jupiter|Saturn|Rahu|Ketu)/)?.[1];
    const house  = r.match(/house (\d+)/)?.[1];
    if (planet && house) cautions.push(`${planet}'s aspect on house ${house} adds a chronic pressure to this domain — not necessarily blocking, but rarely effortless.`);
  });

  // Dusthana lord placements
  const dusthanaLords = d1Result.reasons
    .filter(r => r.includes('dusthana placement') && r.includes('[D1]'))
    .slice(0, 1);
  dusthanaLords.forEach(r => {
    const lord = r.match(/lord (\w+)/)?.[1];
    if (lord) cautions.push(`The house lord ${lord} is placed in a challenging house — the domain full promise requires navigating structural obstacles first.`);
  });

  // D9 weakness when D1 is strong
  if (d1Result.strength === 'Strong' && d9Result.strength === 'Weak') {
    cautions.push(`D9 (soul confirmation) is weak — early-life expression may be stronger than what sustains over time; the inner conviction around this domain may waver even when outer circumstances look favourable.`);
  }

  return cautions.slice(0, 3); // cap at 3 cautions per domain
}

// ── Pattern describer ─────────────────────────────────────────────────────────
// Reads the top reasons and yogas to describe the actual configuration in plain language.
function describePattern(d1Result, d9Result, yogas, config, d1, d9) {
  const parts = [];

  // Leading yoga if present
  const relevantYogas = yogas.filter(y => y.domains.includes(config.title));
  if (relevantYogas.length) {
    const top = relevantYogas[0];
    parts.push(top.name + ': ' + top.reason.replace(/^[^:]+: /, '').split('—')[0].trim());
  }

  // Primary karaka placement
  const pk = config.karakas[0];
  const pkHouse = Object.entries(d1.houses).find(([,v])=>v.includes(pk))?.[0];
  if (pkHouse) {
    const sign = HOUSE_SIGN_BY_LAGNA[d1.lagnaSign]?.[parseInt(pkHouse)];
    const dig  = sign ? dignityModifier(pk, sign) : 0;
    const digLabel = dig >= 2 ? ' (exalted)' : dig === 1 ? ' (own sign)' : dig < 0 ? ' (debilitated)' : '';
    const fsLabel = functionalStatus(pk, d1.lagnaSign);
    const fsDesc = fsLabel==='Y'?'yogakaraka':fsLabel==='B'?'benefic':fsLabel==='M'?'malefic':'neutral';
    parts.push(`${pk}${digLabel} in D1-H${pkHouse} as ${fsDesc}`);
  }

  // D9 primary karaka
  const pkD9House = Object.entries(d9.houses).find(([,v])=>v.includes(pk))?.[0];
  if (pkD9House) {
    const sign = HOUSE_SIGN_BY_LAGNA[d9.lagnaSign]?.[parseInt(pkD9House)];
    const dig  = sign ? dignityModifier(pk, sign) : 0;
    const digLabel = dig >= 2 ? ' exalted' : dig === 1 ? ' own sign' : dig < 0 ? ' debilitated' : '';
    parts.push(`D9: ${pk}${digLabel} in H${pkD9House}`);
  }

  return parts.filter(Boolean).join(' · ');
}

// ── Indication builder ────────────────────────────────────────────────────────
// Translates the verdict + supporting evidence into a directional statement.
// Uses temporal language tied to D1 vs D9 relationship.
const INDICATION_MAP = {
  'In Full Flow': {
    base: 'Strong and sustained expression across the lifespan',
    d1d9: 'Both the outer experience (D1) and the soul-level confirmation (D9) align — this domain operates with natural momentum and rarely needs to be forced.'
  },
  'Foundation Holds': {
    base: 'Solid outer-life platform with room to deepen',
    d1d9: 'The D1 structure is reliable — the external circumstances, capacity, and effort are present. D9 suggests the soul-level resonance is still forming; the domain functions well but may feel less settled internally than it appears externally.'
  },
  'Ripening': {
    base: 'Inner confirmation building; the domain arrives more fully later',
    d1d9: 'D9 is stronger than D1 — the soul-level promise is clear, but the outer-life expression is still developing. This domain tends to improve materially and emotionally as the native moves through the second half of life.'
  },
  'Deferred, Not Denied': {
    base: 'Karmic delay — the domain is promised but the path is longer',
    d1d9: 'D9 strongly confirms this domain; D1 shows the outer path is harder. Classical Parashari reading: what is indicated in the D9 will manifest — the question is timing, not whether. Dasha activation windows are the key variable.'
  },
  'Peak Comes Early': {
    base: 'Front-loaded strength — the domain is most active in early to mid-life',
    d1d9: 'D1 is strong but D9 is weak — the outer-life expression is real and visible, particularly in the first half of life. D9 weakness suggests the soul-level sustenance is harder to maintain; what begins with promise may need conscious renewal after the peak period passes.'
  },
  'Still Forming': {
    base: 'The domain is in process — neither fully established nor blocked',
    d1d9: 'Neither D1 nor D9 is strongly established. The potential exists but has not crystallised into consistent outer or inner expression. Dasha periods of the domain activating planets are the windows when the pattern sharpens.'
  },
  'Needs Tending': {
    base: 'Both charts show challenge — this domain requires conscious attention',
    d1d9: 'D1 and D9 both indicate pressure in this domain. This does not mean the domain is closed — it means it does not operate automatically and will require deliberate cultivation, timing awareness, and realistic expectations.'
  }
};

function buildIndication(verdict, config, d1Result, d9Result, yogas) {
  const map = INDICATION_MAP[verdict] || INDICATION_MAP['Still Forming'];
  const yogaBoosts = yogas.filter(y => y.type==='BOOST' && y.domains.includes(config.title));
  const yogaSuppresses = yogas.filter(y => y.type==='SUPPRESS' && y.domains.includes(config.title));

  let text = map.d1d9;

  if (yogaBoosts.length) {
    text += ` ${yogaBoosts[0].name} reinforces this domain.`;
  }
  if (yogaSuppresses.length) {
    text += ` Note: ${yogaSuppresses[0].name} introduces a counterweight that must be navigated.`;
  }

  return text;
}

// ── Format activation windows as readable text ────────────────────────────────
function formatActivationWindows(windows, config) {
  if (!windows || !windows.length) return null;

  // If phase info is present (current age known), lead with what's AHEAD and add
  // already-passed windows only as brief context. This directly serves the two
  // questions the report answers: "why has this been happening" (past) and
  // "what's ahead" (upcoming). If phase is unknown, fall back to the original
  // whole-life presentation.
  const hasPhase = windows.some(w => w.phase && w.phase !== 'unknown');

  function label(w, withWithin) {
    const lvl = w.level === 'Mahadasha' ? 'Mahadasha'
              : (withWithin && w.within ? `AD within ${w.within} MD` : 'AD');
    return `${w.planet} ${lvl} (age ${Math.round(w.from_age)}–${Math.round(w.to_age)})`;
  }

  if (hasPhase) {
    const upcoming = windows.filter(w => w.phase === 'upcoming' || w.phase === 'current');
    const past     = windows.filter(w => w.phase === 'past');
    const parts = [];

    if (upcoming.length) {
      // Prioritise primary/strong among upcoming, keep chronological
      const up = upcoming
        .sort((a, b) => a.from_age - b.from_age)
        .slice(0, 4)
        .map(w => label(w, true));
      parts.push('Ahead: ' + up.join(', '));
    } else {
      parts.push('Ahead: the principal activating periods for this area now sit later in the chart or have already unfolded; growth here comes through steady effort rather than a single dramatic window.');
    }

    if (past.length) {
      const pa = past
        .sort((a, b) => b.to_age - a.to_age) // most recent past first
        .slice(0, 2)
        .map(w => label(w, false));
      parts.push('Already moved through: ' + pa.join(', '));
    }

    return parts.join('. ');
  }

  // ── Fallback: original whole-life grouping (phase unknown) ──────────────────
  const primary   = windows.filter(w => w.priority === 'primary');
  const strong    = windows.filter(w => w.priority === 'strong');
  const secondary = windows.filter(w => w.priority === 'secondary').slice(0, 4);

  const parts = [];

  if (primary.length) {
    const p = primary.slice(0, 2).map(w => `${w.planet} Mahadasha (age ${Math.round(w.from_age)}–${Math.round(w.to_age)})`);
    parts.push('Primary windows: ' + p.join(', '));
  }

  if (strong.length) {
    const s = strong.slice(0, 3).map(w => `${w.planet} AD within ${w.within} MD (age ${Math.round(w.from_age)}–${Math.round(w.to_age)})`);
    parts.push('Strong sub-periods: ' + s.join(', '));
  }

  if (secondary.length && parts.length < 2) {
    const s = secondary.slice(0, 2).map(w => `${w.planet} AD (age ${Math.round(w.from_age)}–${Math.round(w.to_age)})`);
    parts.push('Secondary windows: ' + s.join(', '));
  }

  return parts.join('. ');
}

// ── Master statement builder ──────────────────────────────────────────────────
// Takes all computed data for one domain and returns a ChartStatement object.
function buildChartStatement(config, d1, d9, domainResult, dashas, birthDate, allYogas) {
  const d1Result = domainResult._d1Result || {};
  const d9Result = domainResult._d9Result || {};

  const currentAge        = (function () {
    const b = new Date(birthDate);
    if (isNaN(b.getTime())) return null;
    return parseFloat(((Date.now() - b) / (365.25*24*3600*1000)).toFixed(1));
  })();
  const activationWindows = getDashaActivationWindows(config, dashas, birthDate, d1.lagnaSign, currentAge);
  const confidence        = assessConfidence(d1Result, d9Result, allYogas, config);
  const cautions          = buildCautions(d1Result, d9Result, new Set(), new Set(), config);
  const pattern           = describePattern(d1Result, d9Result, allYogas, config, d1, d9);
  const indication        = buildIndication(domainResult.verdict, config, d1Result, d9Result, allYogas);
  const windowText        = formatActivationWindows(activationWindows, config);

  return {
    domain:           config.title,
    pattern,
    indication,
    activationWindows,
    windowSummary:    windowText,
    cautions,
    confidence:       confidence.level,
    confidenceReason: confidence.reason,
    verdict:          domainResult.verdict,
    d1Strength:       domainResult.d1Strength,
    d9Strength:       domainResult.d9Strength,
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// STEP 3: SPECIFIC LIFE EVENT FLAG LIBRARY
// ═══════════════════════════════════════════════════════════════════════════════
//
// ~60 specific planetary configurations mapped to their classical Parashari
// indications. Each entry specifies:
//   id          — unique identifier
//   check(d1,d9,ctx) — returns true/false (or the matched value for dynamic text)
//   domain      — which life area this primarily affects
//   title       — short headline (≤6 words)
//   indication  — what the configuration suggests in plain language
//   caution     — what complicates or qualifies it
//   window_lords — dasha planets when this flag becomes most live
//   confidence  — baseline confidence before chart context (High/Medium/Low)
//
// ctx contains: { lagna, houseToSign, combustSet, lagnaLord, planetHouse,
//                 functionalStatus, dignityModifier, yogasD1, yogasD9,
//                 classification }

// ── Helper for flag detection ─────────────────────────────────────────────────
function makeFlagContext(d1, d9, combustSet, yogasD1, yogasD9, classification) {
  const lagna       = d1.lagnaSign;
  const houseToSign = HOUSE_SIGN_BY_LAGNA[lagna] || {};
  const d9HTS       = HOUSE_SIGN_BY_LAGNA[d9.lagnaSign] || {};
  const houses      = d1.houses;
  const d9Houses    = d9.houses;

  function ph(planet, chartHouses) {
    for (let h=1; h<=12; h++) {
      if ((chartHouses[h]||[]).includes(planet)) return h;
    }
    return null;
  }
  function sign(h)   { return houseToSign[h] || null; }
  function d9sign(h) { return d9HTS[h] || null; }
  function fs(p)     { return functionalStatus(p, lagna); }
  function dig(p, h) { const s = sign(h); return s ? dignityModifier(p, s) : 0; }
  function d9dig(p, h) { const s = d9sign(h); return s ? dignityModifier(p, s) : 0; }
  function inHouses(p, hs, chartH) { const h=ph(p,chartH||houses); return h && hs.includes(h); }
  function countIn(hs) { return hs.reduce((n,h)=>n+(houses[h]||[]).filter(p=>!["Rahu","Ketu"].includes(p)).length,0); }
  function planets(h, chartH) { return (chartH||houses)[h] || []; }
  const lagnaLord = SIGN_LORDS[lagna];

  return { lagna, houseToSign, d9HTS, houses, d9Houses, ph, sign, d9sign, fs, dig, d9dig,
           inHouses, countIn, planets, lagnaLord, combustSet, yogasD1, yogasD9,
           classification, d1, d9 };
}

// ── The flag library ──────────────────────────────────────────────────────────
const EVENT_FLAGS = [

  // ════ IDENTITY & SELF ═══════════════════════════════════════════════════════

  {
    id: 'lagna-lord-h1',
    check: (c) => c.ph(c.lagnaLord, c.houses) === 1,
    domain: 'Identity & Personality',
    title: 'Lagna lord in own house',
    indication: 'The native projects a strong and self-consistent identity. The first impression matches the inner self. Physical constitution tends to be resilient and the personality is well-defined from early in life.',
    caution: 'If the lagna lord is also malefic for this lagna, the strong projection can come with a domineering or rigid quality.',
    window_lords: (c) => [c.lagnaLord],
    confidence: 'High'
  },
  {
    id: 'lagna-lord-h12',
    check: (c) => c.ph(c.lagnaLord, c.houses) === 12,
    domain: 'Identity & Personality',
    title: 'Lagna lord in 12th — private nature',
    indication: 'The native is oriented toward inner life, solitude, or foreign/spiritual environments. The public self is understated; the private self is far richer. There is often a gift for introspection and hidden or behind-the-scenes work.',
    caution: 'Can produce identity confusion or a persistent sense of not quite belonging in the ordinary social world. Physical vitality may need conscious protection.',
    window_lords: (c) => [c.lagnaLord, 'Ketu'],
    confidence: 'Medium'
  },
  {
    id: 'lagna-lord-h6',
    check: (c) => c.ph(c.lagnaLord, c.houses) === 6,
    domain: 'Identity & Personality',
    title: 'Lagna lord in 6th — identity through service',
    indication: 'The native finds themselves through work, service, health challenges, or conflict. The identity is shaped by overcoming obstacles. Professions involving healing, law, competition, or social service are common.',
    caution: 'Health vulnerabilities can periodically undermine confidence. The native may attract or create conflict in close relationships without intending to.',
    window_lords: (c) => [c.lagnaLord, 'Mars', 'Saturn'],
    confidence: 'Medium'
  },
  {
    id: 'lagna-lord-h8',
    check: (c) => c.ph(c.lagnaLord, c.houses) === 8,
    domain: 'Identity & Personality',
    title: 'Lagna lord in 8th — transformative identity',
    indication: 'The native undergoes profound personal reinvention at least once. The identity is not fixed — it is repeatedly dismantled and rebuilt. Research, psychology, occult sciences, and anything hidden attract deeply.',
    caution: 'Chronic health vulnerabilities, unexpected life disruptions, and difficulty maintaining consistent outward persona are common. The chart must be assessed for Viparita Yoga before concluding this is purely challenging.',
    window_lords: (c) => [c.lagnaLord, 'Saturn', 'Rahu'],
    confidence: 'Medium'
  },
  {
    id: 'rahu-lagna',
    check: (c) => c.planets(1).includes('Rahu'),
    domain: 'Identity & Personality',
    title: 'Rahu on the ascendant',
    indication: 'The native projects an unusual, unconventional, or magnetically ambiguous persona. There is a quality of being difficult to fully read. First impressions are strong but may not match the reality underneath. Rahu amplifies whatever sign it occupies — the personality tends toward excess in the quality of the lagna sign.',
    caution: 'Identity can feel unstable from the inside even when projecting confidence externally. There may be a persistent sense of restlessness or the feeling that the outer self is a performance. The real person takes time to emerge.',
    window_lords: (c) => ['Rahu'],
    confidence: 'High'
  },
  {
    id: 'ketu-lagna',
    check: (c) => c.planets(1).includes('Ketu'),
    domain: 'Identity & Personality',
    title: 'Ketu on the ascendant — detached presence',
    indication: 'The native carries a quality of spiritual detachment in the outward persona. They are often perceived as wise beyond their years, or as somewhat otherworldly. Past-life themes surface readily — the native may feel they have already lived parts of this life before.',
    caution: 'Ketu in the lagna can produce genuine disinterest in self-promotion, which may disadvantage the native in competitive or visibility-dependent fields. Physical sensitivity is often elevated.',
    window_lords: (c) => ['Ketu', 'Mars'],
    confidence: 'Medium'
  },
  {
    id: 'saturn-lagna',
    check: (c) => c.planets(1).includes('Saturn'),
    domain: 'Identity & Personality',
    title: 'Saturn on the ascendant — late bloomer',
    indication: 'The native tends to project a serious, reserved, or mature quality from early in life. Recognition and confidence build slowly but durably. Life genuinely improves after age 35, and continues improving through age 56 and beyond. Discipline and persistence are core identity traits.',
    caution: 'Early life can feel constrained, unlucky, or delayed relative to peers. Health and energy may require consistent management. The native must guard against excessive self-criticism.',
    window_lords: (c) => ['Saturn'],
    confidence: 'High'
  },

  // ════ WEALTH & FAMILY ═══════════════════════════════════════════════════════

  {
    id: 'jupiter-h2',
    check: (c) => c.planets(2).includes('Jupiter'),
    domain: 'Wealth & Family',
    title: 'Jupiter in 2nd — family fortune',
    indication: 'Jupiter in the house of family and accumulated wealth is a classical dhana yoga indicator. The family of origin tends to be supportive, and the native has an innate capacity to attract and expand wealth. Speech is often eloquent and trusted.',
    caution: 'If Jupiter is afflicted or combust, the promise is diluted. The wealth may come later in life than expected, or through indirect means.',
    window_lords: (c) => ['Jupiter'],
    confidence: 'High'
  },
  {
    id: 'h2-lord-h11',
    check: (c) => {
      const h2lord = SIGN_LORDS[c.sign(2)];
      return h2lord && c.ph(h2lord, c.houses) === 11;
    },
    domain: 'Wealth & Family',
    title: 'H2 lord in 11th — sustained earnings',
    indication: 'The lord of accumulated wealth placed in the house of gains creates a direct channel between earning and retention. Income tends to be consistent and the native is skilled at converting efforts into tangible gains.',
    caution: 'If the H2 lord is afflicted in H11, the gains may come through sustained hard work rather than passive accumulation. Social networks are important to financial outcomes.',
    window_lords: (c) => [SIGN_LORDS[c.sign(2)], SIGN_LORDS[c.sign(11)]],
    confidence: 'High'
  },
  {
    id: 'moon-h2',
    check: (c) => c.planets(2).includes('Moon'),
    domain: 'Wealth & Family',
    title: 'Moon in 2nd — fluctuating wealth',
    indication: 'The Moon in the house of wealth indicates financial flows that mirror emotional cycles. The native may experience both highs and lows in material resources. The family emotional environment was formative and continues to influence financial decision-making.',
    caution: 'Wealth retention is inconsistent — the native tends to earn well but may spend or lose through emotional decisions. Savings discipline needs to be consciously cultivated.',
    window_lords: (c) => ['Moon'],
    confidence: 'Medium'
  },
  {
    id: 'saturn-h2',
    check: (c) => c.planets(2).includes('Saturn'),
    domain: 'Wealth & Family',
    title: 'Saturn in 2nd — delayed but durable wealth',
    indication: 'Saturn delays and disciplines the house of family and wealth. Financial security builds slowly but becomes genuinely stable. Family relationships tend to be structured, duty-bound, or involve responsibility beyond the norm.',
    caution: 'Early financial life may feel constrained. Speech can be blunt or cautious in ways that create social friction. Family communication may be formal or emotionally restrained.',
    window_lords: (c) => ['Saturn'],
    confidence: 'High'
  },

  // ════ MARRIAGE & RELATIONSHIP ════════════════════════════════════════════════

  {
    id: 'h7-stellium',
    check: (c) => (c.planets(7) || []).filter(p=>p!=='Rahu'&&p!=='Ketu').length >= 2,
    domain: 'Marriage & Relationship',
    title: 'Multiple planets in 7th — complex partnership',
    indication: 'The 7th house carries multiple planetary voices. Partnership is a central and defining theme of this life — relationships are rarely simple and often deeply formative. The nature of the spouse or partner reflects the blend of planets present.',
    caution: 'The complexity of the 7th house can make finding an equally balanced partner challenging. Multiple planets in H7 can also indicate more than one significant relationship, or a partner with a multi-faceted and sometimes contradictory personality.',
    window_lords: (c) => (c.planets(7)||[]),
    confidence: 'High'
  },
  {
    id: 'venus-h7',
    check: (c) => {
      const h = c.ph('Venus', c.houses);
      return h === 7 && c.fs('Venus') !== 'M';
    },
    domain: 'Marriage & Relationship',
    title: 'Venus in 7th — natural partner magnetism',
    indication: 'Venus in its own domain (the 7th house) is one of the most favourable placements for partnership. The native has a natural capacity for harmony in relationships, and the partner tends to be refined, aesthetically sensitive, or socially skilled.',
    caution: 'If Venus is combust here, the promise is reduced — the native may attract partners but struggle to sustain the harmony. For Virgo and Scorpio lagnas, Venus here is a more complex placement.',
    window_lords: (c) => ['Venus'],
    confidence: 'High'
  },
  {
    id: 'saturn-h7',
    check: (c) => c.planets(7).includes('Saturn'),
    domain: 'Marriage & Relationship',
    title: 'Saturn in 7th — partnership carries weight',
    indication: 'Saturn in the house of partnership does not deny marriage but shapes it — relationships tend to arrive later than the social norm, involve age difference, carry significant responsibility, or feel more like a karmic contract than a romantic union. What is built lasts.',
    caution: 'Early romantic life may feel lonely or restricted. The native may attract partners with serious qualities or burdens (illness, career intensity, emotional unavailability). The relationship improves markedly after the first Saturn return (age 29).',
    window_lords: (c) => ['Saturn', SIGN_LORDS[c.sign(7)]],
    confidence: 'High'
  },
  {
    id: 'mars-h7',
    check: (c) => c.planets(7).includes('Mars'),
    domain: 'Marriage & Relationship',
    title: 'Mars in 7th — high-intensity partnership',
    indication: 'Mars in the 7th brings intensity, passion, and directness to partnership. The native is attracted to strong, independent, or dynamic partners. Physical chemistry is significant in partner selection.',
    caution: 'Mars in H7 is the classic Mangal dosha position — conflict, power struggles, and separation risk are elevated if the partner does not have equivalent Mars energy or a compensating placement. Must be read alongside the H7 lord and Venus strength.',
    window_lords: (c) => ['Mars', 'Venus'],
    confidence: 'Medium'
  },
  {
    id: 'rahu-h7',
    check: (c) => c.planets(7).includes('Rahu'),
    domain: 'Marriage & Relationship',
    title: 'Rahu in 7th — unconventional partnership',
    indication: 'Rahu in the house of marriage draws the native toward partners who are unusual, foreign, from a different background, or outside conventional social expectations. The relationship often begins in an unconventional way.',
    caution: 'Rahu amplifies and distorts — the native may idealise the partner in a way that cannot survive close contact. There is a risk of deception or misrepresentation, consciously or otherwise, early in the relationship. Clarity before commitment is essential.',
    window_lords: (c) => ['Rahu', SIGN_LORDS[c.sign(7)]],
    confidence: 'Medium'
  },
  {
    id: 'venus-d9-h1',
    check: (c) => (c.d9Houses[1]||[]).includes('Venus'),
    domain: 'Marriage & Relationship',
    title: 'Venus in D9 lagna — soul-level partnership',
    indication: 'Venus in the D9 ascendant is one of the strongest signatures for deep and lasting partnership. At the soul level, the native is genuinely oriented toward committed union. The partner tends to have refined Venusian qualities and the relationship has a quality of feeling destined.',
    caution: 'If Venus is also combust in D1, the soul-level orientation is real but the practical path to partnership may still be complicated.',
    window_lords: (c) => ['Venus'],
    confidence: 'High'
  },
  {
    id: 'h7-lord-h12',
    check: (c) => {
      const h7lord = SIGN_LORDS[c.sign(7)];
      return h7lord && c.ph(h7lord, c.houses) === 12;
    },
    domain: 'Marriage & Relationship',
    title: 'H7 lord in 12th — private or foreign partnership',
    indication: 'The lord of the partnership house in the house of foreign lands and private life suggests the partner may come from a different cultural background, or the relationship has a private, secretive, or foreign dimension. There is often a quality of karmic completion in the union.',
    caution: 'H7 lord in H12 can also indicate that the partnership involves loss, sacrifice, or emotional distance. The relationship may not conform to social expectations and requires acceptance of an unconventional dynamic.',
    window_lords: (c) => [SIGN_LORDS[c.sign(7)], SIGN_LORDS[c.sign(12)]],
    confidence: 'Medium'
  },

  // ════ CAREER & AMBITION ══════════════════════════════════════════════════════

  {
    id: 'sun-h10',
    check: (c) => c.planets(10).includes('Sun'),
    domain: 'Career & Ambition',
    title: 'Sun in 10th — natural authority',
    indication: 'Sun in the midheaven is one of the most powerful career placements — the native is drawn toward leadership, public life, government, administration, or any field where authority and recognition are central. The reputation becomes a genuine asset over time.',
    caution: 'If Sun is debilitated or heavily afflicted, authority may be contested or come with conflict. The native may also struggle with overbearing superiors before eventually becoming the authority figure themselves.',
    window_lords: (c) => ['Sun', SIGN_LORDS[c.sign(10)]],
    confidence: 'High'
  },
  {
    id: 'saturn-h10',
    check: (c) => c.planets(10).includes('Saturn'),
    domain: 'Career & Ambition',
    title: 'Saturn in 10th — slow and lasting career',
    indication: 'Saturn in the house of career builds slowly, durably, and with tremendous structural integrity. The native tends to have a longer career arc than peers — starting later, peaking later, but maintaining relevance long after others have faded. Fields involving structure, governance, discipline, engineering, or institutional authority suit this placement.',
    caution: 'The first half of the career (before age 35) may feel frustrating — advancement is slower than deserved and recognition is delayed. The native must not mistake slowness for failure.',
    window_lords: (c) => ['Saturn'],
    confidence: 'High'
  },
  {
    id: 'h10-lord-h1',
    check: (c) => {
      const h10lord = SIGN_LORDS[c.sign(10)];
      return h10lord && c.ph(h10lord, c.houses) === 1;
    },
    domain: 'Career & Ambition',
    title: 'H10 lord in lagna — career = identity',
    indication: 'When the lord of career occupies the ascendant, professional life becomes deeply intertwined with personal identity. The native defines themselves through their work and is often known primarily by their professional role. Career success has outsized impact on self-esteem and sense of purpose.',
    caution: 'Career setbacks hit the identity directly and can produce periods of profound disorientation. The native benefits from cultivating a sense of self that does not depend entirely on professional status.',
    window_lords: (c) => [SIGN_LORDS[c.sign(10)]],
    confidence: 'High'
  },
  {
    id: 'yk-h10',
    check: (c) => {
      const ykPlanets = ['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn']
        .filter(p => functionalStatus(p, c.lagna)==='Y');
      return ykPlanets.some(yk => c.planets(10).includes(yk));
    },
    domain: 'Career & Ambition',
    title: 'Yogakaraka in 10th — peak career signature',
    indication: 'The yogakaraka planet in the house of career is among the strongest possible signatures for professional recognition and achievement. The native is likely to reach the apex of their field or be seen as an authority in their domain. The quality of the career reflects the yogakaraka planet.',
    caution: 'The timing of peak recognition aligns with the yogakaraka Mahadasha — outside of that period, the potential exists but may not be fully expressed.',
    window_lords: (c) => ['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn'].filter(p=>functionalStatus(p,c.lagna)==='Y'),
    confidence: 'High'
  },
  {
    id: 'mercury-h10',
    check: (c) => c.planets(10).includes('Mercury'),
    domain: 'Career & Ambition',
    title: 'Mercury in 10th — communication-based career',
    indication: 'Mercury in the career house draws the native toward professions involving communication, intellect, writing, teaching, analysis, or commerce. The reputation is built on versatility and mental agility. Multiple career streams or simultaneous projects are common.',
    caution: 'If Mercury is combust, the reputation may be more fragile or subject to misrepresentation than the native realises. Consistency of message matters more for this placement than for others.',
    window_lords: (c) => ['Mercury'],
    confidence: 'Medium'
  },

  // ════ HEALTH & VITALITY ══════════════════════════════════════════════════════

  {
    id: 'sun-h6',
    check: (c) => c.planets(6).includes('Sun'),
    domain: 'Health & Vitality',
    title: 'Sun in 6th — vitality through competition',
    indication: 'Sun in the house of health and service indicates the native has genuine vitality but expresses it most powerfully in competitive or service-oriented contexts. The immune system is generally robust. Recovery from illness tends to be stronger than average.',
    caution: 'Sun in H6 can produce ongoing conflicts with authority figures or employers. The body thrives on activity and wilts under enforced inaction.',
    window_lords: (c) => ['Sun', SIGN_LORDS[c.sign(6)]],
    confidence: 'Medium'
  },
  {
    id: 'moon-h6',
    check: (c) => c.planets(6).includes('Moon'),
    domain: 'Health & Vitality',
    title: 'Moon in 6th — emotional body sensitivity',
    indication: 'Moon in the house of health connects emotional state directly to physical wellbeing. The body is sensitive to stress, emotional conflict, and environmental conditions. When the emotional life is supported, health is good; when it is under strain, the body signals quickly.',
    caution: 'This placement requires careful management of emotional health as a prerequisite for physical health. Digestive sensitivity, hormonal fluctuations, and stress-related conditions are areas to monitor.',
    window_lords: (c) => ['Moon'],
    confidence: 'High'
  },
  {
    id: 'saturn-h6-exalted',
    check: (c) => {
      const h = c.ph('Saturn', c.houses);
      return h === 6 && c.d9dig('Saturn', c.ph('Saturn', c.d9Houses)) >= 1;
    },
    domain: 'Health & Vitality',
    title: 'Saturn in 6th (D9 confirmed) — robust endurance',
    indication: 'Saturn exalted or strong in the house of health is a longevity indicator. The native tends toward chronic rather than acute health challenges, but the constitution has remarkable endurance. They often outlive expectations and remain functional well into later years.',
    caution: 'Bone health, joints, and the nervous system require consistent maintenance. Do not ignore chronic low-grade conditions — they respond to Saturn discipline (regular routines, structured care) better than acute interventions.',
    window_lords: (c) => ['Saturn'],
    confidence: 'Medium'
  },
  {
    id: 'multiple-dusthana',
    check: (c) => {
      const count = [6,8,12].reduce((n,h)=>{
        const ps = (c.houses[h]||[]).filter(p=>!['Rahu','Ketu'].includes(p));
        return n + ps.length;
      }, 0);
      return count >= 3;
    },
    domain: 'Health & Vitality',
    title: 'Multiple planets in dusthana houses',
    indication: 'Three or more classical planets in the 6th, 8th, and 12th houses concentrate the Tapas signature in the health axis. The physical body carries the chart karmas more directly than average. Health is often the arena where the deepest transformations occur.',
    caution: 'This does not predict chronic illness, but it does indicate that health will require conscious and ongoing attention. The Tapas chart pattern means health improves with sustained discipline rather than responding to short-term interventions.',
    window_lords: (c) => ['Saturn', 'Mars', SIGN_LORDS[c.sign(6)], SIGN_LORDS[c.sign(8)]],
    confidence: 'High'
  },

  // ════ EMOTIONAL FIDELITY ════════════════════════════════════════════════════

  {
    id: 'moon-h12',
    check: (c) => c.planets(12).includes('Moon'),
    domain: 'Emotional Fidelity',
    title: 'Moon in 12th — hidden emotional life',
    indication: 'The Moon in the 12th house places the emotional self in the domain of hidden life, spiritual retreat, and private experience. The native has a rich inner world that is rarely fully shared. There is often a pull toward solitude, spiritual practice, or work in private or institutional settings.',
    caution: 'The 12th Moon can create emotional compartmentalisation — the native may experience feelings intensely in private but project equanimity publicly. This gap, if unmanaged, can create distance in relationships.',
    window_lords: (c) => ['Moon', SIGN_LORDS[c.sign(12)]],
    confidence: 'Medium'
  },
  {
    id: 'ketu-h5',
    check: (c) => c.planets(5).includes('Ketu'),
    domain: 'Emotional Fidelity',
    title: 'Ketu in 5th — children or creativity carries karma',
    indication: 'Ketu in the 5th house brings a past-life dimension to creativity, children, and romance. The native may have an unusual relationship with parenthood — either a deep karmic bond with one child, ambivalence about having children, or unexpected circumstances around the first child.',
    caution: 'The first pregnancy or creative endeavour may involve delays, losses, or unconventional circumstances. This is not a denial of children — it is a signal that the path is non-standard and carries karmic weight.',
    window_lords: (c) => ['Ketu', 'Mars', SIGN_LORDS[c.sign(5)]],
    confidence: 'Medium'
  },
  {
    id: 'rahu-h5',
    check: (c) => c.planets(5).includes('Rahu'),
    domain: 'Emotional Fidelity',
    title: 'Rahu in 5th — intense creative drive',
    indication: 'Rahu in the 5th amplifies the desire for self-expression, romance, and speculative ventures. The native tends toward intense romantic attachments, creative obsessions, or risk-taking in financial speculation. The creative output can be genuinely unusual and original.',
    caution: 'Rahu in H5 can produce an overwhelming quality in romantic attraction — the native may fall hard and fast, often for someone outside their usual social world. Children may come through unconventional means or carry an unusual destiny.',
    window_lords: (c) => ['Rahu', SIGN_LORDS[c.sign(5)]],
    confidence: 'Medium'
  },
  {
    id: 'mars-h8',
    check: (c) => c.planets(8).includes('Mars'),
    domain: 'Emotional Fidelity',
    title: 'Mars in 8th — intensity in hidden matters',
    indication: 'Mars in the 8th house carries raw, forceful energy into the domain of hidden life, shared resources, and psychological depth. The native has a powerful drive to understand what lies beneath the surface and does not shy from difficult truths.',
    caution: 'Mars in H8 is one of the classic Mangal dosha positions. It can introduce themes of sudden events, surgical interventions, or conflict over shared resources into the partnership. The native must channel this energy consciously or it surfaces as crisis.',
    window_lords: (c) => ['Mars', SIGN_LORDS[c.sign(8)]],
    confidence: 'Medium'
  },
  {
    id: 'kemadruma-moon',
    check: (c) => {
      const moonH = c.ph('Moon', c.houses);
      if (!moonH) return false;
      const prev = moonH===1?12:moonH-1, next = moonH===12?1:moonH+1;
      const adjPlanets = [...(c.houses[prev]||[]),...(c.houses[next]||[])];
      return adjPlanets.filter(p=>!['Rahu','Ketu'].includes(p)).length === 0;
    },
    domain: 'Emotional Fidelity',
    title: 'Kemadruma Moon — periodic emotional isolation',
    indication: 'The Moon with no planet in the adjacent houses (Kemadruma Yoga) produces a quality of emotional aloneness that recurs throughout life. The native is capable of deep feeling but may struggle to find adequate resonance in their social environment.',
    caution: 'This is most acute during Moon Mahadasha and Antardasha periods. The native benefits from solitude that is chosen rather than imposed — spiritual practice, creative work, or service channels the isolation productively.',
    window_lords: (c) => ['Moon'],
    confidence: 'Medium'
  },

  // ════ CROSS-DOMAIN STRUCTURAL FLAGS ═════════════════════════════════════════

  {
    id: 'lagna-lord-h9',
    check: (c) => c.ph(c.lagnaLord, c.houses) === 9,
    domain: 'Identity & Personality',
    title: 'Lagna lord in 9th — dharmic life path',
    indication: 'The lagna lord in the 9th (the strongest trikona) is a Bhagya yoga — the native is structurally supported by fortune, higher education, and philosophical alignment. The life path tends to align with the native purpose rather than running against it.',
    caution: 'The 9th house pull can make the native more interested in the ideal than the practical. Relationship with the father or a guru figure is often pivotal — positive or challenging.',
    window_lords: (c) => [c.lagnaLord, SIGN_LORDS[c.sign(9)]],
    confidence: 'High'
  },
  {
    id: 'parivartana-detected',
    check: (c, yogas) => {
      return (yogas||[]).some(y=>y.name==='Parivartana Yoga');
    },
    domain: null,  // cross-domain
    title: 'Mutual reception — exchange of strength',
    indication: 'Two planets occupy each other signs, creating a Parivartana Yoga (mutual reception). Both planets act as if in their own sign, significantly strengthening the houses they rule and the domains they support. This is one of the most quietly powerful configurations in the chart.',
    caution: 'The strength of the exchange depends on the functional status of both planets for this lagna. If one planet is malefic, the exchange amplifies both the strength and the challenging quality.',
    window_lords: (c) => [],  // determined dynamically by yoga reason
    confidence: 'High'
  },
  {
    id: 'yk-combusted',
    check: (c) => {
      const ykPlanets = ['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn']
        .filter(p => functionalStatus(p, c.lagna)==='Y');
      return ykPlanets.some(yk => c.combustSet.has(yk));
    },
    domain: null,  // cross-domain
    title: 'Yogakaraka combust — muted strength',
    indication: 'The yogakaraka — the planet with the highest structural authority in this chart — is combust (very close to the Sun). The potential it carries is genuine but the expression is inhibited. Like a lamp held too close to a fire, the light is overwhelmed rather than amplified.',
    caution: 'Domains that depend on the yogakaraka may show promise that is repeatedly just below full expression. The yogakaraka Mahadasha is critical — this is when the muted strength has its best chance to break through despite combustion.',
    window_lords: (c) => ['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn'].filter(p=>functionalStatus(p,c.lagna)==='Y'),
    confidence: 'High'
  },
  {
    id: 'sun-exalted',
    check: (c) => {
      const h = c.ph('Sun', c.houses);
      return h && c.sign(h) === 'Aries';
    },
    domain: 'Career & Ambition',
    title: 'Sun exalted in Aries — natural authority',
    indication: 'Exalted Sun is one of the most powerful authority signatures in the chart. The native carries a quality of innate confidence, command presence, and the ability to inspire loyalty. Leadership roles are natural rather than forced.',
    caution: 'Exalted Sun can also produce pride and an unwillingness to accept input — the native may need to consciously cultivate humility and openness to collaboration, particularly with peers.',
    window_lords: (c) => ['Sun'],
    confidence: 'High'
  },
  {
    id: 'moon-exalted',
    check: (c) => {
      const h = c.ph('Moon', c.houses);
      return h && c.sign(h) === 'Taurus';
    },
    domain: 'Emotional Fidelity',
    title: 'Moon exalted in Taurus — emotional stability',
    indication: 'Exalted Moon in Taurus is the strongest emotional placement in Jyotish. The native has deep reserves of emotional steadiness, aesthetic sensitivity, and capacity for loyalty. The mind is calm under pressure and the emotional intelligence is high.',
    caution: 'If the exalted Moon is in H6, H8, or H12, or is afflicted by Rahu or Saturn, the exaltation is partially compromised — the underlying strength is real but does not always express cleanly.',
    window_lords: (c) => ['Moon'],
    confidence: 'High'
  },
  {
    id: 'saturn-exalted',
    check: (c) => {
      const h = c.ph('Saturn', c.houses);
      return h && c.sign(h) === 'Libra';
    },
    domain: 'Career & Ambition',
    title: 'Saturn exalted in Libra — structural power',
    indication: 'Saturn exalted in Libra brings exceptional capacity for fair, disciplined, and enduring achievement. The native builds systems that last and earns respect through demonstrated reliability over time. Legal, administrative, judicial, or structural professions are well-supported.',
    caution: 'The rewards of this placement come late — often after age 36 (second Saturn return cycle). Patience is not optional; it is built into the structure of this placement.',
    window_lords: (c) => ['Saturn'],
    confidence: 'High'
  },
  {
    id: 'jupiter-h1-own',
    check: (c) => {
      const h = c.ph('Jupiter', c.houses);
      if (h !== 1) return false;
      const s = c.sign(1);
      return s === 'Sagittarius' || s === 'Pisces';
    },
    domain: 'Identity & Personality',
    title: 'Jupiter in own sign on ascendant',
    indication: 'Jupiter in own sign on the ascendant is Hamsa Mahapurusha Yoga — one of the five great planetary yogas. The native projects wisdom, generosity, and a quality of natural dignity. There is often genuine philosophical or spiritual depth beneath the surface. The body tends toward fullness and the presence is expansive.',
    caution: 'Jupiter in H1 can produce excess — over-optimism, over-extension, or underestimating practical constraints. The native may be trusted with more than they can deliver if they do not consciously manage commitments.',
    window_lords: (c) => ['Jupiter'],
    confidence: 'High'
  },
];


// ═══════════════════════════════════════════════════════════════════════════════
// STEP 5: COMPOUND PATTERN LIBRARY
// ═══════════════════════════════════════════════════════════════════════════════

const COMPOUND_PATTERNS = [

  // ════ MARRIAGE ═══════════════════════════════════════════════════════════════
  {
    id: 'marriage-stable', domain: 'Marriage & Relationship',
    title: 'Stable long-term partnership', minimumConditions: 3,
    conditions: (c) => [
      { label: 'Venus clean (not combust, not in dusthana)', pass: !c.dust.includes(c.venH) && !c.comb.has('Venus') },
      { label: 'H7 lord in supportive house',               pass: !!c.h7lH && !c.dust.includes(c.h7lH) },
      { label: 'D9 H7 lord in supportive house',            pass: !!c.d9h7lH && !c.dust.includes(c.d9h7lH) },
      { label: 'No malefics in H7',                         pass: c.malH7.length === 0 },
    ],
    indication: 'The chart indicators for sustained partnership are strong. Both the outer-life experience (D1) and the soul-level confirmation (D9) support committed union. Partnership tends to be stabilising rather than destabilising to the life overall.',
    caution: 'Dasha periods of malefic planets aspecting H7 can temporarily stress even a well-supported partnership. The native choices remain the primary variable.',
    window_lords: (c) => [c.h7lord, c.d9h7lord, 'Venus'].filter((v,i,a) => v && a.indexOf(v)===i),
    stability_note: true
  },

  {
    id: 'separation-risk', domain: 'Marriage & Relationship',
    title: 'Elevated separation probability', minimumConditions: 2,
    conditions: (c) => [
      { label: 'H7 lord in dusthana',      pass: !!c.h7lH && c.dust.includes(c.h7lH) },
      { label: '2+ malefics in H7',        pass: c.malH7.length >= 2 },
      { label: 'D9 H7 lord in dusthana',  pass: !!c.d9h7lH && c.dust.includes(c.d9h7lH) },
      { label: 'Venus combust',            pass: c.comb.has('Venus') },
      { label: 'Venus in dusthana',        pass: !!c.venH && c.dust.includes(c.venH) },
    ],
    indication: 'Multiple classical indicators for partnership disruption are present. This does not predict divorce as a certainty — it indicates the native is more likely than average to experience significant strain, prolonged separation, or formal dissolution of a primary partnership. The D9 chart is the final arbiter: if D9 H7 is clean, resilience exists even when D1 shows stress.',
    caution: 'Separation events cluster around dasha periods of the H7 lord, Venus, or malefics aspecting H7. Outside these windows the marriage may function adequately. Conscious communication and structured conflict resolution before these windows open is strongly advised.',
    window_lords: (c) => ['Venus', c.h7lord, 'Saturn', 'Rahu'].filter((v,i,a) => v && a.indexOf(v)===i),
    risk_note: true
  },

  {
    id: 'hidden-entanglement', domain: 'Emotional Fidelity',
    title: 'Hidden connection tendency', minimumConditions: 2,
    conditions: (c) => [
      { label: 'Venus, Moon or Rahu in H12',        pass: c.h(12).some(p => ['Venus','Moon','Rahu'].includes(p)) },
      { label: 'Moon in dusthana',                  pass: !!c.moonH && c.dust.includes(c.moonH) },
      { label: 'Venus or Moon in H8',               pass: c.h(8).some(p => ['Venus','Moon'].includes(p)) },
      { label: 'Rahu in H7 or H12',                pass: c.h(7).includes('Rahu') || c.h(12).includes('Rahu') },
      { label: 'H12 lord in H1, H5 or H7',         pass: !!c.ph(c.lord(12)) && [1,5,7].includes(c.ph(c.lord(12))) },
    ],
    indication: 'The chart carries indicators for emotional life that operates partly outside the primary relationship — intense non-primary attachments, private emotional connections, or a hidden inner world the partner may never fully access. The 12th and 8th house activation is the classical marker for this pattern.',
    caution: 'Most active during Rahu Mahadasha, Venus Mahadasha, and Moon Antardasha periods — particularly when coinciding with H12 transits. The native benefits from cultivating honesty in primary relationships before these windows open.',
    window_lords: (c) => ['Rahu', 'Venus', 'Moon', c.lord(12)].filter((v,i,a) => v && a.indexOf(v)===i),
    sensitivity_note: true
  },

  {
    id: 'obsessive-attachment', domain: 'Emotional Fidelity',
    title: 'Entanglement and obsessive bonding', minimumConditions: 2,
    conditions: (c) => [
      { label: 'Rahu and Venus conjunct',                       pass: !!c.rahuH && c.rahuH === c.venH },
      { label: 'Rahu and Moon conjunct',                        pass: !!c.rahuH && c.rahuH === c.moonH },
      { label: 'Venus in H8',                                   pass: c.venH === 8 },
      { label: 'Mars in H7 with another malefic',               pass: c.h(7).includes('Mars') && c.malH7.length >= 2 },
      { label: 'H5 lord in dusthana',                          pass: !!c.ph(c.lord(5)) && c.dust.includes(c.ph(c.lord(5))) },
    ],
    indication: 'The native tends toward deep consuming emotional bonds that are difficult to release. When healthy this produces extraordinary loyalty and depth; when not, it creates obsessive patterns or inability to move on after a relationship ends. Rahu amplifies whatever it touches and distorts the emotional lens.',
    caution: 'Most pronounced during Rahu Mahadasha and Venus-Rahu or Moon-Rahu antardasha periods. The intensity the native feels may exceed what the situation warrants — external perspective during these periods is protective.',
    window_lords: (c) => ['Rahu', 'Venus', 'Moon', 'Mars'].filter((v,i,a) => v && a.indexOf(v)===i),
    sensitivity_note: true
  },

  // ════ CAREER ═══════════════════════════════════════════════════════════════
  {
    id: 'career-sustained-peak', domain: 'Career & Ambition',
    title: 'Sustained career authority', minimumConditions: 3,
    conditions: (c) => [
      { label: 'Planets in H10 or H10 lord strong',  pass: c.h(10).length > 0 || (!!c.h10lH && (c.kend.includes(c.h10lH)||c.trik.includes(c.h10lH))) },
      { label: 'H10 lord in kendra or trikona',      pass: !!c.h10lH && (c.kend.includes(c.h10lH)||c.trik.includes(c.h10lH)) },
      { label: 'Sun not in dusthana',                pass: !!c.sunH && !c.dust.includes(c.sunH) },
      { label: 'Yogakaraka in kendra',               pass: ['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn'].some(p => functionalStatus(p,c.lagna)==='Y' && !!c.ph(p) && c.kend.includes(c.ph(p))) },
    ],
    indication: 'The career axis carries genuine structural authority. The conditions for sustained professional recognition and leadership-level contribution are present. This is not a chart that peaks and fades — the career has durability because its root structure is sound.',
    caution: 'Peak recognition aligns with the Mahadasha of the H10 lord and the yogakaraka. The arc is long and genuine — early frustration at slow progress is structural, not a failure.',
    window_lords: (c) => [c.h10lord, 'Sun', 'Saturn', ['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn'].find(p=>functionalStatus(p,c.lagna)==='Y')].filter((v,i,a) => v && a.indexOf(v)===i)
  },

  {
    id: 'career-multiple-streams', domain: 'Career & Ambition',
    title: 'Multiple simultaneous career streams', minimumConditions: 2,
    conditions: (c) => [
      { label: 'Mercury strong in H10 or H7',         pass: !!c.ph('Mercury') && [7,10].includes(c.ph('Mercury')) && !c.comb.has('Mercury') },
      { label: 'H10 and H3 lords both strong',        pass: !!c.h10lH && !c.dust.includes(c.h10lH) && !!c.ph(c.lord(3)) && !c.dust.includes(c.ph(c.lord(3))) },
      { label: 'Rahu in H10',                         pass: c.h(10).includes('Rahu') },
      { label: 'H2-H10 lord linkage',                 pass: c.ph(c.lord(2))===10 || c.h10lH===2 },
    ],
    indication: 'The native operates across multiple professional streams rather than a single linear career. Parallel income sources, a primary career with a significant side practice, or a professional identity that defies simple categorisation are all common expressions.',
    caution: 'Breadth can dilute depth. The native benefits from identifying the primary stream that carries the most weight and ensuring it receives focused attention alongside the parallel tracks.',
    window_lords: (c) => ['Mercury', c.h10lord, c.lord(3)].filter((v,i,a) => v && a.indexOf(v)===i)
  },

  // ════ HEALTH ═══════════════════════════════════════════════════════════════
  {
    id: 'health-life-threatening', domain: 'Health & Vitality',
    title: 'Elevated serious illness probability', minimumConditions: 2,
    conditions: (c) => [
      { label: '3+ classical planets in dusthanas', pass: [6,8,12].reduce((n,x)=>n+c.h(x).filter(p=>!['Rahu','Ketu'].includes(p)).length,0) >= 3 },
      { label: 'Malefics in H1 (lagna under stress)', pass: c.h(1).some(p=>['Saturn','Mars'].includes(p)) && c.h(1).length >= 2 },
      { label: 'H6 and H8 lords conjunct',          pass: !!c.ph(c.lord(6)) && !!c.ph(c.lord(8)) && c.ph(c.lord(6))===c.ph(c.lord(8)) },
      { label: 'Saturn in H8',                      pass: c.satH === 8 },
      { label: 'Mars and Saturn both in H8',        pass: c.marsH === 8 && c.satH === 8 },
    ],
    indication: 'The chart carries elevated markers for a serious or life-impacting health event at some point in the life. This is a probability signal, not a prediction — many charts with these indicators navigate dasha periods without acute crisis through early awareness and deliberate management. The 8th house is the primary marker for sudden transformative health events; the 6th for chronic conditions.',
    caution: 'Critical activation windows are Saturn Mahadasha, Saturn-Mars antardasha combinations, and periods when the H8 lord runs. During these windows: proactive health screening, avoiding known risk factors, and maintaining structured routines. The chart does not determine the outcome — behaviour within the dasha window does.',
    window_lords: (c) => ['Saturn', 'Mars', c.lord(8), c.lord(6)].filter((v,i,a) => v && a.indexOf(v)===i),
    risk_note: true
  },

  {
    id: 'health-robust', domain: 'Health & Vitality',
    title: 'Robust constitution and recovery', minimumConditions: 3,
    conditions: (c) => [
      { label: 'Sun strong (not combust, not in dusthana)',  pass: !!c.sunH && !c.dust.includes(c.sunH) },
      { label: 'Lagna lord in supportive house',            pass: !!c.ph(c.lagnaLord) && !c.dust.includes(c.ph(c.lagnaLord)) },
      { label: 'No malefics in H1',                        pass: !c.h(1).some(p=>['Saturn','Mars'].includes(p)) },
      { label: 'Moon strong (exalted, own or in trikona)', pass: !!c.moonH && (c.trik.includes(c.moonH) || (HOUSE_SIGN_BY_LAGNA[c.lagna]?.[c.moonH] && dignityModifier('Moon', HOUSE_SIGN_BY_LAGNA[c.lagna][c.moonH]) >= 1)) },
    ],
    indication: 'The physical constitution carries genuine resilience. Recovery from illness tends to be stronger and faster than average. The pattern of this constitution is that it stores energy effectively and draws on reserves when needed.',
    caution: 'A robust constitution can mask early warning signals — the native may dismiss symptoms that deserve attention precisely because they generally feel strong. Regular preventive check-ups matter more for this constitution than for those who feel challenges more acutely.',
    window_lords: (c) => [c.lagnaLord, 'Sun', 'Moon'].filter((v,i,a) => v && a.indexOf(v)===i)
  },

  // ════ OVER-INDULGENCE ══════════════════════════════════════════════════════
  {
    id: 'over-indulgence', domain: 'Health & Vitality',
    title: 'Over-indulgence and excess tendency', minimumConditions: 2,
    conditions: (c) => [
      { label: 'Rahu in pleasure houses (H1, H2, H5, H7)',        pass: !!c.rahuH && [1,2,5,7].includes(c.rahuH) },
      { label: 'Moon and Rahu conjunct',                          pass: !!c.rahuH && c.rahuH === c.moonH },
      { label: 'H2 afflicted by Rahu/Saturn without Jupiter',     pass: c.h(2).some(p=>['Rahu','Saturn'].includes(p)) && !c.h(2).includes('Jupiter') },
      { label: 'Jupiter debilitated',                             pass: !!c.jupH && dignityModifier('Jupiter', HOUSE_SIGN_BY_LAGNA[c.lagna]?.[c.jupH]) < 0 },
      { label: 'Venus afflicted by Rahu or Saturn in same house', pass: !!c.venH && c.h(c.venH).some(p=>['Rahu','Saturn'].includes(p)) },
    ],
    indication: 'The chart carries indicators for a tendency toward excess in sensory or pleasurable experiences — most commonly overindulgence in food, alcohol, or substances when emotional or psychological stress rises. Rahu influence on the 2nd house (consumption) or the Moon (emotional needs) is the classical marker. This is a constitutional tendency, not a moral judgment.',
    caution: 'The pattern is most acute during Rahu Mahadasha, Rahu Antardasha, and periods of significant emotional stress or life transition. The native benefits from identifying their specific indulgence pattern in advance and building structural alternatives for stress management before these windows open.',
    window_lords: (c) => ['Rahu', 'Venus', 'Moon', c.lord(2)].filter((v,i,a) => v && a.indexOf(v)===i),
    sensitivity_note: true
  },

  // ════ WEALTH ═══════════════════════════════════════════════════════════════
  {
    id: 'wealth-sustained', domain: 'Wealth & Family',
    title: 'Sustained wealth accumulation', minimumConditions: 3,
    conditions: (c) => [
      { label: 'H2 lord in kendra or trikona',  pass: !!c.ph(c.lord(2)) && (c.kend.includes(c.ph(c.lord(2)))||c.trik.includes(c.ph(c.lord(2)))) },
      { label: 'H11 lord in kendra or trikona', pass: !!c.ph(c.lord(11)) && (c.kend.includes(c.ph(c.lord(11)))||c.trik.includes(c.ph(c.lord(11)))) },
      { label: 'Jupiter strong',                pass: !!c.jupH && !c.comb.has('Jupiter') && dignityModifier('Jupiter', HOUSE_SIGN_BY_LAGNA[c.lagna]?.[c.jupH] || '') >= 0 },
      { label: 'H2 not afflicted without compensation', pass: !c.h(2).some(p=>['Saturn','Mars','Rahu'].includes(p)) || c.h(2).includes('Jupiter') },
    ],
    indication: 'The wealth axis is structurally supported. Both the accumulation house (H2) and the gains house (H11) carry their lords in positions enabling financial growth. Wealth builds through consistent effort rather than windfall.',
    caution: 'H2 and H11 lord dashas are the primary wealth-building windows. Use these windows for significant financial decisions and be conservative during malefic dasha periods.',
    window_lords: (c) => [c.lord(2), c.lord(11), 'Jupiter'].filter((v,i,a) => v && a.indexOf(v)===i)
  },

  {
    id: 'wealth-boom-bust', domain: 'Wealth & Family',
    title: 'Fluctuating wealth pattern', minimumConditions: 2,
    conditions: (c) => [
      { label: 'H2 lord in dusthana',           pass: !!c.ph(c.lord(2)) && c.dust.includes(c.ph(c.lord(2))) },
      { label: 'Moon afflicted (emotional spends)', pass: !!c.moonH && (c.h(c.moonH).some(p=>['Saturn','Rahu','Mars'].includes(p)) || c.dust.includes(c.moonH)) },
      { label: 'Rahu in H2 or H11',             pass: c.h(2).includes('Rahu') || c.h(11).includes('Rahu') },
      { label: 'H11 lord in dusthana',          pass: !!c.ph(c.lord(11)) && c.dust.includes(c.ph(c.lord(11))) },
    ],
    indication: 'The wealth pattern in this chart is cyclical — periods of strong earning and accumulation alternate with periods of loss, expenditure, or financial strain. The native may earn well but find that wealth does not stay consistently. Strategic behaviour at the peaks (saving aggressively when income is high) is essential.',
    caution: 'Financial decisions made during emotional or stressful periods tend to be the most damaging. Build automatic savings structures that operate independently of emotional state.',
    window_lords: (c) => [c.lord(2), c.lord(11), 'Moon', 'Rahu'].filter((v,i,a) => v && a.indexOf(v)===i)
  },
];

// ── Compound pattern detector ─────────────────────────────────────────────────
function detectCompoundPatterns(d1, d9, combustSet, yogasD1, yogasD9, classification) {
  const baseCtx = makeFlagContext(d1, d9, combustSet, yogasD1, yogasD9, classification);
  const l   = d1.lagnaSign;
  const hts = HOUSE_SIGN_BY_LAGNA[l] || {};
  const ph   = (planet, chartH) => {
    const ch = chartH || d1.houses;
    for (let i=1; i<=12; i++) { if ((ch[i]||[]).includes(planet)) return i; }
    return null;
  };
  const h   = (n, ch) => ((ch || d1.houses)[n] || []);
  const lord = (n) => SIGN_LORDS[HOUSE_SIGN_BY_LAGNA[l]?.[n]] || null;

  // Build context fresh (not from makeFlagContext which uses different field names)
  const dust=[6,8,12], kend=[1,4,7,10], trik=[1,5,9];
  const d9h7lord = SIGN_LORDS[HOUSE_SIGN_BY_LAGNA[d9.lagnaSign]?.[7]] || null;
  const ctx = {
    lagna:     l,    lagnaLord: SIGN_LORDS[l],
    ph, h, lord,     comb: combustSet,
    venH:  ph('Venus'),  moonH: ph('Moon'),  sunH:  ph('Sun'),
    satH:  ph('Saturn'), marsH: ph('Mars'),  jupH:  ph('Jupiter'),
    rahuH: ph('Rahu'),
    h7lord: lord(7),    h7lH:  ph(lord(7)),
    h10lord: lord(10),  h10lH: ph(lord(10)),
    d9Lagna:   d9.lagnaSign,
    d9Houses:  d9.houses,
    d9h7lord,
    d9h7lH:    d9h7lord ? ph(d9h7lord, d9.houses) : null,
    malH7:     h(7).filter(p => ['Saturn','Mars','Rahu','Ketu'].includes(p)),
    dust, kend, trik,
  };

  const results = [];

  COMPOUND_PATTERNS.forEach(pat => {
    let conditions;
    try { conditions = pat.conditions(ctx); } catch(e) { return; }

    const passed = conditions.filter(cond => {
      try { return typeof cond.pass === 'function' ? cond.pass() : !!cond.pass; }
      catch(e) { return false; }
    });

    if (passed.length < pat.minimumConditions) return;

    const ratio      = passed.length / conditions.length;
    const confidence = ratio >= 0.75 ? 'High' : ratio >= 0.5 ? 'Medium' : 'Low';

    let windowLords = [];
    try { windowLords = typeof pat.window_lords === 'function'
      ? pat.window_lords(ctx).filter(Boolean) : []; }
    catch(e) { windowLords = []; }

    results.push({
      id:               pat.id,
      domain:           pat.domain,
      title:            pat.title,
      indication:       pat.indication,
      caution:          pat.caution,
      conditionsMet:    passed.length,
      totalConditions:  conditions.length,
      confidence,
      windowLords:      [...new Set(windowLords)],
      risk_note:        pat.risk_note        || false,
      sensitivity_note: pat.sensitivity_note || false,
      stability_note:   pat.stability_note   || false,
    });
  });

  const confOrder = ['High','Medium','Low'];
  return results.sort((a,b) => {
    if (a.risk_note && !b.risk_note) return -1;
    if (!a.risk_note && b.risk_note) return 1;
    return confOrder.indexOf(a.confidence) - confOrder.indexOf(b.confidence);
  });
}


// ── Flag detector ─────────────────────────────────────────────────────────────
// Runs all flag checks against the chart and returns matched flags.
function detectEventFlags(d1, d9, combustSet, yogasD1, yogasD9, classification) {
  const ctx = makeFlagContext(d1, d9, combustSet, yogasD1, yogasD9, classification);
  const allYogas = [...yogasD1, ...yogasD9];
  const results  = [];

  EVENT_FLAGS.forEach(flag => {
    let matched = false;
    try {
      matched = flag.id === 'parivartana-detected'
        ? flag.check(ctx, allYogas)
        : flag.check(ctx);
    } catch(e) { matched = false; }

    if (matched) {
      const windowLords = typeof flag.window_lords === 'function'
        ? flag.window_lords(ctx).filter(Boolean)
        : flag.window_lords || [];

      results.push({
        id:         flag.id,
        domain:     flag.domain,
        title:      flag.title,
        indication: flag.indication,
        caution:    flag.caution,
        windowLords: [...new Set(windowLords)],
        confidence: flag.confidence,
      });
    }
  });

  // Sort: cross-domain flags first (domain=null), then by domain, then by confidence
  const order = ['High','Medium','Low'];
  return results.sort((a,b) => {
    if (!a.domain && b.domain) return -1;
    if (a.domain && !b.domain) return 1;
    return order.indexOf(a.confidence) - order.indexOf(b.confidence);
  });
}

// ═══════════════════════════════════════════════════════════════════════════════
// ── STEP 2: CHART PATTERN CLASSIFIER ─────────────────────────────────────────
// Identifies the dominant signature(s) of the chart and the dominant planet.
// Returns a structured object used to build the chart-level opening frame.
//
// Five pattern types (can co-exist):
//   Bhagya  — natural grace, fortune, Jupiter prominence, trikona axis strong
//   Raja    — structural authority, yogakaraka in kendra or YK-conjunction
//   Dhana   — wealth axis dominant, H2/H11 lords in good positions
//   Tapas   — endurance pattern, dusthana accumulation, results come through effort
//   Karmic  — nodal dominance, fated quality, Rahu/Ketu on key axes
//
// Dominant planet: highest multi-factor score across placement, status, dignity.
// Dominant axis: house pair carrying the most planetary weight.

const PATTERN_DESCRIPTIONS = {
  Bhagya: {
    label: 'Bhagya',
    opening: (planet, axis) =>
      `This chart carries a Bhagya signature — Jupiter prominent and the trikona axis strongly supported. ` +
      `The chart as a whole has a quality of natural protection and earned grace: effort here tends to compound rather than dissipate. ` +
      `${planet} is the dominant planetary voice, shaping how the chart expresses itself across all domains.`,
    modifier: 'Indications in this chart are generally more reliable than average — the chart structure supports manifestation.'
  },
  Raja: {
    label: 'Raja',
    opening: (planet, axis) =>
      `This chart carries a Raja signature — the yogakaraka is placed in a kendra, giving it structural authority. ` +
      `There is an inherent capacity here for visible achievement, social standing, and recognised contribution. ` +
      `${planet} drives the dominant life theme and the reading below should be anchored in that context.`,
    modifier: 'Authority and recognition are themes that run through this chart — Career and Identity domains especially benefit from this signature.'
  },
  Dhana: {
    label: 'Dhana',
    opening: (planet, axis) =>
      `This chart carries a Dhana signature — the wealth-axis lords (H2 and H11) are well positioned, indicating that material accumulation and social gains are structurally supported. ` +
      `The Wealth domain should be read with this favourable backdrop in mind. ` +
      `${planet} is the dominant planetary energy and shapes the mode in which wealth arrives.`,
    modifier: 'Material acquisition and family financial stability are stronger threads in this chart than a domain-by-domain reading alone might suggest.'
  },
  Tapas: {
    label: 'Tapas',
    opening: (planet, axis) =>
      `This chart carries a Tapas signature — multiple planets occupy dusthana houses (6th, 8th, 12th), indicating that this life is built on sustained effort rather than ease. ` +
      `This is not an obstructed chart; it is a chart that requires conscious engagement and patience. ` +
      `Results come, but rarely early and rarely without earning. ${planet} is the dominant planetary energy and often the source of both the burden and the eventual reward.`,
    modifier: 'Domains that appear challenging in isolation should be read with the awareness that this chart matures and rewards effort over time — particularly after the first Saturn cycle (age 29) and again after age 56.'
  },
  Karmic: {
    label: 'Karmic',
    opening: (planet, axis) =>
      `This chart carries a Karmic signature — Rahu or Ketu occupies a kendra or trikona, placing the nodal axis on a structurally significant axis. ` +
      `Certain events in this life carry a fated or non-negotiable quality; the circumstances arrive as if pre-arranged. ` +
      `${planet} is the dominant planetary voice, but the nodal axis introduces themes that repeat and intensify until consciously integrated.`,
    modifier: 'Cautions in this chart should be taken more seriously than average — the Karmic signature means certain challenges recur if not addressed at their root.'
  }
};

const AXIS_THEMES = {
  '1-7': 'identity and relationship — the self and the other are the central life polarity',
  '4-10': 'home and career — the private foundation and the public contribution are the twin life themes',
  '2-8': 'resources and transformation — accumulation and loss, inheritance and letting go form the core tension',
  '5-11': 'creativity and community — individual expression and collective belonging are the dominant motifs',
  '3-9': 'communication and dharma — learning, teaching, and the search for meaning run through the life',
  '6-12': 'service and surrender — daily work, health and obligations set against retreat, release and the inner world form the core tension',
};

function classifyChartPattern(d1, d9, yogasD1, yogasD9) {
  const lagna       = d1.lagnaSign;
  const houses      = d1.houses;
  const degrees     = d1.degrees || {};
  const houseToSign = HOUSE_SIGN_BY_LAGNA[lagna] || {};
  const PLANETS     = ['Sun','Moon','Mercury','Venus','Mars','Jupiter','Saturn','Rahu','Ketu'];
  const kendras     = [1,4,7,10];
  const trikonas    = [1,5,9];
  const dusthanas   = [6,8,12];
  const upachayas   = [3,6,10,11];

  // ── 1. Score each planet ────────────────────────────────────────────────
  const planetScores = {};
  PLANETS.forEach(p => {
    let score = 0;
    const h = getPlanetHouse(houses, p);
    if (!h) return;
    const sign = houseToSign[h];
    const fs   = functionalStatus(p, lagna);
    const dig  = sign ? dignityModifier(p, sign) : 0;

    if (fs==='Y')  score += 4;  // yogakaraka — most significant
    else if (fs==='B') score += 2;
    else if (fs==='M') score -= 1;
    if (kendras.includes(h))  score += 2;
    if (trikonas.includes(h) && h !== 1) score += 2;  // H1 already counted in kendra
    if (h === 1) score += 1;   // lagna placement bonus
    if (dig >= 2) score += 2;  // exalted
    if (dig === 1) score += 1; // own sign
    if (dig < 0)  score -= 1;  // debilitated

    planetScores[p] = { score, house: h, sign, fs, dig };
  });

  // Dominant planet = highest scoring (breaking ties by house quality)
  const sorted = Object.entries(planetScores)
    .filter(([,d]) => d.house !== null)
    .sort((a,b) => b[1].score - a[1].score);
  const dominantPlanet     = sorted[0]?.[0] || 'Sun';
  const dominantPlanetData = sorted[0]?.[1] || {};

  // ── 2. Dominant axis ────────────────────────────────────────────────────
  const axisWeight = {'1-7':0,'4-10':0,'2-8':0,'5-11':0,'3-9':0};
  Object.entries(houses).forEach(([h, planets]) => {
    if (!planets.length) return;
    const hNum = parseInt(h);
    const w    = planets.length * (kendras.includes(hNum) || trikonas.includes(hNum) ? 2 : 1);
    if ([1,7].includes(hNum))  axisWeight['1-7']  += w;
    if ([4,10].includes(hNum)) axisWeight['4-10'] += w;
    if ([2,8].includes(hNum))  axisWeight['2-8']  += w;
    if ([5,11].includes(hNum)) axisWeight['5-11'] += w;
    if ([3,9].includes(hNum))  axisWeight['3-9']  += w;
  });
  const dominantAxis = Object.entries(axisWeight)
    .sort((a,b) => b[1]-a[1])[0]?.[0] || '1-7';
  const axisTheme = AXIS_THEMES[dominantAxis] || '';

  // ── 3. Detect patterns ──────────────────────────────────────────────────
  const detectedPatterns = [];

  // BHAGYA — Jupiter strong + H9 lord well-placed + trikona support
  const jupH   = getPlanetHouse(houses, 'Jupiter');
  const jupDig = jupH ? (dignityModifier('Jupiter', houseToSign[jupH]) || 0) : 0;
  const jupScore = planetScores['Jupiter']?.score || 0;
  const h9lord  = SIGN_LORDS[houseToSign[9]];
  const h9lordH = h9lord ? getPlanetHouse(houses, h9lord) : null;
  const h9strong = h9lordH && !dusthanas.includes(h9lordH);
  const trikonaPlanetCount = Object.entries(houses)
    .filter(([h,v]) => trikonas.includes(parseInt(h)) && v.length > 0).length;
  if (jupScore >= 4 && (h9strong || trikonaPlanetCount >= 2)) {
    detectedPatterns.push({ name:'Bhagya', strength: (jupScore >= 4 && jupDig >= 1) ? 'strong' : 'moderate',
      note: `Jupiter score ${jupScore}, ${h9lord} (H9 lord) in H${h9lordH}` });
  }

  // RAJA — YK in kendra, or kendra/trikona lord conjunction detected in yogas
  const ykPlanets = PLANETS.filter(p => functionalStatus(p, lagna)==='Y');
  ykPlanets.forEach(yk => {
    const ykH = getPlanetHouse(houses, yk);
    if (!ykH) return;
    if (kendras.includes(ykH)) {
      detectedPatterns.push({ name:'Raja', strength:'strong', note:`${yk} (YK) in kendra H${ykH}` });
    } else if (trikonas.includes(ykH)) {
      detectedPatterns.push({ name:'Raja', strength:'moderate', note:`${yk} (YK) in trikona H${ykH}` });
    }
  });
  // Also detect Raja from yogas
  const rajaYogas = [...yogasD1,...yogasD9].filter(y=>y.name==='Raja Yoga'||y.name==='Dharma-Karmadhipati Raja Yoga'||y.name.includes('Mahapurusha'));
  if (rajaYogas.length >= 2 && !detectedPatterns.find(p=>p.name==='Raja')) {
    detectedPatterns.push({ name:'Raja', strength:'moderate', note:`${rajaYogas.length} Raja/Mahapurusha yogas detected` });
  }

  // DHANA — H2 and H11 lords in non-dusthana houses
  const h2lord  = SIGN_LORDS[houseToSign[2]];
  const h11lord = SIGN_LORDS[houseToSign[11]];
  const h2H     = h2lord  ? getPlanetHouse(houses, h2lord)  : null;
  const h11H    = h11lord ? getPlanetHouse(houses, h11lord) : null;
  if (h2H && h11H && !dusthanas.includes(h2H) && !dusthanas.includes(h11H)) {
    const dhanaYoga = [...yogasD1,...yogasD9].find(y=>y.name==='Dhana Yoga');
    detectedPatterns.push({ name:'Dhana', strength: dhanaYoga ? 'strong' : 'moderate',
      note:`H2 lord ${h2lord} in H${h2H}, H11 lord ${h11lord} in H${h11H}` });
  }

  // TAPAS — multiple classical planets in dusthanas
  const dusthanaPlanets = Object.entries(houses)
    .filter(([h,v]) => dusthanas.includes(parseInt(h)) && v.length)
    .flatMap(([,v]) => v)
    .filter(p => !['Rahu','Ketu'].includes(p));
  if (dusthanaPlanets.length >= 3) {
    detectedPatterns.push({ name:'Tapas', strength:'strong',
      note:`${dusthanaPlanets.length} planets in dusthanas: ${dusthanaPlanets.join(', ')}` });
  } else if (dusthanaPlanets.length === 2) {
    detectedPatterns.push({ name:'Tapas', strength:'moderate',
      note:`${dusthanaPlanets.join(' and ')} in dusthanas` });
  }

  // KARMIC — Rahu/Ketu in kendra or trikona
  const rahuH = getPlanetHouse(houses, 'Rahu');
  const ketuH = getPlanetHouse(houses, 'Ketu');
  if ((rahuH && (kendras.includes(rahuH) || trikonas.includes(rahuH))) ||
      (ketuH && (kendras.includes(ketuH) || trikonas.includes(ketuH)))) {
    const node = rahuH && (kendras.includes(rahuH)||trikonas.includes(rahuH)) ? 'Rahu' : 'Ketu';
    const nodeH = node==='Rahu' ? rahuH : ketuH;
    detectedPatterns.push({ name:'Karmic', strength:'moderate',
      note:`${node} in H${nodeH} (${kendras.includes(nodeH)?'kendra':'trikona'})` });
  }

  // ── 4. Primary and secondary patterns ──────────────────────────────────
  // Order by strength then by the natural hierarchy of patterns
  const patternOrder = ['Bhagya','Raja','Dhana','Tapas','Karmic'];
  const strongFirst = [...detectedPatterns]
    .sort((a,b) => {
      const s = a.strength==='strong'?0:1;
      const t = b.strength==='strong'?0:1;
      if (s !== t) return s-t;
      return patternOrder.indexOf(a.name) - patternOrder.indexOf(b.name);
    });

  const primaryPattern   = strongFirst[0] || null;
  const secondaryPattern = strongFirst[1] || null;

  return {
    dominantPlanet,
    dominantPlanetScore: dominantPlanetData.score,
    dominantPlanetHouse: dominantPlanetData.house,
    dominantAxis,
    axisTheme,
    primaryPattern,
    secondaryPattern,
    allPatterns: detectedPatterns,
    planetScores   // keep for downstream use
  };
}

// ── Opening frame generator ───────────────────────────────────────────────────
// Produces the 2-3 sentence chart opening that frames all domain readings.
function generateChartOpening(classification, d1, d9) {
  const { dominantPlanet, dominantAxis, axisTheme, primaryPattern, secondaryPattern } = classification;

  let opening = '';
  let modifier = '';
  let axisLine = '';

  if (primaryPattern) {
    const desc = PATTERN_DESCRIPTIONS[primaryPattern.name];
    opening  = desc.opening(dominantPlanet, dominantAxis);
    modifier = desc.modifier;
  } else {
    // No strong pattern — balanced chart
    opening = `This chart does not carry a single dominant signature — it is a balanced chart with multiple planetary voices contributing roughly equally. ` +
      `${dominantPlanet} is the most prominent planetary energy, though it operates within a context of checks and counterbalances rather than clear dominance.`;
    modifier = 'Balanced charts are highly responsive to dasha timing — the activation period becomes the primary determining factor for when and how each domain expresses.';
  }

  // Secondary pattern modifier
  if (secondaryPattern) {
    const sec = PATTERN_DESCRIPTIONS[secondaryPattern.name];
    modifier += ` A secondary ${secondaryPattern.name} thread runs through the chart: ${(sec.modifier.split(' — ')[1] || secondaryPattern.note).replace(/\.$/, '')}`;
  }

  // Axis theme
  axisLine = `The dominant planetary axis in this chart is ${dominantAxis}: ${axisTheme}.`;

  return {
    opening,
    axisLine,
    modifier,
    full: `${opening} ${axisLine} ${modifier}`.trim()
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// Expose for use in onRequestPost
// ═══════════════════════════════════════════════════════════════════════════════
//  CHARA KARAKAS (Jaimini) — Atmakaraka … Darakaraka, auto-derived from d1.degrees
//
//  RULE (locked):
//   • ALWAYS exactly 7 portfolios (frozen names/meanings), ranked high→low by
//     degree-within-sign (longitude % 30):
//       Atmakaraka, Amatyakaraka, Bhratrukaraka, Matrukaraka,
//       Putrakaraka, Gnathikaraka, Darakaraka.
//   • 7 classical planets: Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn.
//   • NO TIE → rank the 7, assign to the 7 portfolios. Rahu ABSENT.
//   • TIE (two classical planets share the same INTEGER degree) → add Rahu with
//     REVERSED degree (30 − Rahu deg-in-sign) to the pool; rank all 8; the TOP 7
//     take the portfolios; the LOWEST-ranked (8th) body is EXCLUDED entirely.
//     Tied planets self-order by their minutes (automatic — ranking uses the full
//     fractional degree-in-sign).
// ═══════════════════════════════════════════════════════════════════════════════

const CHARA_KARAKA_PORTFOLIOS = [
  { role: "Atmakaraka",    short: "AK",  domain: "Soul / Self" },
  { role: "Amatyakaraka",  short: "AmK", domain: "Career / Intellect" },
  { role: "Bhratrukaraka", short: "BK",  domain: "Siblings / Guru" },
  { role: "Matrukaraka",   short: "MK",  domain: "Mother and Father / Home" },
  { role: "Putrakaraka",   short: "PK",  domain: "Children / Education" },
  { role: "Gnathikaraka",  short: "GK",  domain: "Obstacles / Debts" },
  { role: "Darakaraka",    short: "DK",  domain: "Spouse / Partnerships" }
];

const KARAKA_PORTFOLIO_DEFS = {
  "Atmakaraka":    "The planet at the highest degree in the chart — classically the significator of the soul. It points to the theme the inner life keeps returning to: the lesson, longing, or work that feels most central to who one is becoming. Of all the karakas, this carries the strongest voice.",
  "Amatyakaraka":  "The planet that advises the soul — traditionally the minister to the Atmakaraka's king. It colours how one thinks, counsels oneself, and makes one's way in the world of work. Where the AK sets the direction, the AmK shapes the means.",
  "Bhratrukaraka": "The significator of siblings and, in the classical view, teachers and guides. It reflects the theme of courage, effort, and the people who walk alongside or show the way.",
  "Matrukaraka":   "The significator of the parents and the home one comes from. It carries the theme of nurture, roots, emotional shelter, and the inner sense of security carried from one's origins.",
  "Putrakaraka":   "The significator of children, creativity, and learning. It reflects what one brings into being — offspring, ideas, works — and how knowledge and creation move through the life.",
  "Gnathikaraka":  "The significator of the difficulties that shape a person — obstacles, health, discipline, and what the tradition calls debts. This is the theme of what must be worked through, and the strength that working through it builds.",
  "Darakaraka":    "The planet at the lowest degree in the chart — the significator of the spouse and of partnership itself. It points to the qualities one is drawn to in a life-partner, and the theme close union brings into the life."
};

const KARAKA_AK_MEANING = {
  Sun:     "The soul's theme centres on selfhood, authority, and the long work of becoming someone who stands in their own light without needing it reflected back. Ego and essence must be told apart.",
  Moon:    "The soul's theme is feeling, care, and the tides of the inner life. The work is to be nourished without being ruled by mood, and to give care without losing oneself in it.",
  Mars:    "The soul's theme is courage, will, and right action. The work is to act with force without being ruled by anger — to become someone whose strength protects rather than harms.",
  Mercury: "The soul's theme is mind, communication, and discernment. The work is to use intelligence in service of something true, rather than merely clever.",
  Jupiter: "The soul's theme is wisdom, meaning, and faith. The work is to grow toward what is larger than oneself — to become a source of guidance without becoming certain of too much.",
  Venus:   "The soul's theme is love, beauty, and relationship itself. The work is to love fully without losing discernment — to let the heart lead without letting it deceive.",
  Saturn:  "The soul's theme is endurance, responsibility, and time. The work is long and often solitary — to build something real through patience, and to find that restriction can become a strange kind of freedom."
};

const KARAKA_DK_MEANING = {
  Sun:     "One is drawn toward partners with presence, dignity, or authority — someone whose selfhood is clear. Partnership becomes a teacher about one's own.",
  Moon:    "One is drawn toward partners who feel like home — nurturing, emotionally present. Partnership is where the need for belonging is met and tested.",
  Mars:    "One is drawn toward partners with drive, directness, or strength. Partnership carries an element of heat — passion, and the work of handling conflict well.",
  Mercury: "One is drawn toward partners who are quick, communicative, youthful in spirit. Partnership lives in conversation and the meeting of minds.",
  Jupiter: "One is drawn toward partners who are wise, principled, or expansive — someone who widens one's world. Partnership carries a note of the teacher.",
  Venus:   "One is drawn toward partners of warmth, beauty, and grace. This is the classical natural significator of partnership; union sits close to the centre of the path.",
  Saturn:  "One is drawn toward partners who are steady, serious, or older in spirit. Partnership is built slowly and asks for commitment, duty, and staying power.",
  Rahu:    "One is drawn toward partners who are unconventional, foreign, or outside the familiar world. Partnership arrives in unexpected ways and pulls one beyond the life one knew."
};

function karakaDegInSign(longitude) {
  return (((longitude % 30) + 30) % 30);
}

function computeCharaKarakas(degrees) {
  if (!degrees) return null;
  const CLASSICAL = ["Sun","Moon","Mars","Mercury","Jupiter","Venus","Saturn"];

  const list = [];
  for (const p of CLASSICAL) {
    if (degrees[p] == null) return null; // incomplete data → skip chapter safely
    list.push({ planet: p, dis: karakaDegInSign(degrees[p]), reversed: false });
  }

  // TIE TEST: any two classical planets share the same integer degree?
  let tie = false;
  for (let a = 0; a < list.length && !tie; a++) {
    for (let b = a + 1; b < list.length; b++) {
      if (Math.floor(list[a].dis) === Math.floor(list[b].dis)) { tie = true; break; }
    }
  }

  // TIE → add Rahu with reversed degree (30 − deg-in-sign)
  if (tie && degrees.Rahu != null) {
    list.push({ planet: "Rahu", dis: 30 - karakaDegInSign(degrees.Rahu), reversed: true });
  }

  // Rank high → low (fractional dis auto-orders tied planets by minutes)
  list.sort((x, y) => y.dis - x.dis);

  // Exactly 7 portfolios. Top 7 fill them; any 8th body is EXCLUDED.
  const assigned = list.slice(0, 7);
  const excluded = list.length > 7 ? list[7] : null;

  const karakas = assigned.map((b, idx) => ({
    role:      CHARA_KARAKA_PORTFOLIOS[idx].role,
    short:     CHARA_KARAKA_PORTFOLIOS[idx].short,
    domain:    CHARA_KARAKA_PORTFOLIOS[idx].domain,
    planet:    b.planet,
    degInSign: parseFloat(b.dis.toFixed(1)),
    reversed:  b.reversed,
    portfolioDef: KARAKA_PORTFOLIO_DEFS[CHARA_KARAKA_PORTFOLIOS[idx].role]
  }));

  const ak = karakas[0];
  const dk = karakas[karakas.length - 1];

  return {
    tie,
    rahuUsed: tie && degrees.Rahu != null,
    excluded: excluded ? { planet: excluded.planet, degInSign: parseFloat(excluded.dis.toFixed(1)), reversed: excluded.reversed } : null,
    karakas,
    atmakaraka:  ak,
    darakaraka:  dk,
    akMeaning:   KARAKA_AK_MEANING[ak.planet] || "",
    dkMeaning:   KARAKA_DK_MEANING[dk.planet] || ""
  };
}

function buildAllStatements(d1, d9, domains, dashas, birthDate, yogasD1, yogasD9) {
  const allYogas     = [...yogasD1, ...yogasD9];
  const classification = classifyChartPattern(d1, d9, yogasD1, yogasD9);
  const opening        = generateChartOpening(classification, d1, d9);
  const combustSet     = buildCombustFlags(d1.degrees || {});
  const eventFlags      = detectEventFlags(d1, d9, combustSet, yogasD1, yogasD9, classification);
  const compoundPatterns = detectCompoundPatterns(d1, d9, combustSet, yogasD1, yogasD9, classification);

  const statements = domains.map((domainResult, i) => {
    const config = DOMAIN_CONFIG[i];
    return buildChartStatement(config, d1, d9, domainResult, dashas, birthDate, allYogas);
  });

  return { classification, opening, statements, eventFlags, compoundPatterns };
}

// ═══════════════════════════════════════════════════════════════════════════════
export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin":  "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age":       "86400",
    }
  });
}

// ═══════════════════════════════════════════════════════════════════════════════
//  DOMAIN REPORTS — divisional charts + per-domain facts packet (for API writer)
//  Validated: D10 reproduces the Career sample 10/10 at exact longitudes.
// ═══════════════════════════════════════════════════════════════════════════════
const V_SIGNS=["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"];
const V_EX={Sun:"Aries",Moon:"Taurus",Mars:"Capricorn",Mercury:"Virgo",Jupiter:"Cancer",Venus:"Pisces",Saturn:"Libra",Rahu:"Gemini",Ketu:"Sagittarius"};
const V_DE={Sun:"Libra",Moon:"Scorpio",Mars:"Cancer",Mercury:"Pisces",Jupiter:"Capricorn",Venus:"Virgo",Saturn:"Aries",Rahu:"Sagittarius",Ketu:"Gemini"};
const V_OWN={Sun:["Leo"],Moon:["Cancer"],Mars:["Aries","Scorpio"],Mercury:["Gemini","Virgo"],Jupiter:["Sagittarius","Pisces"],Venus:["Taurus","Libra"],Saturn:["Capricorn","Aquarius"],Rahu:[],Ketu:[]};
const V_LORD={Aries:"Mars",Taurus:"Venus",Gemini:"Mercury",Cancer:"Moon",Leo:"Sun",Virgo:"Mercury",Libra:"Venus",Scorpio:"Mars",Sagittarius:"Jupiter",Capricorn:"Saturn",Aquarius:"Saturn",Pisces:"Jupiter"};
function vSi(l){return Math.floor((((l%360)+360)%360)/30);}
function vDis(l){return (((l%30)+30)%30);}
function vDig(p,sign){ if(V_EX[p]===sign)return"Exalted"; if(V_DE[p]===sign)return"Debilitated"; if((V_OWN[p]||[]).includes(sign))return"Own sign"; return"Neutral"; }
const VARGA_FN={
  D3:l=>{const s=vSi(l),p=Math.floor(vDis(l)/10);return (s+[0,4,8][p])%12;},
  D4:l=>{const s=vSi(l),p=Math.floor(vDis(l)/7.5);return (s+[0,3,6,9][p])%12;},
  D7:l=>{const s=vSi(l),p=Math.floor(vDis(l)/(30/7));const st=((s+1)%2===1)?s:(s+6)%12;return (st+p)%12;},
  D9:l=>{const s=vSi(l),p=Math.floor(vDis(l)/(30/9)),m=s%3;const st=m===0?s:m===1?(s+8)%12:(s+4)%12;return (st+p)%12;},
  D10:l=>{const s=vSi(l),p=Math.floor(vDis(l)/3);const st=((s+1)%2===1)?s:(s+8)%12;return (st+p)%12;},
  // D12 (Dwadashamsha) — each sign in 12 parts of 2°30', counted from the sign itself (Parashara).
  D12:l=>{const s=vSi(l),p=Math.floor(vDis(l)/2.5);return (s+p)%12;},
  // D2 (Hora, Parashari) — each sign split at 15°. Odd signs: 0–15° -> Sun's Hora (Leo), 15–30° ->
  // Moon's Hora (Cancer); even signs reversed. Returns Leo (Sun Hora) or Cancer (Moon Hora) only.
  D2:l=>{const s=vSi(l),w=vDis(l),odd=(s%2===0),first=w<15; return (odd?first:!first) ? 4 : 3;},
  // D30 (Trimshamsha) — Parashara unequal segments ruled by the five non-luminaries, mapped to the
  // ruler's own sign (odd-footed for odd signs, even-footed for even) as per the standard
  // Jagannatha-Hora convention. Odd sign (0-based even index): Mars0-5°, Saturn5-10°, Jupiter10-18°,
  // Mercury18-25°, Venus25-30°. Even sign: Venus0-5°, Mercury5-12°, Jupiter12-20°, Saturn20-25°,
  // Mars25-30°. Luminaries never rule a Trimshamsha, so the Sun/Moon fall under these rulers too.
  D30:l=>{const s=vSi(l),w=vDis(l),odd=(s%2===0);
    const lord= odd ? (w<5?"Mars":w<10?"Saturn":w<18?"Jupiter":w<25?"Mercury":"Venus")
                    : (w<5?"Venus":w<12?"Mercury":w<20?"Jupiter":w<25?"Saturn":"Mars");
    const OWNSIGN={Mars:[0,7],Saturn:[10,9],Jupiter:[8,11],Mercury:[2,5],Venus:[6,1]}; // [oddSign, evenSign] 0-based
    return OWNSIGN[lord][odd?0:1];}
};
function buildVargaChart(key, d1Lons, ascLon){
  const fn=VARGA_FN[key]; if(!fn||!d1Lons) return null;
  // Ascendant longitude for the varga lagna: prefer explicit ascLon, else d1Lons.Lagna.
  const lagLon = (ascLon!=null) ? ascLon : d1Lons.Lagna;
  if(lagLon==null) return null;
  const signs={}; for(const[p,lon] of Object.entries(d1Lons)){ if(lon==null||p==="Lagna")continue; signs[p]=fn(lon); }
  const lagIdx=fn(lagLon); const houses={}; for(let h=1;h<=12;h++)houses[h]=[];
  const placements={};
  for(const[p,siv] of Object.entries(signs)){ const house=((siv-lagIdx+12)%12)+1; houses[house].push(p); placements[p]={sign:V_SIGNS[siv],house,dignity:vDig(p,V_SIGNS[siv])}; }
  return { lagnaSign:V_SIGNS[lagIdx], houses, placements };
}
// ── SHARED: classical affliction-severity scorer (used by ALL domains) ───────
// Severity comes from COMPOUNDING, not single placements. A single malefic is
// ordinary life; multiple severe factors CONVERGING is what the tradition treats
// as serious. Returns { score, tier, factors } where tier is 'plain'|'moderate'|
// 'strong'. Only 'strong' earns a prominent "Watch out for" in the report.
// This prevents overfitting: common single placements stay plain; genuine
// concentrations (like a 6th loaded with malefics + a retro-debilitated planet)
// escalate. Each factor is a classically heavier affliction.
function scoreDomainSeverity(d1P, houseNum, hLord, karakaPlanet, d9LordCaution, occupants, domainKey){
  if(!d1P) return { score:0, tier:'plain', factors:[] };
  const MAL=["Saturn","Mars","Rahu","Ketu","Sun"];
  const factors=[]; let score=0;
  // (1) domain house loaded with MULTIPLE malefics (cluster affliction)
  const houseMalefics = (occupants||[]).filter(o=>MAL.includes(o.planet));
  if(houseMalefics.length>=3){ score+=3; factors.push(`the ${houseNum}th house carries a heavy cluster of malefics (${houseMalefics.map(o=>o.planet).join(", ")})`); }
  else if(houseMalefics.length===2){ score+=2; factors.push(`two malefics sit together in the ${houseNum}th house`); }
  else if(houseMalefics.length===1){ score+=1; }
  // (2) domain lord doubly/triply afflicted (retrograde AND debilitated compounds)
  const lp = hLord? d1P[hLord] : null;
  if(lp){
    let lpAff=0; const lpWhy=[];
    if(lp.dignity==="Debilitated"){ lpAff++; lpWhy.push("debilitated"); }
    if(lp.retro){ lpAff++; lpWhy.push("retrograde"); }
    if([6,8,12].includes(lp.house)){ lpAff++; lpWhy.push("in a house of testing"); }
    if(lpAff>=2){ score+=2; factors.push(`the ${houseNum}th-lord ${hLord} is compounded (${lpWhy.join(" and ")})`); }
    else if(lpAff===1){ score+=1; }
  }
  // (3) the domain karaka doubly afflicted
  const kp = karakaPlanet? d1P[karakaPlanet] : null;
  if(kp){
    let kAff=0; const kWhy=[];
    if(kp.dignity==="Debilitated"){ kAff++; kWhy.push("debilitated"); }
    if(kp.retro){ kAff++; kWhy.push("retrograde"); }
    if([6,8,12].includes(kp.house)){ kAff++; }
    if(kAff>=2){ score+=2; factors.push(`the domain significator ${karakaPlanet} is compounded (${kWhy.join(" and ")})`); }
    else if(kAff===1){ score+=1; }
  }
  // (4) the D9 maturation caution (independent chart agreeing) — a real convergence
  if(d9LordCaution){ score+=2; factors.push("the D9 maturation chart independently flags this area"); }
  // (5) nodes both debilitated — a real disruptor, but a GENERAL one; give it
  //     modest weight so it colours a domain without alone making it 'strong'.
  if(d1P.Rahu && d1P.Ketu && d1P.Rahu.dignity==="Debilitated" && d1P.Ketu.dignity==="Debilitated"){ score+=1; factors.push("the Rahu-Ketu axis is debilitated on both ends"); }
  // (6) a malefic sitting ON the Ascendant — this is a CONSTITUTION/SELF/HEALTH
  //     signal, so it only counts for those domains (it does not make someone's
  //     marriage or career "severe"). Scoping prevents whole-chart affliction from
  //     leaking into unrelated domains.
  if(domainKey==="self" || domainKey==="health"){
    const asc1p = occupantsOfHouse(d1P,1).filter(p=>["Saturn","Mars","Rahu","Ketu"].includes(p));
    if(asc1p.length){ score+=1; if(asc1p.length>=2) score+=1; factors.push(`${asc1p.join(", ")} on the Ascendant places extra strain on the constitution`); }
  }
  // Tier thresholds: strong requires genuine convergence of severe factors.
  let tier='plain';
  if(score>=5) tier='strong';
  else if(score>=3) tier='moderate';
  return { score, tier, factors };
}

function d1PlacementsFromDegrees(degrees, lagnaSign, retroMap){
  if(!degrees||lagnaSign==null) return null;
  const lagIdx=V_SIGNS.indexOf(lagnaSign); if(lagIdx<0) return null;
  const out={};
  for(const[p,lon] of Object.entries(degrees)){ if(lon==null)continue; const si=vSi(lon); const house=((si-lagIdx+12)%12)+1; out[p]={sign:V_SIGNS[si],house,degInSign:+vDis(lon).toFixed(1),dignity:vDig(p,V_SIGNS[si]),signRelation:natRelation(p,V_SIGNS[si]),retro:!!(retroMap&&retroMap[p])}; }
  return out;
}
function houseLord(lagnaSign, houseNum){
  const lagIdx=V_SIGNS.indexOf(lagnaSign); if(lagIdx<0) return null;
  return V_LORD[V_SIGNS[(lagIdx+houseNum-1)%12]];
}
function occupantsOfHouse(d1P, houseNum){
  if(!d1P) return [];
  return Object.entries(d1P).filter(([p,v])=>p!=="Lagna" && v.house===houseNum).map(([p])=>p);
}
const DOMAIN_REPORT_CONFIG = {
  self:     { title:"Character Blueprint", focus:"self, character, and life-direction", house:1,  karaka:"Atmakaraka",    varga:null,  vargaLabel:"D1 + D9" },
  career:   { title:"Career Blueprint",    focus:"career path, timing, and direction", house:10, karaka:"Amatyakaraka",  varga:"D10", vargaLabel:"D10 (Dashamsha)" },
  siblings: { title:"Siblings & Courage Blueprint", focus:"siblings, courage, and initiative",  house:3,  karaka:"Bhratrukaraka", varga:"D3",  vargaLabel:"D3 (Drekkana)" },
  mother:   { title:"Mother & Home Blueprint", focus:"mother, home, and inner security",   house:4,  karaka:"Matrukaraka",   varga:"D4",  vargaLabel:"D4 (Chaturthamsha)" },
  children: { title:"Children & Progeny Blueprint", focus:"children, creativity, and progeny",  house:5,  karaka:"Putrakaraka",   varga:"D7",  vargaLabel:"D7 (Saptamsha)" },
  health:   { title:"Health, Vitality & Well-Being Blueprint", focus:"health, vitality, and resilience",   house:6,  karaka:"Gnathikaraka",  varga:null,  vargaLabel:"D1 (6th & 8th) + D9" },
  marriage: { title:"Marriage Blueprint",  focus:"marriage, partnership, and timing",  house:7,  karaka:"Darakaraka",    varga:"D9",  vargaLabel:"D9 (Navamsha)" },
  wealth:   { title:"Wealth, Assets & Financial Flow Blueprint", focus:"wealth, assets, and financial flow", house:2, karaka:"Amatyakaraka", varga:null, vargaLabel:"D2 (Hora) + D4 (Chaturthamsha) + D9" },
  fortune:  { title:"Father, Fortune & Life Purpose Blueprint", focus:"fortune, father, and life purpose", house:9, karaka:"Pitrukaraka", varga:"D12", vargaLabel:"D12 (Dwadashamsha) + D9 (Navamsha)" },
  foreign:  { title:"Foreign Settlement & Global Life Blueprint", focus:"foreign settlement and global life", house:12, karaka:"Videsha karaka", varga:"D4", vargaLabel:"D4 (Chaturthamsha) + D9 + D10 + D12" },
  // OWNER-ONLY, never shipped to a public browser (skipped in the public facts loop and built only
  // under owner authentication). Preventive-care & vigilance — reframed, never mortality.
  exempted: { title:"Exempted", focus:"preventive care & vigilance (owner-only)", house:8, karaka:"Gnathikaraka", varga:null, vargaLabel:"D1 (1st & 8th) + D3 + D9", ownerOnly:true }
};
function ordinalD(n){var s=["th","st","nd","rd"],v=n%100;return n+(s[(v-20)%10]||s[v]||s[0]);}
// Constant-time string compare for the owner-report key (no early-exit on length/char mismatch).
function _ctEqual(a,b){ if(typeof a!=="string"||typeof b!=="string") return false; if(a.length!==b.length) return false; let d=0; for(let i=0;i<a.length;i++) d|=a.charCodeAt(i)^b.charCodeAt(i); return d===0; }
// Graha drishti — does a planet in `fromHouse` cast an aspect on `targetHouse`?
// All planets aspect the 7th; Mars also 4th & 8th, Jupiter 5th & 9th, Saturn 3rd & 10th,
// Rahu/Ketu 5th & 9th (common usage). `diff` is the inclusive house count (1 = same house).
function aspectsHouse(planet, fromHouse, targetHouse){
  if(!fromHouse || !targetHouse) return false;
  const diff = ((targetHouse - fromHouse + 12) % 12) + 1;   // 1..12
  if(diff===7) return true;
  if(planet==="Mars"    && (diff===4 || diff===8))  return true;
  if(planet==="Jupiter" && (diff===5 || diff===9))  return true;
  if(planet==="Saturn"  && (diff===3 || diff===10)) return true;
  if((planet==="Rahu"||planet==="Ketu") && (diff===5 || diff===9)) return true;
  return false;
}
// Dusthana flavour — standard Parashari house significations (6/8/12). Each names
// the difficulty AND its constructive dimension (our wellbeing framing). Applied to
// domain-relevant planets (lord, karaka, domain-house occupants) sitting in a
// dusthana. Descriptive only — does NOT affect severity scoring.
const DUSTHANA_FLAVOUR = {
  6:  { theme:"obstacles, competition, daily struggle, and service", constructive:"this is a placement that builds resilience and problem-solving strength — progress here comes through effort and outlasting resistance, and can be genuinely productive", short:"struggle-but-productive" },
  8:  { theme:"transformation, sudden change, hidden or research-oriented work, and depth", constructive:"this is not weakness but depth — mastery here comes through deep change, reinvention, and working behind the scenes rather than in the public eye", short:"transformation/deep change" },
  12: { theme:"loss, withdrawal, foreign or behind-the-scenes settings, and letting go", constructive:"this turns inward or outward-to-the-distant — strength here is found in solitude, spirituality, foreign or institutional settings, and releasing rather than grasping", short:"withdrawal/letting-go" }
};
function dusthanaReading(planet, placement, roleLabel){
  if(!placement || ![6,8,12].includes(placement.house)) return null;
  const f = DUSTHANA_FLAVOUR[placement.house];
  // role names the PLANET as well as its functional label, so no downstream renderer can
  // ever surface a bare "Nth-lord" without the ruling planet (general hardening of C-1).
  return { planet, role:(roleLabel?planet+" ("+roleLabel+")":planet), house:placement.house,
    reading:`${planet}${roleLabel?" ("+roleLabel+")":""} sits in the ${ordinalD(placement.house)} house — bringing ${f.theme}. ${f.constructive}.`,
    short:f.short };
}
// ── CAREER COMPASS (career domain only) ──────────────────────────────────────
// A NET-NEW, ADDITIVE decision framework. It does NOT change any existing rule
// (severity, flags, timing, shift). It only READS already-computed placements
// and returns the chart's STRUCTURAL LEANING on two INDEPENDENT axes that never
// compensate for each other:
//   • Sector Fit — which kind of field the 10th lord points toward
//   • Role  Fit — the mode of work (build / operate / advise) + visibility
// plus a Core-Nature line (element + modality + planet essence of the 10th lord
// read across D1, D9 and D10) and a "test it against your own field" guideline.
// The ENGINE decides the leanings and consistency; the LLM only phrases them.
// Framed as leaning, never certainty. Nodes never rule signs, so the 10th lord
// is always one of the seven classical planets — no node edge case here.
const SIGN_ELEMENT = { Aries:"Fire",Leo:"Fire",Sagittarius:"Fire", Taurus:"Earth",Virgo:"Earth",Capricorn:"Earth", Gemini:"Air",Libra:"Air",Aquarius:"Air", Cancer:"Water",Scorpio:"Water",Pisces:"Water" };
const SIGN_MODALITY = { Aries:"Movable",Cancer:"Movable",Libra:"Movable",Capricorn:"Movable", Taurus:"Fixed",Leo:"Fixed",Scorpio:"Fixed",Aquarius:"Fixed", Gemini:"Dual",Virgo:"Dual",Sagittarius:"Dual",Pisces:"Dual" };
const ELEMENT_EDGE = {
  Fire:  "the pioneering, front-line, enterprise edge of a field — where action and initiative lead",
  Earth: "the structure, systems, and durable-results edge of a field — where building and execution lead",
  Air:   "the ideas, communication, and network edge of a field — where intellect and connection lead",
  Water: "the people, intuition, care, research, or behind-the-scenes edge of a field — where depth leads over surface"
};
// Concrete example roles per element — so when an element leaning (or an outlier chart's
// element) is named, the reader gets real examples, not just an abstract "edge".
const ELEMENT_EXAMPLES = {
  Fire:  "leadership, running your own venture, pioneering or competitive roles — e.g. entrepreneurship, sales or business leadership, sport and fitness, defence, or energy and engineering",
  Earth: "building, operations and durable results — e.g. finance, real estate, manufacturing, operations, agriculture, or systems and process work",
  Air:   "ideas, communication and networks — e.g. media and writing, teaching, consulting, marketing, or technology and connection-driven work",
  Water: "people, care, intuition and depth — e.g. research, counselling or the caring professions, the arts, hospitality, or behind-the-scenes craft"
};
const PLANET_ESSENCE = {
  Sun:"authority, leadership, and the drive to direct and be seen",
  Moon:"the public, care, and responsiveness to people and mood",
  Mars:"drive, engineering, courage, and decisive action",
  Mercury:"intellect, communication, commerce, and analysis",
  Jupiter:"wisdom, counsel, teaching, and expansion",
  Venus:"aesthetics, relationship, value, and harmony",
  Saturn:"structure, endurance, service, and the long cycle"
};
const PLANET_SECTORS = {
  Sun:["Government & public administration","Leadership & senior authority roles","Medicine & healthcare","Politics, civic & institutional bodies"],
  Moon:["Public-facing & consumer services","Hospitality, food, travel & liquids","Care, nursing & wellbeing","Retail & mass-market goods"],
  Mars:["Engineering & technical trades","Defence, police & security","Surgery, sports & physical disciplines","Real estate, land & construction"],
  Mercury:["Commerce, trade & business","Communication, writing & media","Analytics, accounting & data","IT, software & systems logic"],
  Jupiter:["Teaching, training & education","Law, advisory & consulting","Finance, banking & wealth","Counselling, publishing & philosophy"],
  Venus:["Arts, design & aesthetics","Entertainment, media & creative work","Luxury, beauty, fashion & lifestyle","Hospitality & relationship-based roles"],
  Saturn:["Structure, systems & operations","Infrastructure, manufacturing & mining","Long-cycle & institutional service","Labour, agriculture & work with the underserved"]
};
const MODALITY_ROLE = {
  Movable:{ role:"Builder / initiator", desc:"wired to start, launch, and change direction — to originate rather than maintain" },
  Fixed:  { role:"Operator / steady executor", desc:"wired to hold, deepen, and sustain — to build durability into what already exists rather than constantly pivot" },
  Dual:   { role:"Advisor / connector", desc:"wired to translate, advise, and move between worlds — to guide and adapt rather than own one fixed track" }
};
function ccHouseClass(h){
  if(h===1||h===10) return "visible";
  if(h===7||h===11) return "relational";
  if(h===6||h===8||h===12) return "behind";
  return "supportive";
}
const CC_HOUSECLASS_NOTE = {
  visible:"front-stage and visible — leadership- or authority-facing work",
  relational:"partnership-, client-, or network-facing work",
  behind:"behind-the-scenes, specialist, or independent work — depth over visibility",
  supportive:"steady, foundational, supporting-role work"
};
// Dominant value across [D1,D9,D10]. Ties resolve to D1 (index 0, the foundation)
// but the tie is reported so the phrasing stays honest.
function ccDominant(arr){
  const vals=arr.filter(Boolean); if(!vals.length) return null;
  const counts={}; for(const v of vals) counts[v]=(counts[v]||0)+1;
  let best=vals[0], bestN=counts[vals[0]];
  for(const v of vals){ if(counts[v]>bestN){ best=v; bestN=counts[v]; } }
  const tie = Object.values(counts).filter(n=>n===bestN).length>1;
  return { value:best, count:bestN, total:vals.length, tie };
}
// 3/3 agree = clear; 2/3 = leaning (one outlier); all differ = cross-current.
function ccConsistency(dom){
  if(!dom) return { label:"unclear", note:"the signal could not be read across the charts" };
  if(dom.count===dom.total && dom.total>=2) return { label:"clear", note:"D1, D9 and D10 all agree — a strong, repeated signal" };
  if(dom.count===2) return { label:"leaning", note:"two of the three charts (D1/D9/D10) agree, with one pulling a different way — a real leaning, not a certainty" };
  return { label:"cross-current", note:"D1, D9 and D10 each point a different way — genuinely mixed; this is where your own testing matters most" };
}
function buildCareerCompass(hLord, lordPlacement, vargaChart, d9Houses, d9LagnaSign){
  if(!hLord || !lordPlacement || !PLANET_SECTORS[hLord]) return null;
  // 10th-lord position in each of the three charts
  const d1 = { sign:lordPlacement.sign, house:lordPlacement.house, dignity:lordPlacement.dignity };
  // D9: locate hLord among d9 houses; sign = (d9 lagna + house-1)
  let d9=null;
  if(d9Houses && d9LagnaSign){
    let d9h=null; for(let h=1;h<=12;h++){ if((d9Houses[h]||[]).includes(hLord)){ d9h=h; break; } }
    if(d9h){ const si=(V_SIGNS.indexOf(d9LagnaSign)+d9h-1)%12; d9={ sign:V_SIGNS[si], house:d9h, dignity:vDig(hLord,V_SIGNS[si]) }; }
  }
  // D10: from the already-built varga chart
  let d10=null;
  if(vargaChart && vargaChart.placements && vargaChart.placements[hLord]){
    const pp=vargaChart.placements[hLord]; d10={ sign:pp.sign, house:pp.house, dignity:pp.dignity };
  }
  const pack = (p)=> p ? { ...p, element:SIGN_ELEMENT[p.sign], modality:SIGN_MODALITY[p.sign], houseClass:ccHouseClass(p.house) } : null;
  const P = { d1:pack(d1), d9:pack(d9), d10:pack(d10) };
  const three = [P.d1,P.d9,P.d10];
  const elDom  = ccDominant(three.map(x=>x&&x.element));
  const modDom = ccDominant(three.map(x=>x&&x.modality));
  const hcDom  = ccDominant(three.map(x=>x&&x.houseClass));

  // ── Core Nature ──
  const coreNature = {
    element: elDom ? elDom.value : null,
    modality: modDom ? modDom.value : null,
    essence: PLANET_ESSENCE[hLord],
    verdict: (elDom && modDom)
      ? `Your career instrument is ${hLord} — ${PLANET_ESSENCE[hLord]} — expressed most through ${elDom.value.toLowerCase()} (${ELEMENT_EDGE[elDom.value]}) in a ${modDom.value.toLowerCase()} rhythm (${MODALITY_ROLE[modDom.value].desc}).`
      : `Your career instrument is ${hLord} — ${PLANET_ESSENCE[hLord]}.`
  };

  // ── Sector Fit (independent axis 1) — planet karakatva, edged by dominant element ──
  const sectorCons = ccConsistency(elDom);
  const sectorSignals = [
    `Your 10th lord is ${hLord}, whose natural fields are: ${PLANET_SECTORS[hLord].join("; ")}.`,
    elDom ? `Across D1, D9 and D10 ${hLord} (your 10th lord) sits most in ${elDom.value.toLowerCase()} signs (${elDom.count} of ${elDom.total}) — tilting these fields toward ${ELEMENT_EDGE[elDom.value]}.` : null,
    (P.d1&&P.d1.dignity)? `In D1 it is ${P.d1.dignity.toLowerCase()==="neutral"?"neutrally placed":P.d1.dignity.toLowerCase()} — ${(P.d1.dignity==="Exalted"||P.d1.dignity==="Own sign")?"the field expresses cleanly and with confidence":P.d1.dignity==="Debilitated"?"the field is real but harder-won; it rewards persistence over ease":"the field is workable and steady"}.` : null
  ].filter(Boolean);
  // Outlier element: when the charts only LEAN (2/3) on element, name the differing chart's
  // element AND give concrete example roles for it — so "D10 leans fire" never lands without
  // an example of what fire-sign fields actually look like.
  let sectorOutlier = null;
  if(elDom && elDom.count===2){
    const labelOf = (k)=> k==="d1"?"your birth chart (D1)":k==="d9"?"your D9 (navamsha)":"your D10 (career chart)";
    for(const k of ["d1","d9","d10"]){ const pk=P[k]; if(pk && pk.element && pk.element!==elDom.value){
      sectorOutlier = { chart:labelOf(k), element:pk.element,
        note:`${labelOf(k)} leans ${pk.element.toLowerCase()} instead — pointing toward ${ELEMENT_EXAMPLES[pk.element]}. A real secondary flavour to weigh against your own experience, not a contradiction.` };
      break; } }
  }
  const sectorFit = { leaning: PLANET_SECTORS[hLord].slice(), edge: elDom?elDom.value:null,
    edgeExamples: elDom?ELEMENT_EXAMPLES[elDom.value]:null, outlier: sectorOutlier,
    consistency: sectorCons.label, consistencyNote: sectorCons.note, signals: sectorSignals };

  // ── Role Fit (independent axis 2) — modality gives build/operate/advise; house-class gives visibility ──
  const roleCons = ccConsistency(modDom);
  const roleBase = modDom ? MODALITY_ROLE[modDom.value] : null;
  const roleSignals = [
    modDom ? `${hLord} (your 10th lord) sits in ${modDom.value.toLowerCase()} signs in ${modDom.count} of ${modDom.total} charts — ${roleBase?roleBase.desc:""}.` : null,
    hcDom ? `Its house placement across the charts is most often ${hcDom.value==="visible"?"angular/visible":hcDom.value==="behind"?"in the 6/8/12 (depth) houses":hcDom.value==="relational"?"partnership/network houses":"supportive houses"} — pointing to ${CC_HOUSECLASS_NOTE[hcDom.value]}.` : null,
    `These two axes are read SEPARATELY: your field (Sector) and your mode of working (Role) can each lean a different way, and the chart does not blend them.`
  ].filter(Boolean);
  // IC vs People-Management lean, grounded in where the 10th lord most often sits:
  // visible (1/10) → leadership; relational (7/11) → people-facing leadership;
  // behind (6/8/12) → specialist/IC; supportive → steady IC.
  const ICM = {
    visible:    { lean:"Managerial / leadership", note:"your chart leans toward managing and leading other people — directing teams and carrying visible authority over people and outcomes, rather than being the one who does the hands-on work" },
    relational: { lean:"Managerial / people-facing leadership (teams, clients, partnerships)", note:"your chart leans toward leading through relationships — managing people, clients, and networks rather than working solo" },
    behind:     { lean:"Subject-matter expert / specialist", note:"your chart leans toward being the deep specialist who does the expert work yourself — mastery of the craft matters more to you than managing other people" },
    supportive: { lean:"Subject-matter expert (steady, hands-on)", note:"your chart leans toward dependable, hands-on specialist work rather than front-line people management" }
  };
  const roleFit = {
    leaning: roleBase ? roleBase.role : null,
    visibility: hcDom ? CC_HOUSECLASS_NOTE[hcDom.value] : null,
    icVsManagement: hcDom ? ICM[hcDom.value] : null,
    consistency: roleCons.label, consistencyNote: roleCons.note, signals: roleSignals
  };

  // ── How to test it yourself (the reader runs the pass/fail against their own life) ──
  const howToTest = [
    "This page shows the chart's leaning — a starting point to check against your real working life, not a verdict.",
    "FIELD (what kind of work): look at the fields listed above, then think about the work that has actually energised you and produced your best results. Is it one of these fields, close to one, or clearly somewhere else? Trust your real track record over what merely sounds appealing.",
    "MODE — Expert, Manager, or Advisor? (how you work best) — this is the big career-direction question, so be clear with yourself: do your best results come when you are (1) the deep expert who does the work yourself — a SUBJECT-MATTER EXPERT / specialist; (2) the one leading and managing other people — a MANAGERIAL / LEADERSHIP role; or (3) guiding and advising others from the side — a mentor / advisor? The chart's lean is stated above; check it honestly against where you have actually delivered and felt most effective.",
    "Read FIELD and MODE separately — a strong field with a different working mode (or the reverse) is common and useful; don't blend them into one answer.",
    "Where the chart's lean and your own experience agree, trust it and lean in. Where they differ, that gap is the signal — either a strength you haven't stepped into yet, or a mismatch worth a closer look before your next move.",
    "Then use the Timing section of this report to decide WHEN to act."
  ];

  return { tenthLord:hLord, positions:P, coreNature, sectorFit, roleFit, howToTest,
    framing:"structural leaning, tested by the reader against their own field and experience — not a prediction" };
}

// ── Career disruption windows (career domain) ───────────────────────────────────
// Classical, chart-general (NOT fitted to any one chart): a career is disruption-PRONE
// when its ruler sits in a dusthana (6/8/12), is weak, or a malefic/node sits in the 10th.
// For such a chart, the periods most likely to bring real disruption are graded:
//   SIGNIFICANT = a node sub-period (Rahu/Ketu) — sudden, destabilising, obstacle-ridden
//                 (this is why e.g. a Ketu antardasha can damage a career while a Saturn
//                 one merely restructures it and is recoverable).
//   MODERATE    = the 6th/8th/12th-lord or the (dusthana-placed) 10th-lord sub-period —
//                 change, pressure, restructuring; usually navigable.
// We surface the most relevant PAST ones (recognition / pattern) and the UPCOMING ones
// within the 20-yr horizon (course-correction). A STABLE career chart returns prone:false
// and the report raises no disruption alarm — so this never over-flags steady careers.
function buildCareerDisruptions(dashas, birthDate, d1LagnaSign, hLord, lordPlacement, d1P, amatyakaraka, compound, houseStates){
  try{
    if(!Array.isArray(dashas) || !dashas.length) return null;
    // Compound-state MITIGATORS for the probability layer: a disruptor that is itself a
    // cancelled debilitation, or a structurally protected 10th, LOWERS the likelihood that a
    // window actually disrupts (vs. merely tests).
    const nbFullSet = new Set((compound&&compound.neechaBhanga||[]).filter(nb=>nb.level==="full").map(nb=>nb.planet));
    const h10 = houseStates && houseStates[10];
    const tenthProtected = !!(h10 && (h10.grade==="strong" || h10.grade==="supported" || h10.angles.some(a=>a.why&&a.why.indexOf("aspects its own house")>=0)));
    const byY = birthDate ? new Date(birthDate).getFullYear() : null;
    const nowY = new Date().getFullYear(); const capY = nowY + 20;
    const tenthHouse = lordPlacement && lordPlacement.house;
    const tenthInLoss = lordPlacement && [8,12].includes(lordPlacement.house);   // loss/upheaval houses
    const tenthInSixth = lordPlacement && lordPlacement.house===6;                // struggle/disputes
    const tenthWeak = lordPlacement && (lordPlacement.dignity==="Debilitated" || lordPlacement.dignity==="Combust");
    const tenthOcc = occupantsOfHouse(d1P,10);
    // Only the NODES (Rahu/Ketu — chhaya grahas) are a credible "disruption in the career
    // house" signature. Sun, Saturn and Mars in the 10th get DIG BALA (directional
    // strength) — classically a disciplined, authoritative, driven career, NOT disruption —
    // so they must NOT raise a disruption alarm, or steady careers get wrongly flagged.
    const nodeOn10 = tenthOcc.some(p=>["Rahu","Ketu"].includes(p));
    const prone = !!(tenthInLoss || tenthInSixth || tenthWeak || nodeOn10);

    // SECONDARY / EARLY-SIGNAL windows (bhavat bhavam) — the 7th house is the 10th-FROM-10th:
    // livelihood, the marketplace and public dealing. A node there gives an EARLIER, softer
    // career signal (restlessness or a quiet detachment about one's work-standing) than the
    // primary break of the 10th itself. This is the GENERAL rule that REPLACES the retired,
    // over-fit findPrecursor — derived for every chart from the derivative house, not hand-
    // coded to one timeline, and no longer dependent on a primary window already existing.
    const earlySignals=(()=>{
      try{
        const derivOcc = occupantsOfHouse(d1P,7).filter(p=>["Rahu","Ketu"].includes(p));
        if(!derivOcc.length) return [];
        const SIGNAL={ Ketu:"a quiet detachment or disillusionment about your work-standing — a sense that a chapter is closing", Rahu:"a restlessness and a pull toward an unconventional or risky move in your work-life" };
        const list=[];
        for(const md of dashas){ if(!Array.isArray(md.antarDasas)) continue;
          for(const ad of md.antarDasas){ if(!derivOcc.includes(ad.lord)) continue;
            const sy=ad.startDate?new Date(ad.startDate).getFullYear():null, ey=ad.endDate?new Date(ad.endDate).getFullYear():null;
            if(sy==null) continue; if(byY!=null && (sy-byY)<18) continue; if(sy>capY) continue;
            const years=(ey&&ey!==sy)?(sy+"–"+ey):String(sy);
            const when=(ey&&ey<nowY)?"past":(sy>nowY?"upcoming":"current");
            list.push({ years, sy, planet:ad.lord, md:md.lord, when,
              note:("the "+ad.lord+" sub-period touches your 7th house — the 10th-from-the-10th, your house of livelihood and the marketplace — bringing "+(SIGNAL[ad.lord]||"a secondary stir in your work-life")+". It is an EARLIER, softer signal than a primary break — the chart's cue to read the ground and prepare.") });
          }
        }
        list.sort((a,b)=>a.sy-b.sy);
        return [...list.filter(w=>w.when==="past").slice(-1), ...list.filter(w=>w.when!=="past").slice(0,2)];
      }catch(_){ return []; }
    })();

    if(!prone) return { prone:false, earlySignals };
    const reason = (tenthInLoss) ? ("your career ruler "+hLord+" (10th lord) sits in the "+ordinalD(lordPlacement.house)+" house — a house of upheaval and loss, so its own periods can dismantle and reshape your working life rather than simply test it")
      : tenthInSixth ? ("your career ruler "+hLord+" (10th lord) sits in the 6th — the house of struggle and dispute — so its periods bring friction and contest more than clean progress")
      : nodeOn10 ? "a shadow planet (Rahu or Ketu) sits in your house of career, so your path can move through sudden, unconventional changes and resets"
      : ("your career ruler "+hLord+" (10th lord) is under pressure, so your path asks for extra resilience through its rougher patches");

    // CAREER-AXIS DISRUPTORS (connection-based — a planet counts only when it is genuinely
    // tied to career, so a node in an unrelated house is NOT a false alarm):
    //   - the 10th lord itself, graded by WHERE it sits (8/12 loss = significant & can be
    //     lasting; 6th or weak = moderate);
    //   - a NODE (Rahu/Ketu) sitting IN the 10th (significant) — NOT a dig-bala malefic;
    //   - a NODE CONJUNCT the 10th lord or the Amatyakaraka career karaka (moderate).
    const disruptors = {};
    if(hLord){ disruptors[hLord] = tenthInLoss ? "significant" : (tenthInSixth || tenthWeak) ? "moderate" : null; if(!disruptors[hLord]) delete disruptors[hLord]; }
    for(const p of tenthOcc){ if(["Rahu","Ketu"].includes(p)) disruptors[p]=disruptors[p]||"significant"; }
    const amaHouse = amatyakaraka && d1P[amatyakaraka] && d1P[amatyakaraka].house;
    for(const m of ["Rahu","Ketu"]){ const h=d1P[m]&&d1P[m].house; if(h && m!==hLord && ((tenthHouse&&h===tenthHouse)||(amaHouse&&h===amaHouse))) disruptors[m]=disruptors[m]||"moderate"; }

    // RECOVERY CAPACITY — can a career setback be rebuilt to its old earning level? Read from
    // the EARNING axis: the 2nd (income) and 11th (gains) lords. When those are themselves
    // weak or in loss-houses, recovery is slow and often only through reinvention, not return
    // (this is why a disruption can permanently dent earning).
    const l2=houseLord(d1LagnaSign,2), l11=houseLord(d1LagnaSign,11);
    const weakE=(p)=> p && d1P[p] && (d1P[p].dignity==="Debilitated"||d1P[p].dignity==="Combust"||[6,8,12].includes(d1P[p].house));
    const earnLords=[...new Set([l2,l11].filter(Boolean))];
    const weakEarn=earnLords.filter(weakE).length;
    const recoveryCapacity = (!earnLords.length) ? "unknown" : (weakEarn===earnLords.length) ? "low" : (weakEarn>0) ? "moderate" : "resilient";
    const recoveryNote = recoveryCapacity==="low"
      ? "your income and gains significators are themselves under pressure, so a serious career setback tends to recover slowly and through reinvention rather than a return to the old level — which makes protecting yourself BEFORE a significant window matter more for you than for most (a deeper financial buffer, diversified income, and no fragile single-point dependence)"
      : recoveryCapacity==="moderate" ? "your earning axis is mixed — recovery from a setback is workable but asks for deliberate effort and a reasonable buffer"
      : recoveryCapacity==="resilient" ? "your earning axis is sound — setbacks, when they come, tend to be recoverable with steady effort" : "";

    // STRESS-VALENCE of a running period for the career axis — does this planet's period
    // DEEPEN a career disruption or CUSHION it? Classical modulator: a malefic / struggle /
    // loss influence amplifies; a strong or benefic career activation softens. This REPLACES
    // the earlier "does the main period ACTIVATE the 10th" test, which (a) wrongly treated a
    // benefic career-activating period as an amplifier, and (b) DROPPED a genuine disruptor
    // sub-period — e.g. the 10th-lord-in-8th antardasha — whenever the main period was not
    // career-linked. A disruptor sub-period is now ALWAYS surfaced, and graded by valence.
    const l6g=houseLord(d1LagnaSign,6), l8g=houseLord(d1LagnaSign,8), l12g=houseLord(d1LagnaSign,12);
    const beneficP=new Set(["Jupiter","Venus","Mercury","Moon"]);
    const careerStress=(p)=>{
      if(!p) return "neutral";
      const pp=d1P[p];
      if(disruptors[p]) return "amplify";                                     // the planet is itself a career disruptor
      if([l6g,l8g,l12g].includes(p)) return "amplify";                        // a 6/8/12 (struggle/loss) lord
      if(pp && pp.dignity==="Debilitated") return "amplify";
      if(pp && pp.house && p!==hLord && ["Saturn","Mars","Rahu","Ketu"].includes(p) && aspectsHouse(p,pp.house,10)) return "amplify"; // a malefic (not the 10th lord itself) afflicting the 10th
      if(p===hLord && pp && ![6,8,12].includes(pp.house) && (pp.dignity==="Exalted"||pp.dignity==="Own sign")) return "cushion"; // a strong 10th lord
      if(beneficP.has(p) && pp && pp.house===10) return "cushion";            // a benefic in the 10th
      return "neutral";
    };
    const stressWhy={
      amplify:"the main period is itself career-stressing (a struggle/loss lord, a malefic on the career axis, or a disruptor), so the sub-period's disruption runs deeper and can last",
      cushion:"the main period is career-supportive (a strong or benefic career activation), so the disruption softens into a navigable reset",
      neutral:"the main period is neutral to career, so the sub-period is felt as a real but self-contained disruption",
    };
    const sevOf=(lord)=>disruptors[lord]||null;
    const out=[];
    for(const md of dashas){ if(!Array.isArray(md.antarDasas)) continue;
      const mdV=careerStress(md.lord);
      for(const ad of md.antarDasas){ const base=sevOf(ad.lord); if(!base) continue;
        // The 10th LORD in a loss house (8/12), running its OWN antardasha, is the primary
        // delivery of career results coloured by loss — inherently PRONOUNCED, regardless of
        // the main period (the ruler delivering its own placement). A TENANT disruptor (a node
        // in the 10th) needs the main period to ALSO stress career (double-activation) to read
        // as pronounced; otherwise it is a real but moderate reset. Nothing is dropped for an
        // "unrelated" main period — that was the bug that hid the real case.
        const ownLordInLoss = (ad.lord===hLord && tenthInLoss);
        const ownMahadasha = (md.lord===ad.lord);   // the lord's OWN Mahadasha = full delivery
        let severity;
        if(ownLordInLoss)              severity = (mdV==="amplify" || ownMahadasha) ? "significant" : (mdV==="cushion") ? "mild" : "moderate";
        else if(base==="significant")  severity = (mdV==="amplify") ? "significant" : "moderate";
        else                           severity = (mdV==="amplify") ? "moderate"    : "mild";
        if(severity==="mild") continue;
        const sy=ad.startDate?new Date(ad.startDate).getFullYear():null, ey=ad.endDate?new Date(ad.endDate).getFullYear():null;
        if(sy==null) continue;
        if(byY!=null && (sy-byY)<18) continue;         // adult only
        if(sy>capY) continue;                           // within the 20-year horizon
        const years=(ey&&ey!==sy)?(sy+"–"+ey):String(sy);
        const when = (ey&&ey<nowY)?"past":(sy>nowY?"upcoming":"current");
        // PROBABILITY / likelihood — convergence of independent angles, with compound-state
        // mitigation. Plain graded band (elevated / moderate / lower), never a false percentage.
        let lk = (severity==="significant") ? 2 : 1; const lkFactors=[], lkMit=[];
        if(mdV==="amplify"){ lk+=1; lkFactors.push("the main period also stresses career (double-activation)"); }
        else if(mdV==="cushion"){ lk-=1; lkMit.push("the main period is career-supportive"); }
        if(ownLordInLoss){ lk+=1; lkFactors.push("the career ruler "+hLord+" is delivering its own loss-house placement"); }
        if(ownMahadasha){ lk+=0.5; lkFactors.push("it falls in the planet's own main period (full delivery)"); }
        if(recoveryCapacity==="low"){ lk+=0.5; lkFactors.push("the earning axis recovers slowly, so a setback bites harder"); }
        if(nbFullSet.has(ad.lord)){ lk-=1.5; lkMit.push("this planet's debilitation is cancelled (resilient), which softens its disruptive edge"); }
        if(tenthProtected){ lk-=1; lkMit.push("the career house is structurally protected (its own ruler holds it)"); }
        const likelihood = lk>=3 ? "elevated" : lk>=1.5 ? "moderate" : "lower";
        const likelihoodWhy = (lkFactors.length?("raised by: "+lkFactors.join("; ")):"")+((lkFactors.length&&lkMit.length)?" — ":"")+(lkMit.length?("eased by: "+lkMit.join("; ")):"");
        // CONSTRUCTIVE face (balance): when the period-lord is the career significator
        // (Amatyakaraka) well placed in the 1st/10th/11th, its own period — alongside its
        // testing edge — is a prime window to deliberately BUILD or LAUNCH one's own work.
        const amaWell = amatyakaraka && d1P[amatyakaraka] && [1,10,11].includes(d1P[amatyakaraka].house);
        const constructive = (amaWell && (ad.lord===amatyakaraka || md.lord===amatyakaraka))
          ? ("this is "+amatyakaraka+"'s own period, and "+amatyakaraka+" is your career significator (Amatyakaraka) well placed in the "+ordinalD(d1P[amatyakaraka].house)+" — so alongside its testing edge, this is one of the strongest windows to deliberately build or launch something of your own, provided you accept a heavy workload and build slowly")
          : null;
        out.push({ years, sy, ey, planet:ad.lord, md:md.lord, severity, mdStress:mdV, likelihood, likelihoodWhy, when, constructive, gradeWhy:stressWhy[mdV]||"" });
      }
    }
    out.sort((a,b)=>a.sy-b.sy);
    const past = out.filter(w=>w.when==="past").slice(-2);   // most recent two, each graded
    const up = out.filter(w=>w.when==="upcoming"||w.when==="current");
    const upcoming = [...up.filter(w=>w.severity==="significant"), ...up.filter(w=>w.severity==="moderate")]
      .sort((a,b)=>a.sy-b.sy).slice(0,3);

    // (Early-signal / precursor: the over-fit findPrecursor — built to reproduce one real
    // native's 2018-before-2019 signal, and fragile because it only ran once a significant
    // window already existed — has been retired. Its genuine Vedic basis (a node/malefic
    // period in a DERIVATIVE career house such as the 7th = 10th-from-10th) returns as a
    // general bhavat-bhavam layer, derived for every chart, not hand-coded to one timeline.)
    // The disruptor planet(s) and how they attach to the career axis — so the report can
    // transparently show WHY these specific windows, and WHICH sub-periods they are.
    const disruptorList = Object.keys(disruptors).map(p=>({
      planet:p, severity:disruptors[p], house:(d1P[p]&&d1P[p].house)||null,
      role: (p===hLord) ? ("your 10th lord "+p+" (career ruler)")
          : (tenthOcc.includes(p)) ? "sitting in your 10th house of career"
          : "tied to your career axis"
    }));
    const hasSignificant = past.concat(upcoming).some(w=>w.severity==="significant");
    return { prone:true, reason, recoveryCapacity, recoveryNote, past, upcoming, disruptors:disruptorList, hasSignificant, earlySignals };
  }catch(_){ return null; }
}

// ── Business lean (career domain) ───────────────────────────────────────────────
// ══ LAYER 1: COMPOUND-STATE PASS ═══════════════════════════════════════════════════
// Chart-wide derived states computed once, BEFORE any domain scoring, so later verdicts
// read SYNTHESISED states rather than raw sign/house facts. General Vedic laws only — no
// chart-specific tuning. Each state carries provenance (the rule + the placements that
// triggered it) for a why-line, and nothing here fires on every chart. Pure function of the
// D1 placements (+ D9 signs for the navamsha cancellation test). Not yet consumed by any
// domain — wiring happens in Layers 2–3; defined and population-validated first.
const CS_KENDRA = [1,4,7,10];
// Nakshatra (27 lunar mansions) and their Vimshottari lords, repeating every 9.
const NAK_LORDS = ["Ketu","Venus","Sun","Moon","Mars","Rahu","Jupiter","Saturn","Mercury"];
const NAK_NAMES = ["Ashwini","Bharani","Krittika","Rohini","Mrigashira","Ardra","Punarvasu","Pushya","Ashlesha","Magha","Purva Phalguni","Uttara Phalguni","Hasta","Chitra","Swati","Vishakha","Anuradha","Jyeshtha","Mula","Purva Ashadha","Uttara Ashadha","Shravana","Dhanishta","Shatabhisha","Purva Bhadrapada","Uttara Bhadrapada","Revati"];
// Career-sector leanings per nakshatra (classical significations; used to sharpen Sector-Fit).
const NAK_SECTOR = {
  "Ashwini":"healthcare, medicine, transport, emergency/quick-turnaround work",
  "Bharani":"logistics, ethics/law, discipline-heavy fields, life-and-death services",
  "Krittika":"engineering, metals/fire work, sharp critique/editing, defence, culinary",
  "Rohini":"agriculture and food, luxury and the arts, real estate, finance and banking",
  "Mrigashira":"research and search, communication, travel, sales and exploration",
  "Ardra":"analytics and data, pharma/chemistry, research, fields that thrive on change",
  "Punarvasu":"teaching, hospitality, logistics, anything about renewal and second chances",
  "Pushya":"counseling and care, public service, food and nourishment, steady institutions",
  "Ashlesha":"strategy and psychology, chemicals/pharma, intelligence and advisory work",
  "Magha":"leadership and administration, heritage/tradition, authority and institutions",
  "Purva Phalguni":"arts and entertainment, luxury, hospitality, creative self-expression",
  "Uttara Phalguni":"contracts and administration, philanthropy, structured helping professions",
  "Hasta":"skilled hands and craft, trade, medicine, media and detailed work",
  "Chitra":"design and architecture, engineering, aesthetics and visual work",
  "Swati":"independent trade and business, diplomacy, aviation, flexible self-employment",
  "Vishakha":"goal-driven enterprise, research, law, determined leadership",
  "Anuradha":"organising networks and teams, foreign dealing, disciplined collaboration",
  "Jyeshtha":"management and protection, administration, intelligence and oversight",
  "Mula":"research and investigation, roots/pharma/herbs, philosophy, getting to the bottom of things",
  "Purva Ashadha":"influence and debate, water/shipping, persuasion and public opinion",
  "Uttara Ashadha":"leadership, government, building enduring institutions",
  "Shravana":"listening, counseling and teaching, media and communication, structured advisory service",
  "Dhanishta":"music and rhythm, real estate, wealth management, group and team work",
  "Shatabhisha":"healing and technology, research, pharma, work with hidden or secret systems",
  "Purva Bhadrapada":"transformation, finance and the occult, statistics and deep analysis",
  "Uttara Bhadrapada":"depth and charity, foreign connections, research and counseling",
  "Revati":"nurturing and travel, logistics, spiritual and artistic work"
};
function nakOf(longitude){
  const span=360/27; let idx=Math.floor((((longitude%360)+360)%360)/span);
  if(idx<0) idx=0; if(idx>26) idx=26;
  return { index:idx, name:NAK_NAMES[idx], lord:NAK_LORDS[idx%9] };
}
function d9SignMap(d9Houses, d9LagnaSign){
  const out={}; if(!d9Houses||!d9LagnaSign) return out;
  const li=V_SIGNS.indexOf(d9LagnaSign); if(li<0) return out;
  for(const[h,arr] of Object.entries(d9Houses)){ const hn=+h; if(!hn) continue; const sign=V_SIGNS[(li+hn-1)%12];
    (arr||[]).forEach(p=>{ if(p) out[p]=sign; }); }
  return out;
}
function buildCompoundStates(d1P, d1LagnaSign, d9Houses, d9LagnaSign){
  try{
    if(!d1P || !d1LagnaSign) return null;
    const SEVEN=["Sun","Moon","Mars","Mercury","Jupiter","Venus","Saturn"];
    const ALL=SEVEN.concat(["Rahu","Ketu"]);
    const hof=(p)=> d1P[p] && d1P[p].house;
    const sof=(p)=> d1P[p] && d1P[p].sign;
    const moonH=hof("Moon");
    const kendraFrom=(refH,h)=>{ if(!refH||!h) return false; const diff=((h-refH+12)%12)+1; return diff===1||diff===4||diff===7||diff===10; };
    const d9sign=d9SignMap(d9Houses, d9LagnaSign);

    // ── 1a(i). Neecha Bhanga — debilitation cancellation (classical, multi-condition) ──
    // Only the seven planets (nodal debilitation is contested — left out on purpose).
    const neechaBhanga=[];
    for(const p of SEVEN){
      const s=sof(p); if(!s || DEBILITATION[p]!==s) continue;
      const conds=[];
      const disp=V_LORD[s]; const dispH=hof(disp);
      // Classical NBR via the dispositor (sign-lord of the debilitation sign), counted ONCE whether it
      // qualifies by PLACEMENT (in a kendra from the Lagna or the Moon) or by ASPECT (it aspects the
      // debilitated planet). The aspect route is the 4th classical condition; folding it into the same
      // condition rather than a separate one adds only genuinely-new cases (dispositor aspects but is
      // not in a kendra) and preserves the deliberately-tuned "two conditions = full" calibration.
      const dispInKendra = !!dispH && (CS_KENDRA.includes(dispH) || kendraFrom(moonH,dispH));
      const dispAspects  = !!dispH && aspectsHouse(disp, dispH, hof(p));
      if(dispInKendra || dispAspects)
        conds.push("its dispositor "+disp+(dispInKendra ? " sits in an angle (kendra) from the Ascendant or the Moon" : " aspects it"));
      const exaltLord=Object.keys(EXALTATION).find(pl=>EXALTATION[pl]===s);
      const exH=exaltLord && hof(exaltLord);
      if(exH && (CS_KENDRA.includes(exH) || kendraFrom(moonH,exH)))
        conds.push("the planet exalted in that sign ("+exaltLord+") sits in an angle");
      if(exH && exH===hof(p))   // exalted-planet CONJUNCT the debilitated planet (classical cancellation)
        conds.push("the planet exalted in that sign ("+exaltLord+") is conjunct it");
      const d9s=d9sign[p];
      if(d9s && (EXALTATION[p]===d9s || (OWN_SIGNS[p]||[]).includes(d9s)))
        conds.push("in the navamsha it occupies its "+(EXALTATION[p]===d9s?"exaltation":"own")+" sign");
      // GRADED, not binary: a single condition only SOFTENS the debility; two or more is a
      // genuine cancellation (the resilient-rise reading). Keeps debilitation meaningful —
      // population-validation showed a binary flag cancelled ~83% of debilitations, too much.
      const level = conds.length>=2 ? "full" : conds.length===1 ? "partial" : "none";
      neechaBhanga.push(
        level==="full"
        ? { planet:p, sign:s, house:hof(p), cancelled:true, level, conditions:conds,
            reading:p+" is debilitated in the birth chart but the debilitation is strongly cancelled — read as resilient strength that rises after an early setback, not as weakness.",
            why:p+" debilitated in "+s+" (house "+hof(p)+"); Neecha Bhanga (full) via: "+conds.join("; ")+"." }
        : level==="partial"
        ? { planet:p, sign:s, house:hof(p), cancelled:false, level, conditions:conds,
            reading:p+" is debilitated, with one classical offsetting factor — the weakness is eased, not fully reversed; expect struggle that gives way to competence over time.",
            why:p+" debilitated in "+s+" (house "+hof(p)+"); partial Neecha Bhanga via: "+conds.join("; ")+"." }
        : { planet:p, sign:s, house:hof(p), cancelled:false, level, conditions:[],
            reading:p+" is debilitated and the classical cancellation conditions are not met — a genuinely demanding placement.",
            why:p+" debilitated in "+s+" (house "+hof(p)+"); no Neecha Bhanga condition met." });
    }

    // ── 1a(ii). Retrograde (Chesta Bala) strength ──
    // Nodes are always retrograde (excluded); Sun/Moon never retrograde.
    const retroStrength=[];
    for(const p of ["Mars","Mercury","Jupiter","Venus","Saturn"]){
      if(!d1P[p] || !d1P[p].retro) continue;
      const ph=hof(p);
      const ownHouses=[]; for(let h=1;h<=12;h++){ if(houseLord(d1LagnaSign,h)===p) ownHouses.push(h); }
      const reinforced=ownHouses.filter(h=> h===ph || aspectsHouse(p,ph,h));
      retroStrength.push({ planet:p, house:ph, reinforcedHouses:reinforced,
        reading: reinforced.length
          ? p+" is retrograde, which adds motional strength; it reinforces and protects the house(s) it rules ("+reinforced.map(ordinalD).join(", ")+") rather than leaving them weak."
          : p+" is retrograde, which adds motional (Chesta) strength to it.",
        periodNote: p+", being retrograde, tends to internalise its themes and move non-linearly — in its own major period (Mahadasha) recognition and results come in a delayed or unconventional way, and old chapters often resurface to be reworked rather than progress running in a straight line"+( ph===1 ? ", and placed on the Ascendant it turns that pressure inward onto the self" : "" )+".",
        why:p+" retrograde (Chesta Bala)"+(reinforced.length?("; reinforces own house(s) "+reinforced.join(", ")+" by aspect/occupancy"):"") });
    }

    // ── 1b. Full-aspect house support profile (every house read from multiple angles) ──
    const houseProfiles={};
    for(let h=1;h<=12;h++){
      const occ=occupantsOfHouse(d1P,h);
      const lord=houseLord(d1LagnaSign,h); const lordH=hof(lord);
      const received=[];
      for(const p of ALL){ const pp=hof(p); if(!pp||pp===h) continue; if(aspectsHouse(p,pp,h)) received.push(p); }
      const ownLordHolds = (lordH===h) || (!!lordH && aspectsHouse(lord,lordH,h));
      houseProfiles[h]={ occupants:occ, lord, lordHouse:lordH, aspectsReceived:received, ownLordHolds };
    }

    // ── 1c. Named yogas (strict formation; grows deliberately) ──
    const yogas=[];
    if(hof("Sun") && hof("Sun")===hof("Mercury")){
      const sameSign=sof("Sun")===sof("Mercury");
      const gap=sameSign ? Math.abs((d1P.Sun.degInSign||0)-(d1P.Mercury.degInSign||0)) : null;
      const combust=sameSign && gap!=null && gap<=14 && gap>=0.5;   // Mercury combust within ~14°, excl. cazimi
      yogas.push({ name:"Budhaditya Yoga", present:true, house:hof("Sun"), strength:combust?"moderate":"strong", combust,
        reading:"Sun and Mercury together form Budhaditya Yoga — sharp intelligence, articulate expression and recognition through knowledge"+(combust?", though Mercury is close to the Sun (combust), so the gift works best once consciously developed":"")+".",
        why:"Sun + Mercury conjunct in house "+hof("Sun")+(combust?" (Mercury combust, within ~14°)":"")+"." });
    }
    if(moonH && hof("Jupiter")){ const diff=((hof("Jupiter")-moonH+12)%12)+1;
      if([1,4,7,10].includes(diff)){ const jd=d1P.Jupiter.dignity;
        yogas.push({ name:"Gaja Kesari Yoga", present:true, from:"Moon",
          strength:(jd==="Debilitated")?"mild":(jd==="Exalted"||jd==="Own sign")?"strong":"moderate",
          reading:"Jupiter stands in an angle from the Moon, forming Gaja Kesari Yoga — sound judgement, respect, and a steadying wisdom that supports standing in life.",
          why:"Jupiter in an angle (kendra) from the Moon (Jupiter house "+hof("Jupiter")+", Moon "+moonH+")." });
      }
    }

    // ── 1d. Nakshatra-dispositor refinement ──
    // Classical precedence: a planet gives the results of its NAKSHATRA-LORD first, its house
    // occupancy second, its lordship third. So each planet's effective nature is refined by
    // the strength/placement of the lord of the star it occupies. (Esoteric per-nakshatra
    // personality attributes are a deliberately-separate, sourced later sub-pass.)
    const nbFullSet=new Set(neechaBhanga.filter(nb=>nb.level==="full").map(nb=>nb.planet));
    const lonOf=(p)=>{ const v=d1P[p]; if(!v) return null; const si=V_SIGNS.indexOf(v.sign); if(si<0) return null; return si*30+(v.degInSign||0); };
    const digOf=(p)=> d1P[p] && d1P[p].dignity;
    const strengthOf=(p)=>{ const d=digOf(p), h=hof(p);
      if(d==="Exalted"||d==="Own sign") return 1;
      if(d==="Debilitated" && !nbFullSet.has(p)) return -1;
      if(h && [6,8,12].includes(h)) return -1;
      if(h && [1,4,5,7,9,10].includes(h)) return 1;
      return 0; };
    const nakshatra=[];
    for(const p of SEVEN){
      const lon=lonOf(p); if(lon==null) continue;
      const nk=nakOf(lon); const lord=nk.lord;
      const ls = (lord===p) ? strengthOf(p) : strengthOf(lord);   // a planet in its own star: self-disposited
      const pOwn = strengthOf(p);
      let effect, note;
      if(ls>0 && pOwn<=0){ effect="lifted"; note="delivers better than its sign alone suggests — its star-lord is strong and well placed"; }
      else if(ls<0 && pOwn>=0){ effect="undercut"; note="delivers less cleanly than its sign suggests — its star-lord is weak or in a difficult house"; }
      else if(ls>0 && pOwn>0){ effect="reinforced"; note="is strong both by its sign and by its star-lord — dependable and well supported"; }
      else if(ls<0 && pOwn<0){ effect="doubly-tested"; note="is challenged by both its sign and its star-lord — an area that asks for real effort"; }
      else { effect="consistent"; note="reads much as its sign suggests; its star-lord neither strongly lifts nor undercuts it"; }
      nakshatra.push({ planet:p, nakshatra:nk.name, lord, lordHouse:hof(lord), effect,
        reading:p+" sits in "+nk.name+", ruled by "+lord+" — so "+p+" "+note+".",
        why:p+" in "+nk.name+" (star-lord "+lord+(hof(lord)?(", house "+hof(lord)):"")+"); "+effect+"." });
    }

    // ── 1c(ii). Raja Yogas — a kendra-lord with a trikona-lord (conjunction / mutual aspect /
    // exchange). The pinnacle is Dharma-Karmadhipati (9th-lord + 10th-lord). When it forms in a
    // dusthana (6/8/12) it still delivers — through transformation, research and sudden
    // breakthroughs — which is the balance the engine was missing (an 8th-house lord cluster is
    // a Raja Yoga, not only "disruption").
    const rajaYogas=[];
    const lordHousesOf={}; for(let h=1;h<=12;h++){ const l=houseLord(d1LagnaSign,h); if(l){ (lordHousesOf[l]=lordHousesOf[l]||[]).push(h); } }
    const kendraLords=[...new Set([1,4,7,10].map(h=>houseLord(d1LagnaSign,h)))];
    const trikonaLords=[...new Set([1,5,9].map(h=>houseLord(d1LagnaSign,h)))];
    const rajaDig=(p)=>["Exalted","Own sign"].includes(digOf(p))||nbFullSet.has(p);
    const seenRY=new Set();
    for(const kl of kendraLords){ for(const tl of trikonaLords){
      if(!kl||!tl||kl===tl) continue; const key=[kl,tl].sort().join("-"); if(seenRY.has(key)) continue;
      const kh=hof(kl), th=hof(tl); if(!kh||!th) continue;
      // Only the UNAMBIGUOUS, strong forms count — conjunction and sign exchange (parivartana).
      // Mutual aspect alone is too common (any opposition) and would dilute the signal; a
      // mutual aspect is counted only when at least one lord is dignified (a genuine sambandha).
      let relation=null;
      if(kh===th) relation="conjunction";
      else if((lordHousesOf[tl]||[]).includes(kh)&&(lordHousesOf[kl]||[]).includes(th)) relation="sign exchange";
      else if(aspectsHouse(kl,kh,th)&&aspectsHouse(tl,th,kh)&&(["Exalted","Own sign"].includes(digOf(kl))||["Exalted","Own sign"].includes(digOf(tl))||nbFullSet.has(kl)||nbFullSet.has(tl))) relation="mutual aspect";
      if(!relation) continue; seenRY.add(key);
      const klH=lordHousesOf[kl]||[], tlH=lordHousesOf[tl]||[];
      const isDK=(klH.includes(9)||tlH.includes(9))&&(klH.includes(10)||tlH.includes(10));
      const inDus=[6,8,12].includes(kh)||[6,8,12].includes(th);
      const strength=(rajaDig(kl)&&rajaDig(tl))?"strong":(rajaDig(kl)||rajaDig(tl))?"moderate":inDus?"through-struggle":"moderate";
      // TRADE-OFF: a yoga planet sitting in a dusthana ALSO drags the non-dusthana houses it
      // rules — e.g. a 9th-lord in the 8th that also rules the 4th stresses home/stability.
      const tradeoffs=[];
      for(const pl of [kl,tl]){ const ph2=hof(pl); if(ph2 && [6,8,12].includes(ph2)){ const ruled=(lordHousesOf[pl]||[]).filter(h=>![6,8,12].includes(h)&&h!==ph2);
        if(ruled.length) tradeoffs.push(pl+" also rules your "+ruled.map(ordinalD).join(" & ")+", which its placement in the "+ordinalD(ph2)+" puts under some pressure — the yoga lifts status, but those areas are worked harder for it"); } }
      rajaYogas.push({ planets:[kl,tl], relation, house:(kh===th?kh:null), dharmaKarmadhipati:isDK, inDusthana:inDus, strength, tradeoff:(tradeoffs.join("; ")||null),
        reading:(isDK?"A Dharma-Karmadhipati Raja Yoga":"A Raja Yoga")+" forms between "+kl+" and "+tl+" ("+relation+(kh===th?(" in your "+ordinalD(kh)+" house"):"")+") — "+(isDK?"the rulers of fortune (9th) and career (10th) joined is a classic mark of rising status, authority and breakthrough":"an angular ruler joined to a trinal ruler lifts status and success")+(inDus?", and placed in a house of depth it tends to deliver through upheaval, research or sudden breakthroughs rather than a smooth climb — a strength, not merely a disruption":"")+".",
        why:(isDK?"Dharma-Karmadhipati":"Raja")+" Yoga: "+kl+" ("+klH.map(ordinalD).join("/")+" lord) + "+tl+" ("+tlH.map(ordinalD).join("/")+" lord), "+relation+(kh===th?(" in the "+ordinalD(kh)):"")+(inDus?" (in a house of transformation)":"")+"." });
    }}

    // ── 1e. Badhaka (house of obstruction) — by Lagna modality ──
    let badhaka=null;
    try{
      const lagIdx2=V_SIGNS.indexOf(d1LagnaSign);
      const modality=lagIdx2%3;                       // 0 movable, 1 fixed, 2 dual
      const bHouse = modality===0?11 : modality===1?9 : 7;
      const bLord = houseLord(d1LagnaSign, bHouse);
      if(bLord) badhaka={ house:bHouse, planet:bLord, modality:(modality===0?"movable":modality===1?"fixed":"dual"),
        reading:"For your "+(modality===0?"movable":modality===1?"fixed":"dual")+" Ascendant, the "+ordinalD(bHouse)+" is the Badhakasthana — the house of obstruction — so its ruler "+bLord+" carries a built-in tendency to delay or block, a friction worth naming even where "+bLord+" is otherwise strong or a benefic.",
        why:"the "+ordinalD(bHouse)+" is the Badhaka for a "+d1LagnaSign+" ("+(modality===0?"movable":modality===1?"fixed":"dual")+") Ascendant; its lord "+bLord+" is the Badhakesh." };
    }catch(_){}

    // ── 1f. Combustion — a planet too near the Sun (its significations burn / internalise) ──
    const COMBUST_ORB={Moon:12,Mars:17,Mercury:14,Jupiter:11,Venus:10,Saturn:15};
    const combustion=[];
    try{
      const sunLon=lonOf("Sun");
      if(sunLon!=null){ for(const p of ["Moon","Mars","Mercury","Jupiter","Venus","Saturn"]){
        const pl=lonOf(p); if(pl==null) continue;
        let d=Math.abs(pl-sunLon); if(d>180) d=360-d;
        let orb=COMBUST_ORB[p]; if((p==="Mercury"||p==="Venus")&&d1P[p]&&d1P[p].retro) orb=(p==="Mercury"?12:8);
        if(d<=orb && d>0.5){
          // cross-sign combustion: within orb but in a different (necessarily adjacent) sign from the
          // Sun — classically a milder burning than a same-sign combustion. Flagged per master fix #3.
          const crossSign = !!(d1P[p] && d1P.Sun && d1P[p].sign !== d1P.Sun.sign);
          combustion.push({ planet:p, orb:+d.toFixed(1), crossSign,
            reading:p+" is close to the Sun (combust"+(crossSign?", cross-sign":"")+") — its significations tend to be absorbed into ego and identity, and work best expressed with quiet confidence rather than for show.",
            why:p+" combust (orb "+d.toFixed(1)+"°"+(crossSign?", cross-sign":"")+") — within "+orb+"° of the Sun." });
        }
      }
      }
    }catch(_){}

    return { neechaBhanga, retroStrength, houseProfiles, yogas, nakshatra, rajaYogas, badhaka, combustion };
  }catch(_){ return null; }
}

// ══ LAYER 2: MULTI-ANGLE HOUSE READING ══════════════════════════════════════════════
// A HouseState reads a house from EVERY angle a practitioner uses — occupants, the lord's
// placement and strength, aspects received (and the lord aspecting its own house), the
// natural significator (karaka), and the Bhavat-Bhavam house-from-house — each feeding the
// Layer-1 compound states in (a debilitated-but-cancelled occupant is not a weakness; a
// retrograde lord reinforcing its own house is protection). The graded verdict is the
// SYNTHESIS of the angles, never one alone; every angle carries its own why-line. General
// law; not yet consumed by any domain (wired in Layer 3).
const HS_BENEFIC = new Set(["Jupiter","Venus","Mercury","Moon"]);
const HS_MALEFIC = new Set(["Sun","Mars","Saturn","Rahu","Ketu"]);
const HS_KT      = new Set([1,4,5,7,9,10]);   // kendra + trikona (strong houses)
const HS_DUS     = new Set([6,8,12]);          // dusthana (difficult houses)
const BHAVA_KARAKA = {1:["Sun"],2:["Jupiter"],3:["Mars"],4:["Moon"],5:["Jupiter"],6:["Mars","Saturn"],7:["Venus"],8:["Saturn"],9:["Jupiter"],10:["Sun","Mercury","Jupiter","Saturn"],11:["Jupiter"],12:["Saturn"]};
function buildHouseState(h, d1P, d1LagnaSign, compound){
  try{
    if(!h || !d1P || !d1LagnaSign) return null;
    const lagIdx=V_SIGNS.indexOf(d1LagnaSign); if(lagIdx<0) return null;
    const sign=V_SIGNS[(lagIdx+h-1)%12];
    const lord=houseLord(d1LagnaSign,h);
    const hof=(p)=> d1P[p] && d1P[p].house;
    const digOf=(p)=> d1P[p] && d1P[p].dignity;
    const lordH=hof(lord);
    const occ=occupantsOfHouse(d1P,h);
    const prof=(compound&&compound.houseProfiles&&compound.houseProfiles[h])||null;
    const nbMap={}; (compound&&compound.neechaBhanga||[]).forEach(nb=>{ nbMap[nb.planet]=nb; });
    const retroReinf=new Set(); (compound&&compound.retroStrength||[]).forEach(r=>{ if((r.reinforcedHouses||[]).includes(h)) retroReinf.add(r.planet); });
    const angles=[]; let score=0;
    const add=(angle,dir,wt,why)=>{ angles.push({angle,direction:dir>0?"support":dir<0?"stress":"neutral",weight:wt,why}); score+=dir*wt; };

    // 1. Occupants (natural benefic/malefic × dignity, with compound-state overrides)
    for(const p of occ){
      const d=digOf(p), nb=nbMap[p];
      if(HS_BENEFIC.has(p)){
        if(d==="Exalted"||d==="Own sign") add("occupant",+1,1.5,p+" (benefic) strong in the house");
        else if(d==="Debilitated") (nb&&nb.level==="full") ? add("occupant",+1,0.5,p+" debilitated here but cancelled — resilient") : add("occupant",-1,0.5,p+" (benefic) debilitated here");
        else add("occupant",+1,1,p+" (benefic) occupies the house");
      } else {
        if(d==="Exalted"||d==="Own sign") add("occupant",+1,0.5,p+" (malefic) dignified here — capable but intense");
        else if(d==="Debilitated") (nb&&nb.level==="full") ? add("occupant",0,0.5,p+" debilitated-but-cancelled here") : add("occupant",-1,1,p+" (malefic) debilitated here");
        else add("occupant",-1,1,p+" (malefic) occupies the house");
      }
      if(retroReinf.has(p)) add("occupant",+1,0.5,p+" retrograde, reinforcing this (own) house");
    }

    // 2. House-lord placement & strength
    if(lord && lordH){
      const ld=digOf(lord), lnb=nbMap[lord];
      if(HS_DUS.has(lordH)) (lnb&&lnb.level==="full") ? add("lord",0,1,"house lord "+lord+" in a 6/8/12 but debilitation cancelled") : add("lord",-1,1,"house lord "+lord+" in a 6/8/12 (weakened)");
      else if(HS_KT.has(lordH)) add("lord",+1,1.5,"house lord "+lord+" in an angle/trine (well placed)");
      else add("lord",+1,0.5,"house lord "+lord+" in a neutral house");
      if(ld==="Exalted"||ld==="Own sign") add("lord",+1,0.5,"house lord "+lord+" dignified");
      else if(ld==="Debilitated" && !(lnb&&lnb.level==="full")) add("lord",-1,0.5,"house lord "+lord+" debilitated");
    }

    // 3. Aspects received + own-lord protection
    if(prof){
      let ben=0, mal=0;
      for(const p of (prof.aspectsReceived||[])){ HS_BENEFIC.has(p) ? ben++ : mal++; }
      if(ben) add("aspect",+1,Math.min(1,ben*0.5),ben+" benefic aspect(s) received");
      if(mal) add("aspect",-1,Math.min(1,mal*0.5),mal+" malefic aspect(s) received");
      if(prof.ownLordHolds && lordH!==h) add("aspect",+1,1,"house lord "+lord+" aspects its own house (protection)");
    }

    // 4. Natural significator (karaka) — primary only, to avoid over-counting
    const kk=(BHAVA_KARAKA[h]||[])[0];
    if(kk && hof(kk)){ const kh=hof(kk), kd=digOf(kk), knb=nbMap[kk];
      if(HS_DUS.has(kh) && !(knb&&knb.level==="full")) add("karaka",-1,0.5,"significator "+kk+" in a 6/8/12");
      else if(kd==="Debilitated" && !(knb&&knb.level==="full")) add("karaka",-1,0.5,"significator "+kk+" debilitated");
      else if(kd==="Exalted"||kd==="Own sign"||HS_KT.has(kh)) add("karaka",+1,0.5,"significator "+kk+" well placed");
    }

    // 5. Bhavat Bhavam — the house-from-house (Nth from Nth = (2h-2) mod 12 + 1)
    const dh=((2*h-2)%12)+1;
    const docc=occupantsOfHouse(d1P,dh);
    const dmal=docc.filter(p=>HS_MALEFIC.has(p) && digOf(p)!=="Exalted" && digOf(p)!=="Own sign");
    const dben=docc.filter(p=>HS_BENEFIC.has(p));
    if(dmal.length) add("derivative",-1,0.5,"malefic in the "+ordinalD(dh)+" (house-from-house): "+dmal.join(", "));
    else if(dben.length) add("derivative",+1,0.5,"benefic in the "+ordinalD(dh)+" (house-from-house)");

    // Net grade (thresholds tuned on a random population for a sane spread)
    let grade;
    if(score>=2.5) grade="strong"; else if(score>=1) grade="supported"; else if(score>-1) grade="mixed"; else if(score>-2.5) grade="stressed"; else grade="weak";
    const sup=angles.filter(a=>a.direction==="support").length, str=angles.filter(a=>a.direction==="stress").length;
    const tot=sup+str;
    const confidence = tot<2 ? "low" : (Math.max(sup,str)/tot)>=0.75 ? "high" : (Math.max(sup,str)/tot)>=0.6 ? "moderate" : "low";

    return { house:h, sign, lord, lordHouse:lordH, occupants:occ, derivativeHouse:dh,
      score:+score.toFixed(2), grade, confidence, angles, why:angles.map(a=>a.why) };
  }catch(_){ return null; }
}
function buildHouseStates(d1P, d1LagnaSign, compound){
  const out={}; for(let h=1;h<=12;h++){ out[h]=buildHouseState(h,d1P,d1LagnaSign,compound); } return out;
}

// ── Manglik / Mangal (Kuja) dosha — a TRANSPARENT checkpoint, not a verdict ─────────
// Mangal dosha is genuinely contested among experienced astrologers, in BOTH how it is
// calculated and how much weight it deserves. Rather than issue a scary one-line verdict
// (what casual calculators do), this shows the calculation openly so the reader can weigh
// it. Accuracy choices, each defensible and sourced from classical practice:
//  • Three reference points — Ascendant (most common), Moon, and Venus (the marriage
//    significator). Strength is graded by cross-reference AGREEMENT, which is the robust,
//    false-positive-resistant method professionals use — a single placement is "mild",
//    not a diagnosis.
//  • Dosha houses are the classical six: 1, 2, 4, 7, 8, 12 — but the 1st and 2nd are
//    exactly the houses schools DISAGREE on, so a hit there is flagged "contested", never
//    treated as firm. The firm houses are 4, 7, 8, 12.
//  • The standard parihara (cancellation/bhanga) conditions are then applied and listed —
//    these are what casual calculators skip, and skipping them is the main source of false
//    Manglik alarms. Firm cancellers reduce the net reading; contested ones are shown but
//    not counted.
// Additive only: this never alters any prediction — it renders a checkpoint the reader can
// examine. Mutual cancellation needs the partner's chart and is explicitly out of scope.
function buildManglikCheckpoint(d1P, d1LagnaSign){
  try{
    const mars=d1P&&d1P.Mars, moon=d1P&&d1P.Moon, venus=d1P&&d1P.Venus;
    if(!mars || !mars.sign || !d1LagnaSign) return null;
    const siOf=(s)=> V_SIGNS.indexOf(s);
    const houseFrom=(refSign)=>{ const a=siOf(refSign), b=siOf(mars.sign); if(a<0||b<0) return null; return ((b-a+12)%12)+1; };
    const DOSHA_HOUSE = {
      1:"the Ascendant — self, temperament and the body",
      2:"the family, speech and kutumba (counted in some schools, not all)",
      4:"the home and domestic peace",
      7:"the marriage house itself",
      8:"māngalya — the longevity of the marriage, and sudden events",
      12:"the bed, private life, expenses and withdrawal"
    };
    const CONTESTED_HOUSE = new Set([1,2]); // the two houses schools disagree on
    const refs=[
      {name:"Ascendant", sign:d1LagnaSign, fixedHouse:mars.house},
      {name:"Moon",      sign:moon&&moon.sign},
      {name:"Venus",     sign:venus&&venus.sign}
    ];
    const byReference = refs.map(r=>{
      if(!r.sign) return {ref:r.name, available:false};
      const h = (r.fixedHouse!=null) ? r.fixedHouse : houseFrom(r.sign);
      const dosha = !!DOSHA_HOUSE[h];
      return {ref:r.name, available:true, marsHouse:h, dosha,
              contested: dosha && CONTESTED_HOUSE.has(h),
              houseMeaning: dosha ? DOSHA_HOUSE[h] : null};
    });
    const avail = byReference.filter(b=>b.available);
    const hits  = avail.filter(b=>b.dosha);
    const firmHits = hits.filter(b=>!b.contested);          // on the undisputed houses 4/7/8/12
    let rawStrength;
    if(hits.length===0) rawStrength="none";
    else if(firmHits.length===0) rawStrength="contested-only"; // only 1st/2nd hits — many schools would not call this Manglik at all
    else if(firmHits.length>=2) rawStrength="pronounced";
    else rawStrength="mild";                                  // a single firm reference
    const severeSeat = [7,8].includes(mars.house);           // Mars in 7th/8th FROM LAGNA = severest classical case

    // ── parihara (cancellation / bhanga) ──
    // FULL  = classically nullifies (Mars is intrinsically benefic/dignified, or this lagna
    //         does not apply the dosha) → the dosha is treated as not applicable.
    // PARTIAL = softens by a step but does not nullify.
    // CONTESTED = shown for transparency, not counted (schools disagree whether it cancels).
    const cancellations=[];
    const full=(rule,why)=>cancellations.push({rule,applies:"full",why});
    const partial=(rule,why)=>cancellations.push({rule,applies:"partial",why});
    const soft=(rule,why)=>cancellations.push({rule,applies:"contested",why});
    if(["Aries","Scorpio"].includes(mars.sign)) full("Mars in its own sign ("+mars.sign+")","an own-sign Mars is classically held to cancel the dosha — it expresses as drive and protectiveness, not friction");
    if(mars.sign==="Capricorn") full("Mars exalted in Capricorn","exalted Mars is disciplined, not disruptive — a classical cancellation");
    if(["Cancer","Leo"].includes(d1LagnaSign)) full("Mars is Yogakaraka for a "+d1LagnaSign+" Ascendant","for this lagna Mars rules as a benefic, so the dosha is traditionally not applied at all");
    const jup=d1P.Jupiter;
    if(jup && jup.house===mars.house) full("Jupiter conjunct Mars","Jupiter joined to Mars is a classical nullifier of the dosha");
    else if(jup && jup.house && aspectsHouse("Jupiter", jup.house, mars.house)) partial("Jupiter aspects Mars","Jupiter's aspect tempers the Mars affliction");
    else if(jup && jup.house && aspectsHouse("Jupiter", jup.house, 7)) partial("Jupiter aspects the 7th house","benefic protection falls on the marriage house");
    if(["Sagittarius","Pisces","Taurus"].includes(mars.sign)) partial("Mars in a benefic sign ("+mars.sign+")","softens the dosha, though it is not held to fully cancel");
    if(mars.sign==="Cancer") soft("Mars debilitated in Cancer","some schools treat debilitated Mars as cancelling the dosha, others as weak rather than absent");
    if(["Leo","Aquarius"].includes(mars.sign)) soft("Mars in "+mars.sign,"several commentaries hold Mars here produces no dosha");
    if(venus && venus.house===mars.house) soft("Venus conjunct Mars","read by some as mitigating, by others as intensifying desire — weigh with care");
    // V10: classical HOUSE-SPECIFIC sign exemptions (BPHS / Muhurta Chintamani) — Mars in a given
    // dosha house in a specific sign is held NOT to cause the dosha. A key false-alarm reducer.
    const HOUSE_SIGN_EXEMPT = { 2:["Gemini","Virgo"], 4:["Aries","Scorpio"], 7:["Cancer","Capricorn"], 8:["Sagittarius","Pisces"], 12:["Taurus","Libra"] };
    if(HOUSE_SIGN_EXEMPT[mars.house] && HOUSE_SIGN_EXEMPT[mars.house].includes(mars.sign))
      full("Mars in the "+ordinalD(mars.house)+" house in "+mars.sign, "a classical house-specific exemption — Mars in this house in "+mars.sign+" is traditionally held not to cause the dosha");
    const fullCancellers = cancellations.filter(c=>c.applies==="full");
    const partialCancellers = cancellations.filter(c=>c.applies==="partial");
    const contestedCancellers = cancellations.filter(c=>c.applies==="contested");

    // ── net reading (deliberately non-alarmist; full cancellation short-circuits) ──
    const LADDER=["minimal","mild","moderate","pronounced"];
    let idx = rawStrength==="pronounced"?3 : rawStrength==="mild"?1 : rawStrength==="contested-only"?0 : -1;
    if(idx>=0 && severeSeat) idx=Math.min(3, idx+1);
    let netStrength;
    if(rawStrength==="none") netStrength="not Manglik";
    else if(fullCancellers.length) netStrength="effectively cancelled";   // a classical full parihara is present
    else if(rawStrength==="contested-only") netStrength="unlikely (contested houses only)";
    else { idx = Math.max(0, idx - partialCancellers.length); netStrength=LADDER[Math.max(0,Math.min(3,idx))]; }

    return {
      present: hits.length>0,
      method:"Mars is examined from three reference points — the Ascendant (the usual check), the Moon, and Venus (the marriage significator). The classical dosha houses are the 1st, 2nd, 4th, 7th, 8th and 12th, of which the 1st and 2nd are disputed between schools and are marked as such here. Strength is read from how many reference points AGREE, not from a single placement, and the standard parihara (cancellation) conditions are then applied — a full parihara (own-sign or exalted Mars, a Yogakaraka lagna, or Jupiter joined to Mars) is treated as nullifying, matching classical practice.",
      byReference, referencesChecked:avail.length, referencesAfflicted:hits.length, firmReferencesAfflicted:firmHits.length,
      marsSign:mars.sign, marsHouseFromLagna:mars.house, marsDignity:mars.dignity||"neutral", severeSeat,
      rawStrength, netStrength, cancelled:fullCancellers.length>0,
      cancellations, fullCancellers, partialCancellers, contestedCancellers,
      mutualNote:"Mutual cancellation — both partners Manglik to a comparable degree — needs the partner's chart and cannot be judged from this chart alone.",
      caution:"Mangal (Manglik) dosha is genuinely contested among experienced astrologers, both in how it is calculated and how much weight it carries. This is shown as an open checkpoint, not a verdict: it reports what the chart holds and which cancellations apply, so it can be weighed rather than feared."
    };
  }catch(_){ return null; }
}

// ── Bālādi Avasthā (planetary life-stage by degree within its sign) ──────────────
// A planet's capacity to deliver its results is graded by WHERE in its sign it sits.
// Odd (vishama) signs run Bāla→Kumāra→Yuva→Vriddha→Mrita in 6° steps; even (sama) signs
// run the reverse. Yuva (youth) is full strength; Bāla (infant) and Vriddha (old) are
// weak; Mrita (dead) is near-powerless. This is why a 1° Venus — even a Yogakaraka —
// cannot be read as "strong" merely for sitting in its house (the V6 Native-4 error).
const AVASTHA_STRENGTH = { Bala:0.25, Kumara:0.5, Yuva:1.0, Vriddha:0.25, Mrita:0.0 };
function planetAvastha(sign, degInSign){
  if(sign==null || degInSign==null) return null;
  const si = V_SIGNS.indexOf(sign); if(si<0) return null;
  const odd = (si % 2 === 0);                         // Aries(0), Gemini(2), Leo(4)… = odd/vishama
  const seg = Math.max(0, Math.min(4, Math.floor(degInSign / 6)));
  const state = (odd ? ["Bala","Kumara","Yuva","Vriddha","Mrita"]
                     : ["Mrita","Vriddha","Yuva","Kumara","Bala"])[seg];
  return { state, strength:AVASTHA_STRENGTH[state],
    weak:(state==="Bala"||state==="Mrita"),           // the genuinely result-sapping states
    waning:(state==="Vriddha"),
    note: state==="Bala" ? "in its infant (Bala) state — too immature to give more than a fraction of its results"
        : state==="Mrita" ? "in its dead (Mrita) state — almost unable to deliver its results"
        : state==="Vriddha" ? "in its old (Vriddha) state — its strength is waning"
        : state==="Kumara" ? "in its adolescent (Kumara) state — growing but not yet at full strength"
        : "in its youth (Yuva) state — at full strength" };
}

// ── Marriage affliction — a classically-grounded MULTI-FACTOR assessment ──────────
// Replaces the old single test (which fired only on a malefic physically IN the D1 7th).
// It weighs, from BOTH the birth chart and the navamsha (D9, the marriage varga):
//   • malefic OCCUPATION of the 7th, and malefic ASPECTS onto it (Saturn 3/10, Mars 4/8,
//     nodes 5/9, any 7th) — the aspect dimension was the core V6 "false clear" gap;
//   • the 7th lord's condition (debilitation / dusthana / weak avasthā / malefic aspect);
//   • Venus, the Kalatrakaraka, in D1 AND D9 — debilitated Venus in the navamsha is a
//     PRIMARY classical marital-strain signal and was being ignored entirely;
//   • the Darakaraka (Jaimini spouse karaka) in a dusthana or debilitated;
//   • the Badhakesh sitting in the 7th; and the D9 7th-house occupants + 7th-lord caution.
// It returns a graded severity so the "checks come back clear" reassurance can fire ONLY
// when the chart is genuinely clear — never again as a blanket false all-clear.
function scoreMarriageAffliction(ctx){
  try{
    const { d1P, d9Houses, d9LagnaSign, hLord, lordPlacement, occupants,
            darakaraka, badhaka, d9LordCaution, compound, depth } = ctx;
    // Neecha-Bhanga level for a planet (only when marriage-depth is on) — lets a debilitated
    // 7th lord / Venus whose debilitation is classically cancelled stop reading as pure weakness.
    const nbLevel=(p)=> (depth && compound && Array.isArray(compound.neechaBhanga))
      ? ((compound.neechaBhanga.find(x=>x.planet===p)||{}).level || null) : null;
    // Only the HEAVY malefics afflict a house classically; the Sun is a mild, near-universal
    // influence and is NOT counted (its 7th-aspect from the 1st is far too common to mean
    // anything). BENEFICS (Jupiter above all, then Venus / unafflicted Mercury) PROTECT the
    // 7th — Jupiter's aspect on the 7th is a classical blessing — and must offset malefic
    // pressure, or the test flags almost every chart.
    const MAL = ["Saturn","Mars","Rahu","Ketu"];
    const HEAVY = ["Ketu","Rahu","Saturn"];
    const BEN = ["Jupiter","Venus"];
    const factors=[], clearChecks=[]; let score=0;
    const add=(w,txt)=>{ score+=w; if(txt) factors.push(txt); };
    const aspectors=(house,list)=>{ const out=[]; for(const p of list){ const pl=d1P[p]; if(pl&&pl.house&&pl.house!==house&&aspectsHouse(p,pl.house,house)) out.push(p); } return out; };
    const occOf=(house,list)=>Object.keys(d1P).filter(p=>list.includes(p)&&d1P[p]&&d1P[p].house===house);

    // F1 — the 7th house NET pressure: heavy-malefic occupation + aspect, OFFSET by benefic
    // occupation/aspect (Jupiter/Venus). Capped so it cannot alone dominate the verdict.
    const occ7mal = occOf(7, MAL);
    const asp7mal = aspectors(7, MAL).filter(p=>!occ7mal.includes(p));
    const prot7   = occOf(7, BEN).concat(aspectors(7, BEN));
    const malHits7 = occ7mal.length + asp7mal.length;
    let house7 = (occ7mal.length?occ7mal.some(p=>HEAVY.includes(p))?2:1:0) + (asp7mal.length?1:0);
    if(prot7.length) house7 = Math.max(0, house7 - (prot7.includes("Jupiter")?2:1));   // Jupiter protects most
    house7 = Math.min(house7, 3);
    if(house7>0){ const parts=[]; if(occ7mal.length) parts.push(occ7mal.join(", ")+" in it"); if(asp7mal.length) parts.push(asp7mal.join(", ")+" aspecting it"); add(house7, "your 7th house is under malefic pressure ("+parts.join("; ")+")"+(prot7.length?", only partly eased by "+prot7.join(", ")+"'s benefic aspect":"")); }
    else if(malHits7 && prot7.length) clearChecks.push("malefic pressure on your 7th house is offset by "+prot7.join(", ")+"'s benefic aspect");
    else clearChecks.push("your 7th house is free of malefic pressure");

    // F2 — the 7th lord's own condition
    if(lordPlacement){ const lp=lordPlacement, lw=[]; let w=0;
      if(lp.dignity==="Debilitated"){ const nb=nbLevel(hLord);
        if(nb==="full"){ clearChecks.push("your 7th lord "+hLord+" is debilitated but its debilitation is cancelled (Neecha Bhanga) — early friction converts to lasting strength as the marriage matures"); }
        else if(nb==="partial"){ lw.push("debilitated (one classical offset present)"); w+=1; }
        else { lw.push("debilitated"); w+=2; } }
      if([6,8,12].includes(lp.house)){ lw.push("in the "+ordinalD(lp.house)+" house"); w+=1; }
      const av=planetAvastha(lp.sign, lp.degInSign); if(av&&av.weak){ lw.push(av.note); w+=1; }
      if(aspectors(lp.house, MAL).length && !aspectors(lp.house, BEN).length){ lw.push("under malefic aspect"); w+=1; }
      if(w>0 && lw.length) add(Math.min(w,3), "your 7th lord "+hLord+" is "+lw.join(", "));
      else if(w===0 && lp.dignity!=="Debilitated") clearChecks.push("your 7th lord "+hLord+" is soundly placed");
    }

    // F3 — Venus (Kalatrakaraka) in the birth chart
    const ven=d1P["Venus"];
    if(ven){ const vw=[]; let w=0;
      if(ven.dignity==="Debilitated"){ const nb=nbLevel("Venus");
        if(nb==="full"){ clearChecks.push("Venus, the marriage significator, is debilitated but cancelled (Neecha Bhanga) — tested early, it gains real strength as life matures"); }
        else if(nb==="partial"){ vw.push("debilitated (partly offset)"); w+=1; }
        else { vw.push("debilitated"); w+=1; } }
      if([6,8,12].includes(ven.house)){ vw.push("in the "+ordinalD(ven.house)+" house"); w+=1; }
      const av=planetAvastha(ven.sign, ven.degInSign); if(av&&av.weak){ vw.push(av.note); w+=1; }
      if(w>0 && vw.length) add(Math.min(w,2), "Venus, the natural significator of marriage, is "+vw.join(", "));
      else if(w===0 && ven.dignity!=="Debilitated") clearChecks.push("Venus, the marriage significator, is well placed");
    }

    // F4 — Darakaraka (Jaimini spouse karaka) debilitated or in a dusthana
    if(darakaraka && d1P[darakaraka] && darakaraka!=="Venus"){ const dp=d1P[darakaraka];
      if(dp.dignity==="Debilitated"||[6,8,12].includes(dp.house))
        add(1, "your Darakaraka "+darakaraka+" (the chart's own spouse significator) sits "+(dp.dignity==="Debilitated"?"debilitated":"in the "+ordinalD(dp.house)+" house"));
    }

    // F5 — Badhakesh (ruler of obstruction) sitting in the 7th
    if(badhaka && badhaka.planet && d1P[badhaka.planet] && d1P[badhaka.planet].house===7)
      add(1, "the Badhakesh (ruler of obstruction) "+badhaka.planet+" sits in your 7th house — a classical cause of recurring obstacles or delay in marriage");

    // ── Navamsha (D9) — the marriage varga, weighted strongly ──
    const d9lag = V_SIGNS.indexOf(d9LagnaSign);
    const d9HouseOf=(p)=>{ for(let h=1;h<=12;h++){ if(((d9Houses||{})[h]||[]).includes(p)) return h; } return null; };

    // F6 — the D9 7th house: heavy-malefic occupants, offset by a benefic there
    const d9_7 = (d9Houses||{})[7]||[];
    const d9_7mal = d9_7.filter(p=>HEAVY.includes(p)||p==="Mars");
    const d9_7ben = d9_7.filter(p=>BEN.includes(p));
    if(d9_7mal.length){ let w=Math.min(d9_7mal.length,2); if(d9_7ben.length) w=Math.max(1,w-1);
      add(w, "in the navamsha (the marriage chart) your 7th house holds "+d9_7mal.join(", ")+(d9_7ben.length?" with "+d9_7ben.join(", ")+" also there":"")); }
    else clearChecks.push("the navamsha 7th house is free of malefics");

    // F7 — Venus in the D9 (debilitated navamsha Venus = a primary strain signal)
    const venD9H=d9HouseOf("Venus"); const venD9S=(venD9H!=null&&d9lag>=0)?V_SIGNS[(d9lag+venD9H-1)%12]:null;
    if(venD9S){ const deb=(dignityLabel("Venus",venD9S)==="Debilitated"), dus=[6,8,12].includes(venD9H);
      if(deb) add(2, "Venus is debilitated in the navamsha — a primary classical sign of strain or dissatisfaction in married life");
      else if(dus) add(1, "Venus sits in the "+ordinalD(venD9H)+" house of the navamsha");
      else clearChecks.push("Venus holds up in the navamsha");
    }

    // F8 — D9 (navamsha) caution computed upstream (the marriage varga's own 7th-lord test).
    // Worded without a bare "lord" reference; the named mechanics live in d9LordCaution itself.
    if(d9LordCaution) add(1, "the navamsha (marriage chart) independently adds a note of caution as life matures");

    // Severity banding — recalibrated WITH benefic mitigation so a genuinely clean chart reads
    // clear/mild and only a real convergence of factors reaches 'strong'. 'afflicted' (the gate
    // on the all-clear) means moderate+, i.e. a real, named convergence — not a lone mild note.
    let severity;
    if(score<=1)      severity="clear";
    else if(score<=3) severity="mild";
    else if(score<=5) severity="moderate";
    else              severity="strong";
    return { score, severity, afflicted:(severity==="moderate"||severity==="strong"), factors, clearChecks };
  }catch(_){ return { score:0, severity:"clear", afflicted:false, factors:[], clearChecks:[] }; }
}

// ── OWNER-ONLY sensitive marriage indications (for the astrologer's confidential consultation) ──
// These are the blunt classical reads a professional needs but a client report must NOT volunteer:
// susceptibility to a bond OUTSIDE the primary one (fidelity), and the risk of separation/divorce.
// Graded by CONVERGENCE so a lone marker never "pinpoints" anything — only a genuine cluster reads
// 'notable'/'strong'. Returned under flags.ownerSensitive and STRIPPED from the client packet.
// ADULT-ONLY: nulled for a minor (there is no such read for a child).
function buildMarriageOwnerSensitive(d1P, d1LagnaSign, d9Houses, d9LagnaSign, hLord, marAff){
  try{
    const H=(p)=>d1P[p]&&d1P[p].house;
    const conj=(a,b)=>H(a)&&H(b)&&H(a)===H(b);
    const asp=(a,b)=>{ const h=H(a),t=H(b); return h&&t&&h!==t&&aspectsHouse(a,h,t); };
    const link=(a,b)=>conj(a,b)||asp(a,b)||asp(b,a);     // conjunction or either-way aspect
    const sixthLord=houseLord(d1LagnaSign,6), twelfthLord=houseLord(d1LagnaSign,12);
    const lagIdx=V_SIGNS.indexOf(d1LagnaSign);
    const dual=(lagIdx%3===2);

    // ── Fidelity / outside-bond susceptibility ──
    // A real affair indication needs a SECRECY/EXCESS CORE (the 12th house of the bed and the
    // hidden, or the Venus–Rahu over-reach signature), not merely common passion-links. Passion
    // markers alone cap at 'possible'; 'notable'/'strong' require a core AND convergence.
    const aF=[]; let aScore=0; const addA=(w,t)=>{aScore+=w;aF.push(t);};
    const venusRahu = link("Venus","Rahu");
    const seventhIn12 = H(hLord)===12;
    const venusIn12mal = H("Venus")===12 && (venusRahu || link("Venus","Mars") || link("Venus","Saturn"));
    const rahuIn7venus = H("Rahu")===7 && venusRahu;
    const coreAffair = venusRahu || seventhIn12 || venusIn12mal || rahuIn7venus;
    if(venusRahu) addA(2,"Venus (desire) linked with Rahu (excess, the unconventional) — the classic over-reach-of-desire signature");
    if(seventhIn12) addA(2,"the 7th lord "+hLord+" sits in the 12th (the bed and private/secret pleasures)");
    if(venusIn12mal) addA(2,"Venus in the 12th under a malefic link (private/secret indulgence)");
    if(rahuIn7venus) addA(1,"Rahu in the 7th tied to Venus");
    if(link("Venus","Mars")) addA(1,"Venus linked with Mars — strong physical passion seeking outlet");
    if(link("Moon","Rahu")) addA(1,"Moon with Rahu — emotional restlessness drawn to the novel");
    if(twelfthLord && H(twelfthLord)===7) addA(1,"the 12th lord "+twelfthLord+" sits in the 7th — private-pleasure themes tied into partnership");
    const aLevel = (coreAffair && aScore>=5)?"strong" : (coreAffair && aScore>=3)?"notable" : aScore>=1?"possible":"none";

    // ── Separation / divorce risk ──
    const sF=[]; let sScore=0; const addS=(w,t)=>{sScore+=w;sF.push(t);};
    if(H("Ketu")===7) addS(2,"Ketu in the 7th — a detaching, severing signature in the house of union");
    if((H("Mars")===7||asp("Mars",hLord==="Mars"?"Venus":hLord)) && (H("Saturn")===7||asp("Saturn","Venus"))) addS(1,"Mars and Saturn both pressuring the partnership axis (rupture-and-coldness)");
    if(sixthLord && H(sixthLord)===7) addS(2,"the 6th lord (separation/dispute) "+sixthLord+" sits in the 7th");
    if(H(hLord)===6) addS(2,"the 7th lord "+hLord+" sits in the 6th (the house of divorce and discord)");
    if(d1P[hLord]&&d1P[hLord].dignity==="Debilitated"&&[6,8,12].includes(H(hLord))) addS(1,"the 7th lord "+hLord+" is debilitated in a dusthana");
    if(marAff && marAff.factors && marAff.factors.some(f=>/navamsha.*7th house holds/.test(f))) addS(1,"the navamsha 7th (the marriage varga) is itself afflicted");
    if(H("Rahu")===1&&H("Ketu")===7 || H("Rahu")===7&&H("Ketu")===1) addS(1,"the Rahu–Ketu axis falls across the 1st/7th (self vs partner karmic axis)");
    const sLevel = sScore>=5?"strong":sScore>=3?"notable":sScore>=1?"possible":"none";

    return { affairRisk:{ level:aLevel, score:aScore, factors:aF },
             separationRisk:{ level:sLevel, score:sScore, factors:sF } };
  }catch(_){ return null; }
}

// ── OWNER-ONLY sensitive indications for the NON-marriage domains ────────────────
// Same purpose as the marriage one: the blunt, graded reads a professional needs for a
// consultation but a client report must not volunteer. Each risk is graded none/possible/
// notable/strong by CONVERGENCE (a lone marker never pinpoints). Owner-only; stripped from the
// client packet. RESPONSIBLE BOUNDARIES: never a death/longevity timing, never self-harm —
// those are neither sound from a chart nor safe to assert; health risks are framed as
// vulnerabilities and tendencies "to watch", always probabilities, never diagnoses or verdicts.
function buildOwnerSensitive(domainKey, d1P, d1LagnaSign, d9Houses, hLord, karakaPlanet, occupants){
  try{
    const MAL=["Saturn","Mars","Rahu","Ketu"];
    const H=(p)=>d1P[p]&&d1P[p].house;
    const dig=(p)=>d1P[p]&&d1P[p].dignity;
    const inDus=(p)=>[6,8,12].includes(H(p));
    const debil=(p)=>dig(p)==="Debilitated";
    // Structural weakness ONLY (debilitated or in a dusthana) — NOT "under some malefic aspect",
    // which is near-universal and was the over-firing cause. Malefic ASPECT counts only as a
    // CLUSTER (two or more heavy malefics on the house), a genuine convergence.
    const weak=(p)=> !!(debil(p)||inDus(p));
    const malIn=(h)=>Object.keys(d1P).filter(p=>MAL.includes(p)&&H(p)===h);
    const aspCluster=(h)=>MAL.filter(p=>{ const ph=H(p); return ph&&ph!==h&&aspectsHouse(p,ph,h); });
    const conj=(a,b)=>H(a)&&H(b)&&H(a)===H(b);                 // same house (the strong, rarer link)
    const conjMal=(p)=>H(p)&&MAL.some(m=>m!==p&&H(m)===H(p));  // significator joined by a heavy malefic
    const lord=(h)=>houseLord(d1LagnaSign,h);
    // CONVERGENCE bands: a single core significator weak reads only 'possible'; 'notable' needs a
    // genuine convergence (two cores, or a core plus supporting pressure); 'strong' a full stack.
    const grade=(s)=> s>=6?"strong":s>=4?"notable":s>=1?"possible":"none";
    const risk=(F)=>{ const f=F.filter(Boolean); const s=f.reduce((a,x)=>a+x[0],0); return { level:grade(s), score:s, factors:f.map(x=>x[1]) }; };
    const L=lord, out={};
    const coreWeak=(p,label)=> (p&&weak(p)) && [2, label+" "+p+" is "+(debil(p)?"debilitated":"in a dusthana (6/8/12)")];
    const occ=(h,label)=> (malIn(h).length>0) && [1,"the malefic(s) "+malIn(h).join(", ")+" sit in "+label];
    const cluster=(h,label)=> (aspCluster(h).length>=2) && [1, aspCluster(h).join(" and ")+" both aspect "+label];

    if(domainKey==="career"){
      const l10=L(10);
      out.setbackRisk = risk([
        coreWeak(l10,"the 10th lord"),
        occ(10,"the 10th (career) house"),
        cluster(10,"the 10th house"),
        (L(8)&&l10&&conj(l10,L(8)))&&[1,"the 10th lord "+l10+" sits with the 8th lord (sudden reversals)"],
      ]);
      out.reputationRisk = risk([
        (H("Rahu")===10||H("Ketu")===10)&&[2,"a node ("+(H("Rahu")===10?"Rahu":"Ketu")+") sits in the 10th — reputation can swing or be clouded"],
        (l10&&conj(l10,"Rahu"))&&[2,"the 10th lord "+l10+" is conjoined Rahu (image/perception volatility)"],
        (L(6)&&H(L(6))===10)&&[1,"the 6th lord (disputes/litigation) "+L(6)+" sits in the 10th"],
      ]);
    } else if(domainKey==="health"){
      const lagL=L(1);
      out.chronicVulnerability = risk([
        coreWeak(lagL,"the Ascendant lord (vitality)"),
        coreWeak("Moon","the Moon (constitution)"),
        (conjMal("Moon"))&&[1,"the Moon (constitution) is joined by a malefic"],
        occ(1,"the Ascendant"),
        cluster(1,"the Ascendant"),
      ]);
      out.mentalStrain = risk([   // "to watch", never a diagnosis
        coreWeak("Moon","the Moon (mind/emotion)"),
        (conj("Moon","Rahu")||conj("Moon","Ketu"))&&[2,"the Moon is conjoined a node (restlessness, disturbed sleep or anxiety to watch)"],
        (conj("Moon","Saturn"))&&[1,"the Moon sits with Saturn (a tendency to low mood to watch)"],
        (conjMal("Moon")&&!conj("Moon","Rahu")&&!conj("Moon","Ketu")&&!conj("Moon","Saturn"))&&[1,"the Moon is joined by a malefic (Mars — agitation to watch)"],
        (weak("Mercury"))&&[1,"Mercury (nervous system) is weak"],
      ]);
      out.addictionTendency = risk([  // susceptibility to escapism/substance — "to watch"
        (conj("Rahu","Moon")||conj("Rahu","Venus"))&&[2,"Rahu sits with the Moon or Venus (a pull toward excess or escape to watch)"],
        (H("Venus")===12&&conj("Venus","Rahu"))&&[2,"Venus with Rahu in the 12th (indulgence/escape)"],
        occ(12,"the 12th (indulgence and loss)"),
      ]);
    } else if(domainKey==="self"){
      const lagL=L(1);
      out.selfUndoingPattern = risk([
        coreWeak(lagL,"the Ascendant lord"),
        coreWeak("Moon","the Moon (self-image/emotion)"),
        (conjMal("Moon"))&&[1,"the Moon (self-image) is joined by a malefic"],
        (H("Ketu")===1)&&[1,"Ketu on the Ascendant (a sense of self that can feel unanchored)"],
        occ(1,"the Ascendant"),
      ]);
    } else if(domainKey==="children"){
      const l5=L(5);
      out.progenyDifficulty = risk([   // fertility is sensitive — probability, consult a doctor
        coreWeak(l5,"the 5th lord"),
        coreWeak("Jupiter","Jupiter (the significator of progeny)"),
        (conjMal("Jupiter"))&&[1,"Jupiter (progeny significator) is joined by a malefic"],
        occ(5,"the 5th house of children"),
        cluster(5,"the 5th house"),
      ]);
    } else if(domainKey==="mother"){
      const l4=L(4);
      out.motherConcern = risk([   // strain / health-vigilance, NEVER a loss prediction
        coreWeak(l4,"the 4th lord"),
        coreWeak("Moon","the Moon (the significator of the mother)"),
        (conjMal("Moon"))&&[1,"the Moon (mother significator) is joined by a malefic"],
        occ(4,"the 4th (home/mother)"),
        cluster(4,"the 4th house"),
      ]);
    } else if(domainKey==="siblings"){
      const l3=L(3);
      out.siblingStrain = risk([
        coreWeak(l3,"the 3rd lord"),
        coreWeak("Mars","Mars (the significator of siblings/courage)"),
        (conjMal("Mars"))&&[1,"Mars (sibling significator) is joined by another malefic"],
        occ(3,"the 3rd house of siblings"),
        cluster(3,"the 3rd house"),
      ]);
    } else return null;

    // keep only signals that actually have something to say
    const any = Object.values(out).some(r=>r && r.level!=="none");
    return any ? out : out;   // return even all-'none' so the writer can give a clean all-clear
  }catch(_){ return null; }
}

// ── Siblings & Courage domain depth (SOP D3) ────────────────────────────────
// The 3rd-lord courage matrix, Mars-drive nuance, younger-vs-elder sibling bonds, the
// communication edge, and the convergence archetype — the domain-specific layer on top of
// the universal engine (axis decoder, recurring lesson, agency matrix all apply already).
function buildSiblingsDepth(d1P, d1LagnaSign, thirdLord, vargaChart, d9Houses, d9LagnaSign){
  try{
    const li = V_SIGNS.indexOf(d1LagnaSign); if(li<0) return null;
    const signOfHouse = (h)=> V_SIGNS[(li + h - 1) % 12];
    const firstLord = SIGN_LORDS[signOfHouse(1)];
    const eleventhLord = SIGN_LORDS[signOfHouse(11)];
    const hof = (p)=> d1P[p] && d1P[p].house;
    const dig = (p)=> d1P[p] && d1P[p].dignity;
    const occOf = (h)=> Object.keys(d1P).filter(p=>p!=="Lagna" && d1P[p].house===h);
    const strong = (p)=>{ const d=dig(p), h=hof(p); return d==="Exalted"||d==="Own sign"|| (h && [1,4,7,10].includes(h)); };
    const afflicted = (p)=>{ const d=dig(p), h=hof(p); return d==="Debilitated" || (h && [6,8,12].includes(h)); };
    const conj = (a,b)=>{ const ha=hof(a); return !!ha && hof(b)===ha; };

    // 3rd-lord placement matrix → how courage is channelled.
    const tlH = hof(thirdLord);
    let courageChannel = null;
    if(tlH){
      if([1,3,10,11].includes(tlH)) courageChannel = { mode:"self-enterprise", note:"wired for self-enterprise — you build your own path through initiative, networking and skill execution" };
      else if([4,5,9].includes(tlH)) courageChannel = { mode:"principled", note:"channelled into family protection, creative output, teaching or principled causes, with a naturally harmonious sibling bond" };
      else if([6,8,12].includes(tlH)) courageChannel = { mode:"forged", note:"forged through overcoming obstacles — effort meets real resistance early, and a sibling's life may carry health, financial or distance challenges" };
      else courageChannel = { mode:"steady", note:"applied steadily, without strong pull toward either enterprise or retreat" };
    }

    // Mars (Bhratrukaraka) drive nuance.
    let marsDrive;
    if(strong("Mars") && !afflicted("Mars")) marsDrive = { grade:"decisive", note:"decisive action, physical vitality, a protective streak toward siblings, and the ability to execute under pressure" };
    else if(conj("Mars","Saturn")) marsDrive = { grade:"paced", note:"drive under a brake — hesitation before acting, or heavy duty and strain involving a sibling; paced, methodical courage is the growth" };
    else if(conj("Mars","Rahu")) marsDrive = { grade:"impulsive", note:"intense, impulsive leaps and the occasional ideological clash with peers or siblings; the drive is large and needs direction" };
    else if(conj("Mars","Ketu")) marsDrive = { grade:"burst", note:"bursts of energy followed by burnout, and a karmic or distant sibling bond" };
    else if(afflicted("Mars")) marsDrive = { grade:"tested", note:"courage is real but asks to be built deliberately rather than spent in one reactive rush" };
    else marsDrive = { grade:"steady", note:"workable drive that functions well when applied with some structure" };

    // Younger (3rd + Mars) vs elder (11th + Jupiter) sibling bonds.
    const bondOf = (lord, karaka)=>{
      const warm = (strong(karaka) && !afflicted(karaka)) || (hof(lord) && [1,5,9,11].includes(hof(lord)));
      const distant = afflicted(karaka) || (hof(lord) && [6,8,12].includes(hof(lord))) || conj(karaka,"Ketu") || conj(karaka,"Saturn");
      return warm && !distant ? "warm" : (distant && !warm ? "distant" : "mixed");
    };
    const siblingBonds = { younger: bondOf(thirdLord, "Mars"), elder: bondOf(eleventhLord, "Jupiter") };

    // Communication / skill edge (Mercury + benefics on the 3rd).
    const mercStrong = strong("Mercury") && !afflicted("Mercury");
    const beneficOn3 = [ "Jupiter","Venus","Mercury" ].some(b => hof(b)===3) || hof("Moon")===3;
    const communicationEdge = (mercStrong || beneficOn3)
      ? { level:"strong", note:"a real edge in communication — writing, teaching, media, advisory or commercial skill, winning through clarity rather than force" }
      : { level:"workable", note:"communication that strengthens with deliberate practice" };

    // 3rd-house OCCUPANTS (SOP Step 1.1) — malefics give Upachaya grit; Ketu an unconventional
    // fearlessness; benefics a diplomatic, persuasive voice.
    let thirdOccupants=null;
    const occ3=occOf(3);
    if(occ3.length){
      const mal=occ3.filter(p=>["Mars","Sun","Saturn","Rahu"].includes(p));
      const ben=occ3.filter(p=>["Jupiter","Venus","Mercury","Moon"].includes(p));
      if(occ3.includes("Ketu")) thirdOccupants={flavour:"unconventional", planets:occ3, note:"an unconventional courage — fearless in a real crisis, indifferent to routine competition, with spells of detachment or distance from a sibling"};
      else if(mal.length) thirdOccupants={flavour:"grit", planets:mal, note:"natural malefics in the 3rd are classically celebrated (Upachaya) — strong self-reliance, competitive grit and risk appetite, though they can add friction or distance with a younger sibling unless softened"};
      else if(ben.length) thirdOccupants={flavour:"diplomatic", planets:ben, note:"benefics in the 3rd give diplomatic, persuasive communication and warm sibling bonds — you prefer winning through clarity over confrontation"};
    }

    // D3 cross-link (SOP Step 2.1): where the D1 3rd lord lands in the Drekkana. In a D3 6/8/12 it
    // asks for clear boundaries and written agreements on early ventures or sibling partnerships.
    let d1ThirdLordInD3=null;
    try{
      if(vargaChart&&vargaChart.placements&&thirdLord&&vargaChart.placements[thirdLord]){
        const pp=vargaChart.placements[thirdLord];
        d1ThirdLordInD3={ planet:thirdLord, d3House:pp.house, d3Sign:pp.sign,
          dusthana:[6,8,12].includes(pp.house), strong:(pp.dignity==="Exalted"||pp.dignity==="Own sign"||[1,4,5,9,10,11].includes(pp.house)) };
      }
    }catch(_){}

    // ── D9 convergence (SOP: 3rd lord, Mars/Bhratrukaraka, 11th lord across the navamsha too).
    let d9Convergence=null;
    try{
      const d9li=V_SIGNS.indexOf(d9LagnaSign);
      if(d9li>=0 && d9Houses){
        const d9HouseOf=(p)=>{ for(let h=1;h<=12;h++){ if((d9Houses[h]||[]).includes(p))return h; } return null; };
        const d9Of=(p)=>{ const h=d9HouseOf(p); if(!h) return null; const s=V_SIGNS[(d9li+h-1)%12]; return { house:h, sign:s, dignity:vDig(p,s) }; };
        d9Convergence={ thirdLord:d9Of(thirdLord), mars:d9Of("Mars"), eleventhLord:d9Of(eleventhLord) };
      }
    }catch(_){}

    // ── fuller D3 (Drekkana) read: D3 Lagna, D3 3rd house/lord, and Mars in D3 (not only the D1
    //    3rd lord's D3 position, which stays as d1ThirdLordInD3 above).
    let d3=null;
    try{
      if(vargaChart&&vargaChart.lagnaSign&&vargaChart.placements){
        const d3li=V_SIGNS.indexOf(vargaChart.lagnaSign);
        const d3ThirdLord=SIGN_LORDS[V_SIGNS[(d3li+2)%12]];
        const d3H=(p)=>vargaChart.placements[p]&&vargaChart.placements[p].house;
        const d3ThirdOcc=Object.keys(vargaChart.placements).filter(p=>d3H(p)===3);
        d3={ d3Lagna:vargaChart.lagnaSign, d3ThirdLord,
          d3ThirdLordPlacement:(d3ThirdLord&&vargaChart.placements[d3ThirdLord])?vargaChart.placements[d3ThirdLord]:null,
          d3ThirdOccupants:d3ThirdOcc, marsInD3:vargaChart.placements.Mars||null };
      }
    }catch(_){}

    // ── self-effort vs friction differentiator (SOP Step 2): harmonious collaborative support
    //    (benefic / strong 3rd & 11th lords) vs independence forged through friction (Saturn/Rahu/Ketu
    //    on the courage axis, or a 6-8 angle between the 1st and 3rd lords).
    const oneThreeAngle = (hof(firstLord)&&hof(thirdLord)) ? (((hof(thirdLord)-hof(firstLord)+12)%12)+1) : null;
    const frictionForge = ["Saturn","Rahu","Ketu"].some(m=>hof(m)===3)
      || conj("Mars","Saturn") || conj("Mars","Rahu") || conj("Mars","Ketu")
      || (oneThreeAngle && [6,8].includes(oneThreeAngle)) || afflicted(thirdLord);
    const support = strong(thirdLord) || strong(eleventhLord) || ["Jupiter","Venus","Mercury"].some(b=>hof(b)===3);
    const effortMode = (frictionForge && !support)
      ? { mode:"forged", note:"independence forged through friction — early sibling distance or heavy self-reliance (a malefic on the 3rd house of drive, or a 6-8 tension between your lagna lord "+firstLord+" and your 3rd lord "+thirdLord+") becomes the very forge for bold, self-made initiative" }
      : support
      ? { mode:"support", note:"harmonious collaborative support — a strong or benefic 3rd lord ("+thirdLord+") or 11th lord ("+eleventhLord+") brings siblings, allies and peer networks who genuinely back your initiative" }
      : { mode:"mixed", note:"a mix of self-reliance and support — some ventures you carry solo, others are lifted by allies and peers" };

    // ── action/initiative timing drivers (SOP Step 3): the 3rd lord, Mars, and the D3 3rd lord —
    //    their dasha/antardasha are the prime windows for bold launches and skill mastery.
    const initiativeDrivers = [...new Set([thirdLord, "Mars", (d3&&d3.d3ThirdLord)].filter(Boolean))];

    // Convergence archetype (plain label for the reader).
    let archetype;
    if(courageChannel && courageChannel.mode==="self-enterprise" && (marsDrive.grade==="decisive"))
      archetype = "The Self-Made Trailblazer";
    else if(communicationEdge.level==="strong" && (courageChannel && courageChannel.mode!=="forged"))
      archetype = "The Strategic Communicator";
    else if(marsDrive.grade==="tested" || marsDrive.grade==="paced" || (courageChannel && courageChannel.mode==="forged"))
      archetype = "The Patient Builder of Courage";
    else archetype = "The Steady Initiator";

    return { courageChannel, marsDrive, siblingBonds, communicationEdge, thirdOccupants, d1ThirdLordInD3,
      d9Convergence, d3, effortMode, initiativeDrivers, archetype, thirdLord, eleventhLord };
  }catch(_){ return null; }
}
// ── Mother, Home & Emotional Peace domain depth (SOP D4) ─────────────────────
// The 4th-lord home matrix, Moon (Matrukaraka) emotional core, property/comfort outlook,
// relocation signal and the convergence archetype.
// Paksha Bala (lunar-phase strength): the Moon waxes (Shukla, strong) 0–180° ahead of the Sun and
// wanes (Krishna, inward) 180–360°. Reusable for mother (Matrukaraka), self and health.
function getPakshaBala(sunLon, moonLon){
  if(sunLon==null||moonLon==null) return null;
  const diff=(((moonLon-sunLon)%360)+360)%360; const waxing=diff<=180;
  return { angle:+diff.toFixed(1), waxing, phase: waxing?"Shukla Paksha (waxing)":"Krishna Paksha (waning)",
    note: waxing?"a waxing Moon — an emotionally strong, well-resourced inner baseline":"a waning Moon — a more inward, reflective emotional baseline that recharges best in quiet" };
}
function buildMotherDepth(d1P, d1LagnaSign, fourthLord, vargaChart, d1Degrees, ascLon, d9Houses, d9LagnaSign, compound){
  try{
    const hof=(p)=>d1P[p]&&d1P[p].house;
    const dig=(p)=>d1P[p]&&d1P[p].dignity;
    const sgn=(p)=>d1P[p]&&d1P[p].sign;
    const occOf=(h)=>Object.keys(d1P).filter(p=>p!=="Lagna"&&d1P[p].house===h);
    const strong=(p)=>{const d=dig(p),h=hof(p);return d==="Exalted"||d==="Own sign"||(h&&[1,4,7,10].includes(h));};
    const afflicted=(p)=>{const d=dig(p),h=hof(p);return d==="Debilitated"||(h&&[6,8,12].includes(h));};
    const conj=(a,b)=>{const ha=hof(a);return !!ha&&hof(b)===ha;};
    const MOVABLE=["Aries","Cancer","Libra","Capricorn"];

    // 4th-lord placement matrix → how home & security are channelled.
    const flH=hof(fourthLord);
    let homeChannel=null;
    if(flH){
      if([1,4,5,9,10].includes(flH)) homeChannel={mode:"anchored", note:"a deep emotional anchor, maternal support, and smooth acquisition of home and property"};
      else if([2,11].includes(flH)) homeChannel={mode:"asset-building", note:"real estate, family assets or home-based work that directly build wealth and financial stability"};
      else if([3,9,12].includes(flH)) homeChannel={mode:"relocating", note:"a true home built away from the birthplace — distance from the hometown (or mother) in adulthood is natural growth, not loss"};
      else if([6,8].includes(flH)) homeChannel={mode:"boundary", note:"domestic peace that asks for active boundary management — property, loans or maternal health reward patient, careful handling"};
      else homeChannel={mode:"steady", note:"a home life built steadily, without strong pull toward either rooting or moving"};
    }

    // Moon (Matrukaraka) — the maternal bond and emotional core.
    let emotionalCore;
    const moonStrong = strong("Moon") || ["Taurus","Cancer","Pisces"].includes(sgn("Moon"));
    if(conj("Moon","Saturn")) emotionalCore={grade:"duty-bound", note:"Moon with Saturn — a duty-bound, stoic mind (or a mother who carried heavy burdens); the growth is unlearning guilt around resting"};
    else if(conj("Moon","Rahu")) emotionalCore={grade:"sensitive", note:"Moon with Rahu — heightened sensitivity and over-thinking, with domestic peace that fluctuates; grounding routines steady it"};
    else if(conj("Moon","Ketu")) emotionalCore={grade:"withdrawn", note:"Moon with Ketu — deep intuition paired with inward withdrawal when overwhelmed; a dedicated quiet sanctuary at home is essential"};
    else if(moonStrong && !afflicted("Moon")) emotionalCore={grade:"resilient", note:"a strong Moon — deep emotional resilience, a nurturing maternal bond, and a natural ability to self-soothe"};
    else emotionalCore={grade:"tender", note:"a tender emotional core that steadies beautifully with routine, rest and a calm home base"};

    // Property / comfort outlook (benefics, Venus, Mars/Sun on the 4th).
    const beneOn4=["Jupiter","Venus"].some(b=>hof(b)===4)||hof("Mercury")===4;
    const heatOn4=hof("Mars")===4||hof("Sun")===4;
    let propertyOutlook;
    if(beneOn4) propertyOutlook={grade:"blessed", note:"a strong foundation of emotional warmth, comfortable housing and a peaceful later life"};
    else if(heatOn4) propertyOutlook={grade:"driven", note:"high energy in the home and a strong drive to acquire land and property — best softened by keeping debates cool at home"};
    else propertyOutlook={grade:"steady", note:"comfort that grows through deliberate, patient home-building"};

    const relocating = [3,9,12].includes(flH) || hof("Rahu")===4 || MOVABLE.includes(sgn("Moon"));

    // 4th-house OCCUPANTS (SOP Step 1.1) — Saturn = a duty-heavy home that builds durable property
    // later; Ketu = detachment from ancestral roots / a minimalist, observer stance at home.
    // (Benefic warmth and Mars/Sun heat are already in propertyOutlook; Rahu-restlessness in relocating.)
    let fourthOccupants=null;
    const occ4=occOf(4);
    if(occ4.includes("Saturn")) fourthOccupants={flavour:"duty", planets:["Saturn"], note:"Saturn in the 4th — a duty-heavy or emotionally restrained early home, and strong responsibility toward mother or family property; it builds durable real estate later, but asks you to consciously learn to relax at home"};
    else if(occ4.includes("Ketu")) fourthOccupants={flavour:"detached", planets:["Ketu"], note:"Ketu in the 4th — some detachment from ancestral roots, a minimalist or quiet home preference, or a feeling of being an observer within your own family; a dedicated private sanctuary matters"};

    // D4 cross-link (SOP Step 2.1): where the D1 4th lord lands in the Chaturthamsha. In a D4 6/8/12
    // it advises thorough legal due diligence on property and patience with relocation timelines.
    let d1FourthLordInD4=null;
    try{
      if(vargaChart&&vargaChart.placements&&fourthLord&&vargaChart.placements[fourthLord]){
        const pp=vargaChart.placements[fourthLord];
        d1FourthLordInD4={ planet:fourthLord, d4House:pp.house, d4Sign:pp.sign,
          dusthana:[6,8,12].includes(pp.house), strong:(pp.dignity==="Exalted"||pp.dignity==="Own sign"||[1,4,5,9,10].includes(pp.house)) };
      }
    }catch(_){}

    // ── 4th-house aspects + Jupiter's grace on the 4th / Moon (Patch 4.1 & 4.2).
    const fourthHouseAspects = Object.keys(d1P).filter(p=>p!=="Lagna"&&hof(p)!==4&&hof(p)&&aspectsHouse(p,hof(p),4))
      .map(p=>({ planet:p, fromHouse:hof(p), benefic:["Jupiter","Venus","Mercury","Moon"].includes(p) }));
    const jupiterGrace = (hof("Jupiter")===4) || (hof("Jupiter")&&aspectsHouse("Jupiter",hof("Jupiter"),4))
      || (hof("Jupiter")&&hof("Moon")&&aspectsHouse("Jupiter",hof("Jupiter"),hof("Moon")));

    // ── Paksha Bala (waxing/waning Moon) and the nakshatra dispositors of the 4th lord & Moon.
    const pakshaBala = getPakshaBala(d1Degrees&&d1Degrees.Sun, d1Degrees&&d1Degrees.Moon);
    const nakOfP=(p)=>{ const n=(compound&&compound.nakshatra||[]).find(x=>x.planet===p); return n?{nakshatra:n.nakshatra, starLord:n.lord, starLordHouse:(n.lordHouse!=null?n.lordHouse:null)}:null; };
    const nakshatra = { fourthLord: fourthLord?nakOfP(fourthLord):null, moon: nakOfP("Moon") };

    // ── Mars (Bhumikaraka — land/property) and Venus (vehicles & domestic comforts).
    const bhumikaraka = d1P.Mars ? { planet:"Mars", house:hof("Mars"), strong:(strong("Mars")&&!afflicted("Mars")),
      note:(strong("Mars")&&!afflicted("Mars"))?"Mars (Bhumikaraka, the significator of land) is well placed — a real capacity to acquire and hold property":"Mars (Bhumikaraka) asks for patience and clean paperwork around land and property" } : null;
    const vehicles = d1P.Venus ? { planet:"Venus", house:hof("Venus"), strong:(strong("Venus")&&!afflicted("Venus")),
      note:(strong("Venus")&&!afflicted("Venus"))?"Venus (vehicles and domestic comforts) is strong — conveyances and a pleasant, comfortable home come with relative ease":"Venus (comforts) steadies through deliberate effort toward a settled, pleasant home" } : null;

    // ── Fuller D4 (Patch 4.2): D4 lagna lord, D4 4th house/lord, Moon in D4, and the PRECISE D4 7th
    //    (external property partnerships/disputes) vs the 7th-FROM-4th = D4 10th (the home's surroundings).
    let d4=null;
    if(vargaChart&&vargaChart.lagnaSign&&vargaChart.placements){
      const d4li=V_SIGNS.indexOf(vargaChart.lagnaSign);
      const d4LagLord=SIGN_LORDS[vargaChart.lagnaSign];
      const d4FourthLord=SIGN_LORDS[V_SIGNS[(d4li+3)%12]];
      const d4H=(p)=>vargaChart.placements[p]&&vargaChart.placements[p].house;
      const occD4=(h)=>Object.keys(vargaChart.placements).filter(p=>d4H(p)===h);
      d4={ d4Lagna:vargaChart.lagnaSign, d4LagLord, d4LagLordPlacement:vargaChart.placements[d4LagLord]||null,
        d4FourthLord, d4FourthLordPlacement:vargaChart.placements[d4FourthLord]||null,
        d4FourthOccupants:occD4(4), d4Moon:vargaChart.placements.Moon||null,
        d4SeventhOccupants:occD4(7), d4TenthOccupants:occD4(10) };
    }

    // ── D12 (Dwadashamsha) maternal-lineage lens: the D12 4th = the mother's own lineage.
    let d12Lineage=null;
    try{
      const d12=buildVargaChart("D12", d1Degrees, ascLon);
      if(d12&&d12.lagnaSign&&d12.placements){
        const d12H=(p)=>d12.placements[p]&&d12.placements[p].house;
        const d12FourthOcc=Object.keys(d12.placements).filter(p=>d12H(p)===4);
        const d12MoonH=d12H("Moon");
        const ben=d12FourthOcc.some(p=>["Jupiter","Venus","Mercury"].includes(p)) || (d12MoonH&&[1,4,5,7,9,10].includes(d12MoonH));
        const mal=d12FourthOcc.some(p=>["Saturn","Rahu","Ketu","Mars"].includes(p)) || (d12MoonH&&[6,8,12].includes(d12MoonH));
        d12Lineage={ d12Lagna:d12.lagnaSign, fourthOccupants:d12FourthOcc, moonHouse:d12MoonH,
          tone:(ben&&!mal)?"blessed":(mal&&!ben)?"tending":"mixed",
          note:(ben&&!mal)?"the maternal lineage (the D12 4th) carries warmth and protective grace — strength that flows down the mother's line"
            :(mal&&!ben)?"the maternal lineage (the D12 4th) carries some inherited burden to tend with compassion — healed by conscious care, never carried as fault"
            :"the maternal lineage (the D12 4th) is of mixed inheritance — real warmth alongside patterns worth gently outgrowing" };
      }
    }catch(_){}

    // ── D9 convergence (4th lord + Moon dignity in the navamsha).
    let d9Convergence=null;
    try{
      const d9li=V_SIGNS.indexOf(d9LagnaSign);
      if(d9li>=0&&d9Houses){
        const d9HouseOf=(p)=>{ for(let h=1;h<=12;h++){ if((d9Houses[h]||[]).includes(p))return h; } return null; };
        const d9Of=(p)=>{ const h=d9HouseOf(p); if(!h)return null; const s=V_SIGNS[(d9li+h-1)%12]; return {house:h,sign:s,dignity:vDig(p,s)}; };
        d9Convergence={ fourthLord:fourthLord?d9Of(fourthLord):null, moon:d9Of("Moon") };
      }
    }catch(_){}

    // ── Emotional roots vs domestic responsibility (Patch 4.2): a Saturn/Rahu/Ketu weight on the 4th
    //    or Moon means early responsibility / self-reliance maturing into second-half consolidation,
    //    eased by Jupiter's grace or a cancelled debility (Neecha Bhanga).
    const nbCancel=(p)=>(compound&&compound.neechaBhanga||[]).some(nb=>nb.planet===p&&(nb.level==="full"||nb.level==="partial"));
    const heavyOn4OrMoon = ["Saturn","Rahu","Ketu"].some(m=> hof(m)===4 || conj("Moon",m)
      || (hof(m)&&hof("Moon")&&aspectsHouse(m,hof(m),hof("Moon"))) || (hof(m)&&aspectsHouse(m,hof(m),4)));
    const eased = jupiterGrace || nbCancel(fourthLord) || nbCancel("Moon");
    const rootsVsResponsibility = heavyOn4OrMoon
      ? { present:true, eased, note:"early life carries real domestic responsibility or emotional self-reliance (a heavier weight on the home-and-Moon axis)"+(eased?", eased by Jupiter's grace or a cancelled debility — it matures into a hard-won, self-built security and property consolidation in the second half":" — it matures into a consciously-chosen, self-built home and property consolidation in the second half, the reward for the early load") }
      : { present:false, note:"the home-and-emotional axis is relatively unburdened — security builds in a steadier, less effortful way" };

    // ── Home / property / maternal-care timing drivers (Patch 4.3): the 4th lord, Moon, the D4 4th &
    //    11th lords, and Venus — their dasha/antardasha favour home acquisition and domestic peace.
    const d4li2 = vargaChart&&vargaChart.lagnaSign ? V_SIGNS.indexOf(vargaChart.lagnaSign) : -1;
    const d4FourthLord2 = d4li2>=0 ? SIGN_LORDS[V_SIGNS[(d4li2+3)%12]] : null;
    const d4EleventhLord = d4li2>=0 ? SIGN_LORDS[V_SIGNS[(d4li2+10)%12]] : null;
    const homeDrivers=[...new Set([fourthLord,"Moon",d4FourthLord2,d4EleventhLord,"Venus"].filter(Boolean))];

    // Convergence archetype (plain label).
    let archetype;
    if((homeChannel&&homeChannel.mode==="relocating") || hof("Rahu")===4) archetype="The Self-Built Sanctuary";
    else if(emotionalCore.grade==="duty-bound" || [6,10].includes(flH)) archetype="The Devoted Caretaker";
    else if(propertyOutlook.grade==="blessed" && emotionalCore.grade==="resilient") archetype="Deeply Anchored & Home-Blessed";
    else if(emotionalCore.grade==="sensitive" || emotionalCore.grade==="withdrawn") archetype="Peace Found Within, Not Without";
    else archetype="The Steady Homebuilder";

    return { homeChannel, emotionalCore, propertyOutlook, relocating, fourthOccupants, d1FourthLordInD4,
      fourthHouseAspects, jupiterGrace, pakshaBala, nakshatra, bhumikaraka, vehicles, d4, d12Lineage,
      d9Convergence, rootsVsResponsibility, homeDrivers, archetype, fourthLord };
  }catch(_){ return null; }
}
// ── Children, Progeny & Parent-Child Bond domain depth (SOP D5) ──────────────
// Fertility PACING (never denial), 5th-house occupant flavour, 5th-lord bond channel, the
// Jupiter (Putrakaraka) cushion, and the convergence archetype. Ethical guardrails live in the
// writer: never infertility/denial from one chart, delay is pacing, medical reality works alongside.
const _FRUITFUL_SIGNS = ["Cancer","Scorpio","Pisces","Taurus"];
const _BARREN_SIGNS   = ["Aries","Leo","Virgo"];
const _WATER_SIGNS    = ["Cancer","Scorpio","Pisces"];
const _SENSITIVE_NAK  = ["Rohini","Ashlesha","Anuradha","Revati"];
function buildChildrenDepth(d1P, d1LagnaSign, fifthLord, d9Houses, d9LagnaSign, vargaChart, compound, gender){
  try{
    const li=V_SIGNS.indexOf(d1LagnaSign); if(li<0) return null;
    const signOfHouse=(h)=>V_SIGNS[(li+h-1)%12];
    const hof=(p)=>d1P[p]&&d1P[p].house;
    const dig=(p)=>d1P[p]&&d1P[p].dignity;
    const sgn=(p)=>d1P[p]&&d1P[p].sign;
    const strong=(p)=>{const d=dig(p),h=hof(p);return d==="Exalted"||d==="Own sign"||(h&&[1,4,5,9,10].includes(h));};
    const afflicted=(p)=>{const d=dig(p),h=hof(p);return d==="Debilitated"||(h&&[6,8,12].includes(h));};
    const conj=(a,b)=>{const ha=hof(a);return !!ha&&hof(b)===ha;};
    const on5=(p)=>hof(p)===5;

    // 5th-sign fertility & PACING (barren signs = later timing, never denial).
    const fifthSign=signOfHouse(5);
    let pacing;
    if(_FRUITFUL_SIGNS.includes(fifthSign)) pacing={grade:"supportive", note:"a naturally supportive, nurturing path to parenthood and a warm emotional bond with children"};
    else if(_BARREN_SIGNS.includes(fifthSign)) pacing={grade:"later-timing", note:"a later-timing pattern — career-first, or conscious/medical planning before parenthood; this is PACING, never denial"};
    else pacing={grade:"moderate", note:"a supportive pattern, often an intellectual or communicative parenting style"};

    // 5th-house occupant flavour.
    let occupant=null;
    if(["Jupiter","Venus","Mercury","Moon"].some(on5)) occupant={grade:"smooth", note:"a smooth conception path and a joyful, creative connection with children"};
    else if(on5("Saturn")) occupant={grade:"delayed", note:"a disciplined, duty-oriented approach and often later parenthood (around 30+) — delay, not denial"};
    else if(on5("Ketu")) occupant={grade:"karmic", note:"a karmic or unconventional path to parenthood, and often an independent, spiritually-minded child who needs room to grow"};
    else if(on5("Rahu")) occupant={grade:"intense", note:"an intense wish for children and sometimes modern/assisted or unconventional timing"};
    else if(on5("Mars")||on5("Sun")) occupant={grade:"protective", note:"high vitality and protective parenting — at its best leading strong-minded children through dialogue, not force"};

    // 5th-lord bond channel.
    const flH=hof(fifthLord);
    let bondChannel=null;
    if(flH){
      if([1,4,5,9,11].includes(flH)) bondChannel={mode:"fulfilling", note:"strong progeny promise, mutual support and deep fulfilment through children"};
      else if([2,10].includes(flH)) bondChannel={mode:"legacy", note:"children who positively shape family status, legacy and financial discipline"};
      else if([3,7,12].includes(flH)) bondChannel={mode:"independent", note:"children who chart independent paths early or settle far away (study/work abroad) — a respectful empty nest to prepare for"};
      else if([6,8].includes(flH)) bondChannel={mode:"patience", note:"patience around timing, mindful care during pregnancy, and releasing over-control as children mature"};
    }

    // Jupiter (Putrakaraka) cushion.
    let jupiter;
    const jStrong=strong("Jupiter")||["Cancer","Sagittarius","Pisces"].includes(sgn("Jupiter"));
    if(conj("Jupiter","Saturn")) jupiter={grade:"sacred", note:"Jupiter with Saturn — parenthood felt as a sacred responsibility, often later-timed"};
    else if(conj("Jupiter","Rahu")) jupiter={grade:"unconventional", note:"Jupiter with Rahu — unconventional or cross-cultural parenting values, sometimes with medical support"};
    else if(conj("Jupiter","Ketu")) jupiter={grade:"detached", note:"Jupiter with Ketu — the lesson of guiding a child without clinging to outcomes"};
    else if(jStrong && !afflicted("Jupiter")) jupiter={grade:"protective", note:"a strong Jupiter — the single greatest protective cushion, quietly easing most minor delays"};
    else jupiter={grade:"workable", note:"a workable Jupiter that strengthens with patience and grace"};

    // Convergence archetype.
    let archetype;
    const friction=(on5("Mars")||on5("Sun")||on5("Rahu")) && !jStrong;
    if(bondChannel && bondChannel.mode==="independent") archetype="Independent, Far-Flying Children";
    else if(pacing.grade==="later-timing" || (occupant && (occupant.grade==="delayed"||occupant.grade==="karmic"))) archetype="Conscious, Well-Timed Parenthood";
    else if(friction) archetype="Strong Wills, Led by Dialogue";
    else if((occupant && occupant.grade==="smooth") || jupiter.grade==="protective") archetype="A Joyful, Easy Bond";
    else archetype="A Steady Path to Family";

    // ── ALWAYS-ON SOP structural reads (Domain Patch 5) — gentle, pacing-framed, never clinical.
    // D9 maturation shift of the 5th lord & Jupiter (SOP Step 2.2).
    let d9Maturation=null;
    try{
      const d9li=V_SIGNS.indexOf(d9LagnaSign);
      if(d9li>=0&&d9Houses){
        const d9HouseOf=(p)=>{ for(let h=1;h<=12;h++){ if((d9Houses[h]||[]).includes(p))return h; } return null; };
        const d9dig=(p)=>{ const h=d9HouseOf(p); return h?vDig(p, V_SIGNS[(d9li+h-1)%12]):null; };
        const keys=[fifthLord,"Jupiter"].filter(Boolean);
        const strongD9=(p)=>{ const h=d9HouseOf(p), dd=d9dig(p); return (dd==="Exalted"||dd==="Own sign")||(h&&[1,4,5,7,9,10].includes(h)); };
        const weakD9=(p)=>{ const h=d9HouseOf(p); return h&&[6,8,12].includes(h); };
        if(keys.some(p=>afflicted(p)) && keys.some(p=>strongD9(p))) d9Maturation={dir:"rises", note:"early conception stress or youthful parenting anxiety matures into deep pride, stability and support from children as they grow"};
        else if(keys.some(p=>strong(p)) && keys.some(p=>weakD9(p))) d9Maturation={dir:"space", note:"smooth early childhood years that later ask for conscious emotional space and non-interference as children become independent adults"};
        else d9Maturation={dir:"steady", note:"a steady parent-child arc — the bond deepens gradually rather than through one dramatic turn"};
      }
    }catch(_){}

    // 9th house = Child Bhagyam (the 5th-from-5th): fortune and happiness THROUGH children.
    const _l9=houseLord(d1LagnaSign,9); const _l9h=hof(_l9);
    const ninthBhagyam = _l9h ? { ninthLord:_l9, house:_l9h, supportive:[1,4,5,9,10,11].includes(_l9h),
      note:[1,4,5,9,10,11].includes(_l9h)?"the 9th house (Child Bhagyam, the 5th-from-5th) is well placed — genuine fortune, pride and shared values flowing through your children"
        :[6,8,12].includes(_l9h)?"the 9th house (Child Bhagyam) asks for patience — the deeper fortune through children ripens later, through bridging generational or value differences"
        :"the 9th house (Child Bhagyam) is workable — values and fortune pass to children through steady, shared curiosity" } : null;

    // Delay vs DENIAL (SOP ethical guardrail + Patch #2): a delay signature WITH Jupiter/D7 support is
    // DELAYED / structured timing, never denial, and never a fertility verdict from one chart.
    const delaySignature = on5("Saturn")||on5("Ketu")||_BARREN_SIGNS.includes(fifthSign)||pacing.grade==="later-timing";
    const jupiterSupports = (jupiter.grade==="protective") || jStrong;
    const delayVsDenial = delaySignature ? { delayed:true, supported:jupiterSupports,
      note: jupiterSupports?"DELAYED / structured timing, NOT denial — a delay signature cushioned by a supportive Jupiter, which classically resolves well once the timing aligns (delay charts routinely succeed with modern medical support or adoption)"
        :"DELAYED / structured timing (career-first or conscious planning), NOT denial — to be read alongside the partner's chart and medical reality, never a fertility verdict from one chart" } : null;

    // Nakshatra star-lord gate (SOP Step 1.2): star-lords of the 5th lord & Jupiter in a kendra/
    // trikona/11th → early delays resolve cleanly.
    let starLordGate=null;
    try{
      const slOf=(p)=>{ const n=(compound&&compound.nakshatra||[]).find(x=>x.planet===p); return n?{nakshatra:n.nakshatra, starLord:n.lord, starLordHouse:(n.lordHouse!=null?n.lordHouse:null)}:null; };
      const details=[["5th lord",fifthLord],["Jupiter","Jupiter"]].map(([role,p])=>{ const i=p?slOf(p):null; return i?{role:(p==="Jupiter"?"Jupiter":role+" "+p),planet:p,...i}:null; }).filter(Boolean);
      const stable=details.filter(d=>d.starLordHouse!=null&&[1,4,5,7,9,10,11].includes(d.starLordHouse)).length;
      if(details.length) starLordGate={ stable:stable>=1, details,
        note:stable>=1?"the nakshatra star-lords of your progeny significators rest in supportive houses — early delays around children tend to resolve cleanly":"the nakshatra star-lords ask for patience — progeny themes settle a little later, through steady alignment" };
    }catch(_){}

    // 5th-house aspects (planets casting an aspect on the Putra Bhava).
    const fifthHouseAspects=Object.keys(d1P).filter(p=>p!=="Lagna"&&hof(p)&&hof(p)!==5&&aspectsHouse(p,hof(p),5)).map(p=>({planet:p, benefic:["Jupiter","Venus","Mercury","Moon"].includes(p)}));

    // D7 (Saptamsha) surfaced analysis for the D7 deep-dive section.
    let d7Analysis=null;
    try{
      if(vargaChart&&vargaChart.lagnaSign&&vargaChart.placements){
        const d7lag=vargaChart.lagnaSign;
        const d7LagLord=houseLord(d7lag,1), d7FifthLord=houseLord(d7lag,5);
        d7Analysis={ d7Lagna:d7lag, d7LagLord, d7LagLordPlacement:vargaChart.placements[d7LagLord]||null,
          d7FifthLord, d7FifthLordPlacement:vargaChart.placements[d7FifthLord]||null,
          d7FifthOccupants:Object.keys(vargaChart.placements).filter(p=>vargaChart.placements[p].house===5),
          d7Jupiter:vargaChart.placements.Jupiter||null, d7Venus:vargaChart.placements.Venus||null };
      }
    }catch(_){}

    // Timing drivers (Patch #3): the 5th lord, Jupiter (Putrakaraka), the 9th lord, and the D7 5th lord.
    const childDrivers=[...new Set([fifthLord,"Jupiter",_l9,(d7Analysis&&d7Analysis.d7FifthLord)].filter(Boolean))];

    const sopExtra={ d9Maturation, ninthBhagyam, delayVsDenial, starLordGate, fifthHouseAspects, d7Analysis, childDrivers };

    // ── CHILD TEMPERAMENT, EMOTIONAL SENSITIVITY & SPECIAL-CARE MODULE (SOP D5 Step 1.3) ──
    // Rotate the parent's chart (5th house = child's 1st/Ascendant) and read the 5th house/lord,
    // Moon and Mercury. Four temperament profiles. Profiles 1/2/4 are gentle and shown to BOTH
    // audiences. Profile 3 (special-care / non-linear development) is the SENSITIVE one: its RAW
    // reading is OWNER-ONLY and lifted to flags.childTemperamentOwner; the paid reader gets only a
    // brief, hopeful, NON-CLINICAL touch. Never a medical/clinical label in ANY edition — this is a
    // probability to explore with developmental/medical professionals, never a diagnosis.
    if(!ENABLE_CHILD_TEMPERAMENT){ return { pacing, occupant, bondChannel, jupiter, archetype, fifthLord, ...sopExtra }; }
    const nakOf=(p)=>{ const n=(compound&&compound.nakshatra||[]).find(x=>x.planet===p); return n?n.nakshatra:null; };
    const fifthLordSign=sgn(fifthLord);
    const waterOn5=_WATER_SIGNS.includes(fifthSign) || _WATER_SIGNS.includes(fifthLordSign);
    const moonLinked5=on5("Moon")||fifthLord==="Moon"||conj("Moon",fifthLord);
    const sensitiveNak=_SENSITIVE_NAK.includes(nakOf(fifthLord))||_SENSITIVE_NAK.includes(nakOf("Moon"));
    const combust=(p)=>(compound&&compound.combustion||[]).some(c=>c.planet===p);
    const rel=(a,b)=>{const ha=hof(a),hb=hof(b); if(!ha||!hb)return null; return ((hb-ha)+12)%12;};
    const shadashtak=(a,b)=>{const r=rel(a,b); return r===5||r===7;};
    const dwirdwadash=(a,b)=>{const r=rel(a,b); return r===1||r===11;};
    const linked5=(p)=>on5(p)||fifthLord===p||conj(p,fifthLord);
    const L=(h)=>houseLord(d1LagnaSign,h);

    const temperamentProfiles=[]; // client-safe (profiles 1,2,4)
    // Profile 1 — Deeply Empathetic & Emotionally Sensitive.
    if(waterOn5 || moonLinked5 || sensitiveNak){
      temperamentProfiles.push({ key:"empathetic", title:"Deeply empathetic and emotionally attuned",
        lever:"This child reads the emotional weather of the home. A calm tone, emotional validation and gentle, predictable routines reach them far better than raised voices or strict discipline." });
    }
    // Profile 2 — Sensory-Sensitive / Easily Overwhelmed.
    const sensory = conj("Moon","Rahu")||conj("Mercury","Rahu") || [6,8,12].includes(flH) || (L(12)&&on5(L(12))) || (conj("Moon","Saturn")&&moonLinked5);
    if(sensory){
      temperamentProfiles.push({ key:"sensory", title:"Sensitive to over-stimulation, quick to tire",
        lever:"Crowded schedules, loud environments and heavy academic pressure can overwhelm this child. Build in daily quiet downtime, keep screen-stimulation modest, and avoid over-packing extracurriculars." });
    }
    // Profile 4 — High-Energy / Intense & Reactive.
    const fireFifth=["Aries","Leo","Sagittarius"].includes(fifthSign);
    const highEnergy = ((on5("Mars")||on5("Sun")) && fireFifth && !(strong("Jupiter")||conj("Jupiter",fifthLord))) || conj(fifthLord,"Mars") || conj(fifthLord,"Rahu");
    if(highEnergy){
      temperamentProfiles.push({ key:"high-energy", title:"High-spirited, strong-willed and physically intense",
        lever:"Big feelings and strong drive that curdle into frustration if bottled up. Channel the energy through sport, outdoor movement and clear, respectful boundaries rather than force." });
    }

    // Profile 3 — Special-Care / Non-Linear Development (OWNER-GATED; 3+ converging categories).
    // Cat A — nodal & Saturn compression on the 5-11 axis / 5th / Jupiter.
    const nodeOn511=(on5("Rahu")&&hof("Ketu")===11)||(on5("Ketu")&&hof("Rahu")===11);
    const satNode=conj("Saturn","Rahu")||conj("Saturn","Ketu");
    const satNodeTouches=satNode && (on5("Saturn")||on5("Rahu")||on5("Ketu")||conj("Saturn",fifthLord)||conj("Saturn","Jupiter"));
    const catA=nodeOn511||satNodeTouches;
    // Cat B — Mercury (speech/nervous processing) or Moon sensitivity linked to the 5th.
    const mercAff = dig("Mercury")==="Debilitated"||combust("Mercury")||conj("Mercury","Saturn")||conj("Mercury","Rahu")||conj("Mercury","Ketu");
    const moonAff = dig("Moon")==="Debilitated"||conj("Moon","Saturn")||conj("Moon","Rahu")||conj("Moon","Ketu");
    const catB=(mercAff&&linked5("Mercury"))||(moonAff&&linked5("Moon"));
    // Cat C — dusthana link.
    const catC=[6,8,12].includes(flH) || [6,8,12].some(h=>{const l=L(h);return l&&hof(l)===5;});
    // Cat D — D7 / D9 confirmation.
    let catD=false; const d7why=[];
    try{
      if(vargaChart&&vargaChart.lagnaSign&&vargaChart.placements){
        const d7lag=vargaChart.lagnaSign;
        const d7LagLord=houseLord(d7lag,1), d7FifthLord=houseLord(d7lag,5);
        const d7h=(p)=>vargaChart.placements[p]&&vargaChart.placements[p].house;
        if([6,8,12].includes(d7h(d7LagLord))){ catD=true; d7why.push("the D7 Lagna lord "+d7LagLord+" falls in a D7 house of testing (6/8/12)"); }
        if([6,8,12].includes(d7h(d7FifthLord))){ catD=true; d7why.push("the D7 5th lord "+d7FifthLord+" falls in a D7 house of testing (6/8/12)"); }
      }
    }catch(_){}
    let jupWeakBoth=false;
    try{
      const jupWeakD1=afflicted("Jupiter")||dig("Jupiter")==="Debilitated";
      const d9HouseOf=(p)=>{ if(!d9Houses)return null; for(let h=1;h<=12;h++){ if((d9Houses[h]||[]).includes(p))return h; } return null; };
      const d9li=V_SIGNS.indexOf(d9LagnaSign); const jupD9h=d9HouseOf("Jupiter");
      const jupD9sign=(jupD9h&&d9li>=0)?V_SIGNS[(d9li+jupD9h-1)%12]:null;
      const jupWeakD9=(jupD9h&&[6,8,12].includes(jupD9h))||(jupD9sign&&vDig("Jupiter",jupD9sign)==="Debilitated");
      jupWeakBoth=jupWeakD1&&jupWeakD9;
      if(jupWeakBoth){ catD=true; }
    }catch(_){}

    const specialFactors=[];
    if(catA) specialFactors.push(nodeOn511?"the Rahu–Ketu nodal axis falls across the 5th–11th":"Saturn sits tightly with a node touching the 5th house, the 5th lord or Jupiter");
    if(catB) specialFactors.push(mercAff&&linked5("Mercury")?"Mercury (speech and nervous processing) is under strain and linked to the 5th":"the Moon is afflicted and linked to the 5th");
    if(catC) specialFactors.push([6,8,12].includes(flH)?("the 5th lord "+fifthLord+" sits in a house of testing (6/8/12)"):"a 6/8/12 lord occupies the 5th");
    if(catD) specialFactors.push(d7why.length?d7why.join("; "):"Jupiter (the progeny significator) is weak in both the birth chart and the D9");
    const specialCount=[catA,catB,catC,catD].filter(Boolean).length;
    const specialCare=specialCount>=3;

    // CLIENT-SAFE brief, hopeful touch (paid) — no clinical label, no raw factor list.
    const temperament={
      profiles:temperamentProfiles,
      extraSupport: specialCare ? {
        present:true,
        touch:"Some threads here suggest a child whose growth may unfold on its own non-linear rhythm rather than a standard peer checklist, and whose early years can ask for extra patience and attentive care. This is nothing to fear — met with calm routines, early supportive attention where it helps, and room to shine in their own way, these children flourish and often carry a distinctive, gifted spark." }
        : { present:false }
    };

    // Mother's-chart / Father's-chart polarity filter (gender-aware, gentle, client-safe).
    let parentPolarity=null;
    const g=(gender||"").toLowerCase();
    if(g==="female"||g==="f"){
      const fires=shadashtak("Moon",fifthLord)||dwirdwadash("Moon",fifthLord)||((conj("Moon","Rahu")||conj("Moon","Saturn"))&&(on5("Rahu")||on5("Saturn")||conj("Saturn",fifthLord)));
      if(fires) parentPolarity={ lens:"mother",
        note:"Your maternal intuition runs especially strong — a real gift, and one that asks you to steady your own nervous system first, so you can hold a sensitive child without absorbing their anxiety, and protect yourself from caregiver burnout." };
    } else if(g==="male"||g==="m"){
      const childWaterSig=waterOn5||moonLinked5||on5("Ketu");
      const fatherForce=(on5("Sun")||on5("Mars")||on5("Saturn"))||conj(fifthLord,"Sun")||conj(fifthLord,"Mars")||conj(fifthLord,"Saturn");
      if(fatherForce&&childWaterSig) parentPolarity={ lens:"father",
        note:"With a tender, feeling-led child in the picture, your steadiest move as a father is unhurried listening before offering solutions — and letting go of rigid comparisons to other children's timelines." };
    }
    if(parentPolarity) temperament.parentPolarity=parentPolarity;

    // Owner-only candid special-care reading (lifted to flags.childTemperamentOwner by caller).
    const ownerTemperament = specialCare ? {
      present:true, count:specialCount, factors:specialFactors,
      archetype:"High-Sensitivity / Specialized-Care Child (3+ factor convergence)",
      reading:"Three or more markers converge toward a non-linear developmental rhythm / specialized-care indication. Frame empathetically for the parent — NEVER a clinical or medical label, NEVER a diagnosis. This is a probability to confirm against D7/D9 and to explore with developmental and medical professionals, alongside the child's own chart; emphasise early supportive therapies where helpful, sensory-friendly routines, and the child's unique visual/artistic/intuitive gifts (check Venus/benefics in D7)." }
      : null;

    // D7 cross-link (SOP Phase 2.1): where the D1 5th lord lands in the Saptamsha. Cited in the
    // why-box alongside the D7 5th-house occupant so both D7 signals are surfaced.
    let d1FifthLordInD7=null;
    try{
      if(vargaChart&&vargaChart.placements&&fifthLord&&vargaChart.placements[fifthLord]){
        const pp=vargaChart.placements[fifthLord];
        d1FifthLordInD7={ planet:fifthLord, d7House:pp.house, d7Sign:pp.sign,
          dusthana:[6,8,12].includes(pp.house) };
      }
    }catch(_){}

    return { pacing, occupant, bondChannel, jupiter, archetype, fifthLord, d1FifthLordInD7, temperament, ownerTemperament, ...sopExtra };
  }catch(_){ return null; }
}

// ── Health, Vitality & Well-Being domain depth (SOP D6) ──────────────────────
// The constitutional layer on top of the shared engine. ABSOLUTE guardrails (enforced here and
// in the writer): never a disease diagnosis, never a life-span/death statement, never specific
// diet/calorie numbers — only constitutional TENDENCIES, anatomical STRESS ZONES, and preventive
// CARE WINDOWS. Maraka (2/7) is physical-care vigilance, never mortality.
const _FIRE_SIGNS  = ["Aries","Leo","Sagittarius"];
const _EARTH_SIGNS = ["Taurus","Virgo","Capricorn"];
const _AIR_SIGNS   = ["Gemini","Libra","Aquarius"];
const _WATER_SIGNS_H = ["Cancer","Scorpio","Pisces"];
const _MOVABLE = ["Aries","Cancer","Libra","Capricorn"];
const _FIXED   = ["Taurus","Leo","Scorpio","Aquarius"];
const _DUAL    = ["Gemini","Virgo","Sagittarius","Pisces"];
// Dr. Charak planetary-humour weights (primary +2, secondary +1). Mercury is tri-doshic.
const _PLANET_DOSHA = {
  Sun:{pitta:2}, Mars:{pitta:2}, Saturn:{vata:2}, Jupiter:{kapha:2},
  Moon:{kapha:2, vata:1}, Venus:{vata:1, kapha:1}, Mercury:{tri:1},
  Rahu:{vata:1}, Ketu:{pitta:1}
};
const _ELEMENT_DOSHA = (sign)=> _FIRE_SIGNS.includes(sign) ? "pitta"
  : _AIR_SIGNS.includes(sign) ? "vata"
  : (_EARTH_SIGNS.includes(sign)||_WATER_SIGNS_H.includes(sign)) ? "kapha" : null;
// Kalapurusha (cosmic body) — each SIGN governs a body zone (head→feet). Used for anatomical
// localization: the body area a planet's SIGN points to, per classical medical astrology. (The
// earlier drekkana-third approximation mislabelled zones — e.g. an 8th-lord in Libra reads as the
// kidneys/lower-back, not the chest.)
const _SIGN_BODY = {
  Aries:"head, brain and eyes", Taurus:"face, throat and neck",
  Gemini:"shoulders, arms, lungs and nervous system", Cancer:"chest, ribcage and stomach",
  Leo:"heart, upper back and spine", Virgo:"abdomen, intestines and digestion",
  Libra:"kidneys, lower back and lumbar region", Scorpio:"pelvis, reproductive and excretory organs",
  Sagittarius:"hips, thighs and liver", Capricorn:"knees, joints, bones and skin",
  Aquarius:"calves, ankles and circulation", Pisces:"feet, lymphatic system and immunity"
};
const _DOSHA_PROFILE = {
  pitta:{ name:"Pitta", nature:"sharp digestion, high metabolic heat and strong drive",
    tendencies:"acidity or inflammation, skin or liver heat, eye strain, and burnout under sustained overwork",
    care:"cooling, anti-inflammatory habits, pacing intense work in sprints with real recovery, and regular preventive screening" },
  vata:{ name:"Vata", nature:"quick nervous reflexes and mental agility",
    tendencies:"anxiety or restlessness, irregular sleep, dryness or bloating in digestion, joint or nerve tension, and adrenal fatigue",
    care:"steady sleep hygiene, warm and grounding meals, a predictable routine, and digital downtime before bed" },
  kapha:{ name:"Kapha", nature:"strong physical endurance and calm steadiness",
    tendencies:"a slower metabolism, respiratory or sinus congestion, fluid retention, or stagnation without regular movement",
    care:"daily movement and stimulation, lighter and warmer food habits, and keeping the routine active" }
};
// ── Yogini Dasha (36-year cycle) — secondary health overlay on the Vimshottari windows (SOP D6
// Phase 5). Eight yoginis in fixed order with 1..8-year spans; the starting yogini is
// ((birth-nakshatra# + 3) mod 8) and the first span is pro-rated by the Moon's progress through its
// nakshatra, exactly like Vimshottari. Benefic yoginis (Dhanya/Siddha/Bhadrika/Mangala) = smooth
// recovery; watch yoginis (Ulka/Sankata/Bhramari) overlapping a Vimshottari watch window = a
// stronger preventive-audit signal. Clock-driven: auto-advances as time passes.
const _YOGINI = [
  { name:"Mangala",  planet:"Moon",    yrs:1, tone:"benefic" },
  { name:"Pingala",  planet:"Sun",     yrs:2, tone:"mixed"   },
  { name:"Dhanya",   planet:"Jupiter", yrs:3, tone:"benefic" },
  { name:"Bhramari", planet:"Mars",    yrs:4, tone:"watch"   },
  { name:"Bhadrika", planet:"Mercury", yrs:5, tone:"benefic" },
  { name:"Ulka",     planet:"Saturn",  yrs:6, tone:"watch"   },
  { name:"Siddha",   planet:"Venus",   yrs:7, tone:"benefic" },
  { name:"Sankata",  planet:"Rahu",    yrs:8, tone:"watch"   }
];
function buildYoginiDasha(moonLon, birthDate){
  try{
    if(moonLon==null) return null;
    const birthMs = birthDate ? new Date(birthDate).getTime() : null;
    if(birthMs==null || isNaN(birthMs)) return null;
    const nakSpan = 360/27;
    const nakNum = Math.floor((((moonLon%360)+360)%360)/nakSpan) + 1;   // 1..27
    let r = (nakNum + 3) % 8;                                            // 0..7
    const startIdx = (r===0) ? 7 : (r-1);                               // 0-based into _YOGINI
    const portion = ((moonLon%nakSpan)+nakSpan)%nakSpan / nakSpan;      // fraction of nakshatra traversed
    const yrMs = 365.2425*24*3600*1000;
    const seq=[]; let cur=birthMs;
    for(let i=0;i<16;i++){                                               // ~2 cycles (72 yrs) is ample
      const y=_YOGINI[(startIdx+i)%8];
      const span = (i===0 ? y.yrs*(1-portion) : y.yrs) * yrMs;
      seq.push({ name:y.name, planet:y.planet, tone:y.tone, start:cur, end:cur+span });
      cur+=span;
    }
    const now=Date.now();
    const md = seq.find(s=>now>=s.start && now<s.end) || null;
    if(!md) return null;
    // sub-period (AD): the current MD subdivided into the same 8-yogini order, pro-rated by span.
    const mdYrs=_YOGINI.find(y=>y.name===md.name).yrs; const mdLen=md.end-md.start;
    const mdStartIdx=_YOGINI.findIndex(y=>y.name===md.name);
    let ac=md.start, adNow=null;
    for(let i=0;i<8;i++){ const y=_YOGINI[(mdStartIdx+i)%8]; const adLen=mdLen*(y.yrs/36); if(now>=ac&&now<ac+adLen){ adNow={name:y.name,planet:y.planet,tone:y.tone}; break; } ac+=adLen; }
    return {
      current:{ name:md.name, planet:md.planet, tone:md.tone, endYear:new Date(md.end).getFullYear() },
      sub: adNow,
      note:"the Yogini cycle is currently in "+md.name+" ("+md.planet+")"+(adNow?(" / "+adNow.name):"")
    };
  }catch(_){ return null; }
}
function buildHealthDepth(d1P, d1LagnaSign, firstLord, d9Houses, d9LagnaSign, d1Degrees, ascLon, gulika, moonLon, birthDate){
  try{
    const li=V_SIGNS.indexOf(d1LagnaSign); if(li<0) return null;
    const signOfHouse=(h)=>V_SIGNS[(li+h-1)%12];
    const hof=(p)=>d1P[p]&&d1P[p].house;
    const dig=(p)=>d1P[p]&&d1P[p].dignity;
    const sgn=(p)=>d1P[p]&&d1P[p].sign;
    const L=(h)=>houseLord(d1LagnaSign,h);
    const strong=(p)=>{const d=dig(p),h=hof(p);return d==="Exalted"||d==="Own sign"||(h&&[1,4,5,9,10].includes(h));};
    const afflicted=(p)=>{const d=dig(p),h=hof(p);return d==="Debilitated"||(h&&[6,8,12].includes(h))||!!(d1P[p]&&d1P[p].combust)||!!(d1P[p]&&d1P[p].retro);};
    const conj=(a,b)=>{const ha=hof(a);return !!ha&&hof(b)===ha;};
    const occ=(h)=>Object.keys(d1P).filter(p=>p!=="Lagna"&&hof(p)===h);
    const MAL=["Saturn","Mars","Rahu","Ketu","Sun"];

    // ── Tri-Dosha (auto Prakriti) — scores from the 1st house (sign + occupants), 1st lord, Moon,
    //    and malefics loading the 1st/6th axis. Primary +2, secondary +1; sign element contributes.
    const score={pitta:0, vata:0, kapha:0}; let triTouch=false;
    const addPlanet=(p, w=1)=>{ const m=_PLANET_DOSHA[p]; if(!m)return; for(const k of Object.keys(m)){ if(k==="tri"){triTouch=true; continue;} score[k]+=m[k]*w; } };
    const addSign=(sign, w=1)=>{ const d=_ELEMENT_DOSHA(sign); if(d) score[d]+=w; };
    addSign(signOfHouse(1), 2);                       // 1st-house sign element
    for(const p of occ(1)) addPlanet(p, 1.5);         // 1st-house occupants
    if(firstLord){ addPlanet(firstLord, 1.5); addSign(sgn(firstLord), 1); } // 1st lord
    addPlanet("Moon", 1); addSign(sgn("Moon"), 1);    // Moon (constitution)
    for(const h of [1,6]){ for(const p of occ(h)){ if(MAL.includes(p)) addPlanet(p, 1); } } // malefics on 1/6 axis
    if(hof("Mercury")===1||firstLord==="Mercury") triTouch=true;
    const ranked=Object.entries(score).sort((a,b)=>b[1]-a[1]);
    const dominant=ranked[0][0], second=ranked[1][0];
    const close=(ranked[0][1]-ranked[1][1])<=1.5;     // dual-dosha when top two are near
    const prakriti={
      dominant, second, close, triTouch,
      scores:{pitta:+score.pitta.toFixed(1), vata:+score.vata.toFixed(1), kapha:+score.kapha.toFixed(1)},
      profile:_DOSHA_PROFILE[dominant],
      secondProfile: close ? _DOSHA_PROFILE[second] : null,
      note:(close
        ? ("a blended "+_DOSHA_PROFILE[dominant].name+"–"+_DOSHA_PROFILE[second].name+" constitution")
        : ("a "+_DOSHA_PROFILE[dominant].name+"-leaning constitution"))
        + (triTouch ? ", with a tri-doshic sensitivity (Mercury) that reacts quickly when the nervous system is overstimulated" : "")
    };

    // ── Sign-modality duration rule (how imbalances behave), from the 1st and 6th signs.
    const modOf=(sign)=> _MOVABLE.includes(sign)?"movable": _FIXED.includes(sign)?"fixed": _DUAL.includes(sign)?"dual":null;
    const mod1=modOf(signOfHouse(1)), mod6=modOf(signOfHouse(6));
    const modMix=mod1===mod6?mod1:(mod1+"/"+mod6);
    const modalityNote = (m)=> m==="movable"?"imbalances tend to arise suddenly and clear quickly once addressed"
      : m==="fixed"?"tendencies build slowly and can linger unless daily habits are upgraded and kept"
      : m==="dual"?"patterns tend to fluctuate or recur, tied closely to stress and changes in routine"
      : "a mixed rhythm — some imbalances pass quickly, others ask for steady habit change";
    const modality={ first:mod1, sixth:mod6, note:modalityNote(mod1||mod6) };

    // ── Immune shield — 1st lord + Sun/Moon strength and functional nature.
    const flStrong=firstLord&&strong(firstLord)&&!afflicted(firstLord);
    const flFn=firstLord?functionalStatus(firstLord,d1LagnaSign):"N";
    const benefAspect=["Jupiter","Venus"].some(b=>{const hb=hof(b);const h1=hof(firstLord);return hb&&h1&&aspectsHouse(b,hb,1);});
    let immune;
    if((flStrong||flFn==="Y"||benefAspect)&&!afflicted(firstLord||"")) immune={grade:"resilient", note:"a strong baseline stamina, good tissue repair and a quick bounce-back from fatigue"};
    else if(firstLord&&afflicted(firstLord)) immune={grade:"sensitive", note:"a more sensitive constitution whose energy dips when sleep, meal timing or emotional boundaries slip — it responds very well to steady routine"};
    else immune={grade:"steady", note:"a workable baseline that rewards consistent rhythm and preventive care"};
    const sunMoon={ sun: strong("Sun")?"steady structural vitality (heart, spine, eyes, bones)":"vitality that asks for protection through rest and routine",
                    moon: afflicted("Moon")?"a sensitive nervous system and emotional rhythm — sleep and calm matter greatly":"a steady emotional and nervous rhythm" };

    // ── D1 -> D9 maturation shift (second-half vitality).
    const d9HouseOf=(p)=>{ if(!d9Houses)return null; for(let h=1;h<=12;h++){ if((d9Houses[h]||[]).includes(p))return h; } return null; };
    const d9li=V_SIGNS.indexOf(d9LagnaSign);
    const d9Sign=(p)=>{ const h=d9HouseOf(p); return (h&&d9li>=0)?V_SIGNS[(d9li+h-1)%12]:null; };
    const d9Strong=(p)=>{ const h=d9HouseOf(p),s=d9Sign(p); return (h&&[1,4,5,7,9,10].includes(h))||(s&&(V_EX[p]===s||(V_OWN[p]||[]).includes(s))); };
    const d9Weak=(p)=>{ const h=d9HouseOf(p),s=d9Sign(p); return (h&&[6,8,12].includes(h))||(s&&V_DE[p]===s); };
    let maturation;
    const flD1Weak=firstLord&&afflicted(firstLord), flD9Strong=firstLord&&d9Strong(firstLord);
    const flD1Strong=firstLord&&flStrong, flD9Weak=firstLord&&d9Weak(firstLord);
    if((flD1Weak||afflicted("Moon"))&&(flD9Strong||d9Strong("Moon"))) maturation={dir:"rises", note:"an early-life sensitivity that matures into steadier stamina and disciplined self-care from the late 30s onward"};
    else if(flD1Strong&&(flD9Weak||d9Weak("Moon"))) maturation={dir:"protect-peak", note:"high youthful energy that can tempt you to skip sleep or diet in your 20s — the chart asks for conscious lifestyle upgrades in the late 30s and 40s"};
    else maturation={dir:"steady", note:"a fairly steady constitutional arc that rewards consistent habits across the decades"};

    // ── Anatomical localization (Kalapurusha by SIGN) + 22nd Drekkana (8th lord) watch.
    //    The body zone of a planet is the area its SIGN governs; the Kharesh (8th-lord) zone is read
    //    from the sign the 8th lord occupies (e.g. Libra -> kidneys/lower back), NOT a drekkana-third.
    let bodyZones=null, kharesh=null;
    try{
      const d3=buildVargaChart("D3", d1Degrees, ascLon);
      const zoneOfSign=(s)=> s ? _SIGN_BODY[s] : null;
      const constitutionZone=_SIGN_BODY[signOfHouse(1)];          // the ascendant's own body area
      const eighthLord=L(8);
      const eighthSign=signOfHouse(8);                            // the natal 8th house sign
      const z8=zoneOfSign(sgn(eighthLord)) || zoneOfSign(eighthSign);  // natal 8th-lord constitutional zone
      bodyZones={ constitutionZone, eighthLord, eighthSign, watchZone:z8 };
      // 22nd Drekkana (Kharesh) = the lord of the 8th HOUSE OF THE D3 (Drekkana) chart — NOT the
      // natal 8th lord. Classically the 22nd drekkana falls in the 8th sign from the D3 lagna, and
      // its sign-lord is the Kharesh (e.g. Virgo 18.6° -> D3 lagna Capricorn -> 8th = Leo -> Sun,
      // not the natal 8th lord Mars). Preventive-checkup window during its dasha; anatomical zone
      // from the sign the Kharesh occupies. Framed as rest/screening, never a diagnosis.
      if(d3&&d3.lagnaSign){
        const d3EighthSign=V_SIGNS[(V_SIGNS.indexOf(d3.lagnaSign)+7)%12];
        const khareshLord=V_LORD[d3EighthSign];
        if(khareshLord){
          const kzone=zoneOfSign(sgn(khareshLord))||zoneOfSign(d3EighthSign)||z8;
          kharesh={ planet:khareshLord, d3EighthSign, d1Sign:sgn(khareshLord),
            d3Sign:(d3.placements&&d3.placements[khareshLord]&&d3.placements[khareshLord].sign)||null, zone:kzone,
            note:"When the 22nd-Drekkana lord ("+khareshLord+", the D3 8th-house ruler) period runs, treat the "+(kzone||"relevant")+" area as a calm preventive-check and rest window — vigilance and screening, never alarm" };
        }
      }
    }catch(_){}

    // ── 64th Navamsha trigger — the 4th sign from the Moon in D9; its lord + occupants are the
    //    key preventive-care dasha triggers.
    let navamsha64=null;
    try{
      const moonD9h=d9HouseOf("Moon");
      if(moonD9h&&d9li>=0){
        const n64h=((moonD9h+4-1-1)%12)+1;            // 4th house from the D9 Moon
        const n64Sign=V_SIGNS[(d9li+n64h-1)%12];
        const ruler=V_LORD[n64Sign];
        const occupants=(d9Houses&&d9Houses[n64h])?d9Houses[n64h].slice():[];
        navamsha64={ sign:n64Sign, ruler, occupants,
          note:"the 64th-Navamsha triggers ("+[ruler].concat(occupants).filter((v,i,a)=>v&&a.indexOf(v)===i).join(", ")+") mark the dasha windows that most reward preventive care" };
      }
    }catch(_){}

    // ── D12 (Dwadashamsha) — light family-pattern awareness (never a diagnosis).
    let inherited=null;
    try{
      const d12=buildVargaChart("D12", d1Degrees, ascLon);
      if(d12&&d12.houses){
        const loaded=[1,6].some(h=>(d12.houses[h]||[]).some(p=>MAL.includes(p)));
        inherited={ note: loaded
          ? "a few family-pattern areas worth gentle, early preventive screening (awareness, not destiny — lifestyle still leads)"
          : "no strong inherited-pattern emphasis — most of the picture is lifestyle-led and well within your hands" };
      }
    }catch(_){}

    // ── Health axes for the recurring lesson (1-7 self-care vs over-extending; 6-12 grind vs rest).
    const nodeOrSat=(h)=>occ(h).some(p=>["Rahu","Ketu","Saturn"].includes(p));
    const axis17 = nodeOrSat(1)||nodeOrSat(7) || (firstLord&&afflicted(firstLord));
    const axis612 = occ(6).some(p=>["Rahu","Mars"].includes(p)) || occ(12).some(p=>["Ketu","Rahu","Saturn"].includes(p));
    let recurringFocus;
    if(axis612 && occ(12).some(p=>["Rahu","Saturn"].includes(p))) recurringFocus={axis:"6-12", lesson:"mental over-processing at night — the lesson is a structured wind-down ritual to protect deep sleep, letting the body truly switch off"};
    else if(axis612) recurringFocus={axis:"6-12", lesson:"a habit of pushing through fatigue until the body forces a pause — the lesson is building rest in before you hit empty"};
    else if(axis17) recurringFocus={axis:"1-7", lesson:"saying yes to others' demands at the quiet cost of your own stamina — the lesson is embodied boundaries, treating rest as a non-negotiable duty"};
    else recurringFocus={axis:"rhythm", lesson:"rhythm over intensity — steady sleep, hydration and moderate movement build far more lasting vitality than crash efforts or extremes"};

    // ── D30 (Trimshamsha) vulnerability filter — malefic clustering in the D30 1st/6th/8th advises
    //    ergonomic care, defensive habits and avoiding burnout. Preventive emphasis, never a verdict.
    let vulnerability=null;
    try{
      const d30=buildVargaChart("D30", d1Degrees, ascLon);
      if(d30&&d30.placements){
        const d30h=(p)=>d30.placements[p]&&d30.placements[p].house;
        const inStress=["Saturn","Mars","Rahu","Ketu"].filter(p=>[1,6,8].includes(d30h(p)));
        if(inStress.length>=2) vulnerability={grade:"heightened", planets:inStress,
          note:"the D30 stress chart gathers "+inStress.join(", ")+" in its testing houses — a cue for ergonomic care, defensive travel/driving habits and avoiding extreme physical burnout (preventive emphasis, never a prediction)"};
        else if(inStress.length===1) vulnerability={grade:"mild", planets:inStress,
          note:"a single stress marker ("+inStress[0]+") in the D30 — ordinary preventive care covers it"};
        else vulnerability={grade:"calm", planets:[],
          note:"the D30 stress chart is relatively calm — no special vulnerability clustering"};
      }
    }catch(_){}

    // ── Gulika / Mandi — the shadow sub-point placed by house, a Saturn-like localized stress spot.
    let gulikaPoint=null;
    try{
      if(gulika&&gulika.sign){
        const gi=V_SIGNS.indexOf(gulika.sign);
        if(gi>=0){ const gHouse=(((gi-li)%12)+12)%12+1; const withP=occ(gHouse);
          gulikaPoint={ sign:gulika.sign, house:gHouse, withPlanets:withP,
            note:"Gulika (the shadow sub-point) sits in your "+ordinalD(gHouse)+" house"+(withP.length?(", alongside "+withP.join(", ")):"")+" — a Saturn-like spot that simply rewards steady routine and gentle preventive attention in that area, never a cause for alarm" };
        }
      }
    }catch(_){}

    // ── Yogini Dasha overlay (secondary preventive-window confirmation).
    let yogini=null; try{ yogini=buildYoginiDasha(moonLon, birthDate); }catch(_){}

    // ── Convergence archetype.
    let archetype;
    const sunStrong=strong("Sun"), jupAsp=["Jupiter"].some(b=>{const hb=hof(b);return hb&&(aspectsHouse("Jupiter",hb,1)||hof("Moon")===hof("Jupiter"));});
    const highDrive=(strong("Sun")||strong("Mars"))&&[1,6,10].some(h=>occ(h).some(p=>["Sun","Mars","Rahu"].includes(p)));
    if(flStrong&&sunStrong&&(jupAsp||d9Strong(firstLord))) archetype="High Resilience & Fast Recovery";
    else if(dominant==="vata"&&[1,6,8,12].some(h=>occ(h).some(p=>["Moon","Mercury","Saturn","Rahu"].includes(p)))) archetype="Nervous-System & Sleep-Sensitive";
    else if(dominant==="pitta"&&highDrive) archetype="Metabolic & Burnout Watch-Point";
    else if(maturation.dir==="rises"||(dominant==="kapha"&&(flD1Weak||!flStrong))) archetype="Second-Half Vitality Upgrade";
    else archetype="Steady Constitution, Habit-Led";

    return { prakriti, modality, immune, sunMoon, maturation, bodyZones, kharesh, navamsha64, inherited, vulnerability, gulikaPoint, yogini, recurringFocus, archetype, firstLord };
  }catch(_){ return null; }
}

// ── Wealth, Assets & Financial Flow domain depth (SOP D8) ────────────────────────
// D1 earning/retention + D2 Hora polarity + D4 asset gate + D9 maturation + Indu Lagna + the money
// axes. ABSOLUTE guardrails (here and in the writer): never a guaranteed return, a specific amount,
// a stock/fund tip, or a "you will be rich/poor" verdict — classical tendencies, risk temperament
// and financial-hygiene guidance only, always deferring to a licensed financial advisor.
const _KALA = { Sun:30, Moon:16, Mars:6, Mercury:8, Jupiter:10, Venus:12, Saturn:1 }; // Indu/Kala values
function buildWealthDepth(d1P, d1LagnaSign, secondLord, d9Houses, d9LagnaSign, d1Degrees, ascLon, compound){
  try{
    const li=V_SIGNS.indexOf(d1LagnaSign); if(li<0) return null;
    const signOfHouse=(h)=>V_SIGNS[(li+h-1)%12];
    const hof=(p)=>d1P[p]&&d1P[p].house;
    const dig=(p)=>d1P[p]&&d1P[p].dignity;
    const sgn=(p)=>d1P[p]&&d1P[p].sign;
    const L=(h)=>houseLord(d1LagnaSign,h);
    const occ=(h)=>Object.keys(d1P).filter(p=>p!=="Lagna"&&hof(p)===h);
    const strong=(p)=>{const d=dig(p),h=hof(p);return p&&(d==="Exalted"||d==="Own sign"||(h&&[1,4,5,7,9,10,11].includes(h)));};
    const afflicted=(p)=>{const d=dig(p),h=hof(p);return p&&(d==="Debilitated"||(h&&[6,8,12].includes(h)));};
    const conj=(a,b)=>{const ha=hof(a);return !!ha&&hof(b)===ha;};
    const BEN=["Jupiter","Venus","Mercury","Moon"], MAL=["Saturn","Mars","Rahu","Ketu","Sun"];
    const l2=secondLord||L(2), l11=L(11), l5=L(5), l9=L(9), l1=L(1);

    // ── Dhana yogas — interlocks among the 1/2/5/9/11 lords (conjunction, exchange, pipeline).
    const dhanaLords=[["1st",l1],["2nd",l2],["5th",l5],["9th",l9],["11th",l11]];
    const dhanaYogas=[]; const seen=new Set();
    const _hn={"1st":1,"2nd":2,"5th":5,"9th":9,"11th":11};
    for(let i=0;i<dhanaLords.length;i++) for(let j=i+1;j<dhanaLords.length;j++){
      const [na,pa]=dhanaLords[i], [nb,pb]=dhanaLords[j]; if(!pa||!pb||pa===pb) continue;
      const key=[pa,pb].sort().join(); if(seen.has(key)) continue;
      const ha=hof(pa), hb=hof(pb);
      if(conj(pa,pb)){ const h=hof(pa); const kt=[1,4,5,7,9,10].includes(h);
        dhanaYogas.push("the "+na+" and "+nb+" lords ("+pa+" and "+pb+") join in the "+ordinalD(h)+(kt?" — a Dhana yoga in an angle/trine":"")); seen.add(key); }
      else if(ha&&hb && sgn(pa)===signOfHouse(_hn[dhanaLords[j][0]]) && sgn(pb)===signOfHouse(_hn[dhanaLords[i][0]])){
        // Parivartana (sign exchange) between the two houses.
        dhanaYogas.push("a sign-exchange (Parivartana) between the "+na+" and "+nb+" lords ("+pa+" and "+pb+") — a strong, reciprocal wealth link"); seen.add(key); }
      else if(ha&&hb && aspectsHouse(pa,ha,hb) && aspectsHouse(pb,hb,ha)
              && ![6,8,12].includes(ha) && ![6,8,12].includes(hb)
              && ([1,4,5,7,9,10,11].includes(ha)||[1,4,5,7,9,10,11].includes(hb))){
        // Mutual graha-drishti (SOP: "conjunction, mutual aspect, or exchange") — counted only when
        // it forms in a Kendra/Trikona/11th and neither lord sits in a dusthana (the SOP qualifier).
        dhanaYogas.push("a mutual aspect between the "+na+" and "+nb+" lords ("+pa+" and "+pb+") — a Dhana link reaching across the chart"); seen.add(key); }
    }
    const pipeline = (l2&&hof(l2)===11) || (l11&&hof(l11)===2);
    if(pipeline) dhanaYogas.push("a direct income-to-savings pipeline — your 2nd and 11th rulers ("+l2+" and "+l11+") connect, so monthly income converts cleanly into lasting savings");
    const engineStrong = (strong(l2)||occ(2).some(p=>BEN.includes(p))) && (strong(l11)||occ(11).some(p=>BEN.includes(p)));
    const earningEngine = { grade: dhanaYogas.length>=2||engineStrong ? "strong" : dhanaYogas.length===1 ? "workable" : "modest",
      note: dhanaYogas.length>=2||engineStrong ? "a genuinely strong earning-and-accumulation engine — the chart supports building real net worth"
        : dhanaYogas.length===1 ? "a workable earning engine that rewards consistency and one or two deliberate wealth habits"
        : "an earning engine that builds steadily through effort and discipline rather than windfalls" };

    // ── Earning vs retention balance (2nd/11th vs 6th/12th).
    const l12=L(12), l6=L(6);
    const highIncome = strong(l11)||occ(11).some(p=>BEN.includes(p));
    const leakage = afflicted(l2) || (l11&&hof(l11)===12) || occ(2).some(p=>["Rahu","Mars"].includes(p)) || occ(12).some(p=>["Rahu","Mars"].includes(p));
    const saturnOn2or11 = conj("Saturn",l2)||conj("Saturn",l11)||hof("Saturn")===2||hof("Saturn")===11||aspectsHouse("Saturn",hof("Saturn"),2)||aspectsHouse("Saturn",hof("Saturn"),11);
    let retention;
    if(highIncome && leakage) retention={ mode:"high-income-leakage", note:"strong earning power paired with a tendency for money to slip away — impulsive spending, lifestyle creep or unplanned outflows. Automated, pay-yourself-first saving is the single highest-leverage habit for this chart" };
    else if(saturnOn2or11 && !afflicted(l2)) retention={ mode:"slow-build-retention", note:"Saturn's touch on the money houses makes early earning feel gradual, but disciplined saving compounds powerfully — net worth builds substantially after the mid-30s" };
    else retention={ mode:"balanced", note:"a reasonably balanced flow between earning and retention — steady habits keep it healthy" };

    // ── Investment & risk temperament.
    const steadyBase = (strong(l2)||strong(L(4))||strong(l9)) && (strong("Saturn")||strong("Jupiter"));
    const tacticalBase = (strong("Mercury")||strong("Rahu")) && [5,8,11].some(h=>occ(h).some(p=>["Mercury","Rahu"].includes(p))||[l5,L(8),l11].includes("Mercury")||[l5,L(8),l11].includes("Rahu"));
    const specCaution = (l5&&[6,8,12].includes(hof(l5))) || ((conj("Rahu",l5)||conj("Ketu",l5)||hof("Rahu")===5||hof("Ketu")===5) && !aspectsHouse("Jupiter",hof("Jupiter"),5));
    let investmentStyle;
    if(steadyBase) investmentStyle={ type:"steady-compounder", note:"best suited to steady compounding — index or blue-chip equity, real estate, fixed income and business cash flow reward you far more than fast trades" };
    else if(tacticalBase) investmentStyle={ type:"tactical", note:"a sharp analytical eye for markets, trading or asymmetric opportunities — provided you keep strict position-sizing and never bet the emergency fund" };
    else investmentStyle={ type:"measured", note:"a measured, learn-as-you-go investor — simple, automated, diversified vehicles suit you better than anything complex or leveraged" };
    investmentStyle.speculationCaution = !!specCaution;
    if(specCaution) investmentStyle.cautionNote = "a genuine caution flag against leveraged speculation, F&O/derivatives and lending without collateral — favour a strong emergency buffer and conservative allocation";

    // ── D2 (Hora) polarity — Sun Hora (self-earned/authority) vs Moon Hora (networks/public flow).
    const horaOf=(p)=>{ const deg=d1Degrees&&d1Degrees[p]; if(deg==null)return null; const s=Math.floor((((deg%360)+360)%360)/30), w=((deg%30)+30)%30, odd=(s%2===0), first=w<15; return (odd?first:!first)?"Sun":"Moon"; };
    const dhanaPlanets=[...new Set([l2,l11,l9,"Jupiter","Venus"].filter(Boolean))];
    let sunH=0, moonH=0; for(const p of dhanaPlanets){ const h=horaOf(p); if(h==="Sun")sunH++; else if(h==="Moon")moonH++; }
    const horaPolarity={ sunCount:sunH, moonCount:moonH,
      lean: sunH>moonH?"Sun":moonH>sunH?"Moon":"balanced",
      note: sunH>moonH?"wealth is built through personal authority, direct leadership and self-reliant execution (Sun Hora)"
        : moonH>sunH?"wealth flows through public trust, client networks, service ecosystems and adaptability (Moon Hora)"
        : "a dual-engine of wealth — active leadership income plus passive/network income (a balanced Hora split)" };

    // ── D4 (Chaturthamsha) asset gate — do D4 2/4/11 hold strong benefics / dignified lords?
    let d4Asset=null;
    try{
      const d4=buildVargaChart("D4", d1Degrees, ascLon);
      if(d4&&d4.houses){
        let score=0; for(const h of [2,4,11]){ const occh=d4.houses[h]||[]; if(occh.some(p=>BEN.includes(p))) score++; if(occh.some(p=>{const dg=d4.placements[p]&&d4.placements[p].dignity; return dg==="Exalted"||dg==="Own sign";})) score++; }
        d4Asset={ grade: score>=3?"strong":score>=1?"moderate":"light",
          note: score>=3?"the D4 (asset chart) is well-supported — cash flow converts reliably into durable fixed assets (property, equity, family wealth)"
            : score>=1?"the D4 shows workable asset-building — deliberate, patient accumulation turns income into holdings"
            : "the D4 asks for extra intentionality to convert income into fixed assets — automate it rather than leaving it to chance" };
      }
    }catch(_){}

    // ── D1 -> D9 wealth maturation.
    const d9HouseOf=(p)=>{ if(!d9Houses)return null; for(let h=1;h<=12;h++){ if((d9Houses[h]||[]).includes(p))return h; } return null; };
    const d9li=V_SIGNS.indexOf(d9LagnaSign);
    const d9Sign=(p)=>{ const h=d9HouseOf(p); return (h&&d9li>=0)?V_SIGNS[(d9li+h-1)%12]:null; };
    const d9Strong=(p)=>{ const h=d9HouseOf(p),s=d9Sign(p); return p&&((h&&[1,4,5,7,9,10,11].includes(h))||(s&&(V_EX[p]===s||(V_OWN[p]||[]).includes(s)))); };
    const d9Weak=(p)=>{ const h=d9HouseOf(p),s=d9Sign(p); return p&&((h&&[6,8,12].includes(h))||(s&&V_DE[p]===s)); };
    const keyWealth=[l2,l11,"Jupiter"].filter(Boolean);
    const d1Weak=keyWealth.some(p=>afflicted(p)), d1StrongAny=keyWealth.some(p=>strong(p));
    const d9StrongAny=keyWealth.some(p=>d9Strong(p)), d9WeakAny=keyWealth.some(p=>d9Weak(p));
    let maturation;
    if(d1Weak && d9StrongAny) maturation={ dir:"rises", note:"modest or fluctuating finances in the 20s and early 30s give way to a real financial rise and asset security in the second half of life — the early pressure was structural pacing, not a verdict" };
    else if(d1StrongAny && d9WeakAny) maturation={ dir:"protect-peak", note:"strong early earning power that rewards conservative preservation and avoiding over-leverage after about 40 — bank the peak years deliberately" };
    else maturation={ dir:"steady", note:"a fairly steady wealth arc that rewards consistent saving and investing across the decades" };

    // ── Indu Lagna (special prosperity point) + fortification.
    let induLagna=null;
    try{
      const moonSignName=sgn("Moon"); const l9Lagna=houseLord(d1LagnaSign,9), l9Moon=moonSignName?houseLord(moonSignName,9):null;
      if(l9Lagna&&l9Moon&&_KALA[l9Lagna]!=null&&_KALA[l9Moon]!=null&&moonSignName){
        let rem=(_KALA[l9Lagna]+_KALA[l9Moon])%12; if(rem===0) rem=12;
        const mi=V_SIGNS.indexOf(moonSignName); const induIdx=(mi+rem-1)%12; const induSign=V_SIGNS[induIdx];
        const induHouse=((induIdx-li)%12+12)%12+1;
        const occI=occ(induHouse);
        const fortified = occI.some(p=>BEN.includes(p)&&!afflicted(p)) || occI.some(p=>dig(p)==="Exalted") || [1,4,5,7,9,10,11].includes(induHouse);
        induLagna={ sign:induSign, house:induHouse, fortified, occupants:occI,
          note: fortified?"your Indu Lagna (the special prosperity point) is fortified — a strong capacity for wealth accumulation when its periods run"
            :"your Indu Lagna is workable — prosperity builds through its ruling periods with deliberate effort" };
      }
    }catch(_){}

    // ── D9 6th-house COMPETITIVE-WEALTH lift (Vipareeta-style, SOP D8 D9 nuance). When the D9 Lagna
    //    lord and/or the D9 9th lord sit in the D9 6th house in Friend / Own / Exalted dignity, the
    //    6th's "obstacles & service" reading inverts into a competitive problem-solving / advisory
    //    EARNING strength — winning by solving hard problems — not merely struggle. Balances the
    //    maturation read, which otherwise treats a D9-6th significator as plain weakness.
    let d9SixthLift=null;
    try{
      if(d9li>=0 && d9Houses){
        const d9LagLord=V_LORD[d9LagnaSign];
        const d9NinthLord=V_LORD[V_SIGNS[(d9li+8)%12]];
        const d9Sixth=(d9Houses[6]||[]);
        const goodDig=(p)=>{ const s=d9Sign(p); if(!s)return false; return V_EX[p]===s || ["own","friend"].includes(natRelation(p,s)); };
        const lifters=[["D9 Ascendant lord",d9LagLord],["D9 9th lord",d9NinthLord]]
          .filter(([role,p])=> p && d9Sixth.includes(p) && goodDig(p));
        if(lifters.length){
          const names=[...new Set(lifters.map(l=>l[1]))];
          d9SixthLift={ planets:names, both:(lifters.length>=2 && names.length>=2),
            note:(lifters.length>=2 && names.length>=2
                 ? "both your D9 Ascendant lord and D9 9th lord ("+names.join(" and ")+") sit well-dignified in the navamsha 6th house"
                 : "your "+lifters[0][0]+" ("+lifters[0][1]+") sits well-dignified in the navamsha 6th house")
              +" — the classical competitive-victory / problem-solving wealth signature: strong probability of earning by SOLVING hard problems (advisory, consulting, litigation, turnarounds, specialised service), so this placement is a source of income and resilience, not merely obstacles" };
        }
      }
    }catch(_){}

    // ── Recurring money lesson (2-8 security vs upheaval; 6-12 debt vs spending; Saturn patience).
    const on=(p,h)=>hof(p)===h;
    const jH=hof("Jupiter"), satH=hof("Saturn");
    const saturnWealthFriction = conj("Saturn",l2)||conj("Saturn",l11)||conj("Saturn","Jupiter")
      || (satH && (aspectsHouse("Saturn",satH,2)||aspectsHouse("Saturn",satH,11)||(jH&&aspectsHouse("Saturn",satH,jH))));
    let recurringFocus;
    if(on("Rahu",2)||on("Ketu",8)) recurringFocus={ axis:"2-8", lesson:"the pull to chase rapid financial status or shortcuts while the emergency reserve goes neglected — the lesson is boring, automated security built before the next big swing" };
    else if(on("Ketu",2)||on("Rahu",8)) recurringFocus={ axis:"2-8", lesson:"under-pricing your own value or staying detached from money until an unexpected expense forces structure — the lesson is owning your worth and building the buffer early" };
    else if((occ(6).some(p=>MAL.includes(p))&&occ(12).some(p=>MAL.includes(p))) || (l6&&[2,12].includes(hof(l6))) || (l12&&hof(l12)===2)) recurringFocus={ axis:"6-12", lesson:"separating productive asset-debt (home, business) from lifestyle or emotional spending — and keeping every loan on written terms" };
    else if(saturnWealthFriction) recurringFocus={ axis:"saturn-patience", lesson:"Saturn's touch on your money houses sets the lesson of compounding patience — wealth here grows like an oak, not a lottery ticket, rewarding automated saving over trying to time the market" };
    else recurringFocus={ axis:"compounding-patience", lesson:"rhythm over timing — steady, automated saving and patient compounding build far more here than chasing fast wins" };

    // ── Money axes (SOP Phase 3, MANDATORY) — the 2-8 (earned security vs sudden upheaval) and 6-12
    //    (debt vs spending) relationships, ALWAYS computed from the 2nd/8th and 6th/12th lords + nodes
    //    so the writer cannot default to the generic nodal axis in place of the money axes.
    const l8=L(8);
    const relH=(a,b)=>{const ha=hof(a),hb=hof(b); if(!ha||!hb)return null; return ((hb-ha)+12)%12;};
    const angleName=(a,b)=>{const r=relH(a,b); if(r==null)return null; if(r===0)return "conjunct"; if(r===6)return "opposite across the 2-8 style axis"; if(r===5||r===7)return "in a 6-8 (shadashtak) angle"; if(r===1||r===11)return "in a 2-12 (dwirdwadash) angle"; return "linked across the chart";};
    let axis28Note;
    const nodeOn28 = on("Rahu",2)||on("Ketu",2)||on("Rahu",8)||on("Ketu",8);
    if(on("Rahu",2)||on("Ketu",8)) axis28Note="chasing rapid financial status or shortcuts while the emergency reserve is neglected — ring-fence a boring, automated buffer before the next big swing";
    else if(on("Ketu",2)||on("Rahu",8)) axis28Note="under-pricing your own worth or staying detached from money until an unexpected expense forces structure — own your value and build the buffer early";
    else if(l8&&hof(l8)===2) axis28Note="your 8th ruler ("+l8+") sits in the 2nd of savings — sudden expenses, taxes or shared obligations can periodically pull on personal reserves; keep your emergency fund ring-fenced from joint ventures and uncollateralized loans";
    else if(l2&&hof(l2)===8) axis28Note="your 2nd ruler ("+l2+") sits in the 8th — personal savings tie into shared or transformational finances; keep clear, written boundaries on joint money";
    else { const an=angleName(l2,l8); axis28Note = (an&&an!=="linked across the chart") ? ("your 2nd and 8th rulers ("+l2+" and "+l8+") sit "+an+" — keep earned savings clearly separated from sudden or shared outflows") : "earned security is reasonably insulated from sudden upheavals — a standard emergency buffer keeps this axis calm"; }
    let axis612Note;
    const sixMal=occ(6).some(p=>MAL.includes(p)), twelveMal=occ(12).some(p=>MAL.includes(p));
    if(sixMal&&twelveMal) axis612Note="both the debt (6th) and outflow (12th) houses carry pressure — separate productive asset-debt from lifestyle spending, and put every loan in writing with clear collateral";
    else if(l6&&[2,12].includes(hof(l6))) axis612Note="your 6th ruler ("+l6+") of loans ties into the money/outflow houses — stay deliberate about leverage and keep debt productive, never lifestyle-driven";
    else axis612Note="the debt-and-expense axis is workable — the habit to protect is separating asset-debt (home, business) from emotional or lifestyle spending";
    const moneyAxes={ axis28:{ nodeInvolved:nodeOn28, l2, l8, note:axis28Note }, axis612:{ l6, l12, note:axis612Note } };

    // ── Nakshatra star-lord gate (2nd lord, 11th lord, Jupiter dispositors in kendra/trikona/11th).
    let nakshatraGate=null;
    try{
      const nakLordHouseOf=(p)=>{ const n=(compound&&compound.nakshatra||[]).find(x=>x.planet===p); return n?(n.lordHouse!=null?n.lordHouse:null):null; };
      const checks=[l2,l11,"Jupiter"].filter(Boolean).map(p=>nakLordHouseOf(p)).filter(h=>h!=null);
      const stableCount=checks.filter(h=>[1,4,5,7,9,10,11].includes(h)).length;
      if(checks.length) nakshatraGate={ stable: stableCount>=2,
        note: stableCount>=2?"the nakshatra dispositors of your money significators rest in strong houses — wealth stabilises reliably once it is built"
          :"the nakshatra dispositors ask for steadier financial routines to hold gains in place" };
    }catch(_){}

    // ── Convergence archetype. "Steady Wealth Builder" is a HIGH-convergence label (SOP Phase 4),
    //    so it requires genuine agreement across D1 (yogas), D9 (fortified) and D4 (strong assets) —
    //    a meaningful minority, not a default.
    let archetype;
    const d1Yoga = dhanaYogas.length>=2 || (dhanaYogas.length>=1 && (strong("Jupiter")||strong("Saturn")));
    if(d1Yoga && d9StrongAny && d4Asset && d4Asset.grade==="strong") archetype="The Steady Wealth Builder";
    else if(highIncome && leakage) archetype="High Cash-Flow, Leakage Watch-Point";
    else if(maturation.dir==="rises") archetype="Second-Half Financial Breakthrough";
    else if(specCaution || (l6&&hof(l6)===2)) archetype="Speculation & Debt Sensitivity";
    else archetype="Steady, Habit-Led Accumulation";

    return { earningEngine, dhanaYogas, pipeline, retention, investmentStyle, horaPolarity, d4Asset,
      maturation, induLagna, d9SixthLift, recurringFocus, moneyAxes, nakshatraGate, archetype, secondLord:l2, eleventhLord:l11 };
  }catch(_){ return null; }
}
// Father, Fortune & Life Purpose depth (SOP D9). D1 Bhagya (9th house/lord) + Sun (Pitrukaraka)
// paternal bond → D12 (Dwadashamsha) lineage lens + D9 (Navamsha) dharma maturation → the 3-9 and
// Sun-Saturn lineage axes + the fixed-lagna Badhaka "earned grace" note → Bhagyodaya timing drivers
// → convergence archetype. ninthLord = the caller's house-lord (house 9). vargaChart = the D12.
// GUARDRAIL: never a certainty about the father's health, lifespan or death, and never a dated
// mortality window — the paternal note is undated, structural, and framed as proactive care only.
function buildFortuneDepth(d1P, d1LagnaSign, ninthLord, d9Houses, d9LagnaSign, vargaChart, compound){
  try{
    const li=V_SIGNS.indexOf(d1LagnaSign); if(li<0) return null;
    const hof=(p)=>d1P[p]&&d1P[p].house;
    const dig=(p)=>d1P[p]&&d1P[p].dignity;
    const sgn=(p)=>d1P[p]&&d1P[p].sign;
    const L=(h)=>houseLord(d1LagnaSign,h);
    const occ=(h)=>Object.keys(d1P).filter(p=>p!=="Lagna"&&hof(p)===h);
    const strong=(p)=>{const d=dig(p),h=hof(p);return p&&(d==="Exalted"||d==="Own sign"||(h&&[1,4,5,7,9,10,11].includes(h)));};
    const afflicted=(p)=>{const d=dig(p),h=hof(p);return p&&(d==="Debilitated"||(h&&[6,8,12].includes(h)));};
    const conj=(a,b)=>{const ha=hof(a);return !!ha&&hof(b)===ha;};
    const BEN=["Jupiter","Venus","Mercury","Moon"], MAL=["Saturn","Mars","Rahu","Ketu"];
    const l9=ninthLord||L(9), l10=L(10), l1=L(1), l3=L(3);

    // ── Phase 1.1 — the 9th house (Bhagya Bhava): occupants + aspecting planets, classified.
    const ninthOcc=occ(9);
    const ninthAspectedBy=["Jupiter","Saturn","Mars","Sun","Rahu","Ketu","Venus","Mercury","Moon"]
      .filter(p=>hof(p)&&hof(p)!==9&&aspectsHouse(p,hof(p),9));
    const bhagyaBaseline=(()=>{
      const benIn9=ninthOcc.filter(p=>BEN.includes(p)&&!afflicted(p));
      if(benIn9.length) return { grade:"strong", note:"natural benefics ("+benIn9.join(", ")+") grace the 9th of fortune — a strong baseline of luck (Bhagya), supportive mentors, a love of higher learning, and a graceful recovery from setbacks", drivers:benIn9 };
      if(ninthOcc.includes("Saturn")) return { grade:"earned", note:"Saturn in the 9th makes fortune self-made — it arrives through sustained integrity, duty and hard work rather than easy windfalls, and tends to compound strongly in the second half of life", drivers:["Saturn"] };
      if(ninthOcc.includes("Sun")||ninthOcc.includes("Mars")) return { grade:"principled", note:"the 9th carries a principled, independent worldview and a strong paternal/authority imprint — early ideological friction with a father-figure matures into mutual respect", drivers:ninthOcc.filter(p=>["Sun","Mars"].includes(p)) };
      if(ninthOcc.includes("Rahu")) return { grade:"unconventional", note:"Rahu in the 9th points to an unconventional philosophy, cross-cultural education or travel, and a drive to question inherited tradition to forge a personal truth", drivers:["Rahu"] };
      if(ninthOcc.includes("Ketu")) return { grade:"spiritual", note:"Ketu in the 9th suggests deep innate spiritual wisdom, detachment from dogmatic ritual, and finding teachers through quiet inner resonance rather than institutions", drivers:["Ketu"] };
      // empty 9th → judged by the 9th lord + aspects
      const benAsp=ninthAspectedBy.filter(p=>BEN.includes(p));
      if(benAsp.length) return { grade:"supported", note:"the 9th of fortune is supported by the aspect of "+benAsp.join(", ")+" — grace tends to arrive through mentorship and well-timed guidance", drivers:benAsp };
      return { grade:"neutral", note:"the 9th of fortune reads as a working-ground rather than a ready gift — luck responds to intentional alignment with your own values and good counsel", drivers:[] };
    })();

    // ── Phase 1.1 — the 9th lord placement matrix (Bhagya routing).
    const l9h=hof(l9);
    const ninthLordPlacement=(()=>{
      if(!l9h) return null;
      if([1,4,5,9,10].includes(l9h)) return { band:"high", house:l9h, note:"your 9th lord ("+l9+") sits in the "+ordinalD(l9h)+" — high Bhagya, with fortune aligned directly to your core identity and action in the world" };
      if([2,11].includes(l9h)) return { band:"prosperity", house:l9h, note:"your 9th lord ("+l9+") sits in the "+ordinalD(l9h)+" — fortune, higher learning and paternal lineage feed directly into financial prosperity" };
      if([3,7,12].includes(l9h)) return { band:"away", house:l9h, note:"your 9th lord ("+l9+") sits in the "+ordinalD(l9h)+" — fortune awakens through travel, relocation, partnerships or foreign/spiritual environments away from the birthplace" };
      if([6,8].includes(l9h)) return { band:"tested", house:l9h, note:"your 9th lord ("+l9+") sits in the "+ordinalD(l9h)+" — luck feels tested early and asks you to work through ideological or paternal friction before fortune opens more smoothly" };
      return { band:"neutral", house:l9h, note:"your 9th lord ("+l9+") sits in the "+ordinalD(l9h)+" house" };
    })();

    // ── Dharma-Karmadhipati Yoga: the 9th and 10th lords linked (conjunction, exchange or mutual
    //    aspect), in a kendra/trikona, neither in a dusthana — values aligned with worldly action.
    const signOfHouse=(h)=>V_SIGNS[(li+h-1)%12];
    let dharmaKarmadhipati=null;
    if(l9&&l10&&l9!==l10){
      const h9=hof(l9), h10=hof(l10);
      const linked = conj(l9,l10)
        || (h9&&h10 && sgn(l9)===signOfHouse(10) && sgn(l10)===signOfHouse(9))
        || (h9&&h10 && aspectsHouse(l9,h9,h10) && aspectsHouse(l10,h10,h9));
      const clean = h9&&h10 && ![6,8,12].includes(h9) && ![6,8,12].includes(h10) && ([1,4,5,7,9,10].includes(h9)||[1,4,5,7,9,10].includes(h10));
      if(linked&&clean) dharmaKarmadhipati={ present:true, lords:[l9,l10], note:"a Dharma-Karmadhipati yoga — your 9th and 10th lords ("+l9+" and "+l10+") are linked, so personal values and worldly success tend to reinforce each other; purpose and career pull in the same direction" };
    }

    // ── Phase 1.2 — the Sun (Pitrukaraka) & the paternal bond.
    const sunH=hof("Sun"), sunSign=sgn("Sun"), sunDig=dig("Sun");
    const sunStrong = sunDig==="Exalted"||sunDig==="Own sign"||(sunH&&[1,4,5,7,9,10].includes(sunH))||aspectsHouse("Jupiter",hof("Jupiter"),sunH);
    const sunSaturn = conj("Sun","Saturn")|| (sunH&&hof("Saturn")&&(aspectsHouse("Saturn",hof("Saturn"),sunH)));
    const sunNode = conj("Sun","Rahu")||conj("Sun","Ketu");
    const sunAfflicted = sunDig==="Debilitated"||(sunH&&[6,8,12].includes(sunH))||sunSaturn||sunNode;
    const sunBond=(()=>{
      if(sunSaturn) return { tone:"reserved", pattern:"Sun-Saturn", note:"a Sun-Saturn thread in the paternal field — a generational gap, high expectations or emotional reserve with the father early on, which heals as you step into your own mature authority" };
      if(sunNode) return { tone:"unconventional", pattern:"Sun-node", note:"a Sun-node (Pitru/Grahan) thread — an unconventional paternal dynamic, some physical or emotional distance, and a quiet task of healing and reshaping the lineage going forward" };
      if(sunStrong&&!sunAfflicted) return { tone:"supportive", pattern:"strong-Sun", note:"a dignified, supportive paternal bond and a clear sense of personal purpose — the Sun gives steady inner authority to draw on" };
      if(sunAfflicted) return { tone:"pressured", pattern:"pressured-Sun", note:"the Sun carries some pressure, so the paternal bond or your sense of authority asks for conscious tending — it strengthens as you claim your own voice" };
      return { tone:"workable", pattern:"neutral-Sun", note:"a workable paternal bond and a sense of purpose that clarifies with time and lived experience" };
    })();

    // ── Nakshatra star-lord gate (dispositors of the 9th lord and the Sun in kendra/trikona/11th →
    //    paternal and fortune blocks resolve in adulthood).
    let nakshatraGate=null;
    try{
      const nakInfo=(p)=>{ const n=(compound&&compound.nakshatra||[]).find(x=>x.planet===p); return n?{nakshatra:n.nakshatra, starLord:n.lord, starLordHouse:(n.lordHouse!=null?n.lordHouse:null)}:null; };
      // The SOP's star-lord gate names the actual nakshatra + star-lord of BOTH the 9th lord and the
      // Sun, so the writer can cite them (not just an abstract 'dispositors rest well' line).
      // role label carries the planet (e.g. "9th lord Mars") so it is self-contained — a bare
      // "9th lord" would read as an unnamed-lord reference.
      const details=[["9th lord",l9],["the Sun","Sun"]].map(([lbl,p])=>{ const info=p?nakInfo(p):null; return info?{role:(p==="Sun"?"the Sun":lbl+" "+p),planet:p,...info}:null; }).filter(Boolean);
      const stableCount=details.filter(d=>d.starLordHouse!=null&&[1,4,5,7,9,10,11].includes(d.starLordHouse)).length;
      if(details.length) nakshatraGate={ stable: stableCount>=1, details,
        note: stableCount>=1?"the nakshatra star-lords of your fortune and paternal significators rest in supportive houses — early blocks around luck or the father tend to resolve well in adulthood"
          :"the nakshatra star-lords ask for patience — fortune and paternal themes settle later, through steady alignment rather than early ease" };
    }catch(_){}

    // ── Phase 2.1 — D12 (Dwadashamsha) lineage lens: D12 lagna/lord, D12 9th + Sun, D1 9th lord in D12.
    let d12Lens=null;
    if(vargaChart&&vargaChart.placements&&vargaChart.lagnaSign){
      const d12li=V_SIGNS.indexOf(vargaChart.lagnaSign);
      const d12H=(p)=>vargaChart.placements[p]&&vargaChart.placements[p].house;
      const d12Dig=(p)=>vargaChart.placements[p]&&vargaChart.placements[p].dignity;
      const d12Occ=(h)=>Object.keys(vargaChart.placements).filter(p=>d12H(p)===h);
      const d12NinthOcc=d12Occ(9);
      const sunInD12_9 = d12H("Sun")===9;
      const benOnLineage = d12NinthOcc.some(p=>BEN.includes(p)) || (d12H("Sun")&&[1,4,5,7,9,10,11].includes(d12H("Sun"))) || BEN.includes((d12NinthOcc[0]||""));
      const malOnLineage = d12NinthOcc.some(p=>MAL.includes(p)) || (d12Dig("Sun")==="Debilitated") || [6,8,12].includes(d12H("Sun"));
      const d1L9InD12H = l9?d12H(l9):null;
      const d1L9StrongInD12 = l9 && (d12Dig(l9)==="Exalted"||d12Dig(l9)==="Own sign"||(d1L9InD12H&&[1,4,5,7,9,10].includes(d1L9InD12H)));
      let tone, note;
      if(benOnLineage && !malOnLineage){ tone="blessed"; note="the D12 (the lineage chart) carries paternal blessing and protective grace — lineage support tends to warm and deepen later in life"; }
      else if(malOnLineage && !benOnLineage){ tone="healing"; note="the D12 asks for conscious forgiveness and the gentle releasing of inherited family burdens; it also invites proactive care and connection with the father through demanding stretches"; }
      else { tone="mixed"; note="the D12 shows a lineage of mixed inheritance — real support alongside patterns worth consciously outgrowing"; }
      d12Lens={ tone, note, lagnaSign:vargaChart.lagnaSign, ninthOccupants:d12NinthOcc, sunInNinth:sunInD12_9,
        anchor: d1L9StrongInD12?"your D1 9th lord ("+l9+") holds strength in the D12 as well — ancestral grace and paternal support stay a steady anchor through life":null };
    }

    // ── Phase 2.2 — D1 → D9 dharmic maturation shift.
    const d9HouseOf=(p)=>{ if(!d9Houses)return null; for(let h=1;h<=12;h++){ if((d9Houses[h]||[]).includes(p))return h; } return null; };
    const d9li=V_SIGNS.indexOf(d9LagnaSign);
    const d9Sign=(p)=>{ const h=d9HouseOf(p); return (h&&d9li>=0)?V_SIGNS[(d9li+h-1)%12]:null; };
    const d9Strong=(p)=>{ const h=d9HouseOf(p),s=d9Sign(p); return p&&((h&&[1,4,5,7,9,10].includes(h))||(s&&(V_EX[p]===s||(V_OWN[p]||[]).includes(s)))); };
    const d9Weak=(p)=>{ const h=d9HouseOf(p),s=d9Sign(p); return p&&((h&&[6,8,12].includes(h))||(s&&V_DE[p]===s)); };
    const dharmaKeys=[l9,"Sun"].filter(Boolean);
    const d1Pressured = afflicted(l9)||sunAfflicted;
    const d1StrongAny = strong(l9)||sunStrong;
    const d9StrongAny = dharmaKeys.some(p=>d9Strong(p));
    const d9WeakAny = dharmaKeys.some(p=>d9Weak(p));
    let maturation;
    if(d1Pressured && d9StrongAny) maturation={ dir:"rises", note:"early life can feel like pushing uphill without easy luck, followed by a noticeable surge in grace, mentorship and purpose-alignment after about age 35-36 — the early pressure was pacing, not a verdict" };
    else if(d1StrongAny && d9WeakAny) maturation={ dir:"self-reliance", note:"early advantages or inherited support gradually hand over to self-reliance, testing whether you live your values under pressure — the second half rewards integrity over inheritance" };
    else maturation={ dir:"steady", note:"a fairly steady dharmic arc — purpose and fortune unfold through consistent alignment with your values rather than one dramatic turning point" };

    // ── Phase 3.1 — the 3-9 axis (self-reliance vs trusting grace/mentors). MANDATORY: always
    //    substantive. With a node on the 3-9 axis it reads the nodal pull; otherwise it reads the
    //    relationship between the 3rd lord (self-effort) and the 9th lord (grace/mentors) DIRECTLY,
    //    so the writer always has the real domain axis and never has to fall back to a generic one.
    let axis39=null;
    if(hof("Rahu")===3&&hof("Ketu")===9) axis39={ pole:"hustle", l3, l9, note:"with Rahu in the 3rd and Ketu in the 9th, the pull is to believe everything depends on your own hustle and to resist guidance — the growth is in letting trusted mentors and grace back in" };
    else if(hof("Ketu")===3&&hof("Rahu")===9) axis39={ pole:"seeker", l3, l9, note:"with Ketu in the 3rd and Rahu in the 9th, the pull is to chase grand philosophies or external gurus while neglecting grounded daily execution — the growth is in doing the small, consistent work" };
    else {
      const h3=hof(l3), h9=hof(l9);
      const together = l3&&l9&&h3&&h9&&h3===h9;
      const dusthanaBoth = together && [6,8,12].includes(h3);
      let note, pole;
      if(together && dusthanaBoth){ pole="entangled"; note="your initiative-ruler ("+l3+", the 3rd lord of self-effort) and your fortune-ruler ("+l9+", the 9th lord of grace) sit together in the "+ordinalD(h3)+" — a house of depth and testing — so hustle and grace are entangled: fortune here is earned through effort under pressure, and the lesson is to trust mentors and timing rather than force everything through sheer will"; }
      else if(together){ pole="entangled"; note="your 3rd lord of self-effort ("+l3+") and your 9th lord of fortune ("+l9+") sit together in the "+ordinalD(h3)+" — self-reliance and grace are closely tied for you; the lesson is letting your own effort and good counsel work as partners rather than choosing one over the other"; }
      else if(l3&&l9&&h3&&h9&&(aspectsHouse(l3,h3,h9)||aspectsHouse(l9,h9,h3))){ pole="dialogue"; note="your 3rd lord ("+l3+") and 9th lord ("+l9+") are in dialogue across the chart — your own drive and the grace of mentors keep calling on each other; the lesson is to honour both, leaning on guidance without surrendering your initiative"; }
      else { pole="independent"; note="the self-reliance-and-trusting-grace axis runs more independently in your chart — your 3rd lord of effort ("+l3+") and 9th lord of fortune ("+l9+") move on their own tracks; the practice is noticing which way you tip under stress — over-hustling or over-waiting for grace — and correcting toward balance"; }
      axis39={ pole, l3, l9, note };
    }

    // ── Phase 3.2 — Sun-Saturn / Pitru lineage axis (conscious lineage lesson). MANDATORY and ALWAYS
    //    evaluated: classify the Sun-Saturn relationship by house-distance (conjunction / opposition /
    //    5-9 trine / 6-8 shadashtaka / other) so the Pitru axis is never dropped just because it is a
    //    trine or aspect rather than a conjunction (the earlier version only caught conj + 6-8).
    const sunHh=hof("Sun"), satHh=hof("Saturn");
    let lineageAxis;
    if(sunHh&&satHh){
      const dSS=(((satHh-sunHh)+12)%12); // Saturn's house-distance from the Sun (0..11)
      let rel, note;
      if(dSS===0){ rel="conjunction"; note="Sun and Saturn sit together — a close, weighty paternal/lineage imprint; the lesson of conscious lineage is honouring the discipline and duty you inherited while releasing its rigidity, fear or unspoken expectation"; }
      else if(dSS===6){ rel="opposition"; note="Sun opposite Saturn — authority and duty pull against each other across your chart; the lesson of conscious lineage is balancing inherited expectation with your own integrity, neither rebelling against nor submitting to the paternal weight"; }
      else if(dSS===4||dSS===8){ rel="trine"; note="Sun and Saturn hold a supportive 5/9 trine — inherited authority and patient discipline tend to work with you; the lesson of conscious lineage is to carry forward the genuine strengths of your upbringing (duty, integrity, earned authority) while gently setting down any inherited heaviness"; }
      else if(dSS===5||dSS===7){ rel="6-8"; note="Sun and Saturn sit in a 6-8 (shadashtaka) angle — some friction between personal authority and inherited duty; the lesson of conscious lineage is honouring what was good in your upbringing while consciously releasing its rigidity, fear or unspoken expectation"; }
      else { rel="soft"; note="the Sun (authority, the father) and Saturn (duty, discipline, the lineage's weight) hold a quieter relationship in your chart; the lesson of conscious lineage is simply to carry forward the strengths of your upbringing and set down what no longer serves, without a heavy generational knot to untie"; }
      lineageAxis={ present:true, rel, note };
    } else lineageAxis={ present:false, note:"the lineage lesson is lighter here — carry forward the strengths of your upbringing and set down what no longer serves" };

    // ── Phase 3.3 — Badhakesh (FIXED lagnas only): the 9th house is the Badhakasthana and the 9th lord
    //    is Badhakesh → the "earned grace" lesson (genuine fortune, but through delays and tests).
    const FIXED=["Taurus","Leo","Scorpio","Aquarius"];
    const badhaka = FIXED.includes(d1LagnaSign)
      ? { present:true, badhakesh:l9, note:"yours is a fixed lagna, so the 9th is the Badhaka house and its lord ("+l9+") is the Badhakesh — the lesson of EARNED grace: fortune and mentor/paternal support are genuinely present, but arrive with periodic delays or tests of patience that refine character before they deliver" }
      : { present:false };

    // ── Phase 5 — Bhagyodaya (fortune-surge) timing DRIVERS: the 9th lord, Jupiter, the Sun, the D9
    //    9th lord, and any Dharma-Karmadhipati planets. (Dasha windows carry the dates via the shared
    //    futureCompass; double-transit math stays parked per project decision — the writer may note
    //    slow-planet cycles only as broad corroboration, never a dated peak.)
    const d9NinthLord = (d9li>=0) ? V_LORD[V_SIGNS[(d9li+8)%12]] : null;
    const bhagyaDrivers=[...new Set([l9,"Jupiter","Sun",d9NinthLord,
      ...(dharmaKarmadhipati?dharmaKarmadhipati.lords:[])].filter(Boolean))];

    // ── Phase 5 — paternal-CARE awareness (UNDATED, structural). Raised only when the Sun, the 9th
    //    house/lord, or the D12 9th carry affliction — a prompt for proactive health check-ups and
    //    intentional family connection. NEVER a mortality window, lifespan claim, or dated prediction.
    // Raised only on a genuine CONCENTRATION of paternal stress (not a single common aspect such as
    // Saturn merely drishti-ing the Sun's house) — so it stays a meaningful minority and never nudges
    // nearly every reader about a parent. Needs two stress factors, or one heavy one.
    const sunConjMal = ["Saturn","Rahu","Ketu","Mars"].some(mp=>conj("Sun",mp));
    const pStress = [
      dig("Sun")==="Debilitated",
      (sunH&&[6,8,12].includes(sunH)),
      sunConjMal,
      dig(l9)==="Debilitated",
      (hof(l9)&&[6,8,12].includes(hof(l9))),
      occ(9).filter(p=>MAL.includes(p)).length>=2,
      (d12Lens&&d12Lens.tone==="healing")
    ].filter(Boolean).length;
    const paternalHeavy = dig("Sun")==="Debilitated" || dig(l9)==="Debilitated" || (sunConjMal && sunH && [6,8,12].includes(sunH));
    const paternalCare = (pStress>=2 || paternalHeavy)
      ? { raise:true, note:"a gentle, undated prompt for proactive connection with your father or a father-figure — routine health check-ups and intentional time together are worthwhile, framed as care and presence, never as alarm" }
      : { raise:false };

    // ── Paternal DUALITY (SOP D9 item 2): a strong/exalted Sun in D1 AND an 8th-house undercurrent
    //    (the 9th lord in the D1 8th, or the Sun/Moon in the D12 8th) → a father of strong, principled
    //    character AND a bond carrying 8th-house complexity (periods of emotional distance or reserve,
    //    sudden upheaval, or a private/transformative dimension), which deepens through conscious
    //    connection. GUARDRAIL: framed strictly as CHARACTER and RELATIONSHIP, never the father's
    //    health, lifespan or loss (that stays with the undated paternalCare prompt above).
    const sunStrongD1 = dig("Sun")==="Exalted" || dig("Sun")==="Own sign" || (sunStrong && !sunAfflicted);
    let eighthUnder=null;
    if(hof(l9)===8) eighthUnder="your 9th lord ("+l9+") sits in the 8th house";
    else if(vargaChart&&vargaChart.placements){
      const d12h=(p)=>vargaChart.placements[p]&&vargaChart.placements[p].house;
      if(d12h("Sun")===8||d12h("Moon")===8){ const who=[d12h("Sun")===8?"the Sun":null,d12h("Moon")===8?"the Moon":null].filter(Boolean).join(" and ");
        eighthUnder=who+(who.includes("and")?" occupy":" occupies")+" the 8th house of the D12 lineage chart"; }
    }
    const paternalDuality = (sunStrongD1 && eighthUnder)
      ? { present:true, basis:eighthUnder,
          note:"a paternal DUALITY — the Sun's strength marks a father (or father-figure) of strong, principled, dignified character who left a real imprint of authority on you, yet "+eighthUnder+", an 8th-house undercurrent that can show as periods of emotional distance or reserve, sudden upheavals, or a private, hard-to-read dimension to the bond; naming both sides is what makes the paternal reading ring true, and the relationship tends to deepen through conscious, unhurried connection on your part (this describes his character and the relationship, nothing more)" }
      : { present:false };

    // ── Phase 4 — convergence archetype. "High Bhagya & Dharmic Alignment" is a HIGH-convergence label
    //    (SOP Phase 4) → it requires genuine agreement across D1 (9th lord & Sun strong + Dharma-
    //    Karmadhipati yoga), D9 (fortified) and D12 (supportive lineage). A meaningful minority.
    const d12Supportive = d12Lens && (d12Lens.tone==="blessed" || !!d12Lens.anchor);
    let archetype;
    if(strong(l9) && sunStrong && dharmaKarmadhipati && d9StrongAny && d12Supportive) archetype="High Bhagya & Dharmic Alignment";
    else if((ninthOcc.includes("Saturn")||[3,6,10,11].includes(l9h))&&strong(l1)&&(d9StrongAny||!d9WeakAny)) archetype="The Self-Made Fortune Builder";
    else if(ninthOcc.includes("Rahu")||ninthOcc.includes("Ketu")||sunNode) archetype="The Tradition-Breaker / Independent Seeker";
    else if((sunSaturn||conj("Sun","Mars")||sunNode)&&(afflicted(l9)||occ(9).some(p=>MAL.includes(p)))) archetype="Paternal / Authority Friction Watch-Point";
    else if(maturation.dir==="rises") archetype="Second-Half Fortune Surge";
    else archetype="Steady Dharmic Unfolding";

    return { bhagyaBaseline, ninthOccupants:ninthOcc, ninthAspectedBy, ninthLordPlacement, dharmaKarmadhipati,
      sunBond, nakshatraGate, d12Lens, maturation, axis39, lineageAxis, badhaka, bhagyaDrivers, paternalCare,
      paternalDuality, archetype, ninthLord:l9, sunKaraka:"Sun" };
  }catch(_){ return null; }
}
// Foreign Settlement & Global Life depth (SOP D10). The 4-9-12 relocation triangle in D1 → the D4
// (Chaturthamsha) PR/residence gate → D9 second-half roots + D10 overseas career engine → the D12
// parental-distance lens → three axes → a 4-way trajectory classification + timing drivers.
// vargaChart = the D4; D10 and D12 are built internally. GUARDRAIL: never a guaranteed visa, PR,
// citizenship or immigration outcome — strong-probability trajectories and preparation only.
function buildForeignDepth(d1P, d1LagnaSign, d1Degrees, ascLon, d9Houses, d9LagnaSign, vargaChart, compound){
  try{
    const li=V_SIGNS.indexOf(d1LagnaSign); if(li<0) return null;
    const hof=(p)=>d1P[p]&&d1P[p].house;
    const dig=(p)=>d1P[p]&&d1P[p].dignity;
    const sgn=(p)=>d1P[p]&&d1P[p].sign;
    const L=(h)=>houseLord(d1LagnaSign,h);
    const occ=(h)=>Object.keys(d1P).filter(p=>p!=="Lagna"&&hof(p)===h);
    const conj=(a,b)=>{const ha=hof(a);return !!ha&&hof(b)===ha;};
    const MOVABLE=["Aries","Cancer","Libra","Capricorn"], FIXED=["Taurus","Leo","Scorpio","Aquarius"], WATER=["Cancer","Scorpio","Pisces"];
    const l1=L(1), l4=L(4), l9=L(9), l12=L(12), l10=L(10), l6=L(6), l3=L(3);

    // ── Phase 1.1 — the 4-9-12 relocation triangle. Each converging link is one "settlement vote".
    const links=[];
    if(l4&&[9,12].includes(hof(l4))) links.push("your 4th lord of home ("+l4+") sits in the "+ordinalD(hof(l4))+" — the root of residence physically moves toward foreign ground");
    if((l12&&hof(l12)===4)||(l9&&hof(l9)===4)) { const who=(l12&&hof(l12)===4)?l12+" (12th lord)":l9+" (9th lord)"; links.push("your "+who+" sits in the 4th — foreign/distant matters are wired into your home and residence"); }
    if(l1&&[9,12].includes(hof(l1))) links.push("your Lagna lord ("+l1+"), your life-path ruler, sits in the "+ordinalD(hof(l1))+" — your personal story unfolds away from your birthplace");
    if(conj("Rahu",l1)||hof("Rahu")===1) links.push("Rahu colours your Lagna/identity — a built-in pull to cross boundaries and live among other cultures");
    const rahuH=hof("Rahu"), rahuSign=sgn("Rahu");
    if([4,9,12].includes(rahuH)){ const strong=rahuSign&&(MOVABLE.includes(rahuSign)||WATER.includes(rahuSign)); links.push("Rahu sits in your "+ordinalD(rahuH)+(strong?" in a movable/water sign":"")+" — a strong drive to cross borders and settle in a foreign culture"); }
    // Heavy movable emphasis across Lagna, Moon, 4th, 10th.
    const anchors=[d1LagnaSign, sgn("Moon"), V_SIGNS[(li+3)%12], V_SIGNS[(li+9)%12]];
    const movableCount=anchors.filter(s=>MOVABLE.includes(s)).length;
    const fixedCount=anchors.filter(s=>FIXED.includes(s)).length;
    if(movableCount>=3) links.push("a strongly movable (Chara) emphasis across your Lagna, Moon and angles — an outward-moving, mobile life rather than one rooted in a single ancestral town");
    const settlementVotes=links.length;

    // ── Temporary / global-career-from-India differentiator.
    const fourthSign=sgn(l4)||V_SIGNS[(li+3)%12];
    const fourthAnchored = (FIXED.includes(fourthSign)) && l4 && [1,4,5,7,9,10].includes(hof(l4)) && ![6,8,12].includes(hof(l4)) && !conj("Rahu",l4) && hof("Rahu")!==4;
    const globalFromHome = ((l10&&[9,12].includes(hof(l10)))||hof("Rahu")===10) && fourthAnchored;

    // ── Phase 1.2 — nakshatra star-lord gate (1st/4th/9th/12th lords in Rahu's or Ketu's nakshatras).
    let nakshatraGate=null;
    try{
      const RAHU_NAK=["Ardra","Swati","Shatabhisha"], KETU_NAK=["Ashwini","Magha","Moola","Mula"];
      const nakName=(p)=>{ const n=(compound&&compound.nakshatra||[]).find(x=>x.planet===p); return n?n.nakshatra:null; };
      const keyLords=[["1st",l1],["4th",l4],["9th",l9],["12th",l12]];
      const nodal=keyLords.map(([r,p])=>{ const nk=p?nakName(p):null; const isNodal=nk&&(RAHU_NAK.includes(nk)||KETU_NAK.includes(nk)); return isNodal?{role:r+" lord "+p, nakshatra:nk}:null; }).filter(Boolean);
      nakshatraGate={ wired: nodal.length>=2, details:nodal,
        note: nodal.length>=2?"several of your key life-lords sit in Rahu's or Ketu's nakshatras — the pull toward a foreign or cross-cultural life is deeply wired into your chart"
          : nodal.length===1?"one of your key life-lords sits in a nodal (Rahu/Ketu) nakshatra — a real cross-cultural thread, though not the whole story"
          :"your key life-lords mostly rest in non-nodal nakshatras — the foreign pull, where present, works through placements rather than deep nakshatra wiring" };
    }catch(_){}

    // ── Badhaka check: 9th lord (fixed lagna) or 12th lord in a 6-8 angle with the 1st or 4th lord.
    const sixEight=(a,b)=>{ const ha=hof(a),hb=hof(b); if(!ha||!hb)return false; const d=(((hb-ha)+12)%12); return d===5||d===7; };
    const badhakaForeign = ((FIXED.includes(d1LagnaSign)&&l9&&(sixEight(l9,l1)||sixEight(l9,l4))) || (l12&&(sixEight(l12,l1)||sixEight(l12,l4))))
      ? { present:true, note:"settlement is genuinely possible but arrives AFTER initial visa hurdles, delays or waiting periods — a 6-8 (shadashtaka) tie between your foreign lord and your home/identity lord asks for patience before the door opens" }
      : { present:false };

    // ── Phase 2.1 — D4 (Chaturthamsha) PR/visa gate (MOST critical).
    let d4Gate=null;
    if(vargaChart&&vargaChart.placements&&vargaChart.lagnaSign){
      const d4li=V_SIGNS.indexOf(vargaChart.lagnaSign);
      const d4H=(p)=>vargaChart.placements[p]&&vargaChart.placements[p].house;
      const d4Dig=(p)=>vargaChart.placements[p]&&vargaChart.placements[p].dignity;
      const d4Occ=(h)=>Object.keys(vargaChart.placements).filter(p=>d4H(p)===h);
      const d4LagLord=V_LORD[vargaChart.lagnaSign];
      const d4FourthLord=V_LORD[V_SIGNS[(d4li+3)%12]];
      const permanent = (d4LagLord&&[9,12].includes(d4H(d4LagLord))) || (d4FourthLord&&[9,12].includes(d4H(d4FourthLord))) || d4Occ(4).includes("Rahu");
      const d4FourthStrong = (d4FourthLord&&(d4Dig(d4FourthLord)==="Exalted"||d4Dig(d4FourthLord)==="Own sign"||[1,4].includes(d4H(d4FourthLord)))) || d4Occ(4).some(p=>["Jupiter","Venus"].includes(p)) || d4Occ(1).some(p=>["Jupiter","Venus"].includes(p));
      d4Gate={ permanent:!!permanent, returnPull:!!d4FourthStrong,
        note: permanent?"the D4 (the residence chart) confirms a genuine change of base — the signatures for permanent residence, PR or owning a home abroad are present"
          : d4FourthStrong?"the D4 keeps a strong anchor to the homeland — even after years studying or working abroad, there is a real pull to a primary permanent home in India"
          :"the D4 is mixed — residence abroad is workable but not strongly locked; it rewards deliberate choice rather than assuming either path" };
    }

    // ── Phase 2.2 — D9 second-half roots + D10 overseas career engine.
    const d9HouseOf=(p)=>{ if(!d9Houses)return null; for(let h=1;h<=12;h++){ if((d9Houses[h]||[]).includes(p))return h; } return null; };
    const d9li=V_SIGNS.indexOf(d9LagnaSign);
    const d9LagLord=d9li>=0?V_LORD[d9LagnaSign]:null;
    const d9FourthLord=d9li>=0?V_LORD[V_SIGNS[(d9li+3)%12]]:null;
    const d9SeventhLord=d9li>=0?V_LORD[V_SIGNS[(d9li+6)%12]]:null;
    // SOP Step 2.2: "D9 lagna/4th/7th lord connects to the D9 9th or 12th house (OR RAHU)". The
    // "or Rahu" connection — one of those lords CONJUNCT Rahu in the D9 — is a core foreign signature
    // (e.g. the D9 4th/7th lord conjunct Rahu in the D9 7th = married/second-half life abroad), so it
    // counts even when the lord is not itself in the D9 9th/12th.
    const d9RahuHouse=d9HouseOf("Rahu");
    const d9Roots = [d9LagLord,d9FourthLord,d9SeventhLord].filter(Boolean).some(p=>{ const h=d9HouseOf(p); return h&&([9,12].includes(h) || (d9RahuHouse&&h===d9RahuHouse)); }) || [9,12].some(h=>(d9Houses&&d9Houses[h]||[]).includes("Rahu"));
    let d10Career=null, d10Lens=null;
    try{
      const d10=buildVargaChart("D10", d1Degrees, ascLon);
      if(d10&&d10.placements&&d10.lagnaSign){
        const d10li=V_SIGNS.indexOf(d10.lagnaSign);
        const d10H=(p)=>d10.placements[p]&&d10.placements[p].house;
        const d10TenthLord=V_LORD[V_SIGNS[(d10li+9)%12]];
        const tenthLordH=d10H(d10TenthLord)||null;
        const rahuH=d10H("Rahu")||null;
        const nineTwelveOcc=Object.keys(d10.placements).filter(p=>[9,12].includes(d10H(p)));
        d10Career = (d10TenthLord&&[9,12].includes(tenthLordH)) || [10,12].some(h=>Object.keys(d10.placements).filter(p=>d10H(p)===h).includes("Rahu"));
        // D10 TRANSPARENCY (SOP D10 item 1): expose the D10 Lagna, the D10 10th-lord placement and the
        // D10 9th/12th (foreign) links so WHY THIS READING can print them like D4 and D9.
        d10Lens={ d10Lagna:d10.lagnaSign, d10TenthLord, tenthLordHouse:tenthLordH,
          tenthLordInForeign:!!(tenthLordH&&[9,12].includes(tenthLordH)),
          rahuHouse:rahuH, foreignHouseOccupants:nineTwelveOcc,
          note: (d10TenthLord&&[9,12].includes(tenthLordH))
            ? "in the career varga (D10) the 10th lord ("+d10TenthLord+") sits in the "+ordinalD(tenthLordH)+" house — a foreign/offshore house, so professional standing genuinely draws on cross-border or overseas work"
            : (rahuH&&[10,12].includes(rahuH))
            ? "in the career varga (D10) Rahu sits in the "+ordinalD(rahuH)+" house — a pull toward foreign-facing or unconventional professional ground"
            : "in the career varga (D10) professional standing is not strongly routed through the foreign (9th/12th) houses — career is well-supported on home ground" };
      }
    }catch(_){}

    // ── Phase 2.3 — D12 parental-distance lens (built internally).
    let d12Parents=null;
    try{
      const d12=buildVargaChart("D12", d1Degrees, ascLon);
      if(d12&&d12.placements&&d12.lagnaSign){
        const d12H=(p)=>d12.placements[p]&&d12.placements[p].house;
        const benOnParents = ["Jupiter","Venus"].some(b=>{ const bh=d12H(b); return bh&&(bh===4||bh===9||aspectsHouse(b,bh,4)||aspectsHouse(b,bh,9)); });
        // Pressured D12 (SOP): a malefic actually ON a parental house (D12 4th/9th) AND a 12th-house
        // link (a malefic in the D12 12th, i.e. the distance/separation theme is live) — not a mere
        // aspect, so the caregiver-guilt note stays a genuine minority rather than near-universal.
        const malOnParentHouse = ["Saturn","Rahu","Ketu"].some(m=>{ const mh=d12H(m); return mh===4||mh===9; });
        const twelfthLink = ["Saturn","Rahu","Ketu"].some(m=>d12H(m)===12);
        const malOnParents = malOnParentHouse && twelfthLink;
        d12Parents = benOnParents&&!malOnParents
          ? { tone:"close", note:"even living far away, emotional closeness with your parents stays intact — supported by regular visits, parents travelling to you, and steady care at a distance" }
          : malOnParents
          ? { tone:"tender", note:"a tender point: distance from parents in India can bring caregiver guilt or a feeling of being torn — worth planning healthcare, visits and support rhythms well in advance, so care never depends on a crisis" }
          : { tone:"workable", note:"the parent-distance picture is workable — ordinary planning and regular contact keep the bond steady across the miles" };
      }
    }catch(_){}

    // ── Phase 3 — the three mandatory axes.
    // (1) Belonging vs expansion (4-10 & 3-9 / nodal).
    const foreignHouses=[9,12], homeStrong = l4&&[1,4,5,7,9,10].includes(hof(l4))&&![6,8,12].includes(hof(l4));
    const axisBelonging = { pole: settlementVotes>=2?"expansion": homeStrong&&settlementVotes===0?"rooted":"split",
      note: settlementVotes>=2?"the chart leans outward — the lesson is to build genuine community and emotional roots ABROAD rather than living with one foot in two boats"
        : homeStrong&&settlementVotes===0?"the chart leans homeward — belonging and support are strongest near your own soil, and returning or staying is a whole choice, never a step backward"
        : "the belonging-vs-expansion pull runs both ways for you — the lesson is to commit wholeheartedly to wherever you are, rather than living half-present in two places at once" };
    // (2) 6-12 visa-bureaucracy vs patience.
    const sixTwelveTie = (l6&&hof(l6)===12)||(l12&&hof(l12)===6)||conj("Saturn",l12)||conj("Rahu",l12)||occ(12).some(p=>["Saturn","Rahu"].includes(p))||occ(6).some(p=>["Saturn","Rahu"].includes(p));
    const axisVisa = { present:!!sixTwelveTie,
      note: sixTwelveTie?"visas, PR and sponsorships clear through meticulous preparation and patience rather than instant luck — your 6th (paperwork, hurdles) and 12th (foreign ground) are linked to Saturn/Rahu, so documentation and timing reward the careful"
        :"the paperwork side is comparatively light — keep documents clean and deadlines early, and the bureaucratic path stays manageable" };
    // (3) D12 parental-duty axis.
    const axisParental = { pressured: !!(d12Parents&&d12Parents.tone==="tender"),
      note: (d12Parents&&d12Parents.tone==="tender")?"the parental-duty lesson is real for you: replace any unspoken guilt about distance with a structured, predictable rhythm of visits, calls and medical/financial planning"
        :"the parental-duty axis is gentle here — simple, regular rhythms of contact and care keep this clear" };

    // ── Phase 4 — the 4-way trajectory classification. "Permanent Foreign Settlement" is the HIGH-
    //    convergence label → it needs agreement across D1 (2+ triangle votes), D4 (permanent) and
    //    D9/D10 (roots/career abroad), so it stays a genuine minority, not a default.
    const d1Strong = settlementVotes>=2;
    const d4Perm = !!(d4Gate&&d4Gate.permanent);
    const d4Return = !!(d4Gate&&d4Gate.returnPull);
    // Deep foreign WIRING corroboration (SOP Step 1.2 + the 12th Videsha-bhava): the nodal-nakshatra
    // gate is wired AND a natural benefic sits in the 12th house of foreign lands.
    const beneficIn12 = occ(12).some(p=>["Venus","Jupiter"].includes(p));
    const foreignWiring = !!(nakshatraGate&&nakshatraGate.wired) && beneficIn12;
    // CONVERGENCE model (SOP Phase 4 = "High Convergence, 3-4 charts"; SOP Step 2.1 = "D4 is the MOST
    // critical" residence chart). D4-permanent anchors the permanence; D1 (structural), D9 (roots),
    // D10 (career) and the deep wiring are the corroborating votes. Earlier this gated on D1 being
    // independently strong, which over-ruled a permanent D4 and produced false negatives (a native
    // with a textbook permanent D4 + D9-roots-via-Rahu + nodal wiring but a light D1 was misread as a
    // temporary/home-based arc). Corrected to the SOP's own convergence rule — NOT tuned to any chart;
    // the distribution is re-validated to keep Permanent a genuine minority.
    const corroborating = [d1Strong, d9Roots, !!d10Career, foreignWiring].filter(Boolean).length;
    const chartsAgreeing = (d4Perm?1:0) + corroborating;
    let trajectory, trajectoryNote;
    if( (d1Strong && d4Perm) || (d4Perm && corroborating>=2) ){
      // Permanence requires the D4 residence chart PLUS genuine convergence: either an independently
      // strong D1, or D4 + two corroborating charts/wiring (3+ charts agreeing).
      trajectory="Permanent Foreign Settlement";
      trajectoryNote = chartsAgreeing>=3
        ? "a strong, multi-chart case for building a long-term life abroad — PR, citizenship or a permanent overseas home is a real probability across the decades"
        : "a strong probability of long-term settlement: your residence chart (D4) and birth chart agree on a genuine change of base, firming up as the foreign periods run; the marriage and career charts add their weight when their own periods activate";
    } else if((settlementVotes>=1||d10Career) && (fourthAnchored||d4Return) && !d4Perm){
      trajectory="Education / Career Launch Abroad → Later Return";
      trajectoryNote="a strong window for higher studies or several years of global career-building, followed by a natural pull back toward India in mid-life — a two-stage arc, not a permanent uprooting";
    } else if(globalFromHome || (d10Career && (fourthAnchored||d4Return))){
      trajectory="Global Career From a Home Base";
      trajectoryNote="your income and standing peak through cross-border roles, MNC work, short business trips or remote global leadership — run from a stable base in India rather than a permanent move";
    } else if(settlementVotes===0 && homeStrong && !d10Career){
      trajectory="Domestic Roots";
      trajectoryNote="happiness, wealth and support are strongest close to home and family — a forced relocation would bring more friction than reward; global exposure is best kept light and optional";
    } else if(settlementVotes>=1 || d10Career){
      trajectory="Global Career From a Home Base";
      trajectoryNote="a real cross-cultural thread that works best as global exposure from a home base — travel, foreign clients or a few years abroad — rather than a decisive permanent move on current signals";
    } else {
      trajectory="Domestic Roots";
      trajectoryNote="the chart leans homeward — fulfilment builds close to your own soil, with any foreign exposure a bonus rather than the main arc";
    }

    // ── Phase 5 — timing DRIVERS (dates carried by the shared future-compass dasha windows; the
    //    Rahu/Ketu 18-month transit + the Jupiter-Saturn double transit stay PARKED per project
    //    decision — the writer may note slow-planet cycles only as broad corroboration).
    // Nakshatra activation (SOP Phase 5 timing): a planet that is the nakshatra STAR-LORD of the 12th
    // lord or of a 12th-house occupant ACTIVATES the foreign-settlement 12th during its own dasha —
    // so e.g. a Saturn Mahadasha can deliver permanent settlement when Saturn is the star-lord of a
    // 12th-house planet, even though Saturn is not itself one of the foreign house-lords. This is why
    // a "slow" dasha can be the exact window that establishes residency.
    const starLordOf=(p)=>{ const n=(compound&&compound.nakshatra||[]).find(x=>x.planet===p); return n?n.lord:null; };
    const nakActivators=[...new Set([l12, ...occ(12)].filter(Boolean).map(starLordOf).filter(Boolean))];
    const relocationDrivers=[...new Set([l9,l12,"Rahu",l10,l4,...nakActivators].filter(Boolean))];
    const returnDrivers=[...new Set([l4,l1,"Jupiter"].filter(Boolean))];

    // best "purpose abroad": education (9/5/12 + Rahu), career (10/12 + Rahu), or marriage (D9 7th/Rahu).
    const purpose = d9Roots&&(d9SeventhLord&&[9,12].includes(d9HouseOf(d9SeventhLord))) ? "marriage/partnership"
      : d10Career ? "career" : (l9&&[9,12].includes(hof(l9)))||occ(9).includes("Rahu") ? "higher education" : "career";

    // 9th-LORD-IN-12th DIFFERENTIATOR (SOP D10 item 2): when the D4 anchors homeward (no settlement
    //    votes) BUT the 9th lord sits in the D1 12th, the chart still strongly favours higher education
    //    abroad, research, or cross-border institutional / advisory work — WITHOUT a permanent uproot.
    const globalEducationOrAdvisoryFit = (settlementVotes===0 && l9 && hof(l9)===12)
      ? { present:true, ninthLord:l9,
          note:"your 9th lord ("+l9+") sits in the 12th house while the residence chart (D4) stays rooted at home — a strong probability of higher education abroad, research, or cross-border institutional / advisory work (visiting faculty, global programmes, foreign-funded projects) that enriches the career WITHOUT a permanent move overseas" }
      : { present:false };

    return { settlementVotes, links, triangleLinks:links, fourthAnchored, globalFromHome,
      nakshatraGate, badhaka:badhakaForeign, d4Gate, d9Roots:!!d9Roots, d10Career:!!d10Career, d10Lens, d12Parents,
      globalEducationOrAdvisoryFit, axisBelonging, axisVisa, axisParental, trajectory, trajectoryNote, chartsAgreeing,
      relocationDrivers, returnDrivers, purpose, twelfthLord:l12, foreignKaraka:"Rahu" };
  }catch(_){ return null; }
}
// ── EXEMPTED: owner-only preventive-care & vigilance (SOP D11). The classical Maraka / longevity /
// Arishta logic is NEVER surfaced in the public Health domain; here it is reframed STRICTLY as
// preventive-care TIMING for the professional's confidential use — routine health screenings, extra
// caution and a second opinion around any elective surgery or long-distance travel, and keeping
// caregiver / insurance / support logistics current. ABSOLUTE GUARDRAIL: this module NEVER predicts,
// dates or implies mortality, lifespan, a death window, or any life-threatening event, in any field
// or any edition. Owner-only; never shipped to a public browser; no download. Tier-2 sensitive
// points (22nd Drekkana / 64th Navamsha), AD→PD vigilance windows, and the Jupiter Arishta-Bhanga
// cushion are all consumed as preventive-screening foci, never as risk verdicts.
function buildExemptedVigilance(d1P, d1LagnaSign, d9Houses, d9LagnaSign, d1Degrees, ascLon, dashas, birthDate, compound){
  try{
    const li=V_SIGNS.indexOf(d1LagnaSign); if(li<0) return null;
    const hof=(p)=>d1P[p]&&d1P[p].house;
    const dig=(p)=>d1P[p]&&d1P[p].dignity;
    const sgn=(p)=>d1P[p]&&d1P[p].sign;
    const L=(h)=>houseLord(d1LagnaSign,h);
    const MAL=["Saturn","Mars","Rahu","Ketu","Sun"];
    const l8=L(8);
    const badhakesh=(compound&&compound.badhaka&&compound.badhaka.planet)||null;

    // Tier-2 sensitive points (preventive-screening foci) — framed as body zones to watch, never a verdict.
    let kharesh22=null, navamsha64=null;
    try{ const d3=buildVargaChart("D3", d1Degrees, ascLon);
      if(d3&&d3.lagnaSign){ const d3EighthSign=V_SIGNS[(V_SIGNS.indexOf(d3.lagnaSign)+7)%12]; const kl=V_LORD[d3EighthSign];
        if(kl) kharesh22={ lord:kl, d3EighthSign, zone:(_SIGN_BODY[sgn(kl)]||_SIGN_BODY[d3EighthSign]||null) }; } }catch(_){}
    try{ const d9li=V_SIGNS.indexOf(d9LagnaSign);
      if(d9li>=0&&d9Houses){ let moonH=null; for(let h=1;h<=12;h++){ if((d9Houses[h]||[]).includes("Moon")){moonH=h;break;} }
        if(moonH){ const n64h=((moonH+4-1-1)%12)+1; const n64Sign=V_SIGNS[(d9li+n64h-1)%12]; navamsha64={ sign:n64Sign, lord:V_LORD[n64Sign] }; } } }catch(_){}

    // Arishta Bhanga cushion: a strong (own/exalted) Jupiter aspecting the 1st or 8th softens every
    // window by -2.5 (classical protection) — keeps the tone calm and preventive.
    const jH=hof("Jupiter"), jDig=dig("Jupiter");
    const jupStrong=(jDig==="Own sign"||jDig==="Exalted");
    const arishtaBhanga = (jupStrong && jH && (aspectsHouse("Jupiter",jH,1)||aspectsHouse("Jupiter",jH,8)))
      ? { present:true, cushion:2.5, note:"a strong Jupiter (own/exalted) aspects the 1st/8th — a classical Arishta Bhanga cushion that eases these windows" }
      : { present:false, cushion:0 };

    const malOn1or8=(p)=> MAL.includes(p) && hof(p) && (hof(p)===1||hof(p)===8 || aspectsHouse(p,hof(p),1)||aspectsHouse(p,hof(p),8));
    const weakD1=(p)=> dig(p)==="Debilitated" || (hof(p)&&[6,8,12].includes(hof(p)));
    const scoreLord=(p)=>{ if(!p) return 0; let s=0;
      if(p===l8) s+=2.5; if(p===badhakesh) s+=2;
      if((kharesh22&&p===kharesh22.lord)||(navamsha64&&p===navamsha64.lord)) s+=2;
      if(malOn1or8(p)) s+=2; if(weakD1(p)) s+=1.5; return s; };

    // Vimshottari years for proportional Pratyantardasha (PD) subdivision within a high-score AD.
    const VY={Ketu:7,Venus:20,Sun:6,Moon:10,Mars:7,Rahu:18,Jupiter:16,Saturn:19,Mercury:17};
    const ORD=["Ketu","Venus","Sun","Moon","Mars","Rahu","Jupiter","Saturn","Mercury"];
    const subdiv=(startMs,endMs,fromLord)=>{ const out=[]; const span=endMs-startMs; if(!(span>0)) return out;
      let i=ORD.indexOf(fromLord); if(i<0) return out; let a=startMs;
      for(let k=0;k<9;k++){ const l=ORD[(i+k)%9]; const dur=span*(VY[l]/120); out.push({lord:l,start:a,end:a+dur}); a+=dur; } return out; };
    const ym=(ms)=> new Date(ms).toISOString().slice(0,7);

    const windows=[];
    if(Array.isArray(dashas)){
      for(const md of dashas){ if(!Array.isArray(md.antarDasas)) continue;
        for(const ad of md.antarDasas){
          let s = scoreLord(md.lord)*0.4 + scoreLord(ad.lord);   // AD dominant, MD a backdrop
          s -= arishtaBhanga.cushion;
          if(s < 3.5) continue;                                  // surface only genuine preventive-care foci
          const tier = s >= 6.5 ? "heightened" : "routine";
          let pd=null;
          if(tier==="heightened"){
            const ps=new Date(ad.startDate).getTime(), pe=new Date(ad.endDate).getTime();
            const subs=subdiv(ps,pe,ad.lord).map(x=>({...x, sc:scoreLord(x.lord)-arishtaBhanga.cushion}))
              .filter(x=>x.sc>=2.5).sort((a,b)=>b.sc-a.sc);
            if(subs.length){ const t=subs[0]; pd={ window:ym(t.start)+" to "+ym(t.end), lord:t.lord }; }
          }
          windows.push({ window:String(ad.startDate).slice(0,7)+" to "+String(ad.endDate).slice(0,7),
            lords:md.lord+"–"+ad.lord+(pd?(" (finer PD focus: "+pd.lord+", "+pd.window+")"):""),
            score:+s.toFixed(1), tier,
            note:"a preventive-care & vigilance window — a sensible stretch for routine health screenings and check-ups, extra care and a second opinion around any elective surgery or long-distance travel, and keeping caregiver, insurance and support arrangements current; a prompt for proactive care and preparedness, never a prediction of harm" });
        }
      }
    }
    windows.sort((a,b)=>b.score-a.score);

    return { ownerOnly:true, sensitivePoints:{ kharesh22, navamsha64 }, arishtaBhanga,
      vigilanceWindows: windows.slice(0,6),
      framing:"OWNER-ONLY preventive-care & vigilance. Every window here is purely a prompt for proactive health screenings, conservative choices around elective surgery and long-distance travel, and caregiver / insurance logistics set up in advance — care and preparedness only, never a forecast of harm." };
  }catch(_){ return null; }
}
// Does the chart lean toward business/enterprise, and if so solo (proprietorship) or
// partnership? Grounded in the enterprise houses — 3rd (self-effort/initiative), 7th
// (business dealings & partnership), 11th (gains), plus Mercury (commerce karaka) and
// Sun/Mars (independent drive). The 7th's condition decides partnership vs solo. The
// report ALWAYS carries a line — a positive lean with specifics, or a plain "not strongly
// business-leaning" — so the reader is never left wondering.
function buildBusinessLean(d1P, d1LagnaSign, amatyakaraka, compound){
  try{
    const L=(h)=>houseLord(d1LagnaSign,h);
    const occ=(h)=>occupantsOfHouse(d1P,h);
    const benefic=new Set(["Jupiter","Venus","Mercury","Moon"]);
    const nbFull=(p)=> !!((compound&&compound.neechaBhanga||[]).some(nb=>nb.planet===p && nb.level==="full"));
    const strong=(p)=> d1P[p] && (d1P[p].dignity==="Exalted"||d1P[p].dignity==="Own sign"||(d1P[p].dignity==="Debilitated"&&nbFull(p)));
    const weakOrDus=(p)=> d1P[p] && ((d1P[p].dignity==="Debilitated"&&!nbFull(p))||[6,8,12].includes(d1P[p].house));
    const wellPlaced=(p)=> d1P[p] && [1,2,4,5,7,9,10,11].includes(d1P[p].house) && !weakOrDus(p);
    const inHouse=(p,hs)=> d1P[p] && hs.includes(d1P[p].house);

    // COMMERCE support — the enterprise houses (3 self-effort, 7 trade/vyapara, 11 gains)
    // plus Mercury (commerce karaka).
    let commerce=0; const commerceWhy=[];
    if(strong("Mercury")||(inHouse("Mercury",[1,2,7,10,11])&&!weakOrDus("Mercury"))){ commerce+=2; commerceWhy.push("Mercury (commerce) well placed"); }
    else if(weakOrDus("Mercury")){ commerce-=1; commerceWhy.push("Mercury (commerce) under pressure"); }
    { const l7=L(7); if(l7&&wellPlaced(l7)){ commerce+=1; commerceWhy.push("7th lord "+l7+" (trade) well placed in the "+ordinalD(d1P[l7].house)); } }
    for(const h of [3,11]){ const l=L(h); if(l&&wellPlaced(l)){ commerce+=1; commerceWhy.push(ordinalD(h)+"-lord "+l+" well placed in the "+ordinalD(d1P[l].house)); } }
    for(const h of [3,7,11]){ if(occ(h).some(p=>benefic.has(p))){ commerce+=1; commerceWhy.push("benefic in "+ordinalD(h)); } }

    // TRADE / COMMODITY signature — the classical merchant markers a narrow "10th-lord only"
    // read misses: a strong 8th (bulk / wholesale / stored value), a node in the 7th
    // (marketplace volume, the 10th-from-10th), and the career karaka (Amatyakaraka) driving
    // a wealth/trade house. Counted separately so it can lift the grade on its OWN — a strong
    // merchant chart must not be suppressed for lacking generic "autonomy" markers.
    let tradeScore=0; const tradeWhy=[];
    { const l8=L(8);
      const eighthStrong = (l8 && strong(l8) && inHouse(l8,[8])) || occ(8).some(p=>strong(p));
      if(eighthStrong){ tradeScore++; commerce+=2; tradeWhy.push("a strong 8th-house placement — the classical signature of bulk / commodity / wholesale / stored-value trade"); } }
    if(inHouse("Rahu",[7])){ tradeScore++; commerce+=1; tradeWhy.push("a shadow planet in the house of trade (the marketplace — the 10th-from-10th) — high-volume or large-scale dealing"); }
    if(amatyakaraka && strong(amatyakaraka) && inHouse(amatyakaraka,[2,7,8,10,11])){ tradeScore++; commerce+=1; tradeWhy.push("the career indicator (Amatyakaraka) is strong in a wealth/trade house — a genuine commercial driver"); }
    commerceWhy.push(...tradeWhy);

    // AUTONOMY / independent drive — strong Sun/Mars, a self-directed career ruler, a
    // GENUINELY ACTIVATED 3rd of self-effort, and a shadow planet on the Ascendant (a
    // self-made, institution-independent streak). FIX: the 3rd credits autonomy only when the
    // 3rd is actually engaged — NOT merely because its lord is strong for an unrelated reason
    // elsewhere (the "strong 3rd lord" miscredit that over-stated an empty, unengaged 3rd).
    let autonomy=0; const autonomyWhy=[];
    if(strong("Sun")){ autonomy+=1; autonomyWhy.push("strong Sun — authority and self-reliance"); }
    if(strong("Mars")){ autonomy+=1; autonomyWhy.push("strong Mars — initiative and drive"); }
    { const l10=L(10); if(l10&&strong(l10)){ autonomy+=1; autonomyWhy.push("self-directed career ruler ("+l10+", the 10th lord, strong)"); }
      else if(l10&&inHouse(l10,[1,10])){ autonomy+=1; autonomyWhy.push("career ruler "+l10+" (10th lord) in an angle of self"); } }
    { const l3=L(3);
      const thirdActivated = occ(3).some(p=>strong(p)) || (l3 && strong(l3) && inHouse(l3,[1,3,10,11]));
      if(thirdActivated){ autonomy+=1; autonomyWhy.push("the 3rd house of self-effort is genuinely activated (enterprise drive)"); } }
    if(occ(1).some(p=>["Rahu","Ketu"].includes(p))){ autonomy+=1; autonomyWhy.push("a shadow planet on the Ascendant — a self-made, institution-independent streak"); }
    if((strong("Sun")||strong("Mars")) && (inHouse("Sun",[1,4,7,10])||inHouse("Mars",[1,4,7,10]))){ autonomy+=1; autonomyWhy.push("independent drive in an angle"); }

    // GRADE — an enterprise lean needs commerce support AND independence; BUT a strong,
    // multi-marker TRADE signature establishes a genuine merchant lean on its own, with
    // autonomy only deciding how solo-vs-structured it runs.
    // Thresholds tuned on a random population so a STRONG own-business lean stays a
    // meaningful minority (not a third of everyone). The genuine, multi-marker TRADE
    // signature (strongTrade) earns "strong" on its own with only light autonomy — that is
    // the rare merchant chart the old narrow read suppressed.
    let grade, statement; const strongTrade = tradeScore>=2;
    if((commerce>=5 && autonomy>=2) || (strongTrade && autonomy>=1)){
      grade="strong";
      statement = strongTrade
        ? "The chart genuinely supports running your own enterprise — a strong commercial and trade signature (the kind seen in commodity, wholesale and stored-value dealing) together with real independent drive."
        : "The chart genuinely leans toward running your own enterprise — both commerce support and real independent drive are present.";
    }
    else if((commerce>=4 && autonomy>=2) || (commerce>=3 && autonomy>=1 && tradeScore>=1) || strongTrade){
      grade="moderate";
      statement = strongTrade
        ? "A business of your own is genuinely supported — there is a real commercial and trade signature in the chart; weigh how independently you run it, since the self-direction markers are present without being dominant."
        : "A business of your own is workable and supported — but weigh it alongside employment rather than treating it as the obvious default; the independent-drive signals are present without being dominant.";
    }
    else if(commerce>=4 || (commerce>=3 && autonomy>=1)){ grade="mild"; statement="You are well-suited to commercial, business-facing work — but the chart supports this more within a structured role or organisation than as a solo independent venture, since the independent-drive markers are mild. Business is an option to weigh, not a clear calling."; }
    else { grade="none"; statement="The chart does not strongly lean toward independent business; a professional role or steady employment is the more natural fit, with any business kept measured and well-advised."; }
    const leans = (grade==="strong"||grade==="moderate");

    // partnership vs proprietorship, from the 7th
    const sOcc=occ(7); const s7lord=L(7);
    const sevAfflicted = sOcc.some(p=>["Ketu","Rahu","Saturn","Mars"].includes(p)) || weakOrDus(s7lord);
    const sevBenefic   = sOcc.some(p=>benefic.has(p)) || (s7lord&&wellPlaced(s7lord));
    let mode, modeNote;
    if(sevAfflicted && !sevBenefic){ mode="proprietorship"; modeNote="the partnership house carries caution — a shadow planet or heavy weight sits there — so a solo or proprietor route tends to suit you better than an equal partnership; vet any partner carefully and keep roles, money and exit terms clear from the start."; }
    else if(sevBenefic && !sevAfflicted){ mode="partnership"; modeNote="the partnership house is supported, so a well-chosen business partnership can genuinely work in your favour."; }
    else { mode="either"; modeNote="partnership and solo routes are both workable — let the specific people and terms decide, not a chart preference."; }

    return { grade, leans, statement, score:commerce+autonomy, commerce, autonomy, tradeScore, tradeWhy, commerceWhy, autonomyWhy, mode, modeNote,
      reconcileNote:"Hold this together with your Role Fit: a business lean does not override the relational, delivery-through-people signature — for many charts it means leading or owning a people-centred enterprise, not working in isolation.",
      fields: leans ? "commerce or running your own enterprise, ideally within the fields your Sector Fit points to above" : null,
      timingNote: "weigh any business move in the periods the Timing section marks as supportive — a steady, well-supported stretch, not a restless or testing one (and not a Rahu phase, where enterprise can look more promising than it proves).",
      caution: (weakOrDus("Mercury")||sevAfflicted) ? "keep finances conservative, avoid over-leverage and hasty expansion, and put every agreement in writing." : "ordinary commercial prudence is enough.",
      why: commerceWhy.concat(autonomyWhy) };
  }catch(_){ return null; }
}

// ── Foreign-land career (earning abroad vs. settling with permanency) ────────────────
// General law, read from several angles: the 12th (distant lands / residence abroad) and
// 9th (long journeys, fortune far away), the 7th (away from birthplace), Rahu as the foreign
// karaka, the 4th as the PULL FROM HOME (a loosened 4th favours settling away), and the
// career/earning houses' CONNECTION to the foreign houses (earning abroad vs. mere travel).
// Permanency is the 4th–12th relationship. Graded, conservative — a tendency, never a promise
// of a visa or a country.
function buildForeignCareer(d1P, d1LagnaSign, compound, dashas, vargaChart, birthDate){
  try{
    const L=(h)=>houseLord(d1LagnaSign,h);
    const occ=(h)=>occupantsOfHouse(d1P,h);
    const nbFull=(p)=> !!((compound&&compound.neechaBhanga||[]).some(nb=>nb.planet===p&&nb.level==="full"));
    const strong=(p)=> d1P[p]&&(d1P[p].dignity==="Exalted"||d1P[p].dignity==="Own sign"||(d1P[p].dignity==="Debilitated"&&nbFull(p)));
    const weakOrDus=(p)=> d1P[p]&&((d1P[p].dignity==="Debilitated"&&!nbFull(p))||[6,8,12].includes(d1P[p].house));
    const wellPlaced=(p)=> d1P[p]&&[1,2,4,5,7,9,10,11].includes(d1P[p].house)&&!weakOrDus(p);
    const inHouse=(p,hs)=> d1P[p]&&hs.includes(d1P[p].house);
    const hOf=(p)=> d1P[p]&&d1P[p].house;
    const l12=L(12), l9=L(9), l4=L(4), l10=L(10), l2=L(2);
    // CORE markers — each is a SPECIFIC foreign signal, not a common placement. Foreign
    // settlement is a minority signature, so the bar is genuine 12th/9th emphasis, not a
    // career-lord merely brushing the 9th (which is also domestic fortune/dharma).
    let core=0; const why=[]; let earning=false, settling=false;
    // 1. Rahu (foreign karaka) in the 12th — the sharpest single foreign signal
    if(inHouse("Rahu",[12])){ core++; why.push("the foreign significator sits in the house of distant lands (12th) — a strong pull abroad"); }
    // 2. travel-house link — 12th lord in the 9th, or 9th lord in the 12th. This is a one-way
    // dispositor LINK (the ruler of one sits in the other), NOT a mutual sign exchange
    // (parivartana) — so it must never be called an "exchange".
    if((l12&&inHouse(l12,[9])) || (l9&&inHouse(l9,[12]))){ core++;
      const dir = (l12&&inHouse(l12,[9])) ? ("the ruler of distant lands ("+l12+") sits in your 9th of long journeys") : ("the ruler of long journeys ("+l9+") sits in your 12th of distant lands");
      why.push(dir+" — the foreign-and-journeys axis is connected, so foreign ground recurs in the life"); }
    // 3. career abroad — the 10th lord in the 12th or 9th
    if(l10&&inHouse(l10,[12,9])){ core++; earning=true; why.push("the career ruler "+l10+" (10th lord) sits in your "+ordinalD(hOf(l10))+" — a foreign house — so work and standing can genuinely come from abroad or foreign-facing dealing"); }
    // 4. roots uprooted to foreign — the 4th lord carried into the 12th
    if(l4&&inHouse(l4,[12])){ core++; settling=true; why.push("the ruler of home and roots, "+l4+" (4th lord), is carried into your "+ordinalD(hOf(l4))+" — the house of distant lands — so the base of life can shift away from the birthplace"); }
    // 5. a genuine foreign cluster — two or more planets tenanting the 12th
    if(occ(12).length>=2){ core++; why.push("a cluster of planets in the house of distant lands — foreign settings are a recurring theme"); }

    // earning-abroad refinement: the wealth ruler (2nd) on a foreign house also counts
    if(l2&&inHouse(l2,[12,9])){ earning=true; if(!why.some(w=>w.includes("career ruler"))) why.push("the wealth ruler connects to a foreign house — income can flow from abroad or foreign-facing work"); }
    // permanency refinement: 12th lord strong and angular supports a lasting base
    if(l12&&strong(l12)&&[1,4,7,10].includes(hOf(l12))){ settling=true; }

    let grade, statement;
    if(core>=3){ grade="strong"; statement="The chart genuinely supports a career or livelihood connected to foreign lands"+(settling?", with real potential to settle there for the long term":"")+"."; }
    else if(core===2){ grade="moderate"; statement="There is real support for foreign-connected work or spells abroad — worth pursuing, though "+(settling?"how permanently you settle is less certain":"it tends toward periods abroad rather than a permanent base")+"."; }
    else if(core===1){ grade="mild"; statement="A foreign connection is possible — through travel, foreign-facing dealings or spells away — but it is a secondary thread, not a central one."; }
    else { grade="none"; statement="The chart does not particularly point abroad; the path is better rooted in your own region, with any foreign dealings kept opportunistic."; }

    // REMOTE-ONLY template: an exalted/own-sign planet in the 12th supports cross-border /
    // remote / export work from a home base even when the 10th lord has NO 9th/12th link (so
    // no relocation). Fills the V5 blind spot where the section was hard-suppressed.
    const strongIn12 = occ(12).find(p=>strong(p));
    const remoteOnly = (grade==="none"||grade==="mild") && !!strongIn12;
    const remoteNote = remoteOnly ? (strongIn12+" sits strong in your 12th house — so while permanent relocation abroad is not indicated, cross-border consulting, remote or overseas clients, and export-linked work from your home base are genuinely supported") : null;

    const base = { grade, score:core, earning, settling, statement, remoteOnly, remoteNote, why };
    if(!ENABLE_FOREIGN_SETTLEMENT) return base;

    // ── PERMANENT SETTLEMENT vs REMOTE/TEMPORARY (V9 relocation rules) ─────────────────────
    // Separate physical relocation from foreign WORK, using the 4th-house (homeland) axis — the
    // fix for the false "remote-only" negative. Classical, graded, a minority signature.
    const l1=L(1), l3=L(3), l6=L(6), l8=L(8);
    const aspH=(p,h)=> d1P[p] && typeof aspectsHouse==="function" && aspectsHouse(p, d1P[p].house, h);
    const ownSign=(p)=> d1P[p] && (V_OWN[p]||[]).includes(d1P[p].sign);
    const retro=(p)=> d1P[p] && d1P[p].retro;
    const lagIdx=V_SIGNS.indexOf(d1LagnaSign);
    const houseSign=(h)=> lagIdx>=0 ? V_SIGNS[(lagIdx+h-1)%12] : null;
    const badhakesh = (compound && compound.badhaka && compound.badhaka.planet) || null;
    const modL=signNature(d1LagnaSign), mod4=signNature(houseSign(4)), mod12=signNature(houseSign(12));

    let setScore=0; const setWhy=[]; let anchor=false, periodic=false;
    // A. 4th lord tied to the 9th or 12th (placement or aspect)
    if(l4 && (inHouse(l4,[9,12]) || aspH(l4,9) || aspH(l4,12))){ setScore+=1; setWhy.push("your 4th lord of home "+l4+" is tied to your foreign axis (9th/12th)"); }
    // B. THE decisive rule — the 4th lord is ALSO the 9th lord or the Badhakesh (uproot-and-resettle)
    if(l4 && (l4===l9 || l4===badhakesh)){ setScore+=2; setWhy.push("your 4th lord "+l4+" also "+(l4===l9?"rules your 9th house of distant lands":"serves as your Badhakesh, the uprooting planet")+" — the classic signature of leaving the birthplace to settle in a far land"); }
    // C. Rahu on the 4/8/12 axis (occupancy or aspect)
    if(inHouse("Rahu",[4,8,12]) || aspH("Rahu",4) || aspH("Rahu",8) || aspH("Rahu",12)){ setScore+=1; setWhy.push("Rahu, the significator of foreign lands, activates your 4th/8th/12th axis — a pull to physically relocate"); }
    // D. sign modality on the home axis — movable favours uprooting, fixed anchors
    if(mod4==="movable" || modL==="movable"){ setScore+=1; setWhy.push("movable signs on your Ascendant / home axis — a change of base comes more readily"); }
    if(mod4==="fixed" && modL==="fixed"){ anchor=true; setWhy.push("fixed signs on both your Ascendant and home axis — a strong pull to stay rooted"); }
    // E. home-anchor rule — 1st and 9th lords both in own signs, with no 4th-lord-to-12th link
    if(l1&&l9&&ownSign(l1)&&ownSign(l9) && !(l4&&inHouse(l4,[12]))){ anchor=true; setWhy.push("your Ascendant lord "+l1+" and your 9th lord "+l9+" both sit in their own signs — a deeply rooted bond to the homeland"); }
    // F. retrograde 3rd/4th lord in the 12th — foreign spells that pull back home (periodic, not permanent)
    if((l4&&inHouse(l4,[12])&&retro(l4)) || (l3&&inHouse(l3,[12])&&retro(l3))){ periodic=true;
      const rp=(l4&&inHouse(l4,[12])&&retro(l4))?l4:l3; const rh=(rp===l4)?"4th":"3rd";
      setWhy.push("your retrograde "+rh+" lord "+rp+" sits in the 12th — foreign spells that tend to pull you back home rather than a permanent move"); }
    // G. D10 cross-check — when the D1 10th lord is in the 12th, a D10 Ascendant-lord in the D10 9th
    //    anchors the professional identity in a foreign land (overrides a 'remote-from-home' reading)
    if(vargaChart && vargaChart.lagnaSign && l10 && inHouse(l10,[12]) && vargaChart.placements){
      const d10L=V_LORD[vargaChart.lagnaSign];
      const d10Lh=vargaChart.placements[d10L] ? vargaChart.placements[d10L].house : null;
      if(d10Lh===9){ setScore+=1; setWhy.push("in your career varga (D10) the professional Ascendant lord sits in the 9th — your working identity is anchored in a foreign land, not merely remote from home"); }
    }
    // Vipareeta Raja Yoga through the foreign/8th axis — crisis or distant lands invert into gain
    const vipAbroad = (l8&&inHouse(l8,[6,8,12])) || (l12&&inHouse(l12,[6,8,12]));
    if(vipAbroad){ const vipP=(l8&&inHouse(l8,[6,8,12]))?l8:l12;
      setWhy.push("your "+(vipP===l8?"8th":"12th")+" lord "+vipP+" placed in a difficult house forms a Vipareeta Raja Yoga — upheaval, foreign lands or restructuring can invert into real gain"); }

    let settlementProbability, settlementMode;
    if(anchor && setScore<3){ settlementProbability="low"; settlementMode="home-anchored"; }
    else if(setScore>=3){ settlementProbability=periodic?"moderate":"high"; settlementMode=periodic?"remote-temporary":"permanent"; }
    else if(setScore===2){ settlementProbability="moderate"; settlementMode=periodic?"remote-temporary":"permanent-leaning"; }
    else if(setScore===1 || remoteOnly){ settlementProbability="low"; settlementMode="remote-temporary"; }
    else { settlementProbability="low"; settlementMode="home-based"; }

    const settlementStatement =
      settlementMode==="permanent" ? "The chart genuinely supports PERMANENT settlement abroad — the base of life can shift to a distant land, not merely remote work from home."
      : settlementMode==="permanent-leaning" ? "There is real support for settling abroad, though whether it becomes permanent rests on choices and timing."
      : settlementMode==="remote-temporary" ? "Foreign connection favours spells abroad, overseas assignments or remote / cross-border work from a home base, rather than a permanent move."
      : settlementMode==="home-anchored" ? "You are strongly rooted to your homeland; foreign dealings stay opportunistic rather than a relocation."
      : "Any foreign dealings are best kept opportunistic, from a home base.";

    // Relocation dasha windows — 6th (visas), 8th (upheaval), 12th (foreign) lord sub-periods, only
    // when a genuine settlement signature is present (never for a home-anchored chart).
    let relocationWindows=null;
    if((settlementProbability==="high"||settlementProbability==="moderate") && settlementMode!=="home-anchored" && Array.isArray(dashas) && birthDate){
      const relLords=new Set([l6,l8,l12].filter(Boolean)); const byr=new Date(birthDate).getFullYear(); const wins=[];
      for(const md of dashas){ if(!Array.isArray(md.antarDasas))continue;
        for(const ad of md.antarDasas){ if(relLords.has(ad.lord)){ const sy=+String(ad.startDate).slice(0,4);
          wins.push({ window:String(ad.startDate).slice(0,7)+" to "+String(ad.endDate).slice(0,7), lords:md.lord+"–"+ad.lord, age:(byr&&sy)?sy-byr:null,
            role:"the "+ad.lord+" sub-period rules your "+(ad.lord===l6?"6th (visas, paperwork, service)":ad.lord===l8?"8th (upheaval, major transition)":"12th (foreign lands, leaving the known)")+" — a window that can activate a move abroad" }); } } }
      relocationWindows = wins.slice(0,4);
    }

    return { ...base, settlementProbability, settlementMode, settlementStatement, settlementFactors:setWhy,
      relocationWindows, vipareetaAbroad:!!vipAbroad, modality:{ ascendant:modL, fourth:mod4, twelfth:mod12 } };
  }catch(_){ return null; }
}

// ── Money & Income pattern (career sub-reading) ──────────────────────────────────────
// Closes the wealth/cash-flow blind spot: reads the 2nd (accumulated wealth) and 11th
// (gains/income) houses and their lords through the house-states, names HOW income flows best
// (steady service/retainers, structured trade margins, network gains) and whether speculation
// is supported — grounded in the chart (a debilitated wealth-ruler warns against speculation),
// and compound-aware (a cancelled debilitation reads as resilient discipline, not plain fail).
function buildMoneyFlow(d1P, d1LagnaSign, compound, houseStates){
  try{
    const L=(h)=>houseLord(d1LagnaSign,h);
    const occ=(h)=>occupantsOfHouse(d1P,h);
    const nbFull=(p)=>!!((compound&&compound.neechaBhanga||[]).some(nb=>nb.planet===p&&nb.level==="full"));
    const digOf=(p)=>d1P[p]&&d1P[p].dignity;
    const hOf=(p)=>d1P[p]&&d1P[p].house;
    const signOf=(p)=>d1P[p]&&d1P[p].sign;
    const strong=(p)=>d1P[p]&&(digOf(p)==="Exalted"||digOf(p)==="Own sign"||(digOf(p)==="Debilitated"&&nbFull(p)));
    const debilNoNB=(p)=>!!(d1P[p]&&digOf(p)==="Debilitated"&&!nbFull(p));
    const hs=(h)=>houseStates&&houseStates[h];
    const l2=L(2), l11=L(11), l5=L(5), l8=L(8);
    const why=[];
    const accumulation = hs(2)?hs(2).grade:null;
    const gains = hs(11)?hs(11).grade:null;
    if(l2&&hOf(l2)) why.push("your house of savings (2nd) is ruled by "+l2+", placed in the "+ordinalD(hOf(l2))+" ("+signOf(l2)+")");
    if(l11&&hOf(l11)) why.push("your house of income and gains (11th) is ruled by "+l11+", placed in the "+ordinalD(hOf(l11))+" ("+signOf(l11)+")");

    // income MODE(s)
    const modes=[];
    if([l2,l11].some(l=>l&&hOf(l)===6) || (hOf("Saturn")&&[2,11].includes(hOf("Saturn"))) || [l2,l11].includes("Saturn")) modes.push("steady service or structured, salaried/retainer income");
    if(occ(8).some(p=>strong(p)) || (l8&&strong(l8)&&hOf(l8)===8)) modes.push("structured trade margins (bulk, commodity or stored-value dealing)");
    if(gains==="strong"||gains==="supported") modes.push("gains that build steadily through networks and repeat clients");
    if(!modes.length) modes.push("steady, earned income rather than windfalls");

    // speculation read
    let speculation, specWhy;
    if(l2&&digOf(l2)==="Debilitated"&&nbFull(l2)){ speculation="disciplined"; specWhy="your savings-ruler "+l2+" is debilitated but cancelled — early money pressure gives way to resilient wealth built by discipline, not speculation"; }
    else if(debilNoNB(l2)||debilNoNB(l5)||debilNoNB("Jupiter")){ speculation="avoid"; specWhy=(debilNoNB(l2)?("your savings-ruler "+l2+" is debilitated"):debilNoNB(l5)?("your speculation-ruler "+l5+" is debilitated"):"the wealth significator Jupiter is debilitated")+" — speculative bets tend to misfire"; }
    else if(hs(5)&&hs(5).grade==="strong"){ speculation="cautious-ok"; specWhy="your house of speculation (5th) is well supported — measured, informed risks can pay, but keep them a minority of your capital"; }
    else speculation="measured";
    if(specWhy) why.push(specWhy);

    // dhana (wealth-forming) link between savings and income rulers
    let dhana=false;
    if(l2&&l11&&(hOf(l2)===hOf(l11) || (hOf(l2)===11&&hOf(l11)===2))){ dhana=true; why.push("the rulers of savings and income connect — a wealth-forming link"); }

    const specLine = speculation==="avoid" ? "Speculative, high-risk bets tend to misfire for this chart — keep capital in steady, disciplined channels."
      : speculation==="disciplined" ? "Wealth here is built by discipline and patience, not speculation — early money pressure resolves into resilient, accumulated value."
      : speculation==="cautious-ok" ? "Measured, well-informed risks can work, but should stay a small share of your capital."
      : "Steady accumulation suits this chart better than chasing windfalls.";
    const statement = "Your income flows best through "+modes.join(", and ")+". "+specLine;
    return { accumulation, gains, modes, speculation, dhana, statement, why };
  }catch(_){ return null; }
}

// ── Future Compass (all domains) ───────────────────────────────────────────────
// The engine produces many AD sub-windows (dashaTiming.keyWindows). The owner rule:
// the BACKEND keeps that full detail, but the REPORT consolidates to the 2-3 strongest
// upcoming bands — each weighted, named by nature (supportive / testing / mixed), with
// the PRECURSOR condition (what effort or circumstance it asks for) stated, plus a
// single "relief from ongoing stress" window that applies to every domain. No new
// ephemeris: this is pure consolidation over the dasha windows already computed.
const FC_BENEFIC = new Set(["Jupiter","Venus","Mercury","Moon"]);
const FC_MALEFIC = new Set(["Saturn","Mars","Rahu","Ketu","Sun"]);
function fcStartYr(y){ const m=String(y||"").match(/(\d{4})/); return m?parseInt(m[1],10):null; }
function fcEndYr(y){ const m=String(y||"").match(/(\d{4})\s*$/); return m?parseInt(m[1],10):null; }
function buildFutureCompass(dashaTiming, domainKey, cfg, karakaPlanet, hLord, d1P, occupants){
  if(!dashaTiming) return null;
  const nowYr = new Date().getFullYear();
  const occPlanets = new Set((occupants||[]).map(o=>o.planet));
  // Candidate pool: prefer the FULL forward-AD sequence (current MD onward) so the compass
  // never collapses for older natives whose domain-karaka periods are exhausted. Fall back
  // to the domain-filtered keyWindows only if the forward pool is unavailable.
  const pool = (Array.isArray(dashaTiming.forwardADs) && dashaTiming.forwardADs.length)
    ? dashaTiming.forwardADs
    : (Array.isArray(dashaTiming.keyWindows) ? dashaTiming.keyWindows : []);
  if(!pool.length) return null;
  const forwardWindows = pool.filter(w=>{ const ey=fcEndYr(w.years); return ey==null || ey>=nowYr; });
  if(!forwardWindows.length) return null;
  // Score every window.
  const scored = forwardWindows.map(w=>{
    const lord=w.ad; const pp=d1P[lord]||{};
    let score=0; const roles=[];
    if(lord===karakaPlanet){ score+=3; roles.push("significator"); }
    if(lord===hLord){ score+=3; roles.push(lord+" ("+ordinalD(cfg.house)+"-lord)"); }
    if(occPlanets.has(lord)){ score+=2; roles.push("domain-house planet"); }
    if(!roles.length) score+=1;
    if(pp.dignity==="Exalted"||pp.dignity==="Own sign") score+=2;
    else if(pp.dignity==="Debilitated") score-=1;
    else if(pp.dignity==="Combust") score-=1;
    if(FC_BENEFIC.has(lord)) score+=1;
    const sy=fcStartYr(w.years), ey=fcEndYr(w.years)||sy;
    if(sy!=null){ const d=sy-nowYr; if(d<=5) score+=2; else if(d<=10) score+=1; }
    const beneficIsh = FC_BENEFIC.has(lord) && pp.dignity!=="Debilitated" && pp.dignity!=="Combust";
    const testingIsh = FC_MALEFIC.has(lord) || pp.dignity==="Debilitated" || [6,8,12].includes(pp.house);
    const nature = (beneficIsh && !testingIsh) ? "supportive" : (testingIsh && !beneficIsh) ? "testing" : "mixed";
    return { w, lord, score, roles, sy, ey, nature, upcoming:!!w.upcoming };
  });
  // Consolidate: sort by score (then soonest), greedily pick up to 3 non-overlapping bands.
  const ranked=[...scored].sort((a,b)=> (b.score-a.score) || ((a.sy||9999)-(b.sy||9999)));
  const picks=[]; const overlaps=(a,b)=> a.sy!=null&&b.sy!=null && !(a.ey<b.sy || b.ey<a.sy);
  for(const s of ranked){ if(picks.length>=3) break; if(picks.some(p=>overlaps(p,s))) continue; picks.push(s); }
  picks.sort((a,b)=>(a.sy||9999)-(b.sy||9999));  // chronological for reading
  const isMarriage = domainKey==="marriage", isCareer = domainKey==="career";
  const themeFor=(nature)=>{
    if(isMarriage) return nature==="supportive" ? "a genuine opening for partnership — a meeting, a commitment, or a decisive step forward"
                        : nature==="testing" ? "a period that tests or reshapes the partnership, maturing the bond through patience"
                        : "an active, mixed window for partnership — real movement, with conscious effort required";
    if(isCareer)   return nature==="supportive" ? "a doorway in your working life — a rise, a move, or a chance to step up"
                        : nature==="testing" ? "a demanding stretch in work — obstacles, transitions or disruption that reshape the path"
                        : "a mixed but active career window — progress alongside real challenges";
    return nature==="supportive" ? ("a supportive, opening window for "+cfg.focus)
         : nature==="testing" ? ("a testing, consolidating window for "+cfg.focus)
         : ("an active, mixed window for "+cfg.focus);
  };
  const precursorFor=(nature)=>{
    if(nature==="supportive") return "It opens most fully when you are ready to meet it — prepared, available, and willing to act when the moment comes.";
    if(nature==="testing")    return "It rewards patience and steady effort — not forcing the timeline, keeping commitments honest, and meeting friction with maturity rather than reaction.";
    return "It mixes opening and testing — prepare the ground with real effort, then let timing do its part.";
  };
  const bands = picks.map(p=>{
    // co-occurring drivers: other scored windows that overlap this band
    const drivers = [...new Set(scored.filter(s=>overlaps(s,p)).map(s=>s.lord))];
    return { years:p.w.years, nature:p.nature, roles:p.roles, drivers, theme:themeFor(p.nature), precursor:precursorFor(p.nature) };
  });
  // Relief window — nearest UPCOMING supportive band (applies to every domain).
  const reliefCand = scored.filter(s=>s.nature==="supportive" && s.sy!=null && s.sy>=nowYr).sort((a,b)=>a.sy-b.sy)[0];
  const relief = reliefCand ? { years:reliefCand.w.years, driver:reliefCand.lord,
    note:"A lifting of pressure and a more supportive stretch — the point where ongoing strain in this area tends to ease." } : null;
  if(!bands.length && !relief) return null;
  return { bands, relief, horizonNote:("Read to "+(nowYr+20)+" (a 20-year horizon).") };
}

// ── Generic per-domain depth ("domain compass") ─────────────────────────────────
// Career has its own bespoke compass (businessLean / foreign / money / disruptions …).
// EVERY OTHER domain was running on the older isolated-placement + timing layer while the
// chart-wide compound states (Raja Yogas, Neecha Bhanga, nakshatra, badhaka, combustion,
// retrograde) and the multi-angle house-states were computed but never surfaced to it.
// This builder gives each of those domains the SAME depth, generically: it reads the
// domain's own house from multiple angles and pulls out only the compound factors that
// genuinely TOUCH the domain (its lord, its karaka, its occupants, or its own house), so
// nothing fires unless it is chart-true for THIS area. It is a general Vedic law applied
// by domain parameters — no chart is special-cased.
function buildPlanetDepth(planet, roleDesc, d1P){
  if(!planet || !d1P || !d1P[planet]) return null;
  const pl = d1P[planet];
  const dig = pl.dignity || "neutral";
  const rel = pl.signRelation || null;
  const digPhrase = (dig && dig!=="neutral") ? " ("+dig.toLowerCase()+")"
                  : (rel && rel!=="neutral" && rel!=="own") ? " (in a "+rel+"'s sign)" : "";
  // role NAMES the planet (so no renderer can surface a bare "ruler of …"); reading uses the
  // plain descriptor since it already opens with the planet.
  return { planet, role:planet+" — "+roleDesc, house:pl.house, sign:pl.sign, dignity:dig, signRelation:rel,
    reading: planet+" — "+roleDesc+" — sits in your "+ordinalD(pl.house)+" house in "+pl.sign+digPhrase+"." };
}
function buildDomainCompass(domainKey, cfg, hLord, karakaPlanet, d1P, d1LagnaSign, compound, houseStates){
  try{
    if(!compound) return null;
    const H = cfg.house;
    const rel = new Set([hLord, karakaPlanet].filter(Boolean));
    for(const [p,v] of Object.entries(d1P)){ if(v.house===H && p!=="Lagna") rel.add(p); }

    // 1. Multi-angle reading of the domain's OWN house, plus its Bhavat Bhavam derivative
    //    (the house-from-house — e.g. the 7th-from-7th = 1st for partnership's own strength).
    const houseState = (houseStates && houseStates[H]) || null;
    const derivHouse = ((2*H-2)%12)+1;
    const derivState = (derivHouse!==H && houseStates && houseStates[derivHouse]) ? houseStates[derivHouse] : null;

    // 2. The domain lord's and karaka's own compound condition (named, with dignity).
    const lordState   = buildPlanetDepth(hLord, "the ruler of your "+ordinalD(H)+" house of "+cfg.focus, d1P);
    const karakaState = karakaPlanet ? buildPlanetDepth(karakaPlanet, "the natural significator of "+cfg.focus, d1P) : null;

    // 3. Raja Yogas that TOUCH this domain (a yoga planet is the lord/karaka/occupant, or the
    //    yoga forms in this house) — so marriage surfaces a 7th-lord Raja Yoga, etc.
    const rajaYogas = (compound.rajaYogas||[]).filter(ry => (ry.planets||[]).some(p=>rel.has(p)) || ry.house===H);
    // 4. Named yogas (Gaja Kesari, Budhaditya) whose significator or seat touches the domain.
    const yogas = (compound.yogas||[]).filter(y => rel.has(y.from) || rel.has("Sun")&&y.name==="Budhaditya Yoga"&&(H===1||H===10) || y.house===H);
    // 5. Neecha Bhanga on a domain-relevant planet (graded; only if real).
    const neechaBhanga = (compound.neechaBhanga||[]).filter(nb => rel.has(nb.planet) && nb.level && nb.level!=="none");
    // 6. Nakshatra (star-lord) layer for the domain lord / karaka.
    const nakshatra = (compound.nakshatra||[]).filter(n => rel.has(n.planet));
    // 7. Combustion / retrograde of domain-relevant planets.
    const combustion = (compound.combustion||[]).filter(c => rel.has(c.planet));
    const retrograde = (compound.retroStrength||[]).filter(r => rel.has(r.planet));
    // 8. Badhaka when it falls on this domain's house OR its lord OR when the Badhakesh
    //    PLANET itself sits in the domain house (e.g. Venus, the 9th-lord Badhakesh for an
    //    Aquarius Lagna, sitting in the 7th — the V6 Native-4 miss).
    const badhaka = (compound.badhaka && (
        compound.badhaka.house===H ||
        compound.badhaka.planet===hLord ||
        (d1P[compound.badhaka.planet] && d1P[compound.badhaka.planet].house===H)
      )) ? compound.badhaka : null;

    const anything = houseState || derivState || lordState || karakaState || rajaYogas.length ||
      yogas.length || neechaBhanga.length || nakshatra.length || combustion.length || retrograde.length || badhaka;
    if(!anything) return null;
    return { house:H, focus:cfg.focus, lord:hLord, karaka:karakaPlanet, derivHouse,
      houseState, derivState, lordState, karakaState,
      rajaYogas, yogas, neechaBhanga, nakshatra, combustion, retrograde, badhaka };
  }catch(_){ return null; }
}
// ═══════════════════════════════════════════════════════════════════════════════
//  SOP-DEPTH MODULES (Career D10 lens / Karakamsha / AK–AmK ; Marriage classifiers ;
//  owner-only intimacy & affair timing). All classical, convergence-graded, switch-gated,
//  reversible. Built from rules — NO constant tuned to any known chart.
// ═══════════════════════════════════════════════════════════════════════════════
const _vHouseOf=(vc,p)=> (vc&&vc.placements&&vc.placements[p])?vc.placements[p].house:null;
function _vLordOfHouse(vc,h){ if(!vc||!vc.lagnaSign) return null; const li=V_SIGNS.indexOf(vc.lagnaSign); if(li<0) return null; return V_LORD[V_SIGNS[(li+h-1)%12]]; }

// ── Career: the full D10 (Dashamsha) surgical lens — SEPARATE from the D1+D9 verdict ──
function buildD10Lens(vc, d1LagnaSign){
  try{
    if(!vc||!vc.lagnaSign||!vc.placements||!vc.houses) return null;
    const occN=(h)=>((vc.houses[h])||[]).length;
    const d10L=V_LORD[vc.lagnaSign], d10Lh=_vHouseOf(vc,d10L);
    const d10LDesc = d10Lh==null?null : ([1,10].includes(d10Lh)?"commands the professional environment directly":[3,6,11].includes(d10Lh)?"climbs through effort, competition and networks":[5,9].includes(d10Lh)?"earns standing through knowledge, mentors or fortune":[8,12].includes(d10Lh)?"works behind the scenes, in research, or through periodic reinvention":"operates steadily in a supporting capacity");
    const tenthLord=_vLordOfHouse(vc,10), tenthLordH=_vHouseOf(vc,tenthLord);
    const sunH=_vHouseOf(vc,"Sun"), satH=_vHouseOf(vc,"Saturn"); const karakaNote=[];
    if([1,10,11,9].includes(sunH)) karakaNote.push("the Sun (authority) is well placed in the D10 — enduring status / leadership");
    if([1,10,3,6,11].includes(satH)) karakaNote.push("Saturn (work-ethic, institutions) is well placed in the D10 — durable professional stamina");
    const sixth=occN(6), seventh=occN(7), gains=occN(2)+occN(11); let workMode=null;
    if(seventh>sixth && seventh>0) workMode={lean:"consulting / client-facing / independent practice", basis:"the D10 7th (clients, advisory) outweighs the D10 6th"};
    else if(sixth>0 && sixth>=seventh) workMode={lean:"salaried / structured service / execution", basis:"the D10 6th (daily service, competition) carries the weight"};
    else if(gains>0) workMode={lean:"gains convert through networks and fees", basis:"the D10 2nd/11th (revenue, networks) are emphasised"};
    const d1TenthLord=houseLord(d1LagnaSign,10), crossH=_vHouseOf(vc,d1TenthLord);
    const crossNote = crossH==null?null : ([1,2,4,5,7,9,10,11].includes(crossH)?"your D1 career promise carries cleanly into the professional sphere (D10 "+crossH+"th)":[6,8,12].includes(crossH)?"your career manifests through pivots, behind-the-scenes strategy or reinvention (your D1 10th lord "+d1TenthLord+" falls in the D10 "+crossH+"th)":"your career promise is workable in the D10 ("+crossH+"th)");
    return { d10Lagna:vc.lagnaSign, d10LagnaLord:{planet:d10L,house:d10Lh,note:d10LDesc},
      d10TenthLord:{planet:tenthLord,house:tenthLordH}, d10TenthOccupants:(vc.houses[10]||[]),
      karakaNote, workMode, crossLink:{d1TenthLord,d10House:crossH,note:crossNote},
      confidence:"D10 is birth-time-sensitive (the D10 Lagna shifts about every 12 minutes); treat this as a strong-probability refinement that depends on an accurate birth time, read ALONGSIDE — not above — the D1+D9 foundation." };
  }catch(_){ return null; }
}
function buildKarakamsha(charaKarakas, d9Houses, d9LagnaSign){
  try{
    const ak=(charaKarakas&&charaKarakas.karakas)?(charaKarakas.karakas.find(k=>k.role==="Atmakaraka")||{}).planet:null;
    if(!ak||!d9LagnaSign||!d9Houses) return null;
    let akH=null; for(let h=1;h<=12;h++){ if((d9Houses[h]||[]).includes(ak)){akH=h;break;} }
    if(akH==null) return null;
    const li=V_SIGNS.indexOf(d9LagnaSign); if(li<0) return null;
    const kSign=V_SIGNS[(li+akH-1)%12]; const tenthH=((akH-1+9)%12)+1;
    return { atmakaraka:ak, karakamshaSign:kSign, occupants:(d9Houses[akH]||[]),
      tenthFromKarakamsha:{ sign:V_SIGNS[(li+tenthH-1)%12], occupants:(d9Houses[tenthH]||[]) },
      note:"Karakamsha (the Atmakaraka "+ak+"'s navamsha sign) and the 10th from it are the classical pointer to the true nature of vocation and calling." };
  }catch(_){ return null; }
}
// SELF & CHARACTER depth (Domain Patch 1). The Lagna–Sun–Moon–Atmakaraka identity triad read across
// D1 and D9 (dignity + nakshatra star-lord + house angle), the D1→D9 self-maturation shift of the
// Lagna lord and Atmakaraka, the Paka Lagna (secondary ascendant), the Karakamsha, the Chandra Lagna
// cross-check, and the Rahu–Ketu nodal axis with the dominant house-opposition weight. CONSUMES the
// shared nakshatra data (compound.nakshatra / nakOf) and buildKarakamsha — it does not rebuild them.
function buildSelfContext({ d1P, d1LagnaSign, d9Houses, d9LagnaSign, hLord, charaKarakas, ascLon, compound }){
  try{
    if(!d1P || !d1LagnaSign) return null;
    const li=V_SIGNS.indexOf(d1LagnaSign); const d9li=V_SIGNS.indexOf(d9LagnaSign);
    const akPlanet=(charaKarakas&&charaKarakas.karakas)?(charaKarakas.karakas.find(k=>k.role==="Atmakaraka")||{}).planet:null;
    const hof=(p)=> d1P[p] && d1P[p].house;
    const sof=(p)=> d1P[p] && d1P[p].sign;
    const digOf=(p)=> d1P[p] && d1P[p].dignity;
    const d9HouseOf=(p)=>{ if(!d9Houses)return null; for(let h=1;h<=12;h++){ if((d9Houses[h]||[]).includes(p))return h; } return null; };
    const d9SignOf=(p)=>{ const h=d9HouseOf(p); return (h&&d9li>=0)?V_SIGNS[(d9li+h-1)%12]:null; };
    const nakOfPlanet=(p)=>{ const n=(compound&&compound.nakshatra||[]).find(x=>x.planet===p); return n?{nakshatra:n.nakshatra, starLord:n.lord, starLordHouse:(n.lordHouse!=null?n.lordHouse:null)}:null; };
    const K=[1,4,7,10], T=[1,5,9], D=[6,8,12];
    const ordH=(h)=>ordinalD(h);

    // ── identity triad: Lagna (point), Lagna lord, Sun, Moon, Atmakaraka — each across D1 and D9.
    const member=(role, planet, isPoint)=>{
      if(isPoint){
        const nk=(ascLon!=null)?nakOf(ascLon):null; const slord=nk?nk.lord:null;
        return { role, planet:null,
          d1:{ sign:d1LagnaSign, house:1, dignity:null, nakshatra:nk?nk.name:null, starLord:slord, starLordHouse:slord?hof(slord):null },
          d9:{ sign:d9LagnaSign, house:1, dignity:null } };
      }
      if(!planet || !d1P[planet]) return null;
      const nk=nakOfPlanet(planet);
      const d9h=d9HouseOf(planet), d9s=d9SignOf(planet);
      return { role, planet,
        d1:{ sign:sof(planet), house:hof(planet), dignity:digOf(planet), nakshatra:nk?nk.nakshatra:null, starLord:nk?nk.starLord:null, starLordHouse:nk?nk.starLordHouse:null },
        d9:{ sign:d9s, house:d9h, dignity:(d9s?vDig(planet,d9s):null) } };
    };
    const triad=[
      member("Lagna (the rising self)", null, true),
      member("Lagna lord (how the self operates)", hLord, false),
      member("Sun (soul / vitality)", "Sun", false),
      member("Moon (mind / emotional baseline)", "Moon", false),
      member("Atmakaraka (the soul's central theme)", akPlanet, false),
    ].filter(Boolean);

    // ── D1→D9 self-maturation shift for the Lagna lord and the Atmakaraka.
    const classifyShift=(p)=>{
      if(!p) return null; const d1h=hof(p), d9h=d9HouseOf(p); if(!d1h||!d9h) return null;
      const d1d=digOf(p), d9s=d9SignOf(p), d9d=d9s?vDig(p,d9s):null;
      const place=(h)=> D.includes(h)?"testing":(K.includes(h)||T.includes(h))?"strong":"neutral";
      const p1=place(d1h), p2=place(d9h); let dir, note;
      if(p1==="testing" && p2==="strong"){ dir="rises"; note=p+" begins under pressure (the "+ordH(d1h)+" in the birth chart) and strengthens in the navamsha (the "+ordH(d9h)+") — early self-doubt or reinvention giving way to second-half authority and clarity"; }
      else if(p1==="strong" && p2==="testing"){ dir="inward"; note=p+" starts prominent (the "+ordH(d1h)+") but the navamsha (the "+ordH(d9h)+") turns it inward — early visibility maturing into a quieter, more self-defined authority"; }
      else if(d1d==="Debilitated" && (d9d==="Exalted"||d9d==="Own sign")){ dir="rises"; note=p+" is debilitated in the birth chart but dignified in the navamsha — a classic late-blooming strength: an early setback that matures into real clarity"; }
      else if((d1d==="Exalted"||d1d==="Own sign") && d9d==="Debilitated"){ dir="humbles"; note=p+" is dignified at birth but humbled in the navamsha — an early ease that life asks you to re-earn more consciously in the second half"; }
      else { dir="steady"; note=p+" holds a fairly steady quality from the birth chart (the "+ordH(d1h)+") into the navamsha (the "+ordH(d9h)+") — consistent self-expression rather than one dramatic turning point"; }
      return { planet:p, d1House:d1h, d9House:d9h, d1Dignity:d1d, d9Dignity:d9d, dir, note };
    };
    const maturation={ lagnaLord:classifyShift(hLord), atmakaraka:classifyShift(akPlanet) };

    // ── Paka Lagna (sign the Lagna lord occupies) — a secondary ascendant colouring temperament.
    const pakaSign=sof(hLord);
    const pakaLagna=pakaSign?{ sign:pakaSign, lord:V_LORD[pakaSign],
      note:"The Paka Lagna is the sign your Lagna lord ("+hLord+") occupies — "+pakaSign+" — a secondary ascendant that adds a "+pakaSign+" colouring to your core "+d1LagnaSign+" temperament." }:null;

    // ── Chandra Lagna (Moon sign) — character is read 50% from the Lagna, 50% from the Moon.
    const moonSign=sof("Moon");
    const chandraLagna=moonSign?{ sign:moonSign, house:hof("Moon"), lord:V_LORD[moonSign],
      note:"Your Chandra Lagna (Moon sign, "+moonSign+") is the emotional-mind ascendant, read alongside the rising sign — character is half the Lagna, half the Moon." }:null;

    // ── Nodal axis (Rahu–Ketu) + the dominant house-opposition by planetary weight (all six axes).
    const axisOf=(h)=> [1,7].includes(h)?"1-7":[4,10].includes(h)?"4-10":[2,8].includes(h)?"2-8":[5,11].includes(h)?"5-11":[3,9].includes(h)?"3-9":[6,12].includes(h)?"6-12":null;
    const rahuH=hof("Rahu"), ketuH=hof("Ketu");
    const nodalAxis=rahuH?{ axis:axisOf(rahuH), rahuHouse:rahuH, ketuHouse:ketuH,
      meaning:AXIS_THEMES[axisOf(rahuH)]||"", note:"Your Rahu–Ketu axis falls on the "+ordH(rahuH)+"–"+ordH(ketuH||((rahuH+6-1)%12)+1)+" houses — the life-curriculum the chart keeps returning to." }:null;
    const axisW={'1-7':0,'4-10':0,'2-8':0,'5-11':0,'3-9':0,'6-12':0};
    for(const p of Object.keys(d1P)){ if(p==="Lagna")continue; const h=hof(p); if(!h)continue; const ax=axisOf(h); if(!ax)continue; axisW[ax]+= (K.includes(h)||T.includes(h))?2:1; }
    const domEntry=Object.entries(axisW).sort((a,b)=>b[1]-a[1])[0];
    const dominantAxis=domEntry&&domEntry[1]>0?{ axis:domEntry[0], weight:domEntry[1], meaning:AXIS_THEMES[domEntry[0]]||"" }:null;

    return { triad, maturation, pakaLagna, karakamsha:buildKarakamsha(charaKarakas, d9Houses, d9LagnaSign), chandraLagna, nodalAxis, dominantAxis };
  }catch(_){ return null; }
}
function buildAkAmkRelation(charaKarakas, d1P){
  try{
    const g=(r)=>(charaKarakas&&charaKarakas.karakas)?(charaKarakas.karakas.find(k=>k.role===r)||{}).planet:null;
    const ak=g("Atmakaraka"), amk=g("Amatyakaraka");
    if(!ak||!amk||!d1P[ak]||!d1P[amk]) return null;
    const a=d1P[ak].house, m=d1P[amk].house; if(!a||!m) return null;
    const fwd=((m-a+12)%12)+1, back=((a-m+12)%12)+1; const rel=new Set([fwd,back]);
    const shadashtak=rel.has(6)&&rel.has(8), dwirdwadash=rel.has(2)&&rel.has(12);
    const smooth=[1,5,9,4,7,10,11].some(x=>rel.has(x));
    let verdict,note;
    if(shadashtak||dwirdwadash){ verdict="friction"; note="The soul significator ("+ak+") and the career significator ("+amk+") sit in a "+(shadashtak?"6/8 (Shadashtak)":"2/12 (Dwirdwadash)")+" relationship — career tends to pivot or feel misaligned until work is brought into line with personal values."; }
    else if(smooth){ verdict="aligned"; note="The soul ("+ak+") and career ("+amk+") significators sit in a "+fwd+"/"+back+" relationship — a naturally aligned, mutually supportive link between who you are and how you work."; }
    else { verdict="neutral"; note="The soul ("+ak+") and career ("+amk+") significators sit "+fwd+" houses apart — a workable, neutral relationship."; }
    return { atmakaraka:ak, amatyakaraka:amk, houses:{ak:a,amk:m}, distance:fwd, verdict, note };
  }catch(_){ return null; }
}

// ── Axis self-interpretation foundation ──────────────────────────────────────
// The dominant HOUSE axis (where the chart's weight sits), recomputed cheaply from D1 so the
// self-interpretation appendix can name it without threading the full classification through.
function buildDominantAxis(d1P){
  try{
    const W = {'1-7':0,'4-10':0,'2-8':0,'5-11':0,'3-9':0};
    const PW = {Sun:1.2,Moon:1.2,Mars:1,Mercury:1,Jupiter:1.2,Venus:1,Saturn:1,Rahu:1.1,Ketu:1.1};
    for(const p of Object.keys(PW)){ const h = d1P[p] && d1P[p].house; if(!h) continue; const w = PW[p];
      if([1,7].includes(h))  W['1-7']  += w;
      if([4,10].includes(h)) W['4-10'] += w;
      if([2,8].includes(h))  W['2-8']  += w;
      if([5,11].includes(h)) W['5-11'] += w;
      if([3,9].includes(h))  W['3-9']  += w; }
    const top = Object.entries(W).sort((a,b)=>b[1]-a[1])[0];
    if(!top || top[1] <= 0) return null;
    return { pair: top[0], weight: +top[1].toFixed(1) };
  }catch(_){ return null; }
}
// Plain-life meaning of each house, for the nodal recurring-lesson decoder (ASCII only).
const _HOUSE_LIFE = { 1:"your own identity and how you show up", 2:"security, money and self-worth",
  3:"courage, initiative and your own voice", 4:"home, roots and emotional ground",
  5:"love, creativity, children and self-expression", 6:"work, service, health and daily routine",
  7:"partnership and the other person", 8:"intimacy, shared resources and deep change",
  9:"meaning, belief and the wider horizon", 10:"career, status and your public role",
  11:"friendships, networks and gains", 12:"solitude, surrender and the inner world" };
const _HOUSE_SHORT = {1:"self",2:"security",3:"initiative",4:"home",5:"the heart",6:"daily work",
  7:"partnership",8:"deep intimacy",9:"meaning",10:"career",11:"community",12:"the inner world"};
// THE RECURRING LESSON — the Rahu/Ketu (and, where it lands on the domain, Saturn) pattern that
// repeats until consciously integrated. Framed for ACTION and, in marriage, as early-life emotional
// protection. Universal; the domain note sharpens it when the nodes/Saturn touch the domain axis.
// The six nodal axes as a single plain-language behavioural loop (the "Recurring Pattern" the
// reader must outgrow). The node axis is always one opposite pair, so one label always applies.
const _NODAL_LOOP = {
  '1-7':"Self vs Other — being wholly yourself versus over-adapting to the people you love",
  '2-8':"Holding on vs Letting change in — security and self-worth versus upheaval and shared control",
  '3-9':"Your own hustle vs Trusting guidance — self-reliant effort versus surrender to mentors and the bigger picture",
  '4-10':"Inner peace vs Outer achievement — roots and emotional ground versus ambition and public standing",
  '5-11':"Authentic self-expression vs Crowd approval — creating from the heart versus performing for the network",
  '6-12':"Control vs Release — daily perfectionism versus rest, trust and letting go" };
// Saturn's special aspects fall on the 3rd, 7th and 10th houses FROM Saturn.
function _saturnAspects(sh){ return [3,7,10].map(k => ((sh-1+(k-1))%12)+1); }
function buildRecurringLesson(domainKey, d1P, cfg){
  try{
    const rh = d1P.Rahu && d1P.Rahu.house, kh = d1P.Ketu && d1P.Ketu.house, sh = d1P.Saturn && d1P.Saturn.house;
    if(!rh || !kh) return null;
    const lo = Math.min(rh, kh) <= 6 ? Math.min(rh, kh) : Math.min(rh, kh) - 6;  // canonical axis key 1..6
    const loop = _NODAL_LOOP[lo + "-" + (lo + 6)] || null;
    const pattern = "A quiet pattern repeats through your life: you keep reaching toward " + _HOUSE_LIFE[rh] +
      " — magnetic, but never quite enough — while under-valuing " + _HOUSE_LIFE[kh] +
      ", which already runs deep in you because it was mastered long ago. The same lesson circles back until you stop chasing the first at the cost of the second.";
    const action = "Each time the restless pull toward " + _HOUSE_SHORT[rh] + " rises, steady yourself in your quiet strength in " +
      _HOUSE_SHORT[kh] + ". The growth was never in the chase — it is in holding the two in balance.";
    const why = "Rahu in your " + ordinalD(rh) + " house (the hunger) opposite Ketu in your " + ordinalD(kh) + " house (the dismissed gift).";
    let domainNote = null;
    if(domainKey === "marriage"){
      if([1,7].includes(rh) || [1,7].includes(kh))
        domainNote = "In closeness this is the core one: " + ((rh===7||kh===1)
          ? "you can lose yourself in the other person, over-giving until you disappear"
          : "you can hold a part of yourself back, treating deep connection as something you have already outgrown") +
          ". Becoming aware of this early is a genuine emotional protection — it lets you connect fully without either abandoning yourself or quietly withdrawing, long before the pattern can cost you.";
      else
        domainNote = "In closeness, the same pull shows up as seeking in another person what is really yours to grow. Seeing it early protects you from asking anyone to fill a space only you can fill.";
    }
    let saturnLesson = null;
    const dh = cfg && cfg.house;
    const satAsp = sh ? _saturnAspects(sh) : [];
    const satTouch = sh && (sh === dh || satAsp.includes(dh) || (domainKey==="marriage" && (sh===7 || satAsp.includes(7))));
    if(satTouch){
      const how = (sh === dh) ? "sits in" : "casts its disciplining gaze on";
      saturnLesson = "Saturn also " + how + " your " + ordinalD(sh === dh ? sh : dh) + " house, so this is an area life tests more than once — read its delays as training, not rejection, and the patience you build here becomes a lasting strength.";
    }
    return { pattern, loop, why, action, domainNote, saturnLesson };
  }catch(_){ return null; }
}
// ── Career: concrete vocation fields (planet→field families, refined by the 10th-lord's element) ──
const _CAREER_FIELDS = {
  Sun:["government & public administration","leadership & senior management","politics or civil services","power, energy & authority-linked roles"],
  Moon:["public-facing & community roles","hospitality, food & beverages","healthcare & caregiving","travel, consumer goods & residential real estate"],
  Mars:["engineering & technical fields","defence, police or security","surgery & emergency medicine","construction, real estate & manufacturing","sports & physical professions"],
  Mercury:["commerce, trading & accounting","writing, editing & communications","software, data & analytics","consulting & advisory","technical teaching"],
  Jupiter:["teaching & academia","law & the judiciary","finance, banking & wealth advisory","counselling, coaching & guidance","publishing & knowledge work"],
  Venus:["arts, design & creative fields","media & entertainment","fashion, beauty & luxury goods","hospitality & diplomacy","music & performance"],
  Saturn:["infrastructure, operations & logistics","mining, oil, steel & heavy industry","agriculture & land-based work","long-service institutions & the judiciary","process manufacturing"],
  Rahu:["technology & IT","aviation, import-export & foreign trade","pharmaceuticals & chemicals","markets, speculation & new-age ventures","electronics & disruptive fields"],
  Ketu:["IT & research","pharma, medicine & healing","spiritual, occult & niche specialties","forensics & investigation"],
};
const _ELEMENT_FLAVOR = { fire:"dynamic, leadership-led or entrepreneurial", earth:"structured, material and operational", air:"communication-, network- or technology-driven", water:"creative, caring or research-oriented" };
const _SIGN_ELEMENT = { Aries:"fire",Leo:"fire",Sagittarius:"fire", Taurus:"earth",Virgo:"earth",Capricorn:"earth", Gemini:"air",Libra:"air",Aquarius:"air", Cancer:"water",Scorpio:"water",Pisces:"water" };
// Sign MODALITY (chara/sthira/dwiswabhava) — a standard Vedic primitive: movable signs favour
// change, travel and relocation; fixed signs anchor and stay put; dual signs bring periodic,
// adaptive movement. Reusable across the engine; used first by the foreign-settlement reading.
const _SIGN_MODALITY = { Aries:"movable",Cancer:"movable",Libra:"movable",Capricorn:"movable", Taurus:"fixed",Leo:"fixed",Scorpio:"fixed",Aquarius:"fixed", Gemini:"dual",Virgo:"dual",Sagittarius:"dual",Pisces:"dual" };
function signNature(sign){ return _SIGN_MODALITY[sign] || null; }
function buildCareerFields(ctx){
  try{
    const { tenthLord, d1P, vargaChart, charaKarakas } = ctx;
    if(!tenthLord || !d1P) return null;
    const amk=(charaKarakas&&charaKarakas.karakas)?(charaKarakas.karakas.find(k=>k.role==="Amatyakaraka")||{}).planet:null;
    const d10TenthLord=(vargaChart&&vargaChart.lagnaSign)? V_LORD[V_SIGNS[(V_SIGNS.indexOf(vargaChart.lagnaSign)+9)%12]] : null;
    const tenthOcc=Object.keys(d1P).filter(p=> d1P[p] && d1P[p].house===10);
    const order=[tenthLord, d10TenthLord, amk, tenthOcc[0]].filter(Boolean);   // most-weighted significators first
    const seen=new Set(); const fields=[];
    for(const p of order){ const fam=_CAREER_FIELDS[p]; if(!fam) continue;
      for(const f of fam.slice(0,2)){ if(!seen.has(f)){ seen.add(f); fields.push(f); } if(fields.length>=5) break; }
      if(fields.length>=5) break;
    }
    const sign=d1P[tenthLord] && d1P[tenthLord].sign; const elem=sign? _SIGN_ELEMENT[sign] : null;
    if(!fields.length) return null;
    return { tenthLord, d10TenthLord, amatyakaraka:amk, occupant:tenthOcc[0]||null, fields:fields.slice(0,5),
      elementFlavor: elem? _ELEMENT_FLAVOR[elem] : null,
      note:"Concrete field families indicated by your 10th lord "+tenthLord+(d10TenthLord?(", the D10 10th lord "+d10TenthLord):"")+(amk?(" and your Amatyakaraka "+amk):"")+" — the most chart-aligned directions (a strong probability, not the only possible paths)." };
  }catch(_){ return null; }
}

// ── Marriage: Upapada (Arudha of the 12th) + nature / foreign / wealth classifiers ──
function _arudhaSign(houseNum, lagnaSign, d1P){
  try{
    const li=V_SIGNS.indexOf(lagnaSign); if(li<0) return null;
    const houseSignIdx=(li+houseNum-1)%12, lord=V_LORD[V_SIGNS[houseSignIdx]];
    if(!lord||!d1P[lord]||!d1P[lord].sign) return null;
    const lordSignIdx=V_SIGNS.indexOf(d1P[lord].sign); if(lordSignIdx<0) return null;
    const d=((lordSignIdx-houseSignIdx+12)%12)+1; let arIdx=(lordSignIdx+d-1)%12;
    const relToHouse=((arIdx-houseSignIdx+12)%12)+1;
    if(relToHouse===1||relToHouse===7) arIdx=(arIdx+9)%12;   // classical Arudha exception
    return V_SIGNS[arIdx];
  }catch(_){ return null; }
}
function buildMarriageNature(d1P, d1LagnaSign, hLord){
  try{
    const H=(p)=>d1P[p]&&d1P[p].house;
    const link=(a,b)=>{ if(!a||!b)return false; const ha=H(a),hb=H(b); if(!ha||!hb)return false; return ha===hb||aspectsHouse(a,ha,hb)||aspectsHouse(b,hb,ha); };
    const l5=houseLord(d1LagnaSign,5), l7=hLord||houseLord(d1LagnaSign,7), l2=houseLord(d1LagnaSign,2), l9=houseLord(d1LagnaSign,9);
    let loveScore=0; const loveF=[];
    if(l5&&l7&&link(l5,l7)){ loveScore+=2; loveF.push("your 5th lord "+l5+" (romance) and 7th lord "+l7+" (marriage) are linked"); }
    if(l7&&H(l7)===5){ loveScore+=1; loveF.push("the 7th lord "+l7+" sits in the 5th (house of love)"); }
    if(l5&&H(l5)===7){ loveScore+=1; loveF.push("the 5th lord "+l5+" sits in the 7th"); }
    if(H("Venus")===5||H("Venus")===7){ loveScore+=1; loveF.push("Venus sits in the 5th/7th"); }
    if((l7&&link("Rahu",l7))||H("Rahu")===7){ loveScore+=1; loveF.push("Rahu touches the marriage axis (self-chosen / unconventional union)"); }
    let arrScore=0; const arrF=[];
    if(l7&&((l2&&link(l7,l2))||(l9&&link(l7,l9)))){ arrScore+=2; arrF.push("your 7th lord "+l7+" is tied to the 2nd/9th (family and dharma)"); }
    if((l7&&link("Jupiter",l7))||H("Jupiter")===7){ arrScore+=1; arrF.push("Jupiter (tradition, elders) influences the 7th"); }
    if((l7&&link("Saturn",l7))||H("Saturn")===7){ arrScore+=1; arrF.push("Saturn (convention, duty) influences the 7th"); }
    const margin=Math.abs(loveScore-arrScore);
    const verdict = (margin>=2&&loveScore>arrScore)?"love-leaning":(margin>=2&&arrScore>loveScore)?"arranged-leaning":(loveScore||arrScore)?"mixed":"unmarked";
    return { verdict, loveScore, arrScore, loveFactors:loveF, arrangedFactors:arrF,
      note:"A leaning in HOW the union is likely to form (self-chosen vs family-arranged) — a strong probability, not a rule; modern unions often blend both." };
  }catch(_){ return null; }
}
function buildForeignSpouse(d1P, d1LagnaSign, hLord, darakaraka, ulSign){
  try{
    const H=(p)=>d1P[p]&&d1P[p].house;
    const conj=(a,b)=>{ const ha=H(a),hb=H(b); return ha&&hb&&ha===hb; };
    const asp=(a,b)=>{ const ha=H(a),hb=H(b); return ha&&hb&&ha!==hb&&aspectsHouse(a,ha,hb); };
    const l7=hLord||houseLord(d1LagnaSign,7), l12=houseLord(d1LagnaSign,12), l9=houseLord(d1LagnaSign,9);
    let score=0; const F=[]; let coreForeign=false, coreCommunity=false;
    // CORE community: Rahu IN the 7th, or CONJUNCT the 7th lord / Darakaraka (occupancy-grade). A lone
    // Rahu ASPECT is only a light hint (+1), never enough on its own — this is the over-fire fix.
    if(H("Rahu")===7){ score+=2; coreCommunity=true; F.push("Rahu sits in the 7th — a partner from a different community, background or convention"); }
    else if((l7&&conj("Rahu",l7))||(darakaraka&&conj("Rahu",darakaraka))){ score+=2; coreCommunity=true; F.push("Rahu is conjunct the 7th lord "+(l7||"")+" / Darakaraka — a different-community or unconventional background"); }
    else if(l7&&asp("Rahu",l7)){ score+=1; F.push("Rahu aspects the 7th lord "+l7+" (a lighter cross-community hint)"); }
    // CORE foreign: occupancy links across the 7th and the 9th/12th (distant / overseas).
    if(l7&&H(l7)===12){ score+=2; coreForeign=true; F.push("the 7th lord "+l7+" sits in the 12th — a foreign or distant spouse / settling abroad"); }
    if(l12&&H(l12)===7){ score+=2; coreForeign=true; F.push("the 12th lord "+l12+" sits in the 7th (a foreign / distant partnership)"); }
    if(l7&&H(l7)===9){ score+=1; coreForeign=true; F.push("the 7th lord "+l7+" sits in the 9th — met through study, travel or different roots"); }
    if(l9&&H(l9)===7){ score+=1; coreForeign=true; F.push("the 9th lord "+l9+" sits in the 7th"); }
    // SUPPORT only (count once a core exists): Saturn/Mars conjunct Rahu on the axis; UL movable.
    const hasCore=coreForeign||coreCommunity;
    if((conj("Saturn","Rahu")||conj("Mars","Rahu"))&&(H("Rahu")===7||(l7&&conj("Rahu",l7)))){ score+=1; F.push("a Rahu + Saturn/Mars conjunction on the 7th (a different linguistic / regional background)"); }
    if(ulSign&&["Aries","Cancer","Libra","Capricorn"].includes(ulSign)&&hasCore){ score+=1; F.push("the Upapada is in a movable sign (relocation / cross-cultural integration)"); }
    // notable+ REQUIRES a genuine core (occupancy/conjunction), never a lone aspect.
    const level = (hasCore&&score>=5)?"strong":(hasCore&&score>=3)?"notable":score>=1?"possible":"none";
    const kind = (coreForeign&&score>=4)?"foreign/overseas likely":coreCommunity?"different community (likely same country)":"conventional";
    return { level, score, kind, factors:F, note:"A strong probability of a cross-community or foreign-background partner when these boundary-crossing signatures converge — not a certainty." };
  }catch(_){ return null; }
}
function buildWealthThroughMarriage(d1P, d1LagnaSign, d9Houses, d9LagnaSign, hLord, ulSign){
  try{
    const H=(p)=>d1P[p]&&d1P[p].house;
    const conj=(a,b)=>{ const ha=H(a),hb=H(b); return ha&&hb&&ha===hb; };
    const l7=hLord||houseLord(d1LagnaSign,7), l2=houseLord(d1LagnaSign,2), l9=houseLord(d1LagnaSign,9), l11=houseLord(d1LagnaSign,11);
    let score=0; const F=[]; let core=false;
    // CORE: the 7th lord itself forms a Dhana yoga (occupies 2/9/11, or JOINS a 2/9/11 lord, or is
    // navamsha-dignified). Aspect alone no longer qualifies — the over-fire fix.
    if(l7&&[2,9,11].includes(H(l7))){ score+=2; core=true; F.push("the 7th lord "+l7+" sits in the "+H(l7)+"th (a wealth/fortune house) — marriage unlocks gain"); }
    if(l7&&[l2,l9,l11].some(x=>x&&conj(l7,x))){ score+=1; core=true; F.push("the 7th lord "+l7+" joins a 2nd/9th/11th lord (a Dhana yoga through partnership)"); }
    const eighthBen=["Jupiter","Venus","Mercury"].filter(p=>H(p)===8);
    if(eighthBen.length){ score+=1; F.push("benefic(s) "+eighthBen.join(", ")+" in the 8th (the spouse's resources / shared wealth)"); }
    const d9DigGood=(p)=>{ for(let h=1;h<=12;h++){ if((d9Houses[h]||[]).includes(p)){ const li=V_SIGNS.indexOf(d9LagnaSign); if(li<0)return false; const s=V_SIGNS[(li+h-1)%12]; return V_EX[p]===s||(V_OWN[p]||[]).includes(s); } } return false; };
    if(l7&&d9DigGood(l7)){ score+=1; core=true; F.push("the 7th lord "+l7+" is exalted/own-sign in the navamsha — a sharp rise in standard of living after marriage"); }
    else if(d9DigGood("Venus")){ score+=1; F.push("Venus is exalted/own-sign in the navamsha"); }
    if(ulSign){ const uli=V_SIGNS.indexOf(ulSign); if(uli>=0){ const ul2=V_SIGNS[(uli+1)%12];
      const ul2ben=Object.keys(d1P).filter(p=>["Jupiter","Venus"].includes(p)&&d1P[p].sign===ul2);
      if(ul2ben.length){ score+=1; F.push("a benefic in the 2nd from Upapada (sustained prosperity and longevity of the marriage)"); } } }
    // notable+ REQUIRES the 7th-lord dhana core, not supporting factors alone.
    const level = (core&&score>=5)?"strong":(core&&score>=3)?"notable":score>=1?"possible":"none";
    return { level, score, factors:F, note:"A strong probability of material uplift through marriage (Bhagyodaya) when these signatures converge — not a guarantee." };
  }catch(_){ return null; }
}

// ── Marriage DURABILITY — D1->D9 dignity-upgrade read (SOP D7 Step 2.1/2.2) ──────────────────
// A marriage significator that is only modestly placed in the birth chart but reaches EXALTATION or
// its OWN sign in the navamsha is the classical "second-half strengthening" signature — the engine
// must not leave it read as plain D1 weakness. Also splits the Mars + exalted/own Saturn (D1 7th
// lord) conjunction in the D9 7th into an honest friction tag AND a durability tag, and amplifies
// second-half stability for an exalted/own benefic in the D9 2nd. Client-safe, hopeful, graded.
function buildMarriageDurability({ d1P, d1LagnaSign, hLord, darakaraka, d9Houses, d9LagnaSign }){
  try{
    const d9li=V_SIGNS.indexOf(d9LagnaSign); if(d9li<0||!d9Houses) return null;
    const d9HouseOf=(p)=>{ for(let h=1;h<=12;h++){ if((d9Houses[h]||[]).includes(p))return h; } return null; };
    const d9SignOf=(p)=>{ const h=d9HouseOf(p); return h?V_SIGNS[(d9li+h-1)%12]:null; };
    const d9Dig=(p)=>{ const s=d9SignOf(p); return s?vDig(p,s):null; };
    const d1Dig=(p)=> d1P[p]&&d1P[p].dignity;
    const d1House=(p)=> d1P[p]&&d1P[p].house;
    // An "upgrade" = reaches exalt/own in D9 while NOT already strong in D1. A D1 debilitation or
    // dusthana rescued to exalt/own counts outright; an otherwise ordinary (enemy/neutral) D1 planet
    // counts only on a full D9 EXALTATION (the dramatic lift), to keep the flag genuinely special.
    const isUpgrade=(p)=>{ if(!d1P[p]) return false; const dd=d9Dig(p);
      if(dd!=="Exalted" && dd!=="Own sign") return false;
      const d1d=d1Dig(p), d1h=d1House(p);
      const d1Weak = d1d==="Debilitated" || [6,8,12].includes(d1h);
      const d1Strong = d1d==="Exalted" || d1d==="Own sign";
      return d1Weak ? true : (dd==="Exalted" && !d1Strong); };
    const roleOf={}; roleOf[hLord]="your 7th lord "+hLord;
    roleOf.Venus=roleOf.Venus||"Venus (the marriage significator)";
    roleOf.Jupiter=roleOf.Jupiter||"Jupiter (wisdom in partnership)";
    roleOf.Moon=roleOf.Moon||"the Moon (emotional warmth)";
    if(darakaraka) roleOf[darakaraka]="your Darakaraka "+darakaraka+(darakaraka===hLord?" (also your 7th lord)":" (the chart's own spouse significator)");
    const cands=[...new Set([hLord, darakaraka, "Venus", "Jupiter", "Moon"].filter(Boolean))];
    const dignityUpgrade=[];
    for(const p of cands){ if(isUpgrade(p)){ const dd=d9Dig(p);
      dignityUpgrade.push({ planet:p, role:roleOf[p]||p, d9Sign:d9SignOf(p), d9Dignity:dd,
        note:(roleOf[p]||p)+" is only modestly placed in the birth chart but reaches "+(dd==="Exalted"?"exaltation":"its own sign")+" in the navamsha — a strong probability that loyalty, commitment and the quality of the bond deepen markedly in the second half of life" }); } }
    // Mars + exalted/own Saturn (the D1 7th lord) in the D9 7th -> friction AND durability.
    let d9SeventhSplit=null; const d9_7=(d9Houses[7]||[]);
    if(d9_7.includes("Mars") && d9_7.includes("Saturn")){ const satDig=d9Dig("Saturn");
      if((satDig==="Exalted"||satDig==="Own sign") && hLord==="Saturn")
        d9SeventhSplit={ friction:"Mars and Saturn together in the navamsha 7th bring real heat-and-cold pressure — pace, patience and cool-headed communication matter",
          durability:"but Saturn, your 7th lord, reaches "+(satDig==="Exalted"?"exaltation":"its own sign")+" in the navamsha 7th — a major structural upgrade: loyalty and commitment strengthen sharply as the marriage matures" }; }
    // Exalted/own benefic in the D9 2nd -> emotional & financial rootedness in the settled chapter.
    let d9SecondBenefic=null; const d9_2=(d9Houses[2]||[]);
    const ben2=d9_2.filter(p=>["Moon","Jupiter","Venus"].includes(p) && (d9Dig(p)==="Exalted"||d9Dig(p)==="Own sign"));
    if(ben2.length) d9SecondBenefic={ planets:ben2,
      note:ben2.join(" and ")+(ben2.length>1?" sit":" sits")+" strong in the navamsha 2nd house — a strong probability of emotional rootedness, family warmth and shared financial stability in the mature, settled chapter of the marriage" };
    if(!dignityUpgrade.length && !d9SeventhSplit && !d9SecondBenefic) return null;
    const stabilityScore = dignityUpgrade.length + (d9SeventhSplit?1:0) + (d9SecondBenefic?ben2.length:0);
    const secondHalfStability = stabilityScore>=3?"strong":stabilityScore>=1?"supportive":"neutral";
    return { dignityUpgrade, d9SeventhSplit, d9SecondBenefic, secondHalfStability };
  }catch(_){ return null; }
}

// ── Marriage KARMIC dimension — a client-safe, soul-growth read (never fate, always agency) ──
// Ketu/Rahu/Saturn on the house of union and the 1-7 nodal axis carry a past-life / karmic quality
// to partnership. Framed gently and hopefully as the KIND of relational learning this life favours
// (e.g. Ketu in the 7th = having outgrown surface bonds and seeking depth), a strong probability and
// a growth theme, never a prediction of loss or a fixed destiny.
function buildMarriageKarmic({ d1P, d1LagnaSign, hLord }){
  try{
    const H=(p)=> d1P[p]&&d1P[p].house;
    const retro=(p)=> d1P[p]&&d1P[p].retro;
    const signals=[];
    if(H("Ketu")===7) signals.push({ tag:"ketu7", note:"Ketu sits in your 7th house — a soul-level, karmic quality to partnership. It can feel as though you have already lived the surface layers of relationship and now quietly seek depth and meaning; purely superficial bonds feel hollow, while a partner who meets you at a deeper, almost familiar level feels like a continuation rather than a beginning. The growth is to stay present and engaged rather than withdrawing once a bond becomes ordinary." });
    if(H("Rahu")===7) signals.push({ tag:"rahu7", note:"Rahu in your 7th house gives partnership an intense, growth-driving charge — relationships in this life are a vehicle for learning and expansion, often drawing you toward people or backgrounds unlike your own. The invitation is to let the bond evolve you without losing your own centre." });
    if((H("Rahu")===1&&H("Ketu")===7)||(H("Ketu")===1&&H("Rahu")===7)) signals.push({ tag:"axis17", note:"the Rahu–Ketu axis falls across your 1st and 7th houses — the self-and-other axis carries past-life weight, which makes relationships a central soul-curriculum this life: a repeated invitation to hold your own identity and deep partnership in balance." });
    if(hLord==="Saturn"||H("Saturn")===7) signals.push({ tag:"saturn7", note:"Saturn's hand on your house of union gives the bond a karmic-contract quality — commitment can feel like dharma and duty as much as romance, and what is built slowly and honestly is what endures. A sense of seriousness or responsibility in love is part of this signature." });
    if(retro("Jupiter")&&H("Jupiter")===7) signals.push({ tag:"jupiterR7", note:"a retrograde Jupiter in your 7th suggests a revisiting of partnership themes — a sense of returning to unfinished relational lessons to get them right, which can also support a meaningful second chapter." });
    if(!signals.length) return null;
    return { present:true, headline:"A Karmic Dimension to Relationship", signals, note:signals[0].note,
      framing:"Read as a strong probability and a soul-growth theme, never a fixed fate — these signatures describe the KIND of relational learning this life favours, and you keep full agency over how consciously you meet it." };
  }catch(_){ return null; }
}

// ── Marriage ARCHETYPE heading — a synthesized characterizing title (V10 style) ──
// Composes an evocative-but-grounded headline (e.g. "Karmic / Unconventional Union with Second-
// Half Healing") from signatures the engine already holds: nodes / retrograde on the 7th axis
// (karmic), foreign/cross-cultural spouse, love-vs-arranged, Saturn / delay gate (duty-driven /
// second half), strong Venus-Mars (passionate), Mercury/air 7th (intellectual), and the D1-afflicted
// / D9-strong contrast (second-half healing). Purely a label over existing flags; no new judgement.
function buildMarriageArchetype(ctx){
  try{
    const { d1P, d1LagnaSign, hLord, marAff, marriageNature, foreignSpouse, delayGate, separationRisk, d9Houses } = ctx;
    if(!d1P || !d1LagnaSign) return null;
    const H=(p)=>d1P[p]&&d1P[p].house, dig=(p)=>d1P[p]&&d1P[p].dignity;
    const strong=(p)=>dig(p)==="Exalted"||dig(p)==="Own sign";
    const l7=hLord; const lagIdx=V_SIGNS.indexOf(d1LagnaSign);
    const seventhSign = lagIdx>=0 ? V_SIGNS[(lagIdx+6)%12] : null;
    const d9H=(p)=>{ if(!d9Houses) return null; for(let h=1;h<=12;h++) if((d9Houses[h]||[]).includes(p)) return h; return null; };
    const nodeOn17 = [1,7].includes(H("Rahu")) || [1,7].includes(H("Ketu"));
    const retro7 = l7 && d1P[l7] && d1P[l7].retro;
    const karmic = nodeOn17 || retro7;
    const crosscult = foreignSpouse && (foreignSpouse.level==="notable"||foreignSpouse.level==="strong");
    const unconventional = H("Rahu")===7 || (karmic && marriageNature && marriageNature.verdict==="love-leaning");
    const dutyDriven = (l7==="Saturn") || H("Saturn")===7 || (delayGate && delayGate.tier==="high") || (marriageNature && marriageNature.verdict==="arranged-leaning");
    const afflicted = marAff && (marAff.severity==="moderate"||marAff.severity==="strong");
    const passionate = (strong("Venus")||strong("Mars")) && [1,5,7].some(h=>[H("Venus"),H("Mars")].includes(h)) && !(marAff&&marAff.severity==="strong");
    const intellectual = H("Mercury")===7 || ["Gemini","Virgo","Aquarius","Libra"].includes(seventhSign);
    const vH=d9H("Venus"); const d9Strong = (vH && [1,2,4,5,7,9,10,11].includes(vH)) || (d9Houses && (d9Houses[7]||[]).some(p=>["Jupiter","Venus"].includes(p)));
    const friction = (separationRisk && (separationRisk.level==="notable"||separationRisk.level==="strong")) || afflicted;
    const delayed = delayGate && (delayGate.tier==="high"||delayGate.tier==="moderate");
    const secondHalfHealing = afflicted && d9Strong;

    const desc=[];
    if(karmic) desc.push("Karmic");
    if(crosscult) desc.push("Cross-Cultural"); else if(unconventional) desc.push("Unconventional");
    if(desc.length<2 && dutyDriven) desc.push("Duty-Driven");
    if(desc.length<2 && passionate) desc.push("Passionate");
    if(desc.length<2 && intellectual) desc.push("Intellectual");
    if(!desc.length) desc.push(friction ? "Committed" : "Harmonious");
    const noun = (karmic||unconventional||crosscult||passionate) ? "Union" : "Partnership";
    let suffix = secondHalfHealing ? "with Second-Half Healing"
      : (delayed ? "Maturing in the Second Half"
      : (friction ? "Requiring Patience"
      : (d9Strong ? "with Lasting Harmony" : null)));
    if(desc[0]==="Harmonious" && suffix==="with Lasting Harmony") suffix=null;  // avoid 'Harmonious … Lasting Harmony'
    const archetype = desc.slice(0,2).join(" / ") + " " + noun + (suffix?(" "+suffix):"");
    return { archetype, components:{ karmic:!!karmic, crosscult:!!crosscult, unconventional:!!unconventional, dutyDriven:!!dutyDriven, passionate:!!passionate, intellectual:!!intellectual, secondHalfHealing:!!secondHalfHealing, delayed:!!delayed, friction:!!friction, d9Strong:!!d9Strong } };
  }catch(_){ return null; }
}

// ── FOREIGN EDUCATION (under-25 only) — study-abroad probability for parent planning (V10) ──
// Education houses (4th schooling, 5th higher intelligence, 9th higher education) linked to the
// foreign axis (9th/12th, Rahu), with the karakas Jupiter (wisdom) and Mercury (analytical study).
// The 9th is pivotal — it is BOTH higher education and distant lands. Graded, with the study-age
// dasha window. Gated to currentAge < 25 (nulled otherwise); classical, a strong probability.
function buildForeignEducation(ctx){
  try{
    const { d1P, d1LagnaSign, dashas, birthDate, currentAge } = ctx;
    if(!d1P || !d1LagnaSign || currentAge==null || currentAge>=25) return null;
    const H=(p)=>d1P[p]&&d1P[p].house, L=(h)=>houseLord(d1LagnaSign,h);
    const aspH=(p,h)=> d1P[p] && typeof aspectsHouse==="function" && aspectsHouse(p, d1P[p].house, h);
    const l4=L(4), l5=L(5), l9=L(9), l12=L(12);
    let score=0; const why=[];
    if(H("Jupiter")===9 || H("Mercury")===9){ score+=1; why.push("an education significator (Jupiter/Mercury) in your 9th of higher learning and distant lands"); }
    if(l9 && H(l9)===12){ score+=2; why.push("your 9th lord "+l9+" of higher education sits in the 12th (foreign lands) — study abroad is strongly favoured"); }
    if(l12 && H(l12)===9){ score+=2; why.push("your 12th lord "+l12+" sits in the 9th — the foreign and higher-education axis is linked"); }
    if(l5 && [9,12].includes(H(l5))){ score+=1; why.push("your 5th lord "+l5+" (intelligence and learning) reaches a foreign house"); }
    if(l4 && [9,12].includes(H(l4))){ score+=1; why.push("your 4th lord "+l4+" (schooling and roots) reaches a foreign house — education away from home"); }
    if(H("Jupiter")===12 || H("Mercury")===12){ score+=1; why.push("an education karaka in the 12th — learning in a foreign setting"); }
    if(H("Rahu")===9 || aspH("Rahu",9)){ score+=1; why.push("Rahu touches your 9th — a strong pull toward foreign universities"); }
    const probability = score>=4?"strong":score>=3?"moderate":score>=2?"mild":"low";  // a lone +1 hint stays 'low' (silent)
    // study-age dasha window (ages ~16–24) favouring a move for education
    let window=null;
    if(Array.isArray(dashas) && birthDate){
      const byr=new Date(birthDate).getFullYear();
      const fav=new Set([l5,l9,l12,"Jupiter","Mercury","Rahu"].filter(Boolean));
      for(const md of dashas){ if(!Array.isArray(md.antarDasas))continue;
        for(const ad of md.antarDasas){ const sy=+String(ad.startDate).slice(0,4); const age=byr&&sy?sy-byr:null;
          if(age!=null && age>=16 && age<=24 && (fav.has(ad.lord)||fav.has(md.lord))){
            window={ window:String(ad.startDate).slice(0,7)+" to "+String(ad.endDate).slice(0,7), lords:md.lord+"–"+ad.lord, age, role:"a period favouring higher study, including abroad" }; break; } }
        if(window) break; }
    }
    return { probability, score, factors:why, window,
      note:"The chance of higher education in a foreign land — valuable for a family to plan toward, a strong probability when these signatures converge, never a certainty." };
  }catch(_){ return null; }
}

// ── Owner-only, ADULT-only: intimacy temperament + affair-ignition timing ──
function buildIntimacyProfile(d1P, gender){
  try{
    const H=(p)=>d1P[p]&&d1P[p].house, dig=(p)=>d1P[p]&&d1P[p].dignity;
    const g=String(gender||"").toLowerCase();
    const strong=(p)=>dig(p)==="Exalted"||dig(p)==="Own sign";
    const weak=(p)=>dig(p)==="Debilitated"||(d1P[p]&&d1P[p].combust);
    const link=(a,b)=>{ const ha=H(a),hb=H(b); if(!ha||!hb)return false; return ha===hb||aspectsHouse(a,ha,hb)||aspectsHouse(b,hb,ha); };
    let drive=0; const F=[];
    if(g==="male"){
      if(strong("Mars")){drive+=1;F.push("Mars is dignified (physical stamina)");} if(weak("Mars")){drive-=1;F.push("Mars is weak (lower vitality)");}
      if(!weak("Venus")) drive+=1; else {drive-=1;F.push("Venus is afflicted (reduced ease with intimacy)");}
      if(strong("Sun")) drive+=1;
    } else if(g==="female"){
      if(!weak("Moon")) drive+=1; else {drive-=1;F.push("the Moon is afflicted (emotional guardedness can block closeness)");}
      if(link("Mars","Venus")){drive+=1;F.push("a Mars–Venus connection (warmth and sensual responsiveness)");}
      if(weak("Venus")) drive-=1;
    } else {
      if(link("Mars","Venus")) drive+=1; if(!weak("Venus")) drive+=1;
    }
    for(const p of ["Jupiter","Venus"]){ if(H(p)===8||H(p)===12){ drive+=1; F.push(p+" supports the 8th/12th (fulfilment)"); break; } }
    if(H("Saturn")===12||H("Ketu")===12){ drive-=1; F.push("Saturn/Ketu in the 12th (periods of low drive or distance)"); }
    const level = drive>=3?"high":drive>=1?"moderate":drive<=-1?"reserved":"average";
    return { level, score:drive, gender:g||"unspecified", factors:F,
      note:"A temperament reading of intimacy drive and warmth (3rd/7th/8th/12th with the gender-polarity karakas) — owner/consultation use only, a tendency, not a verdict." };
  }catch(_){ return null; }
}
// CLIENT-SAFE relationship reframe (paid edition). Takes the candid owner signals and returns ONLY
// empowering, score-free, agency-anchored language per the sensitive-framing standard: no numeric
// scores, no "affair"/"separation"/"divorce" words, no medical/clinical claims, no third-party
// accusation. The candid flags stay owner-only; THIS is what the paid reader receives instead.
function buildRelationshipResilience({ affairRisk, separationRisk, intimacyProfile, venusDignity, marsDignity }){
  try{
    const sev = (r)=> r && r.level ? r.level : "none";          // none|possible|mild|notable|strong
    const heavy = (l)=> l==="notable"||l==="strong"||l==="high";
    const some  = (l)=> !!l && l!=="none";
    const sepL = sev(separationRisk), affL = sev(affairRisk);
    // Resilience level is the INVERSE framing of structural strain — never a risk score.
    let level, atAGlanceLine;
    if(heavy(sepL)){
      level="attentive";
      atAGlanceLine="Moderate — this partnership thrives on active communication and clear boundaries through its higher-pressure chapters, and rewards conscious recommitment over coasting.";
    } else if(some(sepL)||some(affL)){
      level="steady";
      atAGlanceLine="Steady — honest check-ins and clear boundaries keep the bond strong through its busier, higher-stress stretches.";
    } else {
      level="resilient";
      atAGlanceLine="Resilient — the chart supports a stable, warm partnership that rewards everyday care.";
    }
    // Vitality / physical resonance — psychological & energetic only, dignity-aware (no medical claims).
    const vWeak = venusDignity==="Debilitated"||venusDignity==="combust";
    const mWeak = marsDignity==="Debilitated";
    const iLow  = intimacyProfile && (intimacyProfile.level==="reserved"||intimacyProfile.level==="average");
    const vitalityLine = (vWeak||mWeak||iLow)
      ? "Physical closeness for you runs deep but unevenly — it thrives when stress is paced and rest protected, and when warmth is built on emotional safety and trust rather than spontaneous pressure."
      : "Physical closeness for you is tied to emotional safety and steady energy; pacing how you spend yourself and protecting rest keeps warmth and desire alive over the long run.";
    const boundariesWatch = some(affL)
      ? "In restless or high-pressure chapters, a pull toward novelty or outside validation can rise. Noticing that urge early lets you channel it back into the commitment you value rather than seeking distraction outside it."
      : null;
    const frictionWatch = some(sepL)
      ? "This chart prizes honesty over surface harmony. Rather than drifting through quiet dissatisfaction, the bond reaches clear turning points that ask both partners to consciously recommit or redefine their terms — a renegotiation, not a verdict."
      : null;
    return { level, atAGlanceLine, vitalityLine, boundariesWatch, frictionWatch,
      note:"Client-safe relationship reframe — tendencies and choices, never scores, diagnoses, or claims about events. Paid edition." };
  }catch(_){ return null; }
}
function buildAffairTiming(affairRisk, dashas, d1P, d1LagnaSign, hLord, birthDate){
  try{
    if(!affairRisk||affairRisk.level==="none"||!Array.isArray(dashas)) return null;
    // The five classical affair-ignition MD–AD combinations (SOP Marriage, Part 2). The natal
    // vulnerability gate above (affairRisk != none) is the "built-in signature"; THESE are the
    // "dasha ignition" half. A window is TEMPTATION probability only — never a claim of an affair.
    const l5=houseLord(d1LagnaSign,5), l7=hLord, l8=houseLord(d1LagnaSign,8), l12=houseLord(d1LagnaSign,12);
    const pairIs=(a,b,x,y)=>(a===x&&b===y)||(a===y&&b===x);   // unordered MD–AD match
    const classify=(md,ad)=>{
      if(pairIs(md,ad,"Rahu","Venus")) return "Rahu–Venus (desire meets the unconventional)";
      if(pairIs(md,ad,"Rahu","Mars"))  return "Rahu–Mars (taboo-breaking meets raw physical drive)";
      if(pairIs(md,ad,"Rahu","Moon"))  return "Rahu–Moon (emotional restlessness seeking novelty)";
      if(l8&&l12&&pairIs(md,ad,l8,l12)) return "the 8th–12th lock ("+l8+"–"+l12+": hidden, compartmentalized)";
      if(l5&&pairIs(md,ad,l5,"Rahu"))   return "a 5th-ruler pull ("+l5+" with Rahu: romantic thrill plus secrecy)";
      if(l7&&l8&&pairIs(md,ad,l7,l8))   return "a 7th–8th tie ("+l7+"–"+l8+": partnership meets the hidden)";
      return null;
    };
    const birthYr=birthDate?new Date(birthDate).getFullYear():null; const wins=[];
    for(const md of dashas){ if(!Array.isArray(md.antarDasas))continue;
      for(const ad of md.antarDasas){
        const kind=classify(md.lord, ad.lord);
        if(kind){ const sy=String(ad.startDate).slice(0,7), ey=String(ad.endDate).slice(0,7);
          wins.push({ window:sy+" to "+ey, lords:md.lord+"–"+ad.lord, age:birthYr?(+ey.slice(0,4)-birthYr):null, kind }); } }
    }
    return { applicable:wins.length>0, severity:affairRisk.level, windows:wins.slice(0,3),
      note:"Periods when the chart's built-in susceptibility can be IGNITED — a strong probability of TEMPTATION, which a conscious native (strong 9th/Jupiter) may well decline; never a claim that an affair occurred. Owner/consultation use only." };
  }catch(_){ return null; }
}

function buildDomainFacts(domainKey, d1Degrees, d1LagnaSign, d9Houses, d9LagnaSign, charaKarakas, dashas, birthDate, ascLon, retroMap, gender, maritalStatus, gulika){
  const cfg=DOMAIN_REPORT_CONFIG[domainKey]; if(!cfg) return null;
  const d1P=d1PlacementsFromDegrees(d1Degrees, d1LagnaSign, retroMap);
  if(!d1P) return null;
  // ── EXEMPTED (owner-only): a focused, self-contained facts object — preventive-care & vigilance
  //    only. Returns early, before the public-domain scaffolding (which does not apply here).
  if(domainKey==="exempted"){
    const compoundX = buildCompoundStates(d1P, d1LagnaSign, d9Houses, d9LagnaSign);
    let exemptedVigilance=null;
    try{ exemptedVigilance = buildExemptedVigilance(d1P, d1LagnaSign, d9Houses, d9LagnaSign, d1Degrees, ascLon, dashas, birthDate, compoundX); }catch(_){ exemptedVigilance=null; }
    return { domain:"exempted", title:cfg.title, focus:cfg.focus, ownerOnly:true,
      d1:{ lagnaSign:d1LagnaSign, placements:d1P }, d9:{ lagnaSign:d9LagnaSign, houses:d9Houses },
      flags:{ exemptedVigilance } };
  }
  // Layers 1–2: compound states + multi-angle house-states, computed once and consumed by
  // the domain builders below. General-law substrate (see ENGINE_DEPTH_DESIGN.md).
  const compound = buildCompoundStates(d1P, d1LagnaSign, d9Houses, d9LagnaSign);
  const houseStates = buildHouseStates(d1P, d1LagnaSign, compound);
  const hLord=houseLord(d1LagnaSign, cfg.house);
  const lordPlacement=hLord?d1P[hLord]:null;
  const occupants=Object.entries(d1P).filter(([p,v])=>v.house===cfg.house && p!=="Lagna").map(([p,v])=>({planet:p,...v}));
  // The domain's natural significator. Prefer the FIXED naisargika karaka (correct classical
  // "natural significator") for the domains that have one; otherwise the Jaimini chara karaka.
  const charaKarakaPlanet=(charaKarakas&&charaKarakas.karakas)?(charaKarakas.karakas.find(k=>k.role===cfg.karaka)||{}).planet:null;
  const useNaisargika = ENABLE_NAISARGIKA_KARAKA && NAISARGIKA_KARAKA[domainKey];
  const karakaPlanet = useNaisargika ? NAISARGIKA_KARAKA[domainKey] : charaKarakaPlanet;
  const karakaRole   = useNaisargika ? NAISARGIKA_ROLE[domainKey]   : cfg.karaka;
  let vargaChart=null;
  if(cfg.varga && cfg.varga!=="D9"){ vargaChart=buildVargaChart(cfg.varga, d1Degrees, ascLon); }
  const convergences=[];
  if(vargaChart && lordPlacement && hLord){
    // Track the SAME planet (the D1 house-lord) across charts — NOT the varga's own different
    // lord. A genuine "repeated signal" is the SAME ruler landing in the same house in both.
    const hLordInVarga = vargaChart.placements && vargaChart.placements[hLord];
    if(hLordInVarga && hLordInVarga.house===lordPlacement.house){
      convergences.push(`In both your birth chart and your ${cfg.vargaLabel||cfg.varga} chart, ${hLord} — the ruler of your ${ordinalD(cfg.house)} house — sits in the ${ordinalD(lordPlacement.house)} house: the same signal repeated independently.`);
    }
  }
  if(karakaPlanet && d1P[karakaPlanet] && (d1P[karakaPlanet].dignity==="Exalted"||d1P[karakaPlanet].dignity==="Own sign")){
    convergences.push(`${karakaPlanet} (the ${karakaRole}) is strongly placed in D1 — a primary support for this domain.`);
  }

  // Deeper checks (added after validating against a real father/child case the
  // shallow version missed):
  // (a) D9 domain-lord in a dusthana (6/8/12) — a maturation-level CAUTION even
  //     when D1 looks fine. This is where a careful astrologer finds the caveat.
  // (b) The domain lord IS the Atmakaraka — the domain is soul-central, not
  //     peripheral; it carries extra weight in the life.
  let d9LordCaution=null;
  if(hLord && d9Houses && d9LagnaSign){
    // (i) the D1-lagna domain lord's position in D9
    let d9House=null;
    for(let h=1;h<=12;h++){ if((d9Houses[h]||[]).includes(hLord)){ d9House=h; break; } }
    if(d9House && [6,8,12].includes(d9House)){
      d9LordCaution=`In the D9 (the maturation chart), the ${ordinalD(cfg.house)}-lord ${hLord} sits in the ${ordinalD(d9House)} house — a house of testing. This adds a note of caution to this area as life matures, even where the birth chart looks settled.`;
    }
    // (ii) the D9 chart's OWN domain lord (from the D9 ascendant) — the technique a
    //      careful reader uses. If that lord sits in a D9 dusthana, it's a caution.
    if(!d9LordCaution){
      const d9DomLord = houseLord(d9LagnaSign, cfg.house);
      if(d9DomLord){
        let d9DomHouse=null;
        for(let h=1;h<=12;h++){ if((d9Houses[h]||[]).includes(d9DomLord)){ d9DomHouse=h; break; } }
        if(d9DomHouse && [6,8,12].includes(d9DomHouse)){
          d9LordCaution=`In the D9 (the maturation chart), its own ${ordinalD(cfg.house)}-lord ${d9DomLord} sits in the ${ordinalD(d9DomHouse)} house — a house of testing. This is the single most important caution in this reading: it asks you to hold this area with extra patience and care as life unfolds.`;
        }
      }
    }
    if(d9LordCaution) convergences.push(d9LordCaution);
  }
  const akPlanet=(charaKarakas&&charaKarakas.karakas)?(charaKarakas.karakas.find(k=>k.role==="Atmakaraka")||{}).planet:null;
  const domainIsSoulCentral = akPlanet && hLord && akPlanet===hLord;
  if(domainIsSoulCentral){
    convergences.push(`The ${ordinalD(cfg.house)}-lord ${hLord} is also your Atmakaraka (soul significator) — so this area is not peripheral; it is one of the central channels through which your life's core work is lived out. Expect it to carry real weight.`);
  }

  const flags={};
  // Headline D1→D9 "shift" — when the domain's key planet changes strength or the
  // domain mode differs between D1 and D9, that pivot is the reader's key takeaway.
  // We flag it so the writer can OPEN the D9 section with a bold verdict line.
  let shiftHeadline=null;
  // maturationDirection: the HONEST shape of the second half vs the first, from the SAME D1-vs-D9
  // comparison. 'rises' = D9 lifts a testing D1 (genuine friction→smooth); 'protect-peak' = a strong
  // D1 weakens in D9 (the early peak needs renewal, NOT a rosy maturation); 'shifts' = the mode
  // changes (depth/inward) without a clear up or down. The writer uses this so the second-half
  // HEADING and framing match the chart instead of always reading "How It Matures".
  let maturationDirection="shifts";
  if(hLord && d1P[hLord]){
    const d1dig=d1P[hLord].dignity, d1house=d1P[hLord].house;
    let d9h=null; if(d9Houses){ for(let h=1;h<=12;h++){ if((d9Houses[h]||[]).includes(hLord)){ d9h=h; break; } } }
    const d1Kendra=[1,4,7,10].includes(d1house), d1Dusthana=[6,8,12].includes(d1house);
    const d9Kendra=d9h!=null&&[1,4,7,10].includes(d9h), d9Dusthana=d9h!=null&&[6,8,12].includes(d9h);
    // karaka placement too (e.g. Amatyakaraka for career)
    const kp = karakaPlanet && d1P[karakaPlanet] ? d1P[karakaPlanet] : null;
    const lordDepth = [8,12].includes(d1house);           // lord in transformation/withdrawal house
    const karakaDepth = kp && [8,12].includes(kp.house);
    if(d1Kendra && d9Dusthana){ shiftHeadline=`Your ${cfg.focus} begins in the foreground (a strong D1 placement) but the D9 pulls it toward a quieter, more inward, or independent second-half expression — the visible early mode is likely to give way as life matures.`; maturationDirection="protect-peak"; }
    else if(d1Dusthana && d9Kendra){ shiftHeadline=`Your ${cfg.focus} may feel constrained early (a testing D1 placement) but the D9 lifts it into real strength — the second half of life is where this area comes into its own.`; maturationDirection="rises"; }
    else if(lordDepth || karakaDepth){ shiftHeadline=`Your ${cfg.focus} is structured around depth rather than surface visibility — as life matures, expect a move away from conventional, front-stage expression toward more independent, specialised, or behind-the-scenes work.`; maturationDirection="shifts"; }
    else if(d9Dusthana && !d1Dusthana){ shiftHeadline=`As life matures, your ${cfg.focus} shifts toward a more inward, behind-the-scenes, or independent mode than its early expression.`; maturationDirection="shifts"; }
  }
  flags.shift = shiftHeadline || null;
  flags.maturationDirection = maturationDirection;

  // Disruption signature: the domain lord OR karaka sitting in the 8th house is the
  // classical "periodic disruption and reinvention" pattern. When present, the report
  // should NAME it as 'disruption' explicitly (intensity still tier-appropriate).
  const eighthPlanets = [];
  if(hLord && d1P[hLord] && d1P[hLord].house===8) eighthPlanets.push(hLord);
  if(karakaPlanet && d1P[karakaPlanet] && d1P[karakaPlanet].house===8 && !eighthPlanets.includes(karakaPlanet)) eighthPlanets.push(karakaPlanet);
  flags.disruptionSignature = eighthPlanets.length ? eighthPlanets : null;

  // ── Age-awareness (marriage / career / children read differently for a minor) ──
  // Compute the native's current age; for the "adult-life" domains, a native under
  // 21 gets FUTURE-oriented framing (this area is not yet lived) and the timing is
  // indicated in real terms only from age 21 onward. Health frames only its long-term
  // cautions as future; self/siblings/mother are unchanged (active from childhood).
  const AGE_SENSITIVE = { marriage:21, career:21, children:21 };
  let currentAge = null;
  // Exact, birthday-aware integer age (the 365.25-day division drifted by ±1 near a birthday, which
  // surfaced as an off-by-one like "at 49" before the 49th birthday). Display age for AGE-AWARE FRAMING.
  try { const b=new Date(birthDate); if(!isNaN(b.getTime())){ const n=new Date();
    let a=n.getUTCFullYear()-b.getUTCFullYear();
    const mo=n.getUTCMonth()-b.getUTCMonth();
    if(mo<0 || (mo===0 && n.getUTCDate()<b.getUTCDate())) a--;
    currentAge=a; } } catch(_){}
  flags.currentAge = currentAge;
  // ── Life-stage weighting (chart + age derived; no intake) ──
  // Foreground the phase the reader is actually in. Changes EMPHASIS/ORDER only — never the
  // predictions. A 48-year-old wants the current/second-half angle led, the past compressed to
  // recognition; the same chart at 28 wants the establishing angle led.
  let lifeStage=null;
  try{
    let currentMahadasha=null; const now=Date.now();
    if(Array.isArray(dashas)){ for(const md of dashas){ const sd=md.startDate?new Date(md.startDate).getTime():null; const ed=md.endDate?new Date(md.endDate).getTime():null; if(sd!=null&&ed!=null&&now>=sd&&now<ed){ currentMahadasha=md.lord; break; } } }
    if(currentAge!=null){
      let band, emphasis;
      if(currentAge<30){ band="establishing"; emphasis="Foreground what to BUILD now and in the near years ahead — identity, foundation, first establishment. Keep the past brief; put the weight on the near future and what the reader is forming."; }
      else if(currentAge<45){ band="building"; emphasis="Balance present momentum with the decade ahead. The past is a short recognition anchor; the emphasis is consolidating what is live now and preparing what comes next."; }
      else { band="established"; emphasis="Foreground the CURRENT phase and the second half — mastery, consolidation, enterprise, legacy. Compress the early/past arc to a brief recognition anchor (NOT the main event): this reader is living the later chapter now and wants what is live and ahead, not a replay of what passed."; }
      lifeStage={ age:currentAge, band, currentMahadasha, emphasis };
    }
  }catch(_){}
  flags.lifeStage=lifeStage;
  const realTermAge = AGE_SENSITIVE[domainKey] || null;
  flags.ageSensitive = !!realTermAge;
  flags.realTermAge = realTermAge;
  // isMinorForDomain = under the real-term age for an age-sensitive domain
  flags.isMinorForDomain = (realTermAge!=null && currentAge!=null && currentAge < realTermAge);
  flags.healthLongTermFuture = (domainKey==="health" && currentAge!=null && currentAge < 18);

  // ── Shared severity + conditional "Watch out for" (all domains) ──────────────
  // The severity score decides whether a prominent, noticeable caution is EARNED.
  // Only a 'strong' tier (genuine convergence of compounding factors) produces a
  // "Watch out for" line — always framed as a hint to PREPARE, never a verdict.
  const severity = scoreDomainSeverity(d1P, cfg.house, hLord, karakaPlanet, d9LordCaution, occupants, domainKey);

  // Dusthana flavours (descriptive, classically grounded) for the domain-relevant
  // planets. The TONE of how these are presented is driven by severity.tier below
  // (plain = calm/descriptive; strong = noticeable caution) — so a single lord in a
  // dusthana reads calmly, while a dusthana PLUS other compounding factors reads
  // with more weight. This does not change severity scoring — only description.
  const dusthanaReadings = [];
  const seenD = new Set();
  const addDusthana = (planet, roleLabel) => {
    if(!planet || seenD.has(planet)) return;
    const r = dusthanaReading(planet, d1P[planet], roleLabel);
    if(r){ dusthanaReadings.push(r); seenD.add(planet); }
  };
  addDusthana(hLord, ordinalD(cfg.house)+"-lord");
  addDusthana(karakaPlanet, karakaRole);
  for(const o of occupants){ addDusthana(o.planet, "in your "+ordinalD(cfg.house)+" house"); }
  flags.severityTier = severity.tier;         // 'plain' | 'moderate' | 'strong'
  flags.severityScore = severity.score;
  flags.severityFactors = severity.factors;
  let watchOutFor = null;
  if(severity.tier==="strong"){
    watchOutFor = `This area shows a genuine convergence of factors (${severity.factors.slice(0,3).join("; ")}) — worth holding with real care and preparation, not as something that will certainly go wrong, but as a part of life that rewards foresight, professional guidance where relevant, and a steady plan.`;
  }
  flags.watchOutFor = watchOutFor;

  if(domainKey==="self"){
    // Foreign education (under-25 only; the builder returns null otherwise) — for parent planning.
    try{ flags.foreignEducation = buildForeignEducation({ d1P, d1LagnaSign, dashas, birthDate, currentAge }); }catch(_){ flags.foreignEducation=null; }
    // Identity triad + D1→D9 maturation + Paka/Chandra Lagna + Karakamsha + nodal axis (Domain Patch 1).
    try{
      flags.selfContext = ENABLE_SELF_DEPTH ? buildSelfContext({ d1P, d1LagnaSign, d9Houses, d9LagnaSign, hLord, charaKarakas, ascLon, compound }) : null;
      // Fill the Trikona→Kendra maturation case the shared shiftHeadline does not cover: a Lagna lord
      // in a D1 trikona that moves to a D9 kendra is a genuine self-maturation the reader should get.
      const ms=flags.selfContext&&flags.selfContext.maturation&&flags.selfContext.maturation.lagnaLord;
      if(!flags.shift && ms && [1,5,9].includes(ms.d1House) && [1,4,7,10].includes(ms.d9House)) flags.shift = ms.note;
    }catch(_){ flags.selfContext=null; }
  }
  if(domainKey==="career" && ENABLE_CAREER_DEPTH){
    // Career & Ambition SOP context (Domain Patch 2) — consumes shared helpers (buildKarakamsha,
    // vDig, the D10 vargaChart) rather than rebuilding them. careerCompass already carries the D10
    // lagna-lord / 10th-lord / workMode; this adds the SOP cross-links it did not.
    try{
      const akP=(charaKarakas&&charaKarakas.karakas)?(charaKarakas.karakas.find(k=>k.role==="Atmakaraka")||{}).planet:null;
      const amkP=(charaKarakas&&charaKarakas.karakas)?(charaKarakas.karakas.find(k=>k.role==="Amatyakaraka")||{}).planet:null;
      const d9li=V_SIGNS.indexOf(d9LagnaSign);
      const d9HouseOf=(p)=>{ if(!d9Houses)return null; for(let h=1;h<=12;h++){ if((d9Houses[h]||[]).includes(p))return h; } return null; };
      // 1.1 — AK ↔ AmK alignment angle in D1 (soul purpose vs career mind).
      let akAmkRelation=null;
      if(akP&&amkP&&d1P[akP]&&d1P[amkP]){
        const diff=((d1P[amkP].house-d1P[akP].house+12)%12)+1;
        const harmonic=[1,4,5,7,9,10].includes(diff), friction=[6,8,2,12].includes(diff);
        akAmkRelation={ ak:akP, amk:amkP, angle:diff, status:harmonic?"aligned":friction?"friction-until-aligned":"neutral",
          note: harmonic ? akP+" (Atmakaraka) and "+amkP+" (Amatyakaraka) stand in a harmonic "+ordinalD(diff)+"-house relationship — soul purpose and the working mind naturally pull the same way"
            : friction ? akP+" (Atmakaraka) and "+amkP+" (Amatyakaraka) stand in a "+ordinalD(diff)+"-house angle (a 6-8 or 2-12 relationship) — a recurring inner friction until the work is aligned with personal values"
            : akP+" (Atmakaraka) and "+amkP+" (Amatyakaraka) stand in a "+ordinalD(diff)+"-house relationship" };
      }
      // 2.1 — D1→D9 dignity shift + Vargottama for the career-relevant planets.
      const d1ToD9Shifts=[];
      const careerPlanets=[...new Set([hLord, amkP, "Sun","Saturn","Mercury", ...occupants.map(o=>o.planet)].filter(Boolean))];
      for(const p of careerPlanets){
        if(!d1P[p]) continue; const d9H=d9HouseOf(p); if(!d9H||d9li<0) continue;
        const d9Sign=V_SIGNS[(d9li+d9H-1)%12], d9Dig=vDig(p,d9Sign), isVarg=d1P[p].sign===d9Sign;
        if(isVarg || d1P[p].dignity!==d9Dig){
          const d1d=d1P[p].dignity;
          d1ToD9Shifts.push({ planet:p, d1Sign:d1P[p].sign, d1Dignity:d1d, d9Sign, d9House:d9H, d9Dignity:d9Dig, isVargottama:isVarg,
            note: isVarg ? p+" is Vargottama (the same sign, "+d1P[p].sign+", in both the birth chart and the navamsha) — a reinforced, dependable strength"
              : (d1d==="Debilitated"&&(d9Dig==="Exalted"||d9Dig==="Own sign")) ? p+" rises from debilitated in the birth chart to "+d9Dig.toLowerCase()+" in the navamsha — a late-blooming reversal: early struggle maturing into real competence"
              : ((d1d==="Exalted"||d1d==="Own sign")&&d9Dig==="Debilitated") ? p+" is strong in the birth chart but humbled in the navamsha — an early ease that has to be re-earned with maturity"
              : p+" shifts from "+(d1d||"Neutral")+" in the birth chart to "+(d9Dig||"Neutral")+" in the navamsha" });
        }
      }
      // 3.1/3.2 — D10 cross-link extras (lagna-in-D1, Sun & Saturn in D10, boundary sensitivity).
      let d10Analysis=null;
      if(vargaChart&&vargaChart.lagnaSign){
        const d10li=V_SIGNS.indexOf(vargaChart.lagnaSign), d1li=V_SIGNS.indexOf(d1LagnaSign);
        const d10LagInD1House=(d10li>=0&&d1li>=0)?(((d10li-d1li+12)%12)+1):null;
        const lagDeg=(ascLon!=null)?(((ascLon%30)+30)%30):null;
        const d10BoundarySensitive = lagDeg!=null && ((lagDeg%3)<0.25 || (lagDeg%3)>2.75);
        d10Analysis={ d10Lagna:vargaChart.lagnaSign, d10LagInD1House, d10BoundarySensitive,
          d10Sun:(vargaChart.placements&&vargaChart.placements.Sun)||null,
          d10Saturn:(vargaChart.placements&&vargaChart.placements.Saturn)||null };
      }
      flags.careerSopContext={ akAmkRelation, d1ToD9Shifts, karakamsha:buildKarakamsha(charaKarakas, d9Houses, d9LagnaSign), d10Analysis };
    }catch(_){ flags.careerSopContext=null; }
  }
  if(domainKey==="marriage"){
    const sevOcc=occupants.map(o=>o.planet);
    const ketuIn7=sevOcc.includes("Ketu"), rahuIn7=sevOcc.includes("Rahu");
    const maleficIn7=sevOcc.some(p=>["Saturn","Mars","Rahu","Ketu","Sun"].includes(p));
    const lordWeak=lordPlacement&&(lordPlacement.dignity==="Debilitated"||[6,8,12].includes(lordPlacement.house));
    const _dk=(charaKarakas&&charaKarakas.karakas)?(charaKarakas.karakas.find(k=>k.role==="Darakaraka")||{}).planet:null;
    // Classically-grounded MULTI-FACTOR affliction assessment — replaces the old
    // occupant-only test that produced the V6 false "checks come back clear". It weighs
    // D1 7th occupation AND aspects, the 7th-lord condition, Venus (Kalatrakaraka) in D1
    // and D9, the Darakaraka, the Badhakesh-in-7th, and the D9 7th house + lord.
    const marAff = scoreMarriageAffliction({ d1P, d9Houses, d9LagnaSign, hLord, lordPlacement,
      occupants, darakaraka:_dk, badhaka:(compound&&compound.badhaka)||null, d9LordCaution,
      compound, depth:ENABLE_MARRIAGE_DEPTH });
    const afflicted = marAff.afflicted;
    flags.marriageAfflicted=!!afflicted;
    flags.marriageAfflictionDetail=marAff;          // {score,severity,factors,clearChecks}
    flags.remarriageIndicated=!!(ketuIn7 || (maleficIn7 && lordWeak) || (rahuIn7 && lordWeak));
    // Manglik checkpoint — transparent calculation, applied cancellations, non-alarmist net reading.
    try{ flags.manglik = buildManglikCheckpoint(d1P, d1LagnaSign); }catch(_){ flags.manglik=null; }
    // OWNER-ONLY sensitive indications (fidelity / separation) — for the astrologer's confidential
    // consultation. Stripped from the client packet in the report writer; nulled for minors below.
    try{ flags.ownerSensitive = buildMarriageOwnerSensitive(d1P, d1LagnaSign, d9Houses, d9LagnaSign, hLord, marAff); }catch(_){ flags.ownerSensitive=null; }
    // ── SOP marriage classifiers (public-safe): Upapada + love/arranged + foreign + wealth.
    const _ulSign = _arudhaSign(12, d1LagnaSign, d1P);
    flags.upapadaSign = _ulSign;
    if(ENABLE_MARRIAGE_CLASSIFIERS){
      try{ flags.marriageNature = buildMarriageNature(d1P, d1LagnaSign, hLord); }catch(_){ flags.marriageNature=null; }
      try{ flags.foreignSpouse = buildForeignSpouse(d1P, d1LagnaSign, hLord, _dk, _ulSign); }catch(_){ flags.foreignSpouse=null; }
      try{ flags.wealthThroughMarriage = buildWealthThroughMarriage(d1P, d1LagnaSign, d9Houses, d9LagnaSign, hLord, _ulSign); }catch(_){ flags.wealthThroughMarriage=null; }
    }
    // V10: archetype heading + Karako Bhava Nashaya (Venus in the 7th) + Upapada longevity/friction axis.
    try{ flags.marriageArchetype = buildMarriageArchetype({ d1P, d1LagnaSign, hLord, marAff, marriageNature:flags.marriageNature, foreignSpouse:flags.foreignSpouse, delayGate:flags.marriageDelayGate, separationRisk:(flags.ownerSensitive&&flags.ownerSensitive.separationRisk), d9Houses }); }catch(_){ flags.marriageArchetype=null; }
    // Marriage depth (SOP D7): D1->D9 dignity-upgrade durability + client-safe karmic-relationship read.
    if(ENABLE_MARRIAGE_DEPTH){
      try{ flags.marriageDurability = buildMarriageDurability({ d1P, d1LagnaSign, hLord, darakaraka:_dk, d9Houses, d9LagnaSign }); }catch(_){ flags.marriageDurability=null; }
      try{ flags.marriageKarmic = buildMarriageKarmic({ d1P, d1LagnaSign, hLord }); }catch(_){ flags.marriageKarmic=null; }
    }
    flags.venusKarakoBhava = (d1P.Venus && d1P.Venus.house===7)
      ? { note:"Venus, the significator of marriage, sits in the 7th house itself (Karako Bhava Nashaya) — a pull toward high romantic idealism, over-giving or restlessness rather than effortless ease; the union rewards grounded, realistic expectations." } : null;
    if(_ulSign){ const uli=V_SIGNS.indexOf(_ulSign);
      if(uli>=0){ const ul7=V_SIGNS[(uli+6)%12], ul8=V_SIGNS[(uli+7)%12];
        const malIn=(sg)=>Object.keys(d1P).filter(p=>["Saturn","Rahu","Ketu","Mars"].includes(p)&&d1P[p].sign===sg);
        flags.upapadaAxis={ ul7, ul8, malefics7:malIn(ul7), malefics8:malIn(ul8) }; } }
    // ── Owner-only, ADULT-only: intimacy temperament + affair-ignition timing. Computed here;
    // nulled for minors in the minor block below; stripped from the public packet by the gate.
    if(ENABLE_OWNER_INTIMATE){
      try{ flags.intimacyProfile = buildIntimacyProfile(d1P, gender); }catch(_){ flags.intimacyProfile=null; }
      try{ const _at = buildAffairTiming(flags.ownerSensitive&&flags.ownerSensitive.affairRisk, dashas, d1P, d1LagnaSign, hLord, birthDate); flags.affairTiming = (_at && _at.applicable) ? _at : null; }catch(_){ flags.affairTiming=null; }
    }
    // PD-level timing precision — ADD-ON, reversible via ENABLE_PD_TIMING; AD-level windows below
    // are left untouched. Adults only (minors never get a marriage-timing window).
    if(ENABLE_PD_TIMING){
      try{
        const sNum=(nm)=>{ const i=V_SIGNS.indexOf(nm); return i<0?null:i+1; };
        const lagIdx=V_SIGNS.indexOf(d1LagnaSign);
        const d9lagIdx=V_SIGNS.indexOf(d9LagnaSign);
        const signD1={}, signD9={};
        for(const p of Object.keys(d1P)){ if(p==="Lagna")continue; if(d1P[p]&&d1P[p].sign) signD1[p]=sNum(d1P[p].sign); }
        // D9 sign per planet from the D9 house map (sign = nth from D9 lagna)
        for(let h=1;h<=12;h++){ for(const p of (d9Houses[h]||[])){ if(d9lagIdx>=0) signD9[p]=((d9lagIdx+h-1)%12)+1; } }
        const _dkT=(charaKarakas&&charaKarakas.karakas)?(charaKarakas.karakas.find(k=>k.role==="Darakaraka")||{}).planet:null;
        flags.marriageTiming = computeMarriageTimingWindows({
          lagnaSign:(lagIdx>=0?lagIdx+1:null), d9LagnaSign:(d9lagIdx>=0?d9lagIdx+1:null),
          signD1, signD9, darakaraka:_dkT, dashas, birthDate, currentAge });
      }catch(_){ flags.marriageTiming=null; }
    }
    // AD-level tightened windows (reliable 1-3 yr; shortlist + confidence) — reversible.
    if(ENABLE_AD_TIGHTEN){
      try{
        const sNum2=(nm)=>{ const i=V_SIGNS.indexOf(nm); return i<0?null:i+1; };
        const lagIdx2=V_SIGNS.indexOf(d1LagnaSign);
        const signD1b={}; for(const p of Object.keys(d1P)){ if(p!=="Lagna"&&d1P[p]&&d1P[p].sign) signD1b[p]=sNum2(d1P[p].sign); }
        const _dk2=(charaKarakas&&charaKarakas.karakas)?(charaKarakas.karakas.find(k=>k.role==="Darakaraka")||{}).planet:null;
        flags.marriageADWindows = computeMarriageADWindows({ lagnaSign:(lagIdx2>=0?lagIdx2+1:null), signD1:signD1b, darakaraka:_dk2, dashas, birthDate });
      }catch(_){ flags.marriageADWindows=null; }
    }
    // ── Phase 1: Delay Gate + Romance/Marriage conversion filter (reversible via ENABLE_AGE_GATE).
    // Classifies the AD windows against an astronomy-anchored delay gate: windows before it are
    // relationship/proposal windows, the first primary-significator window after it is the legal-
    // marriage window. When present, the writer prefers this over the flat marriageADWindows.
    if(ENABLE_AGE_GATE){
      try{
        const lagNum = V_SIGNS.indexOf(d1LagnaSign)+1 || null;
        const _dkG=(charaKarakas&&charaKarakas.karakas)?(charaKarakas.karakas.find(k=>k.role==="Darakaraka")||{}).planet:null;
        const delayGate = computeDelayGate({ lagnaSign:lagNum, d1P, d9Houses, hLord });
        flags.marriageDelayGate = delayGate;
        flags.marriageLifecycle = delayGate
          ? computeMarriageLifecycle({ lagnaSign:lagNum, darakaraka:_dkG, dashas, birthDate, delayGate })
          : null;
      }catch(_){ flags.marriageDelayGate=null; flags.marriageLifecycle=null; }
    }
    // ── Phase 2: Separation / dissolution timing (reversible via ENABLE_SEPARATION). Only fires a
    // dissolution window when the structural separation severity (ownerSensitive) is notable+.
    if(ENABLE_SEPARATION){
      try{
        const lagNum2 = V_SIGNS.indexOf(d1LagnaSign)+1 || null;
        const sepRisk = flags.ownerSensitive && flags.ownerSensitive.separationRisk ? flags.ownerSensitive.separationRisk : null;
        const marWin = (flags.marriageLifecycle && flags.marriageLifecycle.marriageWindow)
          ? flags.marriageLifecycle.marriageWindow
          : (flags.marriageADWindows && flags.marriageADWindows.windows ? flags.marriageADWindows.windows[0] : null);
        const _st = sepRisk
          ? computeSeparationTiming({ separationRisk:sepRisk, marriageWindow:marWin, dashas, lagnaSign:lagNum2 })
          : null;
        flags.separationTiming = (_st && _st.applicable) ? _st : null;
      }catch(_){ flags.separationTiming=null; }
    }
    // CLIENT-SAFE reframe of the sensitive strands. The paid edition receives THIS (score-free,
    // agency-anchored); the candid flags above stay owner-only. Nulled for minors in the minor block.
    try{
      flags.relationshipResilience = ENABLE_SENSITIVE_REFRAME ? buildRelationshipResilience({
        affairRisk: flags.ownerSensitive && flags.ownerSensitive.affairRisk,
        separationRisk: flags.ownerSensitive && flags.ownerSensitive.separationRisk,
        intimacyProfile: flags.intimacyProfile,
        venusDignity: d1P.Venus && (d1P.Venus.combust ? "combust" : d1P.Venus.dignity),
        marsDignity: d1P.Mars && d1P.Mars.dignity }) : null;
    }catch(_){ flags.relationshipResilience=null; }

    // ── Spouse significator + partner profile (gender-aware) ─────────────────────
    // Classical rule: for a WOMAN the husband-significator is Jupiter; for a MAN the
    // wife-significator is Venus. When gender is not given we fall back to Darakaraka
    // (the chara-karaka spouse significator) and tell the writer gender was withheld
    // so it speaks of "your partner" rather than husband/wife.
    const g = String(gender||"unspecified").toLowerCase();
    const genderKnown = (g==="male"||g==="female");
    const darakaraka=(charaKarakas&&charaKarakas.karakas)?(charaKarakas.karakas.find(k=>k.role==="Darakaraka")||{}).planet:null;
    const sigPlanet = g==="female" ? "Jupiter" : g==="male" ? "Venus" : darakaraka;
    const spouseWord = g==="female" ? "husband" : g==="male" ? "wife" : "partner";
    const sigRole = g==="female" ? "Jupiter — the classical significator of the husband for a woman"
                  : g==="male"   ? "Venus — the classical significator of the wife for a man"
                  : (darakaraka ? (darakaraka+" — your Darakaraka, the chart's own spouse significator") : null);
    const SIGN_TEMPERAMENT = {
      Aries:"direct, energetic, independent and quick to act",
      Taurus:"steady, patient, comfort-loving and security-minded",
      Gemini:"talkative, curious, versatile and mentally quick",
      Cancer:"caring, emotional, home-loving and protective",
      Leo:"warm, proud, generous and wanting to be respected",
      Virgo:"practical, discerning, helpful and detail-minded",
      Libra:"gracious, fair-minded, partnership-focused and refined",
      Scorpio:"intense, private, loyal and emotionally deep",
      Sagittarius:"optimistic, freedom-loving, principled and candid",
      Capricorn:"serious, responsible, ambitious and self-disciplined",
      Aquarius:"independent, unconventional, friendly and idealistic",
      Pisces:"gentle, imaginative, compassionate and adaptable",
    };
    const HOUSE_ARENA = {
      1:"someone who strongly shapes your sense of self — the partnership sits front-and-centre in your life",
      2:"someone connected to family, finances, or a settled home life",
      3:"someone met through your own circle, communication, or close to where you live",
      4:"someone tied to home, roots, property or family — a domestic, nurturing bond",
      5:"someone met through romance, creativity or a love-first path",
      6:"a partnership that carries duty, service or friction to work through — it rewards patience",
      7:"the marriage house itself — partnership is a central, defining life theme",
      8:"a bond of depth, intimacy and transformation; shared matters loom large, and some turbulence is possible",
      9:"someone from a different background, place, faith or culture — a values-and-growth match",
      10:"someone linked to career, status or public life — marriage tied to your standing and work",
      11:"someone met through friends, networks or community — a goals-and-gains partnership",
      12:"someone from far away or a private setting — an inward, giving bond that asks for conscious boundaries",
    };
    let partnerProfile=null;
    if(sigPlanet && d1P[sigPlanet]){
      const sp=d1P[sigPlanet];
      let d9House=null; if(d9Houses){ for(let h=1;h<=12;h++){ if((d9Houses[h]||[]).includes(sigPlanet)){ d9House=h; break; } } }
      const dig=sp.dignity;
      const strength = (dig==="Exalted"||dig==="Own sign") ? "strongly placed — a well-defined, supportive partner indication"
                     : dig==="Debilitated" ? "weakly placed — the partner theme asks for conscious effort; qualities can feel muted, delayed, or tested before they settle"
                     : dig==="Combust" ? "close to the Sun (combust) — the partner theme can be overshadowed early and needs room to come into its own"
                     : "moderately placed";
      const retro = !!(retroMap && retroMap[sigPlanet]);
      // BLEND: the partner picture must not rest on the significator alone. Weave in the
      // Darakaraka (the chart's own spouse karaka) and the planets actually sitting IN the
      // marriage house — for native A, three planets in Leo give a proud, expressive,
      // strong-willed spouse that a Jupiter-only read misses entirely.
      const traits=[];
      traits.push({ source:"significator", planet:sigPlanet, sign:sp.sign, trait:SIGN_TEMPERAMENT[sp.sign]||null });
      if(darakaraka && darakaraka!==sigPlanet && d1P[darakaraka]){
        traits.push({ source:"darakaraka", planet:darakaraka, sign:d1P[darakaraka].sign, trait:SIGN_TEMPERAMENT[d1P[darakaraka].sign]||null });
      }
      // marriage-house occupants (the "marriage zone" flavour); dedupe by sign
      const occSeen=new Set();
      (occupants||[]).forEach(o=>{ const pp2=d1P[o.planet]; if(pp2 && pp2.sign && !occSeen.has(pp2.sign)){ occSeen.add(pp2.sign); traits.push({ source:"marriage-zone", planet:o.planet, sign:pp2.sign, trait:SIGN_TEMPERAMENT[pp2.sign]||null }); } });
      // dominant marriage-zone sign (a stellium there is a strong colouring)
      const zoneSigns=(occupants||[]).map(o=>d1P[o.planet]&&d1P[o.planet].sign).filter(Boolean);
      const zoneCount={}; zoneSigns.forEach(s=>zoneCount[s]=(zoneCount[s]||0)+1);
      const marriageZoneSign = Object.keys(zoneCount).sort((a,b)=>zoneCount[b]-zoneCount[a])[0]||null;
      const marriageZoneStellium = marriageZoneSign && zoneCount[marriageZoneSign]>=2;
      partnerProfile={
        genderKnown, nativeGender:g, spouseWord,
        significator:sigPlanet, significatorRole:sigRole,
        sign:sp.sign, house:sp.house, dignity:dig, retro, d9House,
        temperament: SIGN_TEMPERAMENT[sp.sign] || null,
        traits,                                                // blended: significator + DK + marriage-zone
        marriageZoneSign, marriageZoneStellium,
        arena: HOUSE_ARENA[sp.house] || null,
        strength,
        retroNote: retro ? "The significator is retrograde — the partner may come into life in a non-linear way: re-met, from the past, or after a meaningful delay." : null,
        d9Note: (d9House && [6,8,12].includes(d9House)) ? "In the D9 (the marriage chart proper), the significator sits in a testing house — a sign the bond deepens through patience and conscious work rather than arriving effortlessly." : null,
        seventhLord: hLord, seventhLordDignity: lordPlacement?lordPlacement.dignity:null, seventhLordHouse: lordPlacement?lordPlacement.house:null,
        darakaraka, darakarakaSign: (darakaraka&&d1P[darakaraka])?d1P[darakaraka].sign:null,
      };
    }
    flags.partnerProfile=partnerProfile;

    // ── Second-chapter facts (the "second significant union" possibility, grounded) ──
    // When the chart carries remarriage/affliction signals, give the writer a CHART-BASED
    // basis for the possibility (so it isn't an abstract cliffhanger) plus its D9 colour —
    // framed gently as a layered relational life, never a prediction.
    // The "second significant union" possibility is a HEAVY, rare claim: raise it ONLY on the
    // structural remarriage markers (Ketu in 7th, or a pressured 7th with a weak ruler) AND a
    // genuinely strong overall affliction — never on a broad/moderate affliction alone, which
    // would over-claim remarriage (a V6-class error).
    let secondChapter=null;
    if(flags.remarriageIndicated && marAff.severity==="strong"){
      const basis=[];
      if(ketuIn7) basis.push("Ketu in the marriage house (a detaching, karmic signature there)");
      if(maleficIn7 && lordWeak) basis.push("the marriage house under pressure with its ruler placed in a testing house");
      if(rahuIn7 && lordWeak) basis.push("Rahu in the marriage house with a weakened house-ruler");
      if(d9LordCaution) basis.push("the D9 (marriage chart) adding its own caution");
      // D9 colour from the spouse significator's navamsa position
      let d9Colour=null;
      if(partnerProfile && partnerProfile.d9House){
        d9Colour = "In the D9, the spouse significator sits in the "+ordinalD(partnerProfile.d9House)+" — "+( [1,5,9].includes(partnerProfile.d9House) ? "a more supportive placement, suggesting a second bond, if it comes, can be steadier" : [6,8,12].includes(partnerProfile.d9House) ? "a testing placement, suggesting any second bond also asks for conscious work" : "a neutral placement" );
      }
      secondChapter={ indicated:true, basis, d9Colour,
        framing:"a layered relational life — the structural possibility of a second significant union, offered gently as a possibility the chart honestly shows, never a prediction or a certainty, and entirely dependent on the reader's own circumstances and choices" };
    }
    flags.secondChapter=secondChapter;

    // ── Marital-status inference (soft, age + chart) ─────────────────────────────
    // Owner rule: infer a LIKELY status from age and chart so the report speaks to the
    // reader's probable situation — with soft thresholds and gentle, non-presuming
    // wording. Branches: likely-not-yet-married → focus on the spouse-to-come & timing;
    // transitional → dual framing; likely-married → focus on navigating the marriage.
    const AGE = flags.currentAge;
    const spouseNeutral = "spouse";   // general/hedging prose uses the neutral word; the gendered spouseWord is reserved for the partner-character section
    // An EXPLICIT marital status (declared at intake, optional) OVERRIDES the age inference
    // and lets the report drop its hedging and speak directly to the reader's real situation.
    const declared = String(maritalStatus||"").toLowerCase();
    const declaredKnown = ["unmarried","married","separated_divorced"].includes(declared);
    let maritalInference=null;
    if(declaredKnown){
      let status, focus, statusNote=null;
      if(declared==="unmarried"){
        status="unmarried";
        focus=`the character, background and arrival of the ${spouseNeutral} to come — how to recognise the right partnership and prepare for it, plus the periods that most favour marriage`;
      } else if(declared==="married"){
        status="married";
        focus=`navigating and strengthening your existing marriage — understanding your ${spouseNeutral}'s nature and the periods that test or support the bond`;
        if(afflicted||flags.remarriageIndicated) statusNote=`The chart shows periods of real testing in the marriage; the reading names them honestly so you can meet them with care — never as a verdict on the bond.`;
      } else {
        status="separated_divorced";
        focus=`making sense of what the marriage chapter held and what a renewed or second bond can look like — spoken to your situation directly, with dignity and hope`;
        statusNote=`You have told us this chapter has been difficult or has closed; the reading speaks to that directly and to what can come next, without re-opening old ground needlessly.`;
      }
      maritalInference={ age:AGE, nativeGender:g, spouseWord, spouseNeutral, status, focus, statusNote, soft:false, declared:true };
    } else if(AGE!=null){
      let status, focus, statusNote=null;
      if(AGE < 28){
        status="likely-not-yet-married";
        focus=`the character, background and arrival of the ${spouseNeutral} to come — how to recognise the right partnership and prepare for it, plus the periods that most favour marriage`;
      } else if(AGE<=32){
        status="transitional";
        focus=`read both ways — if marriage has not yet happened, the kind of ${spouseNeutral} and the timing ahead; if it is recent, how to settle and strengthen the early years`;
      } else {
        status="likely-married";
        focus=`navigating and strengthening an existing marriage — understanding the ${spouseNeutral}'s nature and the periods that test or support the bond`;
        if(afflicted||flags.remarriageIndicated) statusNote=`If the marriage has met real strain, distance, or a chapter has closed, the reading speaks to that possibility with care — without assuming it has happened.`;
      }
      maritalInference={ age:AGE, nativeGender:g, spouseWord, spouseNeutral, status, focus, statusNote, soft:true, declared:false };
    }
    flags.maritalInference=maritalInference;

    // ── Minor (under 18): guardian-facing mode ───────────────────────────────────
    // A child's marriage report is read by PARENTS. It must NOT portray a future spouse, give
    // romantic/marriage timing, predict a second marriage as an event, address the child as a
    // romantic being, or prescribe romantic remedies — those payloads are stripped. But parents
    // genuinely want the ROAD AHEAD so they can nurture behaviours and coach early, INCLUDING
    // the partnership/relationship areas that only matter after 18. So guardian mode is NOT a
    // blackout: it surfaces, FORWARD-LOOKING and for the parents, (a) the daughter's own
    // relational TEMPERAMENT (how she is likely to approach closeness, affection and partnership
    // as an adult — her style, not a spouse's), (b) the structural growth areas from the
    // affliction assessment, and (c) the developmental framing, so the writer can turn these
    // into concrete, age-appropriate coaching. Honest about cautions, never a verdict, never
    // romantic prediction.
    if(currentAge!=null && currentAge < 18){
      flags.minorMarriageMode=true;                // this chart is a minor (parents are the usual readers)
      flags.minorLifeEventMode=true;               // POLICY: a forward-looking life-event OVERVIEW is allowed
      flags.marriageReader="guardian";
      // SEXUAL-NATURE modules are NEVER produced for a minor, in ANY mode (owner included). This is
      // the one firm line: no intimacy/stamina read, no affair/infidelity read about a child.
      flags.intimacyProfile=null;
      flags.affairTiming=null;
      // The client-safe reframe carries vitality/affair strands too — never for a minor, any edition.
      flags.relationshipResilience=null;
      // Keep the structural SEPARATION read (a life event parents may ask about) but drop the AFFAIR
      // sub-read from the owner-sensitive block.
      if(flags.ownerSensitive) flags.ownerSensitive={ ...flags.ownerSensitive, affairRisk:null };
      // Never surface a relationship/romance window that falls before 18 — all relationship and
      // marriage material for a minor is framed in ADULTHOOD only.
      if(flags.marriageLifecycle && Array.isArray(flags.marriageLifecycle.romanceWindows)){
        flags.marriageLifecycle={ ...flags.marriageLifecycle,
          romanceWindows: flags.marriageLifecycle.romanceWindows.filter(w=> w.age==null || w.age>=18) };
      }
      // EVERYTHING ELSE IS KEPT as a parent-consultation life-event overview: partnerProfile,
      // secondChapter, maritalInference, remarriageIndicated, manglik, marriageADWindows,
      // marriageDelayGate, marriageLifecycle, separationTiming, marriageNature, foreignSpouse,
      // wealthThroughMarriage. The writer frames all timing as adulthood, non-romantic, with the
      // standing disclaimer; the paid edition renders it subtly, the owner edition in full.
      const _lagIdx=V_SIGNS.indexOf(d1LagnaSign);
      const _seventhSign = _lagIdx>=0 ? V_SIGNS[(_lagIdx+6)%12] : null;
      const _venusSign = d1P.Venus ? d1P.Venus.sign : null;
      flags.guardianNote={
        age:currentAge, redFlag: marAff.afflicted, severity: marAff.severity,
        factors: marAff.factors, clearChecks: marAff.clearChecks,
        relationalTemperament:{
          approachSign:_seventhSign, approach:_seventhSign?SIGN_TEMPERAMENT[_seventhSign]:null,
          affectionSign:_venusSign, affection:_venusSign?SIGN_TEMPERAMENT[_venusSign]:null
        },
        framing:"This chart is a minor; the usual reader is a parent during consultation. Present the relationship/marriage material as a FORWARD-LOOKING LIFE-EVENT OVERVIEW for the parents — every timing framed as happening in ADULTHOOD (never as a minor), non-romantic and non-sexual in tone, with the standing disclaimer that these are probabilities to guide nurturing, not fixed outcomes. The sexual-nature modules (intimacy, affair) are deliberately absent and must never be inferred. Also surface the child's OWN relational TEMPERAMENT (how they approach closeness, affection, independence and compromise) as age-appropriate coaching."
      };
    }
  }
  if(domainKey==="children"){
    const fifthAfflicted=(lordPlacement&&(lordPlacement.dignity==="Debilitated"||[6,8,12].includes(lordPlacement.house)))
                        ||occupants.some(o=>["Saturn","Mars","Rahu","Ketu"].includes(o.planet))
                        ||!!d9LordCaution;  // NOW also catches the D9 maturation caution
    flags.progenyHighCare=!!fifthAfflicted;
    flags.progenySoulCentral=!!domainIsSoulCentral;
    // V10: Karako Bhava Nashaya — Jupiter (the progeny karaka) in the 5th house itself, worse in a
    // barren sign (Leo/Virgo), can delay or limit childbirth unless the 5th lord or D7 supports it.
    const _jup=d1P.Jupiter;
    flags.jupiterKarakoBhava = (_jup && _jup.house===5)
      ? { barren:["Leo","Virgo"].includes(_jup.sign),
          note:"Jupiter, the significator of children, sits in the 5th house itself (Karako Bhava Nashaya)"+(["Leo","Virgo"].includes(_jup.sign)?" in a barren sign — this can delay or limit childbirth unless the 5th lord or the Saptamsha (D7) clearly supports it":" — read the 5th lord and the D7 before concluding on timing or numbers") } : null;
  }
  if(domainKey==="health"){
    flags.healthWatch=true;
    const lagLord = houseLord(d1LagnaSign, 1);
    const sixthLord = houseLord(d1LagnaSign, 6);
    const eighthLord = houseLord(d1LagnaSign, 8);
    const asc1 = occupantsOfHouse(d1P,1);
    const areas=[]; const notes=[]; let cognitivePrimary=false;

    // ── COGNITIVE / NERVOUS-SYSTEM axis — gated by SHARED SEVERITY tier ──
    // Only becomes the PRIMARY emphasis when the chart's overall severity is 'strong'
    // (genuine convergence) AND real cognitive signals are present. Otherwise it is a
    // measured note at most. This is the fix for the 51%-over-firing problem: common
    // single placements no longer trigger a nervous-system headline.
    const merc=d1P.Mercury, moon=d1P.Moon, rahu=d1P.Rahu, ketu=d1P.Ketu;
    const mercDebil = merc && merc.dignity==="Debilitated";
    const moonDebil = moon && moon.dignity==="Debilitated";
    const mercDusthana = merc && [6,8,12].includes(merc.house);
    const moonDusthana = moon && [6,8,12].includes(moon.house);
    const nodeDebil = (rahu && rahu.dignity==="Debilitated") || (ketu && ketu.dignity==="Debilitated");
    const mercuryLagna = ["Gemini","Virgo"].includes(d1LagnaSign);
    const moonLagna = d1LagnaSign==="Cancer";
    const maleficOnAsc0 = asc1.filter(p=>["Saturn","Mars","Rahu","Ketu"].includes(p));
    const nervousConstitution = (mercuryLagna||moonLagna) && maleficOnAsc0.length>0;
    // real cognitive signals (each a genuine affliction, not a common placement)
    const cogSignals = [mercDebil, moonDebil, nodeDebil, (nervousConstitution && (mercDusthana||moonDusthana||nodeDebil)), (mercDusthana&&moonDusthana)].filter(Boolean).length;

    // PRIMARY only when overall severity is strong AND cognitive signals genuinely converge
    if(severity.tier==="strong" && cogSignals>=2){
      cognitivePrimary=true;
      areas.push("the nervous system, mind, focus, and temperament");
      let why=[];
      if(nodeDebil) why.push("the Rahu-Ketu axis is debilitated (a signal linked to restlessness, impulsiveness, and over-stimulation)");
      if(mercDebil||mercDusthana) why.push("Mercury — the significator of the mind and nerves — is sensitively placed");
      if(moonDebil||moonDusthana) why.push("the Moon (emotional regulation) is under emphasis");
      if(nervousConstitution) why.push("a "+d1LagnaSign+" Ascendant carrying malefics gives a finely-tuned, easily-stressed nervous constitution");
      notes.push("This chart places STRONG emphasis on the mind-and-nervous-system dimension of wellbeing: "+why.join("; ")+". This is the area that most rewards proactive attention — steady routines, calm environments, sleep, focus support, and professional guidance where behaviour, attention, or temperament need it. (A structural tendency for extra care, never a diagnosis.)");
    } else if(cogSignals>=1 && (mercDebil||moonDebil||nodeDebil)){
      // measured, secondary note only
      areas.push("nervous system, mind, and rest");
      notes.push("The mind-and-nerves significators carry some stress — steady sleep, mental calm, and focus support are worth prioritising.");
    }

    // ── constitution / vitality ──
    const maleficOnAsc = asc1.filter(p=>["Saturn","Mars","Rahu","Ketu","Sun"].includes(p));
    if(maleficOnAsc.length){ areas.push("overall constitution and vitality"); notes.push(`${maleficOnAsc.join(", ")} on the Ascendant asks for steady attention to baseline vitality and stamina.`); }
    // ── resilience / recovery ──
    const weak = Object.entries(d1P).filter(([p,v])=>p!=="Lagna"&&(v.dignity==="Debilitated")).map(([p])=>p);
    if(weak.length>=2){ areas.push("resilience and recovery"); notes.push(`Several planets sit under pressure (${weak.join(", ")}), which can mean the body asks for more deliberate rest and recovery than average.`); }
    // ── Mars axis (injury/inflammation) — kept but SECONDARY, single mention ──
    const marsAff = d1P.Mars && (d1P.Mars.dignity==="Debilitated" || [6,8,12].includes(d1P.Mars.house));
    if(marsAff && !cognitivePrimary){ areas.push("injuries, inflammation, and physical overexertion"); notes.push("Mars is under strain — some extra care around accidents, inflammation, and overexertion is sensible."); }
    else if(marsAff && cognitivePrimary){ areas.push("physical energy and inflammation (secondary)"); notes.push("Mars under strain adds a secondary note around physical stamina and inflammation — real, but less central than the nervous-system theme above."); }
    // ── chronic axis ──
    if((sixthLord&&d1P[sixthLord]&&[1,8,12].includes(d1P[sixthLord].house)) || (eighthLord&&d1P[eighthLord]&&[1,6,12].includes(d1P[eighthLord].house))){
      areas.push("chronic-tendency awareness"); notes.push("The illness-axis lords sit in sensitive houses — regular check-ups help catch slow-building tendencies early.");
    }
    flags.healthAreas = areas;
    flags.healthNotes = notes;
    flags.healthCognitivePrimary = cognitivePrimary;
    flags.healthStrong = cognitivePrimary || (maleficOnAsc.length>0) || (weak.length>=2) || marsAff;
  }
  flags.domainSoulCentral=!!domainIsSoulCentral;
  flags.d9MaturationCaution=!!d9LordCaution;

  // Neecha Bhanga (debilitation cancellation) — check the domain lord AND any
  // debilitated planet occupying the domain house (the Career sample's Mercury case).
  const neechaBhangaList=[];
  const nbCandidates=[];
  if(lordPlacement && lordPlacement.dignity==="Debilitated" && hLord) nbCandidates.push(hLord);
  for(const o of occupants){ if(o.dignity==="Debilitated") nbCandidates.push(o.planet); }
  // Also: debilitated planets sharing the domain-lord's house (they colour the domain).
  if(lordPlacement && lordPlacement.house){
    for(const [p,v] of Object.entries(d1P)){
      if(p==="Lagna") continue;
      if(v.house===lordPlacement.house && v.dignity==="Debilitated") nbCandidates.push(p);
    }
  }
  for(const cand of [...new Set(nbCandidates)]){
    const place=d1P[cand]; if(!place) continue;
    const dispositor=V_LORD[place.sign];
    if(dispositor && d1P[dispositor] && (d1P[dispositor].dignity==="Exalted"||d1P[dispositor].dignity==="Own sign")){
      neechaBhangaList.push(`${cand} is debilitated in ${place.sign} but its dispositor ${dispositor} is strong (${d1P[dispositor].dignity}) — a debilitation-cancellation (Neecha Bhanga). This means ${cand}'s significations strengthen with maturity rather than staying weak.`);
    }
  }
  const neechaBhanga = neechaBhangaList.length ? neechaBhangaList.join(" ") : null;

  // Dasha timing — MD level PLUS antardasha (AD) sub-periods, since real events
  // land at the AD level. We surface: the current MD+AD, the domain-relevant MDs,
  // and the specific AD sub-windows that most activate the domain's key planets.
  let dashaTiming=null;
  if(dashas && Array.isArray(dashas) && dashas.length){
    let keyPlanets = new Set([hLord, karakaPlanet, ...occupants.map(o=>o.planet)].filter(Boolean));
    // DOMAIN TIMING SUPPORT — real-life events rarely fire on the primary house-lord and
    // karaka alone. Classical timing runs on a domain's SUPPORTING houses and natural
    // karakas too (marriage on the 2–5–11 axis + Venus/Jupiter; career on 6/11 + Sun/
    // Saturn/Mercury/Jupiter; children on the 5–9 santana axis + Jupiter; and so on). The
    // SCORING engine already uses these multi-house sets — this mirrors them into TIMING so
    // keyWindows, the likely-event window, and the dasha reads detect genuine events (e.g. a
    // Saturn-2nd-lord MD / Mars-5th-lord AD marriage that the 7th-lord alone would miss).
    // Supporting houses per domain. Beyond the obvious ones, each domain also folds in its
    // DERIVATIVE (bhavat bhavam) house — the Nth-from-Nth that classically carries a sub-theme
    // of the area — so a lord/occupant/stressor there is caught as a secondary activator:
    //   marriage +8 = 2nd-from-7th (mangalya / the longevity and sustenance of the marriage)
    //   siblings +5 = 3rd-from-3rd (a younger co-born's courage and ventures)
    //   mother   +7 = 4th-from-4th (the mother's own home, comfort and partner)
    //   children  9 = 5th-from-5th (already present — the dharma/continuation of progeny)
    //   career   7th (10th-from-10th) is handled as a dedicated early-signal in buildCareerDisruptions
    const DOMAIN_TIMING_SUPPORT = {
      self:     { houses: [],          karakas: ["Sun","Moon"] },
      career:   { houses: [6, 11],     karakas: ["Sun","Saturn","Mercury","Jupiter"] },
      siblings: { houses: [5, 11],     karakas: ["Mars"] },
      mother:   { houses: [2, 7],      karakas: ["Moon","Venus"] },
      children: { houses: [9, 2],      karakas: ["Jupiter"] },
      health:   { houses: [1, 8, 12],  karakas: ["Sun","Moon","Saturn","Mars"] },
      marriage: { houses: [2, 5, 8, 11],karakas: ["Venus","Jupiter"] },
    };
    const sup = DOMAIN_TIMING_SUPPORT[domainKey] || { houses: [], karakas: [] };
    const supLords = sup.houses.map(h=>houseLord(d1LagnaSign,h)).filter(Boolean);
    const supOcc   = sup.houses.flatMap(h=>occupantsOfHouse(d1P,h));
    // domainActivators = the full set of planets whose dasha can bring an event in this area.
    const domainActivators = new Set([hLord, karakaPlanet, ...occupants.map(o=>o.planet), ...supLords, ...supOcc, ...sup.karakas].filter(Boolean));
    for(const p of domainActivators) keyPlanets.add(p);
    // Health keeps its extra signal: afflicted Mars/Moon/Mercury are vigilance triggers.
    if(domainKey==="health"){
      for(const p of ["Mars","Moon","Mercury"]) if(d1P[p] && (d1P[p].dignity==="Debilitated"||[6,8,12].includes(d1P[p].house))) keyPlanets.add(p);
    }
    // stressors for this domain = malefics + the lords of dusthana houses relative to lagna
    const now = Date.now();
    const yr = (d)=> d? new Date(d).getFullYear() : null;
    // A planet is a "domain stressor" (its AD was likely a testing window) if it is:
    //  - the domain house-lord PLACED IN a dusthana (6/8/12) — e.g. 10th-lord in 8th
    //  - a dusthana (6th/8th/12th) lord relative to the lagna
    //  - debilitated, or a malefic occupying the domain house
    const dusthanaLords = new Set([houseLord(d1LagnaSign,6), houseLord(d1LagnaSign,8), houseLord(d1LagnaSign,12)].filter(Boolean));
    // A malefic in the PRIMARY domain house OR any supporting/derivative domain house is a
    // stressor for the area (e.g. a malefic in the 8th stresses marital longevity).
    const domainHouseMalefics = new Set(
      [...(occupants||[]).map(o=>o.planet), ...supOcc]
        .filter(p=>["Saturn","Mars","Rahu","Ketu"].includes(p)));
    function isStressor(planet){
      if(!planet) return false;
      const pp=d1P[planet];
      if(hLord===planet && pp && [6,8,12].includes(pp.house)) return true; // domain-lord in dusthana
      if(dusthanaLords.has(planet)) return true;
      if(pp && pp.dignity==="Debilitated") return true;
      if(domainHouseMalefics.has(planet)) return true;
      return false;
    }
    const rows=[]; const adWindows=[]; const pastWindows=[]; const forwardADs=[];
    let current=null, currentAD=null;
    // PAST OVERVIEW (connect-the-dots anchor): the LAST COMPLETED Mahadasha and the LAST
    // COMPLETED Antardasha — the long chapter and the recent sub-chapter the reader has just
    // closed. A plain generic life-theme per lord lets the writer open "Looking back" with a
    // retrospective the reader recognises emotionally, before the domain-specific windows.
    const _PLANET_THEME = {
      Sun:"identity, authority, recognition and standing on your own",
      Moon:"emotions, home, the mother and inner security",
      Mars:"drive, courage, conflict, property and decisive action",
      Mercury:"communication, learning, commerce and the intellect",
      Jupiter:"growth, wisdom, mentors, children and good fortune",
      Venus:"relationships, comfort, pleasure and material ease",
      Saturn:"duty, discipline, delay, hard work and slow consolidation",
      Rahu:"ambition, the unconventional, foreign pulls and sudden rise",
      Ketu:"detachment, letting go, spirituality and an inward turn" };
    let lastCompletedMD=null, lastCompletedAD=null;
    for(const md of dashas){
      const st=md.startDate?new Date(md.startDate).getTime():null;
      const en=md.endDate?new Date(md.endDate).getTime():null;
      const yrs = (st!=null&&en!=null) ? (yr(md.startDate)+"–"+yr(md.endDate)) : "";
      const relevant = keyPlanets.has(md.lord);
      const isCurrentMD = (st!=null&&en!=null&&now>=st&&now<en);
      if(isCurrentMD) current={lord:md.lord,years:yrs,relevant};
      if(en!=null && en<now && (!lastCompletedMD || en>lastCompletedMD._en)){
        lastCompletedMD={ lord:md.lord, years:yrs, ended:yr(md.endDate), theme:_PLANET_THEME[md.lord]||null, _en:en };
      }
      if(relevant) rows.push({lord:md.lord,years:yrs,note:(md.lord===hLord?"rules your "+ordinalD(cfg.house)+" house of "+cfg.focus:md.lord===karakaPlanet?"the "+karakaRole+", your domain significator":"active in your "+ordinalD(cfg.house)+" house")});
      // scan antardashas
      if(Array.isArray(md.antarDasas)){
        for(const ad of md.antarDasas){
          const ast=ad.startDate?new Date(ad.startDate).getTime():null;
          const aen=ad.endDate?new Date(ad.endDate).getTime():null;
          const ayrs=(ast!=null&&aen!=null)?(yr(ad.startDate)+"–"+yr(ad.endDate)):"";
          if(isCurrentMD && ast!=null&&aen!=null&&now>=ast&&now<aen){
            // include the exact end month so the report can say "wrapping up around <Mon YYYY>"
            // and the reader never wonders whether the boundary year is Now or Ahead.
            let until=""; try{ until = new Date(ad.endDate).toLocaleString("en-US",{month:"long",year:"numeric"}); }catch(_){}
            // SOP Step 4.1: a 6-8 (Shadashtaka) or 2-12 (Dwirdwadasha) house distance between the
            // running MD and AD lords marks a pause / pivot / restructure window — surfaced generically
            // (it applies in every domain's timing, not only career).
            let mdAdAngle=null;
            try{ if(d1P[md.lord]&&d1P[ad.lord]){ const diff=((d1P[ad.lord].house-d1P[md.lord].house+12)%12)+1;
              if([6,8,2,12].includes(diff)) mdAdAngle={ angle:diff, kind:([6,8].includes(diff)?"6-8 (Shadashtaka)":"2-12 (Dwirdwadasha)"),
                note:"the running sub-period lord ("+ad.lord+") stands "+ordinalD(diff)+" from the main-period lord ("+md.lord+") — a classical pause / pivot / restructure signature within the current stretch, better met with consolidation than a bold new launch" }; } }catch(_){}
            currentAD={md:md.lord,ad:ad.lord,years:ayrs,until,mdAdAngle};
          }
          if(aen!=null && aen<now && (!lastCompletedAD || aen>lastCompletedAD._en)){
            lastCompletedAD={ md:md.lord, ad:ad.lord, years:ayrs, ended:yr(ad.endDate), theme:_PLANET_THEME[ad.lord]||null, _en:aen };
          }
          // FORWARD-AD POOL (for the Future Compass): every AD that is current or still
          // ahead — regardless of whether its lord is a domain karaka. This is the fix for
          // older natives whose domain-karaka periods are all in the past: the compass can
          // now break out the live Mahadasha's sub-periods (e.g. Rahu–Jupiter, Rahu–Saturn)
          // with real dates instead of collapsing 18 years into one vague block.
          if(aen!=null && aen>=now){
            forwardADs.push({ md:md.lord, ad:ad.lord, years:ayrs,
              upcoming:(ast!=null && ast>=now), current:(ast!=null&&aen!=null&&now>=ast&&now<aen) });
          }
          // an AD is domain-significant if its lord activates this domain — the
          // AD lord is a domain key planet OR a domain stressor. (Previously this
          // also required the MD to be domain-relevant, which MISSED a critical AD
          // like the 10th-lord's sub-period inside an unrelated MD. Now aligned with
          // the retrospective logic so forward and backward are consistent.)
          if(keyPlanets.has(ad.lord) || isStressor(ad.lord)){
            const upcoming = (ast!=null && ast>=now);
            adWindows.push({ md:md.lord, ad:ad.lord, years:ayrs, upcoming,
              note:(ad.lord===hLord? ad.lord+" (your "+ordinalD(cfg.house)+"-lord) sub-period within "+md.lord+" — a concentrated window for this area"
                    : ad.lord===karakaPlanet? ad.lord+" (the "+karakaRole+") sub-period within "+md.lord+" — the domain significator activates here"
                    : ad.lord+" sub-period within "+md.lord+" — an active window for this area, tending to bring new developments or demands") });
          }
          // RETROSPECTIVE (read-only): a PAST sub-period whose lord is a genuine domain
          // stressor was likely a testing window — recognisable confirmation ("yes, that hard
          // patch was then"). RC4: this used to be limited to the CURRENT Mahadasha, so a real
          // event in a PRIOR Mahadasha (e.g. a career break two Mahadashas ago) never surfaced.
          // Now any adult-age prior stressor sub-period qualifies; the nearest are chosen below.
          if(aen!=null && aen<now && isStressor(ad.lord)){
            pastWindows.push({ md:md.lord, ad:ad.lord, years:ayrs, sy:yr(ad.startDate),
              note: ad.lord+" sub-period within "+md.lord+" — a period when "+cfg.focus+" was likely tested, under pressure, or going through real change" });
          }
        }
      }
    }
    // Age-gate: for age-sensitive domains (marriage/career/children), a window is
    // only meaningful once the native reaches the real-term age. Compute the calendar
    // year the native turns realTermAge, and drop windows that end before it — a
    // relationship/career "activation" at age 2 is not a real-life event.
    let realTermYear = null;
    if(realTermAge!=null && birthDate){ try{ realTermYear = new Date(birthDate).getFullYear() + realTermAge; }catch(_){}}
    const yearOfEnd = (yrs)=>{ if(!yrs) return null; const m=String(yrs).match(/(\d{4})\s*$/); return m?parseInt(m[1],10):null; };
    const ageGate = (w)=>{ if(realTermYear==null) return true; const ey=yearOfEnd(w.years); return ey==null || ey>=realTermYear; };
    // 20-YEAR FORWARD CAP (owner rule): read nothing beyond report year + 20 — saves
    // length/tokens and removes the far-future "nothing until old age" frustration.
    const capYear20 = new Date().getFullYear() + 20;
    const startYearOf = (yrs)=>{ const m=String(yrs||"").match(/(\d{4})/); return m?parseInt(m[1],10):null; };
    const within20 = (w)=>{ const sy=startYearOf(w.years); return sy==null || sy<=capYear20; };
    const kw = adWindows.filter(ageGate).filter(within20).slice(0,8);
    // RC4: prefer the MOST RECENT testing windows (nearest to now), across all past
    // Mahadashas, so the reader recognises what they actually lived — not the earliest.
    const pw = pastWindows.filter(ageGate).sort((a,b)=>(b.sy||0)-(a.sy||0)).slice(0,4);
    const fw = forwardADs.filter(ageGate).filter(within20).slice(0,16);
    // LIKELY MARRIAGE/COMMITMENT WINDOW (Looking-back fix): surface the strongest PAST
    // *supportive* domain activation — the karaka / house-lord / benefic-occupant period
    // nearest to real-term age — so Looking Back can name WHEN the area was most likely to
    // have come to fruition (e.g. married), not only when it was tested. adWindows already
    // holds domain-relevant sub-periods; we pick the most recent past one led by a karaka
    // or house-lord (a fruition signature), preferring benefic lords.
    let likelyFruitionWindow=null; let likelyFruitionWindows=[];
    // Fruition windows only make sense for domains whose life-area produces discrete,
    // dateable EVENTS (meeting/marriage, a career step, a child, a sibling milestone, a
    // home/property move). For HEALTH and SELF there is no "when it came to fruition"
    // event — those are ongoing/constitutional — so we skip the two-window Looking-Back
    // there and let that section rest on pastWindows + the forward compass instead.
    const FRUITION_DOMAINS = new Set(["marriage","career","children","siblings","mother"]);
    if(FRUITION_DOMAINS.has(domainKey)) try{
      const benef = new Set(["Jupiter","Venus","Mercury","Moon"]);
      const nowYear = new Date().getFullYear();
      const birthYr = birthDate ? new Date(birthDate).getFullYear() : null;
      const pastDomain = adWindows.filter(w=>{ const ey=yearOfEnd(w.years); return ey!=null && ey< nowYear; })
        .filter(ageGate)
        // any of the widened domain activators counts (primary + supporting-house lords,
        // occupants, karaka, natural karakas) so real timing like a 2nd/5th-lord marriage
        // period, or a 6th/11th-lord career period, is caught — not only the primary lord.
        .filter(w=> domainActivators.has(w.ad))
        // A FRUITION window must not be one the engine ALREADY flagged as a TESTING window
        // (those live in pastWindows) — EXCEPT when the window is led by the house-lord or the
        // karaka itself. A period ruled by the 7th lord or the marriage karaka ACTIVATES the
        // event regardless of that planet's dignity: an afflicted (debilitated/combust) 7th lord
        // like Mercury here still marks the marriage window; its affliction colours HOW it
        // unfolds, it does not demote it to "mere testing". Without this exception the single
        // most important window (e.g. Venus-MD / Mercury-AD = karaka period activating the 7th
        // lord) was being discarded as a stressor sub-period — the V6 Native-2 timing error.
        .filter(w=> (w.ad===hLord || w.ad===karakaPlanet) ||
                    !pastWindows.some(pw=>pw.years===w.years && pw.ad===w.ad));
      // earliest ADULT such window is the likeliest FIRST fruition (met / career launch /
      // first child); a later distinct one is the culminating step (marriage / major advance /
      // further development). Looking Back names both so the reader connects chart to history.
      pastDomain.sort((a,b)=> (startYearOf(a.years)||0) - (startYearOf(b.years)||0));
      // When the Mahadasha ITSELF is the karaka's, the house-lord's, or the domain's NATURAL
      // significator (Venus for marriage, Jupiter for children, …), say so — that is a
      // doubly-strong activation (the significator's own major period), the likeliest true window.
      const NAT_KARAKA={ marriage:"Venus", children:"Jupiter", career:"Saturn", mother:"Moon", siblings:"Mars", self:"Sun" };
      const natK = NAT_KARAKA[domainKey];
      const mdNote=(w)=> w.md===karakaPlanet ? " within your "+w.md+" major period (the "+karakaRole+"'s own period)"
                       : w.md===hLord ? " within your "+w.md+" major period (your "+ordinalD(cfg.house)+"-lord's own period)"
                       : w.md===natK ? " within your "+w.md+" major period ("+w.md+", the natural significator of "+cfg.focus+")" : "";
      const noteOf=(w)=> (w.ad===karakaPlanet? (w.ad+" — the "+karakaRole+", your domain significator") : w.ad===hLord ? (w.ad+" — your "+ordinalD(cfg.house)+"-lord") : (w.ad+" — a supporting activation of this area")) + mdNote(w);
      const roleFirst = domainKey==="marriage" ? "the most likely window for meeting and a defining commitment"
        : domainKey==="career" ? "the most likely window for a first major step or launch in your working life"
        : domainKey==="children" ? "the most likely window for a first child or a major creative beginning"
        : domainKey==="siblings" ? "the most likely window for a defining development with siblings or in your own initiative and courage"
        : domainKey==="mother" ? "the most likely window for a significant home, property, or family turning point"
        : "the window when this area most likely first came to fruition";
      const roleSecond = domainKey==="marriage" ? "the most likely window for that commitment to have formalised into marriage or deepened decisively"
        : domainKey==="career" ? "the most likely window for a major advance, change, or consolidation in your career"
        : domainKey==="children" ? "the most likely window for a further child or a decisive development"
        : domainKey==="siblings" ? "the most likely window for a further significant development in this area"
        : domainKey==="mother" ? "the most likely window for another major home or family development"
        : "the most recent window of significant development in this area";
      // Two windows that read as the arc of a real life: the EARLIEST adult activator window
      // (meeting / defining commitment) and the LATEST significant past one (the culminating
      // step — marriage usually formalises later, not immediately after meeting). This is why
      // a case like meeting-in-college (1998–2001) then marriage-in-2009 is now captured:
      // the second window is the most RECENT past activator, not merely the next one.
      const picked=[];
      if(pastDomain.length){
        const first=pastDomain[0]; picked.push(first);
        const fy=startYearOf(first.years)||0;
        // The culminating window should land in a plausible EVENT-AGE band, not decades
        // later: marriage/first-major-step usually follows the meeting within the native's
        // 20s–30s, so prefer the EARLIEST qualifying window in that band rather than the most
        // recent activator (which overshot to a far-later period before this fix).
        const band = domainKey==="marriage" ? [22,40] : domainKey==="children" ? [24,44] : domainKey==="career" ? [20,42] : null;
        const inBand = (w)=>{ if(!band||birthYr==null) return true; const a=(startYearOf(w.years)||0)-birthYr; return a>=band[0] && a<=band[1]; };
        const after = (w)=> (startYearOf(w.years)||0)-fy>=2;
        const second = pastDomain.find((w,i)=> i>0 && after(w) && inBand(w))
                    || pastDomain.find((w,i)=> i>0 && after(w));
        if(second) picked.push(second);
      }
      likelyFruitionWindows = picked.map((w,i)=>({ years:w.years, lord:w.ad, md:w.md, note:noteOf(w),
        role: i===0 ? roleFirst : roleSecond }));
      likelyFruitionWindow = likelyFruitionWindows[0] || null;   // kept for back-compat
    }catch(_){}
    if(lastCompletedMD) delete lastCompletedMD._en;
    if(lastCompletedAD) delete lastCompletedAD._en;
    dashaTiming={ current, currentAD, lastCompletedMD, lastCompletedAD, relevantPeriods:rows.slice(0,6), keyWindows:kw, pastWindows:pw, forwardADs:fw, likelyFruitionWindow, likelyFruitionWindows, realTermAge, realTermYear };
    // now that timing exists, enrich the watch-out-for with the nearest key window
    if(flags.watchOutFor && dashaTiming.keyWindows){
      // AUDIT FIX (same bug class as the remedy past-window): keyWindows are chronological,
      // so [0] is usually a PAST window — a future caution must point at the nearest
      // UPCOMING window, or carry no date at all rather than a date already behind the reader.
      const w=dashaTiming.keyWindows.find(x=>x.upcoming);
      if(w) flags.watchOutFor += ` This is most worth attention around the ${w.years} window (the ${w.ad} sub-period within ${w.md}).`;
    }
    // RAHU-PERIOD CAUTION (classical Rahu nature): Rahu is the great amplifier of maya
    // (illusion), and it magnifies the significations of THE HOUSE IT OCCUPIES OR ASPECTS.
    // So a Rahu period distorts a given area of life ONLY when Rahu actually touches that
    // area's house or significator — it is NOT a blanket "any Rahu period = overindulgence /
    // new contacts" for every chart and domain (that was an over-generalisation). When Rahu
    // does touch the area, the caution names THAT house's themes as the amplified ones.
    const _curL  = dashaTiming.current  && dashaTiming.current.lord;
    const _curAD = dashaTiming.currentAD && dashaTiming.currentAD.ad;
    if(_curL==="Rahu" || _curAD==="Rahu"){
      const rahuHouse = d1P.Rahu && d1P.Rahu.house;
      const touches = (h)=> !!(h && rahuHouse && (rahuHouse===h || aspectsHouse("Rahu", rahuHouse, h)));
      const rahuTouchesDomain = touches(cfg.house)
        || (hLord && d1P[hLord] && touches(d1P[hLord].house))
        || (karakaPlanet && d1P[karakaPlanet] && touches(d1P[karakaPlanet].house));
      if(rahuTouchesDomain){
        flags.rahuPhaseCaution = "You are in a Rahu period, and Rahu touches your area of "+cfg.focus+" — it sits in or aspects that part of your chart. Rahu magnifies the significations of whatever house it touches, so through this stretch the themes of "+cfg.focus+" run unusually intense, and Rahu's nature is to distort judgment: what you are drawn to here can feel compelling yet prove illusory or unstable. The exact shape is yours to recognise — over-indulgence, fixation, restlessness, idealising more than is real, or chasing something new. Stay grounded, verify before committing, and avoid irreversible decisions taken from a place of intensity or restlessness.";
      }
    }
  }

  // ── Career Compass (career domain only): net-new, additive decision framework ──
  let careerCompass=null;
  if(domainKey==="career"){
    const _ama=(charaKarakas&&charaKarakas.karakas)?(charaKarakas.karakas.find(k=>k.role==="Amatyakaraka")||{}).planet:null;
    try{ careerCompass = buildCareerCompass(hLord, lordPlacement, vargaChart, d9Houses, d9LagnaSign); }catch(_){ careerCompass=null; }
    // ── SOP career depth: the full D10 surgical lens (separate layer), Karakamsha, AK–AmK.
    if(ENABLE_D10_LENS){
      try{ flags.careerDivisional = {
        d10Lens: buildD10Lens(vargaChart, d1LagnaSign),
        karakamsha: buildKarakamsha(charaKarakas, d9Houses, d9LagnaSign),
        akAmk: buildAkAmkRelation(charaKarakas, d1P)
      }; }catch(_){ flags.careerDivisional=null; }
      try{ flags.careerFields = buildCareerFields({ tenthLord:hLord, d1P, vargaChart, charaKarakas }); }catch(_){ flags.careerFields=null; }
    }
    try{ if(careerCompass) careerCompass.businessLean = buildBusinessLean(d1P, d1LagnaSign, _ama, compound); }catch(_){}
    try{ if(careerCompass) careerCompass.foreign = buildForeignCareer(d1P, d1LagnaSign, compound, dashas, vargaChart, birthDate); }catch(_){}
    try{ if(careerCompass) careerCompass.nakshatra = (compound&&compound.nakshatra||[]).filter(n=> n.planet===hLord || n.planet===_ama); }catch(_){}
    try{ if(careerCompass) careerCompass.money = buildMoneyFlow(d1P, d1LagnaSign, compound, houseStates); }catch(_){}
    try{ if(careerCompass) careerCompass.rajaYogas = (compound&&compound.rajaYogas)||[]; }catch(_){}
    try{ if(careerCompass){ careerCompass.badhaka = (compound&&compound.badhaka)||null; careerCompass.combustion = (compound&&compound.combustion)||[]; careerCompass.retroStrength = (compound&&compound.retroStrength)||[]; } }catch(_){}
    try{ if(careerCompass){ const nk=(compound&&compound.nakshatra)||[]; const hints=[];
      const mn=nk.find(n=>n.planet==="Moon"); const hn=nk.find(n=>n.planet===hLord);
      if(mn&&NAK_SECTOR[mn.nakshatra]) hints.push({source:"Moon (vocational inclination)", nakshatra:mn.nakshatra, sectors:NAK_SECTOR[mn.nakshatra]});
      if(hn&&hn.planet!=="Moon"&&NAK_SECTOR[hn.nakshatra]) hints.push({source:"career ruler "+hLord, nakshatra:hn.nakshatra, sectors:NAK_SECTOR[hn.nakshatra]});
      careerCompass.sectorHints=hints; } }catch(_){}
    try{ if(careerCompass){ careerCompass.disruptions = buildCareerDisruptions(dashas, birthDate, d1LagnaSign, hLord, lordPlacement, d1P, _ama, compound, houseStates); } }catch(_){}
  }

  // ── Domain Compass (every NON-career domain): the same compound-state + multi-angle
  //    house depth that career already has, applied generically by domain parameters.
  let domainCompass=null;
  if(domainKey!=="career"){
    try{ domainCompass = buildDomainCompass(domainKey, cfg, hLord, karakaPlanet, d1P, d1LagnaSign, compound, houseStates); }catch(_){ domainCompass=null; }
  }

  // ── Axis self-interpretation foundation (universal): the relationships the appendix decoder
  //    explains, plus the recurring karmic lesson. Assembled from pieces already computed above.
  try{
    flags.chartAxes = {
      akAmk: buildAkAmkRelation(charaKarakas, d1P),
      karakamsha: buildKarakamsha(charaKarakas, d9Houses, d9LagnaSign),
      dominantAxis: buildDominantAxis(d1P),
      d1d9: flags.maturationDirection || null,
      badhaka: (compound && compound.badhaka) || null,
      upapada: flags.upapadaAxis || null
    };
  }catch(_){ flags.chartAxes=null; }
  try{
    flags.recurringLesson = buildRecurringLesson(domainKey, d1P, cfg);
    // For minors, keep the self-awareness pattern (its early-life protection is the whole point)
    // but drop the closeness/marital note and the domain-test note.
    if(flags.recurringLesson && (flags.minorLifeEventMode || flags.minorMarriageMode))
      flags.recurringLesson = { ...flags.recurringLesson, domainNote:null, saturnLesson:null };
  }catch(_){ flags.recurringLesson=null; }

  // BADHAKESH / MARAKA friction filter: flag when this area's OWN significator (house lord or
  // karaka) also carries the Badhakesh (obstruction) charge, or sits 6/8 (Shadashtak) with the
  // Lagna lord. These areas are "earned through conscious effort, not handed over easily."
  try{
    const bad = compound && compound.badhaka;
    const badhakesh = bad && bad.planet;
    const lagLord = SIGN_LORDS[d1LagnaSign];
    const isDomainLord = !!(badhakesh && hLord && hLord === badhakesh);
    const isKaraka = !!(badhakesh && karakaPlanet && karakaPlanet === badhakesh);
    let shadashtak = false;
    if(hLord && lagLord && d1P[hLord] && d1P[lagLord]){
      const a = d1P[hLord].house, b = d1P[lagLord].house;
      if(a && b){ const f = ((b-a+12)%12)+1, bk = ((a-b+12)%12)+1; shadashtak = (f===6&&bk===8)||(f===8&&bk===6); }
    }
    flags.badhakeshCore = (isDomainLord || isKaraka || shadashtak)
      ? { badhakesh: badhakesh||null, isDomainLord, isKaraka, shadashtak,
          core: isKaraka ? karakaPlanet : hLord,
          note: "The significator of this area (" + (isKaraka?karakaPlanet:hLord) + ") carries an obstruction/earned charge — this area is won through conscious, patient effort, not handed over easily." }
      : null;
  }catch(_){ flags.badhakeshCore=null; }

  // Siblings & Courage domain depth (SOP D3): the 3rd-lord courage matrix, Mars drive, younger-vs-
  // elder sibling bonds, communication edge and archetype.
  if(domainKey==="siblings"){
    try{ flags.siblingsDepth = ENABLE_SIBLINGS_DEPTH ? buildSiblingsDepth(d1P, d1LagnaSign, hLord, vargaChart, d9Houses, d9LagnaSign) : null; }catch(_){ flags.siblingsDepth=null; }
  }
  // Mother, Home & Emotional Peace domain depth (SOP D4).
  if(domainKey==="mother"){
    try{ flags.motherDepth = ENABLE_MOTHER_DEPTH ? buildMotherDepth(d1P, d1LagnaSign, hLord, vargaChart, d1Degrees, ascLon, d9Houses, d9LagnaSign, compound) : null; }catch(_){ flags.motherDepth=null; }
  }
  // Children, Progeny & Parent-Child Bond domain depth (SOP D5).
  if(domainKey==="children"){
    try{ flags.childrenDepth = buildChildrenDepth(d1P, d1LagnaSign, hLord, d9Houses, d9LagnaSign, vargaChart, compound, gender); }catch(_){ flags.childrenDepth=null; }
    // Two-tier gating: the special-care RAW reading is OWNER-ONLY. Lift it to a top-level
    // owner-only flag (stripped from the client packet by the report writer) and remove it from
    // childrenDepth, which is shown to both audiences. The paid reader keeps only the brief,
    // non-clinical touch in childrenDepth.temperament.extraSupport.
    if(flags.childrenDepth){
      if(!flags.isMinorForDomain && flags.childrenDepth.ownerTemperament && flags.childrenDepth.ownerTemperament.present){
        flags.childTemperamentOwner = flags.childrenDepth.ownerTemperament;
      }
      delete flags.childrenDepth.ownerTemperament;
      // A minor native has no present child: drop the special-care touch (premature), keep the
      // gentle general temperament framing as future-oriented.
      if(flags.isMinorForDomain && flags.childrenDepth.temperament){
        flags.childrenDepth.temperament.extraSupport = { present:false };
      }
    }
  }
  // Health, Vitality & Well-Being domain depth (SOP D6): auto Tri-Dosha Prakriti, modality duration,
  // immune shield, D1->D9 maturation, D3 body-zone + 22nd Drekkana, 64th Navamsha, D12 awareness.
  if(domainKey==="health" && ENABLE_HEALTH_DEPTH){
    try{ flags.healthDepth = buildHealthDepth(d1P, d1LagnaSign, houseLord(d1LagnaSign,1), d9Houses, d9LagnaSign, d1Degrees, ascLon, gulika, (d1Degrees&&d1Degrees.Moon), birthDate); }catch(_){ flags.healthDepth=null; }
  }
  // Wealth, Assets & Financial Flow domain depth (SOP D8).
  if(domainKey==="wealth" && ENABLE_WEALTH_DEPTH){
    try{ flags.wealthDepth = buildWealthDepth(d1P, d1LagnaSign, hLord, d9Houses, d9LagnaSign, d1Degrees, ascLon, compound); }catch(_){ flags.wealthDepth=null; }
  }
  // Father, Fortune & Life Purpose domain depth (SOP D9). vargaChart is the D12 (cfg.varga).
  if(domainKey==="fortune" && ENABLE_FORTUNE_DEPTH){
    try{ flags.fortuneDepth = buildFortuneDepth(d1P, d1LagnaSign, hLord, d9Houses, d9LagnaSign, vargaChart, compound); }catch(_){ flags.fortuneDepth=null; }
  }
  // Foreign Settlement & Global Life domain depth (SOP D10). vargaChart is the D4 (cfg.varga); D10
  // and D12 are built inside the function from d1Degrees + ascLon.
  if(domainKey==="foreign" && ENABLE_FOREIGN_DEPTH){
    try{ flags.foreignDepth = buildForeignDepth(d1P, d1LagnaSign, d1Degrees, ascLon, d9Houses, d9LagnaSign, vargaChart, compound); }catch(_){ flags.foreignDepth=null; }
  }

  // ── Owner-only sensitive indications for the NON-marriage domains (marriage sets its own,
  //    above, and nulls it for minors). Graded risk signals for the confidential owner edition;
  //    stripped from the client packet by the report writer.
  if(domainKey!=="marriage" && flags.ownerSensitive===undefined){
    try{ flags.ownerSensitive = buildOwnerSensitive(domainKey, d1P, d1LagnaSign, d9Houses, hLord, karakaPlanet, occupants); }catch(_){ flags.ownerSensitive=null; }
  }

  // ── Future Compass (all domains): consolidated, weighted, dated forward view ──
  let futureCompass=null;
  try{ futureCompass = buildFutureCompass(dashaTiming, domainKey, cfg, karakaPlanet, hLord, d1P, occupants); }catch(_){ futureCompass=null; }

  // ── Health: pair each live/upcoming period's planet with the BODY AREAS it governs ──
  // (Kalapurusha body map). So the report can say "the 2027–2030 Saturn stretch asks extra
  // attention on bones, joints, teeth and chronic conditions" — the body-part × dasha link
  // the owner asked to double-check, made explicit per window rather than left general.
  if(domainKey==="health" && dashaTiming){
    try{
      const bodyOf=(p)=> (PLANET_REMEDIES[p] && PLANET_REMEDIES[p].bodyAreas) || null;
      const hw=[];
      const cad=dashaTiming.currentAD;
      if(cad && cad.ad){ const b=bodyOf(cad.ad); if(b) hw.push({ years:cad.years||(dashaTiming.current&&dashaTiming.current.years)||"", planet:cad.ad, bodyAreas:b, when:"now" }); }
      (futureCompass && futureCompass.bands || []).forEach(band=>{ (band.drivers||[]).forEach(p=>{ const b=bodyOf(p); if(b && !hw.some(w=>w.planet===p && w.years===band.years)) hw.push({ years:band.years, planet:p, bodyAreas:b, when:"ahead" }); }); });
      if(hw.length) flags.healthWindows = hw.slice(0,5);
    }catch(_){}
  }

  // ── Remedy facts — two layers of "alignment practices" ───────────────────────────
  // (1) ONGOING domain-weakness: the chronically weak domain significator / house-lord
  //     (debilitated or in 6/8/12). This is a permanent chart feature, so its practice is
  //     an ONGOING habit for the area — NOT tied to a past dasha window (the old bug
  //     prescribed the 7th-lord's long-gone 2004–2007 window as if it were current).
  // (2) ACTIVE-PHASE: the CURRENTLY running Mahadasha lord — the present planetary
  //     weather — gets its own alignment practice regardless of whether it is a domain
  //     karaka, so a long MD like Rahu 2024–2042 is actually addressed. Dignity-aware:
  //     the 'ease off' line leads when the planet is weak.
  let remedyFacts=null;
  try {
    const kw2 = (dashaTiming && dashaTiming.keyWindows) || [];
    const curLord = (dashaTiming && dashaTiming.current) ? dashaTiming.current.lord : null;
    const curAD = (dashaTiming && dashaTiming.currentAD) ? dashaTiming.currentAD : null;
    const curYears = (dashaTiming && dashaTiming.current) ? dashaTiming.current.years : "";
    const mkPick = (p, kind)=>{
      const pp=d1P[p]; if(!pp || !PLANET_REMEDIES[p]) return null;
      const kb=PLANET_REMEDIES[p];
      const inDusthana=[6,8,12].includes(pp.house);
      const deb = pp.dignity==="Debilitated";
      const weak = deb || inDusthana;
      // Use ONLY this domain's temple — never fall back to the marriage temple, which would
      // surface a marriage temple inside a children/siblings/mother report. Empty is fine
      // (the navagraha + general temples still carry the section).
      const domTemple = (kb.temples && kb.temples[domainKey]) || "";
      // upcoming window for this planet (never a past one)
      const upWin = kw2.find(w=>(w.ad===p||w.md===p) && w.upcoming);
      const adYears = (curAD && curAD.years) ? curAD.years : "";
      return {
        planet:p, kind,                                        // "active-phase"(MD) | "sub-phase"(AD) | "ongoing"
        activePhase: kind!=="ongoing",                         // MD and AD are both the CURRENT weather
        reason: deb ? (p+" is weak (debilitated) in your chart")
              : inDusthana ? (p+" sits in your "+ordinalD(pp.house)+" house, a house of testing")
              : kind==="sub-phase" ? (p+" is the planet running your current sub-phase")
              : (p+" is the planet currently running in your life"),
        role: p===karakaPlanet ? ("the "+karakaRole+", your "+cfg.focus+" significator")
              : p===hLord ? (p+", the ruler of your "+ordinalD(cfg.house)+" house of "+cfg.focus)
              : occupants.some(o=>o.planet===p) ? ("placed in your "+ordinalD(cfg.house)+" house of "+cfg.focus)
              : (kind==="active-phase" ? "the planet governing your current main period" : kind==="sub-phase" ? "the planet governing your current sub-period" : "active in this area"),
        // active-phase → the live MD window; sub-phase → the live AD window; ongoing weakness →
        // nearest upcoming window if any, else framed as an ongoing habit (no misleading past date).
        window: kind==="active-phase" ? curYears : kind==="sub-phase" ? adYears : (upWin ? upWin.years : ""),
        whenActive: kind==="active-phase"
          ? ("now — you are in the "+p+" main phase"+(curYears?(" ("+curYears+")"):""))
          : kind==="sub-phase"
          ? ("now — the "+p+" sub-phase within your "+(curLord||"")+" main period"+(adYears?(" ("+adYears+")"):""))
          : (upWin ? ("most concentrated around the "+upWin.years+" window") : "an ongoing habit for this area, worth holding steadily rather than tied to one date"),
        ongoing: kind==="ongoing",
        behavioral: kb.behavioral,
        avoid: weak ? (kb.whenWeak||"") : "",                   // dignity-aware: lead with 'ease off' only when weak
        daan: kb.daan, anchor: kb.anchor,
        mantra: kb.mantra || null,                             // geography-free chant/listen for THIS planet
        navagrahaTemple: kb.navagrahaTemple,
        secondTemple: domTemple,
        bodyAreas: kb.bodyAreas,
      };
    };
    // Remedy target selection = the CURRENT running MD lord + AD lord, read THROUGH the domain
    // (SOP + build fundamentals). Planet 1 is always the MD lord. Planet 2 is the AD lord — unless
    // the AD lord is both off-topic for this domain AND carries no friction while an actually
    // afflicted domain significator (Badhakesh / combust / debilitated / dusthana) exists, in which
    // case that structural anchor takes Planet 2 so the remedy stays domain-relevant.
    const focusSet = [...new Set([karakaPlanet, hLord, ...occupants.map(o=>o.planet)].filter(Boolean))];
    const _li2 = V_SIGNS.indexOf(d1LagnaSign);
    const _badhakaHouse = [0,3,6,9].includes(_li2) ? 11 : [1,4,7,10].includes(_li2) ? 9 : 7; // movable/fixed/dual
    const badhakeshLord = houseLord(d1LagnaSign, _badhakaHouse);
    const isCombust = (p)=> (compound && compound.combustion || []).some(c=>c.planet===p);
    const hasFriction = (p)=>{ const pp=d1P[p]; if(!pp) return false; return pp.dignity==="Debilitated" || [6,8,12].includes(pp.house) || isCombust(p) || p===badhakeshLord; };
    const frictionScore = (p)=>{ const pp=d1P[p]; if(!pp) return 0; let s=0; if(pp.dignity==="Debilitated")s+=3; if([6,8,12].includes(pp.house))s+=1; if(isCombust(p))s+=2; if(p===badhakeshLord)s+=2; return s; };
    const domainRelevant = (p)=> p===karakaPlanet || p===hLord || occupants.some(o=>o.planet===p) || (d1P[p] && aspectsHouse(p, d1P[p].house, cfg.house));
    // the worst-afflicted domain significator (not the MD lord) — the structural anchor fallback
    const anchorCand = focusSet.filter(p=>p!==curLord && PLANET_REMEDIES[p] && hasFriction(p))
      .sort((a,b)=> frictionScore(b)-frictionScore(a))[0] || null;
    const p1 = curLord ? mkPick(curLord, "active-phase") : null;
    const adLord = (dashaTiming && dashaTiming.currentAD) ? dashaTiming.currentAD.ad : null;
    let p2 = null;
    if(adLord && adLord!==curLord){
      const adOnTopicOrAfflicted = domainRelevant(adLord) || hasFriction(adLord);
      p2 = (adOnTopicOrAfflicted || !anchorCand) ? mkPick(adLord, "sub-phase") : mkPick(anchorCand, "ongoing");
    } else if(anchorCand){
      p2 = mkPick(anchorCand, "ongoing");   // MD==AD (dasha start) or no AD: fall to the domain anchor
    }
    const picks = [p1, p2].filter(Boolean);
    // Domain-level temple (e.g. the marriage temple) — surfaced whenever a remedy is raised.
    const domainTemple = (DOMAIN_TEMPLES && DOMAIN_TEMPLES[domainKey]) || null;
    if(picks.length) remedyFacts={ focus:picks.slice(0,2), general:GENERAL_TEMPLES, domainTemple };  // 1–2 remedies
  } catch(_){}

  // D9 placements WITH their signs, so the writer never infers a sign from the lagna
  // (root of V5 Error A: a D9 conjunction mislabelled with the lagna sign).
  const d9Placements={};
  // Each D9 placement carries its OWN navamsha dignity (vDig on the D9 sign) — so the comparison
  // table can show D9 strength from the D9 chart itself, never borrowing the D1 dignity label
  // (master shared fix #1: divisional-table dignity isolation).
  try{ const li=V_SIGNS.indexOf(d9LagnaSign); if(li>=0){ for(const[h,arr] of Object.entries(d9Houses||{})){ const hn=+h; if(!hn) continue; const sign=V_SIGNS[(li+hn-1)%12]; (arr||[]).forEach(p=>{ if(p) d9Placements[p]={house:hn, sign, dignity:vDig(p,sign)}; }); } } }catch(_){}
  return {
    domainKey, title:cfg.title, focus:cfg.focus, house:cfg.house, houseName:ordinalD(cfg.house),
    karaka:cfg.karaka, karakaPlanet, divisional:cfg.varga, vargaLabel:cfg.vargaLabel,
    d1:{ lagnaSign:d1LagnaSign, houseLord:hLord, lordPlacement, occupants, placements:d1P },
    d9:{ lagnaSign:d9LagnaSign, houses:d9Houses, placements:d9Placements },
    vargaChart, convergences, flags, neechaBhanga, dashaTiming, dusthanaReadings, careerCompass, domainCompass, futureCompass, remedyFacts,
    lifeStage: flags.lifeStage
  };
}

export async function onRequestPost(context) {
  try {
    const body = await context.request.json();

    // Accept either pre-computed houses (from chart.js) or raw house data
    const d1 = { lagnaSign: body?.d1?.lagnaSign, houses: normalizeHouses(body?.d1?.houses) };
    const d9 = { lagnaSign: body?.d9?.lagnaSign, houses: normalizeHouses(body?.d9?.houses) };

    if (!d1.lagnaSign || !d9.lagnaSign) {
      return Response.json({ error:"D1 and D9 lagna signs are required." }, { status:400 });
    }

    const d1Degrees   = body?.d1?.degrees   || null;
    const d1Latitudes = body?.d1?.latitudes || null;

    // FIX 3: D9 combustion/war uses D1 sidereal degrees.
    // Combustion is a physical sky phenomenon (angular distance from Sun).
    // A planet combust in D1 is equally combust when assessing its D9 house —
    // the navamsha chart does not change the planet's actual solar proximity.
    // Passing empty degrees here was producing artificially clean D9 scores.
    const combustD1 = buildCombustFlags(d1Degrees);
    const warD1     = buildWarLosers(d1Degrees, d1Latitudes);
    const combustD9 = buildCombustFlags(d1Degrees);   // same physical degrees
    const warD9     = buildWarLosers(d1Degrees, d1Latitudes); // same physical latitudes

    const yogasD1 = detectYogas(d1);
    const yogasD9 = detectYogas(d9);

    const domains = DOMAIN_CONFIG.map(config =>
      buildDomainResult(d1, d9, config, combustD1, warD1, combustD9, warD9, yogasD1, yogasD9)
    );

    const summary = buildSummary(domains);

    // Build ChartStatements if dasha timeline and birthDate are provided
    let statements = null;
    const dashas    = body?.dashas    || null;
    const birthDate = body?.birthDate || null;
    const gulika    = body?.gulika    || null;   // {longitude, sign} at Saturn's eighth (Gulika/Mandi)
    const gender    = String(body?.gender || "unspecified").toLowerCase();
    const maritalStatus = String(body?.maritalStatus || "").toLowerCase();
    if (dashas && birthDate) {
      statements = buildAllStatements(d1, d9, domains, dashas, birthDate, yogasD1, yogasD9);
    }

    // Strip internal evidence fields before sending to client
    const clientDomains = domains.map(d => {
      const { _d1Result, _d9Result, ...rest } = d;
      return rest;
    });

    // Chart pattern + opening frame (always computed — no dasha needed)
    const classification = classifyChartPattern(d1, d9, yogasD1, yogasD9);
    const chartOpening   = generateChartOpening(classification, d1, d9);

    // Event flags (always computed)
    const combustForFlags = buildCombustFlags(d1Degrees);
    const eventFlags       = detectEventFlags(d1, d9, combustForFlags, yogasD1, yogasD9, classification);
    const compoundPatterns = detectCompoundPatterns(d1, d9, combustForFlags, yogasD1, yogasD9, classification);

    // Chara Karakas (Atmakaraka … Darakaraka) — auto-derived from D1 degrees.
    const charaKarakas = computeCharaKarakas(d1Degrees);

    // Domain-report facts packets (7 domains) — grounded source for the API writer.
    const domainFacts = {};
    if (d1Degrees && d1.lagnaSign) {
      // Ascendant longitude for varga-lagna computation. The chart provides
      // lagnaSign + lagnaDegree (degree-in-sign); reconstruct the exact absolute
      // longitude so divisional lagnas are precise (no mid-sign approximation).
      let ascLon = null;
      const lagDeg = body?.d1?.lagnaDegree;
      if (lagDeg != null && d1.lagnaSign) {
        const li = V_SIGNS.indexOf(d1.lagnaSign);
        if (li >= 0) ascLon = li * 30 + lagDeg;
      }
      if (ascLon == null && d1Degrees && d1Degrees.Lagna != null) ascLon = d1Degrees.Lagna;
      if (ascLon == null) {
        const li = V_SIGNS.indexOf(d1.lagnaSign);
        if (li >= 0) ascLon = li * 30 + 15; // last-resort fallback
      }
      for (const key of Object.keys(DOMAIN_REPORT_CONFIG)) {
        if (DOMAIN_REPORT_CONFIG[key].ownerOnly) continue;   // never ship owner-only facts to a public browser
        domainFacts[key] = buildDomainFacts(key, d1Degrees, d1.lagnaSign, d9.houses, d9.lagnaSign, charaKarakas, dashas, birthDate, ascLon, (body?.d1?.retro||null), gender, maritalStatus, gulika);
      }
      // OWNER-ONLY domains (e.g. Exempted) are built ONLY when the request carries the dedicated owner
      // key — so their sensitive facts are never present in a public self-service payload.
      try {
        const ownerKey = context.env && context.env.OWNER_REPORT_KEY;
        const presented = context.request.headers.get("X-Owner-Key");
        const ownerOK = !!ownerKey && ownerKey.length >= 16 && _ctEqual(presented, ownerKey);
        if (ownerOK) {
          for (const key of Object.keys(DOMAIN_REPORT_CONFIG)) {
            if (!DOMAIN_REPORT_CONFIG[key].ownerOnly) continue;
            domainFacts[key] = buildDomainFacts(key, d1Degrees, d1.lagnaSign, d9.houses, d9.lagnaSign, charaKarakas, dashas, birthDate, ascLon, (body?.d1?.retro||null), gender, maritalStatus, gulika);
          }
        }
      } catch (_) {}
    }

    return Response.json({
      generatedAt: new Date().toISOString(),
      summary,
      domains: clientDomains,
      statements,
      classification,
      chartOpening,
      eventFlags,
      compoundPatterns,
      charaKarakas,
      domainFacts,
    });
  } catch (error) {
    return Response.json({ error: error.message || "Unexpected error." }, { status:500 });
  }
}
