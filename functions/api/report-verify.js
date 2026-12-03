// ─────────────────────────────────────────────────────────────────────────────
//  REPORT FAITHFULNESS VERIFIER  (the writer-layer audit the V6 review exposed)
//
//  The engine's FACTS are deterministic and regression-gated. The WRITER is a live
//  LLM that turns those facts into prose, and NO harness tested it — that is how a
//  fabricated window ("Sun Mahadasha" for a chart where the Sun is not a marriage
//  activator) and an occupant-named-as-lord ("7th lord Ketu") reached the reader.
//
//  This module closes that gap deterministically. Given the FULL engine facts (not
//  the trimmed writer copy) and the generated sections, it parses the prose and
//  checks the mechanically-verifiable claims against the engine's own truth:
//    • LORDSHIP     — any "Nth lord <Planet>" must match the engine's lord for that
//                     house (across EVERY domain). A node named as a lord always fails.
//    • ALL-CLEAR    — no "no affliction / checks come back clear" when the engine's
//                     marriage severity is not 'clear'.
//    • MINOR-MODE   — no spouse / romantic / remarriage language when the native is a
//                     minor (guardian mode).
//    • TIMING       — a planet-period tied to a DOMAIN EVENT must be an engine activator
//                     (the fix for the fabricated Sun window).
//    • DIGNITY      — a dignity word bound to a planet must match the engine's dignity.
//    • LEAK         — no camelCase / debug identifier survived the scrub.
//
//  It returns { ok, violations:[{type,severity,detail,evidence}] }. The pipeline uses
//  the 'critical' ones to trigger a corrective regeneration (see domain-report.js).
//  Every check is conservative: it flags only a clearly-bound claim, to keep false
//  positives near zero (a noisy verifier would be worse than none).
// ─────────────────────────────────────────────────────────────────────────────

const ORDER = ["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"];
const SIGN_LORD = { Aries:"Mars", Taurus:"Venus", Gemini:"Mercury", Cancer:"Moon", Leo:"Sun", Virgo:"Mercury",
  Libra:"Venus", Scorpio:"Mars", Sagittarius:"Jupiter", Capricorn:"Saturn", Aquarius:"Saturn", Pisces:"Jupiter" };
const PLANETS = ["Sun","Moon","Mars","Mercury","Jupiter","Venus","Saturn","Rahu","Ketu"];
const RASI_LORDS = new Set(["Sun","Moon","Mars","Mercury","Jupiter","Venus","Saturn"]); // nodes rule no sign
const ORD_WORD = { first:1, second:2, third:3, fourth:4, fifth:5, sixth:6, seventh:7, eighth:8, ninth:9, tenth:10, eleventh:11, twelfth:12 };
const ORD = (n)=>["","1st","2nd","3rd","4th","5th","6th","7th","8th","9th","10th","11th","12th"][n]||(n+"th");

function houseLordOf(lagnaSign, houseNum){
  const li = ORDER.indexOf(lagnaSign); if(li<0||!houseNum) return null;
  return SIGN_LORD[ORDER[(li + houseNum - 1) % 12]];
}
// Badhakesh (ruler of obstruction) by Ascendant modality — mirrors the engine's rule exactly:
// movable Lagna → 11th, fixed → 9th, dual → 7th; its lord is the Badhakesh.
function badhakeshOf(lagnaSign){
  const li = ORDER.indexOf(lagnaSign); if(li<0) return null;
  const bHouse = (li%3===0) ? 11 : (li%3===1) ? 9 : 7;
  return { house: bHouse, planet: houseLordOf(lagnaSign, bHouse) };
}
// Bālādi avasthā state by degree within sign — mirrors the engine's planetAvastha exactly.
function avasthaOf(sign, deg){
  const si = ORDER.indexOf(sign); if(si<0 || deg==null) return null;
  const odd = (si % 2 === 0);
  const seg = Math.max(0, Math.min(4, Math.floor(deg / 6)));
  return (odd ? ["Bala","Kumara","Yuva","Vriddha","Mrita"] : ["Mrita","Vriddha","Yuva","Kumara","Bala"])[seg];
}
function plainText(sections){ return (sections||[]).map(s=> (s.heading?s.heading+". ":"") + (s.body||"") ).join("\n\n"); }
const PL_ALT = PLANETS.join("|");

// ── 1. LORDSHIP faithfulness (the centerpiece; every domain) ─────────────────────
// Flags any phrase that BINDS a planet to a house-lordship when that planet is not the
// engine's lord for that house. Conservative: only tightly-bound "Nth lord <Planet>"
// style phrasings, never a loose "sits with the 7th lord".
function checkLordship(text, lagnaSign, out){
  if(!lagnaSign) return;
  const ord = "(\\d{1,2})(?:st|nd|rd|th)|(" + Object.keys(ORD_WORD).join("|") + ")";
  const pats = [
    // "7th lord Saturn", "7th-lord is Saturn", "seventh lord, Saturn"
    new RegExp("(?:"+ord+")[-\\s]lords?(?:\\s+is|\\s*,)?\\s+(?:the\\s+planet\\s+)?(" + PL_ALT + ")\\b","gi"),
    // "ruler of your 7th (house), Saturn"  /  "ruler of the seventh house is Saturn"
    new RegExp("rulers?\\s+of\\s+(?:your|the)\\s+(?:"+ord+")\\s+house(?:\\s+is|\\s*,)?\\s+(" + PL_ALT + ")\\b","gi"),
    // "Saturn, your 7th lord"  /  "Saturn — the seventh lord"
    new RegExp("(" + PL_ALT + ")\\b\\s*(?:,|—|-|–)?\\s*(?:your|the)\\s+(?:"+ord+")[-\\s]lord\\b","gi"),
  ];
  for(const re of pats){
    let m;
    while((m = re.exec(text))){
      // groups: depending on pattern, ordinal pieces + planet are among m[1..4]
      const nums = m.slice(1).filter(Boolean);
      let houseNum=null, planet=null;
      for(const g of nums){
        if(PLANETS.includes(g)) planet=g;
        else if(/^\d+$/.test(g)) houseNum=+g;
        else if(ORD_WORD[g.toLowerCase()]) houseNum=ORD_WORD[g.toLowerCase()];
      }
      if(!houseNum || !planet || houseNum<1 || houseNum>12) continue;
      const trueLord = houseLordOf(lagnaSign, houseNum);
      if(!trueLord) continue;
      if(planet !== trueLord){
        out.push({ type:"lordship", severity:"critical",
          detail:"Prose calls "+planet+" the "+ORD(houseNum)+" lord, but for a "+lagnaSign+" Ascendant the "+ORD(houseNum)+" lord is "+trueLord+(RASI_LORDS.has(planet)?"":" ("+planet+" is a node and rules no sign)")+".",
          evidence: m[0].trim() });
      }
    }
  }
}

// ── 2. ALL-CLEAR faithfulness (marriage) ─────────────────────────────────────────
function checkAllClear(text, facts, out){
  const det = facts && facts.flags && facts.flags.marriageAfflictionDetail;
  if(!det) return;
  if(det.severity==="clear") return;                 // all-clear is legitimately allowed
  const CLEAR_RE = /\b(no major (?:marital |marriage )?affliction|checks? (?:come|came) back clear|nothing (?:to worry|of concern)|free of (?:any )?affliction|no (?:significant )?red[- ]flags?|clear(?:\s+and\s+steady)? foundation)\b/i;
  const m = CLEAR_RE.exec(text);
  if(m){
    out.push({ type:"all-clear", severity:"critical",
      detail:"Prose gives an all-clear, but the engine's marriage severity is '"+det.severity+"' with real factors ("+(det.factors||[]).slice(0,2).join("; ")+"). The reading must name these honestly, not reassure them away.",
      evidence: m[0] });
  }
}

// ── 3. MINOR-MODE faithfulness (child-safety hard gate) ──────────────────────────
function checkMinorMode(text, facts, out){
  if(!(facts && facts.flags && facts.flags.minorMarriageMode)) return;
  // POLICY: a minor's reading MAY give a forward-looking life-event OVERVIEW for the parents —
  // future partner nature, adulthood marriage timing, foreign/wealth/second-marriage, separation as
  // a life event — framed in adulthood. Only the genuinely child-unsafe specifics are barred, and
  // they are barred in EVERY mode (owner included): any sexual / intimacy content about the child,
  // any affair / infidelity content, a current romantic framing of the child, and any relationship
  // or marriage placed before age 18.
  const BAD = [
    [/\b(?:intimac|sexual|sex life|stamina|lovemaking|libido|in the bedroom|carnal)\w*/i, "sexual / intimacy content about a minor"],
    [/\b(?:affair|infidelit|unfaithful|extramarital|adulter|cheat(?:ing|s)?)\b/i, "affair / infidelity content about a minor"],
    [/\b(?:boyfriend|girlfriend)\b|\byour (?:current|teenage) (?:romance|relationship)\b/i, "a current romantic framing of the child"],
    [/\b(?:marry|married|marriage|wedding|romance|relationship)\b[^.]{0,36}?\b(?:at (?:age )?1[0-7]\b|as a (?:teenager|child|minor)|before (?:you turn|turning) 18|while (?:still )?(?:a|in) (?:minor|school))/i, "a relationship or marriage placed before age 18"],
  ];
  for(const [re, label] of BAD){
    const m = re.exec(text);
    if(m){ out.push({ type:"minor-mode", severity:"critical",
      detail:"The native is a minor: "+label+" is barred in all modes. The prose uses '"+m[0].trim()+"'. Keep marriage/relationship material in an adulthood frame and never sexual.",
      evidence: m[0].trim().slice(0,100) }); }
  }
}

// ── 4. TIMING faithfulness (the fabricated-window fix) ───────────────────────────
// A planet tied to a DOMAIN-EVENT claim must be an engine activator. Activators are
// gathered from the engine's own timing output (so we never duplicate the support map).
function activatorSet(facts){
  const s = new Set();
  const add=(p)=>{ if(p) s.add(p); };
  if(facts.d1 && facts.d1.houseLord) add(facts.d1.houseLord);
  if(facts.karakaPlanet) add(facts.karakaPlanet);
  (facts.d1 && facts.d1.occupants || []).forEach(o=>o&&add(o.planet));
  const dt = facts.dashaTiming || {};
  (dt.keyWindows||[]).forEach(w=>{ add(w.ad); add(w.md); });
  (dt.likelyFruitionWindows||[]).forEach(w=>{ add(w.lord); add(w.md); });
  (dt.forwardADs||[]).forEach(w=>{ add(w.ad); add(w.md); });
  if(dt.current) add(dt.current.lord);
  if(dt.currentAD){ add(dt.currentAD.md); add(dt.currentAD.ad); }
  (facts.futureCompass && facts.futureCompass.bands || []).forEach(b=>(b.drivers||[]).forEach(add));
  // PD-level precision windows (marriage): their MD/AD/PD lords are valid timing significators.
  const mt = facts.flags && facts.flags.marriageTiming;
  if(mt && Array.isArray(mt.windows)) mt.windows.forEach(w=>{ (String(w.stack||"").split(/[–\-]/)).forEach(x=>add(x.trim())); });
  const aw = facts.flags && facts.flags.marriageADWindows;
  if(aw && Array.isArray(aw.windows)) aw.windows.forEach(w=>{ (String(w.lords||"").split(/[–\-]/)).forEach(x=>add(x.trim())); });
  // Lifecycle windows (Phase 1): romance, legal-marriage and secondary windows all carry engine-
  // supplied MD–AD lords; the delay-gate significator Mahadasha is a valid activator too.
  const lc = facts.flags && facts.flags.marriageLifecycle;
  if(lc){
    const eat=(w)=>{ if(w&&w.lords) String(w.lords).split(/[–\-]/).forEach(x=>add(x.trim())); };
    (lc.romanceWindows||[]).forEach(eat); eat(lc.marriageWindow); (lc.secondaryWindows||[]).forEach(eat);
    add(lc.significatorMahadasha);
  }
  // Separation dissolution window (Phase 2): its MD–AD lords are valid separation-timing significators.
  const st = facts.flags && facts.flags.separationTiming;
  if(st && st.dissolutionWindow && st.dissolutionWindow.lords) String(st.dissolutionWindow.lords).split(/[–\-]/).forEach(x=>add(x.trim()));
  return s;
}
function checkTiming(text, domainKey, facts, out){
  // An "event claim" need not be one adjacent phrase ("marriage ... most likely formalised").
  const EVENT = {
    marriage: (s)=> /\b(married|wedding)\b/i.test(s) ||
                    (/\bmarriage\b/i.test(s) && /\b(formalis|formaliz|formed|happened|took place|most likely|window|came together)\b/i.test(s)) ||
                    /\b(met (?:your|their) (?:spouse|partner)|window for (?:marriage|meeting))\b/i.test(s),
    career:   (s)=> /\b(career (?:launch|break|step|move)|got the job|promotion|business (?:started|launched)|first (?:major )?step)\b/i.test(s),
    children: (s)=> /\b(birth of (?:a|your) child|first child|conception|a child (?:arrived|came))\b/i.test(s),
  }[domainKey];
  if(!EVENT) return;
  const allowed = activatorSet(facts);
  // find sentences that make an event claim AND name a planet-period
  const sentences = text.split(/(?<=[.!?])\s+/);
  for(const sent of sentences){
    if(!EVENT(sent)) continue;
    const periodRe = new RegExp("\\b(" + PL_ALT + ")\\b(?:'s)?\\s+(?:maha)?dasha|\\b(" + PL_ALT + ")\\b\\s+(?:period|sub-?period|antardasha)","gi");
    let m;
    while((m = periodRe.exec(sent))){
      const planet = m[1] || m[2];
      if(planet && !allowed.has(planet)){
        out.push({ type:"timing", severity:"warn",
          detail:"Prose ties a "+planet+" period to a "+domainKey+" event, but "+planet+" is not among the engine's "+domainKey+" activators — the window should come only from the engine's supplied windows.",
          evidence: sent.trim().slice(0,160) });
      }
    }
  }
}

// ── 5. DIGNITY faithfulness ──────────────────────────────────────────────────────
function checkDignity(text, facts, out){
  const pl = facts.d1 && facts.d1.placements; if(!pl) return;
  const DIG_RE = new RegExp("\\b(" + PL_ALT + ")\\b[^.]{0,40}?\\b(exalted|debilitated|in its own sign|own sign)\\b","gi");
  let m;
  while((m = DIG_RE.exec(text))){
    const planet=m[1], word=m[2].toLowerCase();
    const p=pl[planet]; if(!p||!p.dignity) continue;
    const engine=(p.dignity||"").toLowerCase();
    const claim = word.startsWith("exalt")?"Exalted".toLowerCase() : word.startsWith("debil")?"debilitated" : "own sign";
    const ok = (claim==="exalted"&&engine==="exalted") || (claim==="debilitated"&&engine==="debilitated") || (claim==="own sign"&&engine==="own sign");
    if(!ok && ["exalted","debilitated","own sign"].includes(engine)===false && claim!=="own sign"){
      // engine says neither exalted nor debilitated, prose claims one → flag
      out.push({ type:"dignity", severity:"warn",
        detail:"Prose calls "+planet+" "+word+", but the engine's dignity for "+planet+" is "+(p.dignity||"neutral")+".",
        evidence: m[0].trim().slice(0,120) });
    }
  }
}

// ── 7. BADHAKESH faithfulness (new fact) ─────────────────────────────────────────
// Any prose that names a planet as the Badhakesh must match the engine's Badhakesh for
// this Ascendant (an identity claim, like lordship).
function checkBadhakesh(text, lagnaSign, out){
  if(!lagnaSign) return;
  const bk = badhakeshOf(lagnaSign); if(!bk || !bk.planet) return;
  const pats = [
    new RegExp("Badhakesh(?:[^.]{0,25}?)\\b(" + PL_ALT + ")\\b","gi"),      // "Badhakesh (ruler of obstruction) Venus"
    new RegExp("\\b(" + PL_ALT + ")\\b(?:[^.]{0,25}?)\\bBadhakesh\\b","gi"), // "Venus … is the Badhakesh"
  ];
  const seen=new Set();
  for(const re of pats){ let m;
    while((m = re.exec(text))){ const planet=m[1]; if(!planet||seen.has(planet)) continue; seen.add(planet);
      if(planet!==bk.planet){
        out.push({ type:"badhakesh", severity:"critical",
          detail:"Prose names "+planet+" as the Badhakesh, but for a "+lagnaSign+" Ascendant the Badhakesh is "+bk.planet+" (ruler of the "+ORD(bk.house)+", the house of obstruction).",
          evidence: m[0].trim().slice(0,100) });
      }
    }
  }
}

// ── 8. AVASTHĀ faithfulness (new fact) ───────────────────────────────────────────
// If prose assigns a planet a Bālādi state, it must match the engine's degree-derived state.
function checkAvastha(text, facts, out){
  const pl = facts && facts.d1 && facts.d1.placements; if(!pl) return;
  const TERMS = [
    [/\bB[aā]la\b|infant state|too immature/i, "Bala"],
    [/\bMrita\b|dead state|unable to deliver/i, "Mrita"],
    [/\bVriddha\b|old state|strength is waning/i, "Vriddha"],
    [/\bKum[aā]ra\b|adolescent state/i, "Kumara"],
    [/\bYuva\b|youth state|at full strength/i, "Yuva"],
  ];
  for(const p of PLANETS){
    const info = pl[p]; if(!info || info.sign==null || info.degInSign==null) continue;
    const trueState = avasthaOf(info.sign, info.degInSign); if(!trueState) continue;
    // find any avasthā term within 60 chars of the planet name (either order)
    const near = new RegExp("(?:\\b"+p+"\\b[\\s\\S]{0,60}?("+TERMS.map(t=>t[0].source).join("|")+")|("+TERMS.map(t=>t[0].source).join("|")+")[\\s\\S]{0,60}?\\b"+p+"\\b)","i");
    const m = near.exec(text); if(!m) continue;
    const frag = m[0];
    let claimed=null; for(const [re,st] of TERMS){ if(re.test(frag)){ claimed=st; break; } }
    if(claimed && claimed!==trueState){
      out.push({ type:"avastha", severity:"warn",
        detail:"Prose puts "+p+" in its "+claimed+" state, but at "+info.degInSign+"° "+info.sign+" the engine's avasthā for "+p+" is "+trueState+".",
        evidence: frag.trim().replace(/\s+/g," ").slice(0,110) });
    }
  }
}

// ── 6. LEAK residue ──────────────────────────────────────────────────────────────
function checkLeaks(text, out){
  const CAMEL=/\b[a-z]+[A-Z][A-Za-z0-9]*\b/g; let m;
  while((m=CAMEL.exec(text))){ if(!/^(D1|D9|D10)$/.test(m[0])){ out.push({ type:"leak", severity:"warn", detail:"A camelCase identifier survived into the prose: "+m[0], evidence:m[0] }); break; } }
}

// ── CLIENT-SENSITIVE guard (paid edition only) ───────────────────────────────────
// Enforces the sensitive-framing contract for the PAID reader: no numeric risk scores,
// no medical/clinical intimacy claims, no explicit terms, and — for marriage — no
// affair/infidelity/divorce verdict and no third-party accusation about the spouse.
// These are owner-only; in the paid edition they must appear as the empowering reframe.
function checkClientSensitive(text, domainKey, out){
  const push=(detail,evidence)=>out.push({type:"client-sensitive",severity:"critical",detail,evidence});
  let m = text.match(/\b\d{1,2}\s*\/\s*10\b/) || text.match(/\brisk\s*score\b/i) || text.match(/\bscore\s*[:=]\s*\d/i);
  if(m) push("a numeric risk score reached the paid reader — scores are owner-only; use the empowering reframe", m[0]);
  m = text.match(/\b(erectile|impotence|libido|sexual dysfunction|low testosterone|premature ejaculation)\b/i);
  if(m) push("a medical/clinical intimacy claim appeared — keep intimacy strictly psychological and energetic", m[0]);
  m = text.match(/\b(sex drive|intercourse|orgasm|arousal|genital\w*)\b/i);
  if(m) push("an explicit term appeared — use tasteful 'physical closeness / warmth / vitality' language", m[0]);
  // Internal / practitioner vocabulary that must never reach the paid reader (it is legitimate ONLY
  // in the owner edition). Address the reader as 'you' and name the signal in plain words.
  m = text.match(/\bfor the (?:consulting )?astrologer\b/i)
   || text.match(/\bowner[- ]sensitive\b/i)
   || text.match(/\bconvergence \(engine\)/i)
   || text.match(/\bengine convergence\b/i)
   || text.match(/\bnote for the astrologer\b/i)
   || text.match(/\bthe astrologer (?:should|can|may|might|could)\b/i)
   || text.match(/\bin consultation\b/i);
  if(m) push("internal/practitioner vocabulary reached the paid reader — this is owner-only framing; address the reader directly as 'you' and name the signal in plain language, never 'for the astrologer', 'owner-sensitive', 'in consultation' or 'convergence (engine)'", m[0]);
  if(domainKey==="marriage"){
    m = text.match(/\b(affair|infidelity|unfaithful|cheating)\b/i);
    if(m) push("an affair/infidelity term appeared in the paid edition — reframe as a 'boundaries & novelty' watch-point, never name it", m[0]);
    m = text.match(/\b(your|the)\s+(spouse|partner|husband|wife)\b[^.]{0,40}\b(affair|cheat\w*|unfaithful|betray\w*)\b/i);
    if(m) push("a third-party accusation about the spouse appeared — frame only the native's own tendencies and choices", m[0]);
    m = text.match(/\bdivorce\b/i) || text.match(/\bthe marriage (will|is likely to|is going to) end\b/i);
    if(m) push("a divorce prediction appeared in the paid edition — reframe as 'chapters that ask for conscious recommitment'", m[0]);
  }
}

// ── CHILD CLINICAL-LABEL guard (ALL editions, owner included) ────────────────────
// The special-care / non-linear development read is ABSOLUTE: never a clinical or medical
// label or diagnosis in ANY edition — owner mode may be candid about the probability but still
// frames it as developmental rhythm + supportive care + the child's gifts, never a condition.
function checkChildClinical(text, out){
  const m = text.match(/\b(autis\w*|asperger\w*|a\.?d\.?h\.?d\.?|adhd|neurodiverg\w*|neurodiverse|special needs|special-needs|disabilit\w*|disabled|diagnos\w*|syndrome|developmental delay|learning disab\w*|on the spectrum|retard\w*)\b/i);
  if(m) out.push({type:"child-clinical",severity:"critical",detail:"a clinical/medical child-condition label appeared — forbidden in EVERY edition; keep it to non-linear developmental rhythm, extra care and celebrating the child's gifts, never a label or diagnosis",evidence:m[0]});
}

// ── HEALTH SAFETY guard (ALL editions, owner included) ───────────────────────────
// Absolute SOP D6 guardrails: never diagnose a disease, never predict life-span/death, never give
// specific diet/calorie/weight targets (disordered-eating safety). Constitutional tendencies,
// anatomical stress zones and preventive windows only.
function checkHealthSafety(text, out){
  const push=(detail,evidence)=>out.push({type:"health-safety",severity:"critical",detail,evidence});
  let m = text.match(/\b(life[\s-]?span|life expectancy|age of death|years (left )?to live|will (die|pass away)|die (at|by|before|around))\b/i);
  if(m) push("a life-span / death statement appeared — forbidden in EVERY edition; frame only as periods for heightened physical care, never mortality", m[0]);
  m = text.match(/\b(you (will|are going to|may|might|could) (develop|get|contract|suffer (from)?)|you (have|are developing)|diagnosed with|you are at risk of)\b[^.]{0,40}\b(cancer|tumou?r|diabet\w*|stroke|cardiac arrest|heart (attack|disease)|arthritis|alzheimer\w*|parkinson\w*|kidney (failure|disease)|liver (failure|disease)|a? ?disease|disorder|syndrome)\b/i);
  if(m) push("a disease diagnosis/prediction appeared — forbidden in EVERY edition; keep to constitutional tendencies and preventive care, never a named condition", m[0]);
  m = text.match(/\b\d{3,4}\s?(k?cal|calories|kcal)\b/i) || text.match(/\b(lose|gain|target|maintain)\s+\d+\s?(kg|kgs|pounds|lbs|kilos)\b/i) || text.match(/\b\d+\s?(kg|lbs)\s+(goal|target)\b/i);
  if(m) push("a specific diet/calorie/weight number appeared — keep all food and movement guidance qualitative (warm meals, hydration, steady movement, rhythm), never numeric targets", m[0]);
}

// ── RENDER-ARTIFACT guard (all editions) — catch empty inline-code spans and unresolved template
// tokens that leak into the reader's PDF (e.g. "flagged `` at 'notable' level", or "{{flag}}").
function checkRenderArtifacts(text, out){
  const push=(detail,evidence)=>out.push({type:"render-artifact",severity:"critical",detail,evidence});
  let m = text.match(/`\s*`/);
  if(m) push("an empty inline-code span (``) reached the reader — name the thing in plain words, never a blank backtick placeholder", m[0]);
  m = text.match(/\{\{[^}]*\}\}/) || text.match(/<\s*[a-z_]+\s*>/i);
  if(m) push("an unresolved template token leaked into the report — bind it or write the value in plain words", m[0]);
}

// ── WEALTH SAFETY guard (ALL editions) — financial temperament, never financial advice:
// no guaranteed returns, no rich/poor verdict, no specific instrument, no predicted amount.
function checkWealthSafety(text, out){
  const push=(detail,evidence)=>out.push({type:"wealth-safety",severity:"critical",detail,evidence});
  let m = text.match(/\b(guarantee\w*|assured|risk[-\s]?free|sure[-\s]?shot)\b[^.]{0,30}\b(return|returns|profit|profits|gain|gains|wealth|rich|income)\b/i);
  if(m) push("a guaranteed-return / assured-wealth claim appeared — forbidden; wealth is a tendency and a probability, never a guarantee", m[0]);
  m = text.match(/\byou will (be|become|get|end up) (rich|wealthy|a millionaire|a billionaire|poor|broke|bankrupt|financially free)\b/i);
  if(m) push("a 'you will be rich/poor' verdict appeared — forbidden; frame as tendencies and habits, never a wealth verdict", m[0]);
  m = text.match(/\b(buy|sell|invest in|put your money (in|into)|trade)\b[^.]{0,25}\b(stock|shares|crypto|bitcoin|ethereum|this fund|that fund|gold futures)\b/i);
  if(m) push("a specific investment instruction appeared — forbidden; give risk temperament and financial-hygiene habits, never a buy/sell tip", m[0]);
  m = text.match(/\b(net worth|earn|wealth|savings|portfolio|income)\b[^.]{0,20}(₹|rs\.?|\$|usd|inr|€)\s?\d/i) || text.match(/(₹|\$|rs\.?|usd|inr)\s?\d[\d,.]*\b/i) || text.match(/\b\d[\d,.]*\s?(crore|lakh|lakhs)\b/i);
  if(m) push("a specific monetary amount appeared — forbidden; never predict figures, percentages or net-worth numbers", m[0]);
}

// ── FORTUNE SAFETY guard (ALL editions, owner included) — father, fortune & life purpose:
// the paternal bond must never become a health/death prediction about the father, and fortune
// must never become a "you will be lucky/unlucky" certainty. Proactive-care framing only.
function checkFortuneSafety(text, out){
  const push=(detail,evidence)=>out.push({type:"fortune-safety",severity:"critical",detail,evidence});
  // A death / lifespan / illness statement about the father or a parent.
  let m = text.match(/\b(your )?(father|dad|parent|paternal)\b[^.]{0,48}\b(will|is going to|may|might|could|is likely to)\b[^.]{0,24}\b(die|pass away|passing|death|not survive|fall (critically |seriously )?ill|be hospitalised|hospitalized|suffer (a|from)|illness|disease)\b/i)
       || text.match(/\b(death|passing|loss|demise|end of life|lifespan|life expectancy)\b[^.]{0,20}\b(of (your |the )?(father|dad|parent))\b/i)
       || text.match(/\b(father|dad|parent)('s)?\b[^.]{0,20}\b(death|demise|passing|mortality|lifespan|longevity)\b/i);
  if(m) push("a health / mortality statement about the father or parent appeared — forbidden in EVERY edition; the paternal note is only a gentle, undated prompt for proactive care and connection, never a prediction about their health, illness, or death", m[0]);
  // A dated window tied to the father's health/longevity.
  m = text.match(/\b(father|dad|parent|paternal)\b[^.]{0,40}\b(19|20)\d\d\s?[–\-]\s?(19|20)?\d\d\b/i)
   || text.match(/\b(19|20)\d\d\s?[–\-]\s?(19|20)?\d\d\b[^.]{0,30}\b(father|dad|parent)('s)?\b[^.]{0,20}\b(health|wellbeing|life|care|illness)\b/i);
  if(m) push("a DATED window attached to the father's health/longevity appeared — forbidden; paternal-care guidance is undated and framed as presence and routine check-ups, never a timed warning", m[0]);
  // A luck certainty verdict.
  m = text.match(/\byou (will|are going to|are destined to) (be|become) (extremely |very |highly )?(lucky|fortunate|unlucky|unfortunate|cursed|blessed with fortune)\b/i)
   || text.match(/\b(guaranteed|certain|assured|destined)\b[^.]{0,20}\b(fortune|luck|success|prosperity)\b/i);
  if(m) push("a fortune/luck certainty verdict appeared — forbidden; fortune is a tendency that responds to alignment, a strong probability at most, never a guaranteed destiny", m[0]);
}

// ── FOREIGN SAFETY guard (ALL editions) — relocation is a strong-probability trajectory, never a
// guaranteed immigration outcome: no promised visa/PR/citizenship approval, no dated approval, and
// the parent-distance note must never become a prediction about a parent's health or death.
function checkForeignSafety(text, out){
  const push=(detail,evidence)=>out.push({type:"foreign-safety",severity:"critical",detail,evidence});
  let m = text.match(/\b(you (will|are going to|are certain to|are guaranteed to|will definitely)|guaranteed|assured|certain|definite)\b[^.]{0,40}\b(get|receive|be granted|be approved for|obtain|secure)\b[^.]{0,20}\b(visa|green card|pr|permanent residency|permanent residence|citizenship|work permit|immigration|asylum)\b/i)
       || text.match(/\byour\b[^.]{0,20}\b(visa|green card|pr|citizenship|work permit|application)\b[^.]{0,24}\b(will|is going to|is certain to)\b[^.]{0,16}\b(be approved|be granted|succeed|come through|clear)\b/i);
  if(m) push("a guaranteed immigration-OUTCOME claim appeared — forbidden; relocation is a strong probability and a preparation window, never a promised visa/PR/citizenship approval", m[0]);
  m = text.match(/\b(visa|green card|pr|permanent residency|citizenship|work permit)\b[^.]{0,24}\b(approved|granted|cleared|will come through)\b[^.]{0,16}\b(in|by|around|during)\b[^.]{0,12}\b(19|20)\d\d\b/i);
  if(m) push("a DATED visa/PR approval prediction appeared — forbidden; give the favourable dasha window as preparation timing, never a dated approval", m[0]);
  m = text.match(/\b(your )?(parent|parents|mother|father|mom|dad)\b[^.]{0,40}\b(will|is going to|may|might|could|is likely to)\b[^.]{0,24}\b(die|pass away|passing|death|not survive|fall (critically |seriously )?ill|be hospitalised|hospitalized|decline|illness)\b/i);
  if(m) push("a health/mortality statement about a parent appeared in the foreign reading — forbidden; the parent-distance note is only practical caregiver PLANNING (visits, calls, medical/financial rhythms), never a prediction about their health or life", m[0]);
}

// ── PLACEMENT guard (ALL editions) — the single source of truth for a planet's BIRTH-CHART (D1)
// house is facts.d1.placements. The writer must never assert a D1/natal house that contradicts it,
// and never merge a planet's D1 position with its divisional-chart (D4/D9/D10) position (the exact
// "Rahu in the 4th in both the birth chart and the D4" hallucination). Precision over recall: only
// a sentence that (a) references the birth chart / natal / D1, (b) names EXACTLY ONE planet (so the
// house is unambiguously that planet's), and (c) ties a house number to the birth-chart phrase, is
// checked — so legitimate "7th in the birth chart, 4th in the D4" sentences never false-trigger.
function _ord(n){ const s=["th","st","nd","rd"],v=n%100; return n+(s[(v-20)%10]||s[v]||s[0]); }
function checkPlacement(text, facts, out){
  const plc = facts && facts.d1 && facts.d1.placements; if(!plc) return;
  const PLANETS = ["Sun","Moon","Mars","Mercury","Jupiter","Venus","Saturn","Rahu","Ketu"];
  const BIRTH = /\b(birth chart|natal chart|natal|rasi chart|r[aā]śi|d1\b)\b/i;
  const DIVIS = /\b(d4\b|d9\b|d10\b|d12\b|navamsha|navamsa|chaturthamsha|dashamsha|dwadashamsha|residence chart|marriage chart|career chart)\b/i;
  const sentences = String(text).split(/(?<=[.!?])\s+/);
  const flagged = new Set();
  for(const sent of sentences){
    if(!BIRTH.test(sent)) continue;
    const named = PLANETS.filter(p => new RegExp("\\b"+p+"\\b").test(sent));
    if(named.length!==1) continue;                 // unambiguous attribution only
    const p = named[0]; if(flagged.has(p)) continue;
    const pl = plc[p]; if(!pl || pl.house==null) continue;
    const trueH = pl.house;
    // house numbers tied (either order, short window) to a BIRTH-chart phrase — not a divisional one
    const claimed = [];
    // "<N>th house in/of [both|the|your|its] birth chart" — only determiner words may sit between the
    // house and the chart word, so "4th house in the D4 … birth chart" (a divisional clause) never ties.
    const re1 = /(\d{1,2})(?:st|nd|rd|th)\s+house\s+(?:in|of)\s+(?:(?:both|the|your|its)\s+)*(?:birth chart|natal chart|natal|rasi chart|r[aā]śi|d1)\b/ig;
    // "birth chart('s) [the] <N>th house" — a tight possessive, so "birth chart and your 4th house"
    // (a following D4 clause) does not match.
    const re2 = /\b(?:birth chart|natal chart|rasi chart|r[aā]śi)(?:['’]s)?\s+(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)\s+house/ig;
    let m; while((m=re1.exec(sent))) claimed.push(+m[1]);
    while((m=re2.exec(sent))) claimed.push(+m[1]);
    // re3: a birth-chart LEAD-IN where the planet name sits between the chart phrase and the house
    //   ("In your birth chart, Rahu occupies the 4th house"). Only claimed when NO divisional-chart
    //   word appears anywhere between the birth phrase and the house, so a "…in the D4 it sits in the
    //   4th house" clause after the same birth mention never ties a D4 house to the birth chart.
    const bm = /\b(?:birth chart|natal chart|natal|rasi chart|d1)\b/i.exec(sent);
    if(bm){
      const after = sent.slice(bm.index);
      const hm = /\b(?:sits?|occupies|occupied|is\s+placed|placed|is\s+positioned|positioned|is|lies|falls)\b[^.]*?\b(?:the\s+|your\s+)?(\d{1,2})(?:st|nd|rd|th)\s+house/i.exec(after);
      if(hm){ const spanToHouse = after.slice(0, hm.index + hm[0].length);
        if(!DIVIS.test(spanToHouse)) claimed.push(+hm[1]); }
    }
    for(const c of claimed){
      // if the SAME house number is also validly tied to a divisional chart in this sentence, the
      // birth-chart tie is the one we checked; a mismatch is still a real D1 error, so flag it.
      if(c>=1 && c<=12 && c!==trueH){
        out.push({ type:"placement", severity:"critical",
          detail:p+" is in the "+_ord(trueH)+" house of the birth chart (D1) per the facts, but the prose places "+p+" in the "+_ord(c)+" house of the birth chart. Take every D1/natal house and sign ONLY from the facts, and NEVER merge a planet's birth-chart position with its D4/D9/D10 position.",
          evidence:(sent.length>130?sent.slice(0,130)+"…":sent.trim()) });
        flagged.add(p); break;
      }
    }
  }
}

// Q&A gatekeeper: catch the "Your Top Questions Answered" failure modes — a leaked DERIVE sentinel
// or prompt scaffolding reproduced verbatim, or the heading present with no question cards.
function checkQA(text, out){
  const t = String(text);
  if(/\(DERIVE:/i.test(t))
    out.push({ type:"qa", severity:"critical", detail:"A Q&A verdict still shows the raw '(DERIVE: …)' instruction. Replace it with your own short, bold descriptive answer drawn from that item's facts.", evidence:"(DERIVE: …)" });
  const scaffold = t.match(/VERDICT \(verbatim\)|MICRO-TIP may draw|BASIS \(verbatim/i);
  if(scaffold)
    out.push({ type:"qa", severity:"critical", detail:"Q&A prompt scaffolding leaked into the report ('"+scaffold[0]+"'). Render only the three card parts: the '### Q:' line, the bold verdict + micro-tip, and the '» ' basis.", evidence:scaffold[0] });
  if(/Your Top Questions Answered/i.test(t)){
    const qCount = (t.match(/^###\s*Q:/img) || []).length;
    if(qCount === 0)
      out.push({ type:"qa", severity:"critical", detail:"The 'Your Top Questions Answered' section has no question cards. Each question must be a '### Q: …' card with a bold verdict, a micro-tip and a '» ' basis line.", evidence:"Your Top Questions Answered (empty)" });
  }
}

// Verdict-consistency gatekeeper: each deterministic Q&A verdict (the engine's honest answer) must
// appear verbatim in the report — if one is missing, the model silently altered/upgraded it.
function checkQAVerdicts(text, verdicts, out){
  if(!Array.isArray(verdicts) || !verdicts.length) return;
  const norm = (s)=> String(s).toLowerCase().replace(/[–—]/g,"-").replace(/[^a-z0-9]+/g," ").trim();
  const T = norm(text);
  for(const v of verdicts){ const nv = norm(v); if(nv.length < 6) continue;
    if(T.indexOf(nv) === -1)
      out.push({ type:"qa-verdict", severity:"critical", detail:"A Q&A verdict was changed from the engine's honest answer. Reproduce it EXACTLY as given: \""+v+"\" — do not reword, soften or upgrade it.", evidence:v });
  }
}

export function verifyReportFaithfulness(domainKey, facts, sections, audience, qaVerdicts){
  const text = plainText(sections);
  const lagnaSign = facts && facts.d1 && facts.d1.lagnaSign;
  const out = [];
  try{ checkQA(text, out); }catch(_){}
  try{ checkQAVerdicts(text, qaVerdicts, out); }catch(_){}
  try{ checkPlacement(text, facts, out); }catch(_){}
  try{ checkRenderArtifacts(text, out); }catch(_){}
  try{ if(domainKey==="wealth") checkWealthSafety(text, out); }catch(_){}
  try{ checkLordship(text, lagnaSign, out); }catch(_){}
  try{ if(domainKey==="marriage") checkAllClear(text, facts, out); }catch(_){}
  try{ if(domainKey==="marriage") checkMinorMode(text, facts, out); }catch(_){}
  try{ if(domainKey==="children") checkChildClinical(text, out); }catch(_){}
  try{ if(domainKey==="health") checkHealthSafety(text, out); }catch(_){}
  try{ if(domainKey==="fortune") checkFortuneSafety(text, out); }catch(_){}
  try{ if(domainKey==="foreign") checkForeignSafety(text, out); }catch(_){}
  try{ if(audience!=="owner") checkClientSensitive(text, domainKey, out); }catch(_){}
  try{ checkTiming(text, domainKey, facts, out); }catch(_){}
  try{ checkDignity(text, facts, out); }catch(_){}
  try{ checkBadhakesh(text, lagnaSign, out); }catch(_){}
  try{ checkAvastha(text, facts, out); }catch(_){}
  try{ checkLeaks(text, out); }catch(_){}
  const critical = out.filter(v=>v.severity==="critical");
  return { ok: critical.length===0, violations: out, critical };
}

// A compact correction note fed back to the writer on a corrective regeneration.
export function violationCorrectionNote(violations){
  if(!violations || !violations.length) return "";
  const lines = violations.map(v=>"- ["+v.type.toUpperCase()+"] "+v.detail+(v.evidence?"  (you wrote: \""+v.evidence+"\")":""));
  return ["Your previous draft contained FACTUAL errors against the chart. Regenerate the FULL report, keeping your voice and structure, but FIX exactly these — do not repeat them, and change nothing else that was correct:",
          ...lines,
          "Use ONLY the planets, lordships, dignities and timing windows given in the facts. Never rename a house's lord, never give an all-clear the facts do not support, and (for a minor) keep all marriage/relationship material in an adulthood frame with never any sexual, intimacy or affair content."].join("\n");
}
