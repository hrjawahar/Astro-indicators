// ─────────────────────────────────────────────────────────────────────────────
//  FILE: paid-products.js
//  AstroIndicators — the two engine-powered paid products.
//    1. Life Indicators Report  — flipbook, all customer modules, one AI build, cached
//    2. Instant Clarity Command — pick 3 of 10 questions, instant answer cards
//  Consumes: /api/facts (rule engine) → /api/indicate v2 (guarded narrator)
//  Reuses:   window.startPayment (payments.js), window.AI_chartId, /api/report cache,
//            APP_CONFIG.prices (config.js)
//  Free layer (Hook & Blur): band + teaser visible; timing + proactive step blurred.
// ─────────────────────────────────────────────────────────────────────────────
(function () {
  "use strict";

  // ── the customer 10 (ICC) — each 1:1 with a validated module; fidelity excluded ─
  const ICC_TEN = [
    { id: "MOD-CAREER-BIZEMP",      q: "Am I better suited to business or a job?" },
    { id: "MOD-CAREER-PROMO",       q: "When is my next promotion or career rise?" },
    { id: "MOD-WEALTH-DHANA",       q: "How strong is my wealth potential, and when does it activate?" },
    { id: "MOD-WEALTH-PROPERTY",    q: "Will I own property? How does inheritance unfold?" },
    { id: "MOD-MARRIAGE-LOVE",      q: "Love marriage or arranged — which suits me?" },
    { id: "MOD-MARRIAGE-LIFE",      q: "What will my married life feel like day to day?" },
    { id: "MOD-MARRIAGE-PROGENY",   q: "How are children indicated, and when is planning favourable?" },
    { id: "MOD-MOBILITY-FOREIGN",   q: "Will I settle abroad? When is the favourable window?" },
    { id: "MOD-CRISIS-LITIGATION",  q: "How am I positioned in disputes and legal matters?" },
    { id: "MOD-MOBILITY-BHAGYODAYA",q: "When does my luck rise?" },
  ];
  // Flipbook order: the full customer set, category-grouped
  const BOOK_ORDER = [
    "MOD-CAREER-BIZEMP","MOD-CAREER-STABILITY","MOD-CAREER-PROMO","MOD-WEALTH-DHANA","MOD-WEALTH-PROPERTY",
    "MOD-MARRIAGE-LOVE","MOD-MARRIAGE-LIFE","MOD-MARRIAGE-SEPARATION","MOD-MARRIAGE-PROGENY",
    "MOD-MOBILITY-FOREIGN","MOD-MOBILITY-BHAGYODAYA","MOD-MOBILITY-SPIRITUAL",
    "MOD-CRISIS-LITIGATION","MOD-CRISIS-DEBT","MOD-CRISIS-ENEMIES",
    "MOD-HEALTH-LONGEVITY","MOD-HEALTH-MENTAL",
  ];
  const CATEGORY_LABEL = { CAREER:"Career & Wealth", WEALTH:"Career & Wealth", MARRIAGE:"Marriage & Relationship",
    MOBILITY:"Mobility & Fortune", CRISIS:"Crisis, Debt & Legal", HEALTH:"Health & Wellbeing" };

  let _facts = null;          // cached engine facts for the current chart
  let _factsChartId = null;
  let _extras = null;         // { strengths, guidance } from the engine

  // Canonical disclaimer — identical wording used on the site footer, the flipbook
  // cover, and every generated PDF, so the legal text never drifts between places.
  const CANON_DISCLAIMER = "Important Disclaimer & Scope of Reading — This report is generated for educational, cultural, and self-reflective purposes only. Vedic astrology (Swiss Ephemeris / Lahiri Ayanamsa) identifies symbolic tendencies, timing cycles, and behavioural patterns; it does not predict fixed outcomes, diagnose any condition, or replace human free will and personal accountability. Insights regarding marriage, compatibility, intimacy, vitality, career, or finances are interpretive perspectives and strong probabilities at most — never certainties — and do not constitute professional legal, medical, psychological, relationship-counselling, or financial advice. Mentions of relationship friction, boundaries, or physical vitality reflect energetic themes in the chart, not medical assessments or accusations against any person. Any optional spiritual practices, lifestyle habits, or remedies are traditional, self-directed reflections and guarantee no specific result. Always consult a qualified doctor, licensed therapist, legal counsel, or certified financial advisor before making major health, legal, family, or financial decisions. ALL CONTENT IS PROVIDED \"AS IS\" AND YOUR USE IS AT YOUR OWN RISK; THE DEVELOPERS DISCLAIM ALL WARRANTIES AND ASSUME NO LIABILITY FOR ANY LOSS, DAMAGE, OR ACTIONS TAKEN BASED ON THIS REPORT.";
  // Short, plain-language disclaimer for the flipbook COVER (the full CANON_DISCLAIMER
  // still appears on the downloadable PDF covers where the complete legal text belongs).
  const COVER_DISCLAIMER = "For educational, cultural and self-reflective purposes only — interpretive perspectives and probabilities, never certainties, and not a substitute for professional medical, psychological, relationship, legal, or financial advice.";

  function $(id){ return document.getElementById(id); }

  // ── Preparation progress + temple-bell chime ─────────────────────────────────
  // A time-based progress bar during the ~1–2 min report preparation, and a soft
  // temple bell (synthesised via Web Audio — no asset to load) once it is ready.
  let _audioCtx = null;
  function primeAudio(){
    try{
      if(!_audioCtx){ const AC = window.AudioContext || window.webkitAudioContext; if(!AC) return null; _audioCtx = new AC(); }
      if(_audioCtx.state === "suspended" && _audioCtx.resume) _audioCtx.resume();
      return _audioCtx;
    }catch(_){ return null; }
  }
  function playTempleBell(){
    const ctx = primeAudio(); if(!ctx) return;
    try{
      const now = ctx.currentTime;
      const master = ctx.createGain(); master.gain.value = 0.85; master.connect(ctx.destination);
      // Inharmonic partials give the struck-metal "bell" timbre; long exponential decay.
      const partials = [[1,1.0],[2.76,0.52],[5.40,0.26],[8.93,0.13]];
      const strike = (t0, base, peak, dur) => {
        const g = ctx.createGain(); g.connect(master);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(peak, t0 + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        partials.forEach(([ratio,amp])=>{
          const o = ctx.createOscillator(); o.type = "sine"; o.frequency.value = base * ratio;
          const og = ctx.createGain(); og.gain.value = amp; o.connect(og); og.connect(g);
          o.start(t0); o.stop(t0 + dur + 0.1);
        });
      };
      strike(now,        432, 0.55, 3.4);   // main toll
      strike(now + 0.16, 432, 0.30, 3.0);   // soft second tap (temple double-strike)
    }catch(_){}
  }
  // B3 — a gentle reminder to come back to the tab: ring the bell, and if the tab is still hidden,
  // ring again up to three times, stopping the moment the user focuses the tab. One ring if present.
  function ringReminder(){
    try{
      let n = 0; const MAX = 3; let stopped = false;
      const onVis = () => { if(!document.hidden){ stopped = true; document.removeEventListener("visibilitychange", onVis); } };
      document.addEventListener("visibilitychange", onVis);
      const ring = () => {
        if(stopped){ document.removeEventListener("visibilitychange", onVis); return; }
        playTempleBell(); n++;
        if(n < MAX && document.hidden){ setTimeout(ring, 4000); }
        else { document.removeEventListener("visibilitychange", onVis); }
      };
      ring();
    }catch(_){ try{ playTempleBell(); }catch(e){} }
  }
  // Renders a preparing screen with an animated bar; returns {done, stop}. The bar eases
  // toward 92% over an estimate, then done() completes it to 100%.
  function startPreparing(host, label, estMs){
    if(!host) return { done(){}, stop(){} };
    host.innerHTML = `<div class="pp-empty" style="max-width:440px;margin:0 auto;text-align:center">
      <div style="font-weight:600;margin-bottom:4px">${label}</div>
      <div style="margin:14px 0 7px;height:9px;background:rgba(201,168,76,.15);border:1px solid rgba(201,168,76,.45);border-radius:999px;overflow:hidden">
        <div id="aiPrepBar" class="busy" style="height:100%;width:4%;background:linear-gradient(90deg,#b0821f,#e8d9ae);border-radius:999px;transition:width .6s ease"></div>
      </div>
      <div id="aiPrepPct" style="font-size:.82rem;color:#c9a84c;font-weight:700;letter-spacing:.02em">Preparing your reading… 4%</div>
      <div style="font-size:.78rem;opacity:.72;margin-top:8px">this usually takes 1–3 minutes · you can switch to other tabs — just keep this one open</div>
    </div>`;
    const t0 = Date.now(), EST = estMs || 170000;
    let shown = 4;
    const iv = setInterval(()=>{
      const el = document.getElementById("aiPrepBar"); if(!el){ clearInterval(iv); return; }
      const frac = (Date.now()-t0)/EST;
      // Climb to ~88% over the estimate, then creep slowly toward a 96% cap (headroom so done()
      // visibly completes). The shimmer carries the "still working" signal, not the number.
      if (frac < 1) shown = Math.max(shown, 4 + frac*84);
      else shown = shown + (96 - shown)*0.05;
      const pct = Math.min(96, Math.round(shown));
      el.style.width = pct + "%";
      // B3 — the bar warms from gold toward green as it fills, so progress reads at a glance.
      const g = Math.min(1, pct/100), L=(a,b)=>Math.round(a+(b-a)*g);
      el.style.background = `linear-gradient(90deg,rgb(${L(176,74)},${L(130,143)},${L(31,58)}),rgb(${L(232,150)},${L(217,201)},${L(174,120)}))`;
      const p = document.getElementById("aiPrepPct");
      if(p) p.textContent = (pct >= 85 ? "Almost ready — finishing the writing… " : "Preparing your reading… ") + pct + "%";
    }, 700);
    return {
      done(){ clearInterval(iv); const el=document.getElementById("aiPrepBar"); if(el){ el.classList.remove("busy"); el.style.width="100%"; el.style.background="linear-gradient(90deg,#4a8f3a,#9fd07a)"; }
              const p=document.getElementById("aiPrepPct"); if(p) p.textContent="Your reading is ready ✦"; },
      stop(){ clearInterval(iv); const el=document.getElementById("aiPrepBar"); if(el) el.classList.remove("busy"); }
    };
  }

  function ord(n){ return n + (["th","st","nd","rd"][(n%100>10&&n%100<14)?0:(n%10<4?n%10:0)]); }
  const SIGN_LORD = { Aries:"Mars",Taurus:"Venus",Gemini:"Mercury",Cancer:"Moon",Leo:"Sun",Virgo:"Mercury",
    Libra:"Venus",Scorpio:"Mars",Sagittarius:"Jupiter",Capricorn:"Saturn",Aquarius:"Saturn",Pisces:"Jupiter" };
  // Nakshatra + degree for the comparison table, computed client-side from the sidereal (Lahiri)
  // degInSign already in facts.d1.placements — matches the engine's compound.nakshatra by construction.
  const _SIGN_SEQ = ["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"];
  const _NAK27 = ["Ashwini","Bharani","Krittika","Rohini","Mrigashira","Ardra","Punarvasu","Pushya","Ashlesha","Magha","Purva Phalguni","Uttara Phalguni","Hasta","Chitra","Swati","Vishakha","Anuradha","Jyeshtha","Mula","Purva Ashadha","Uttara Ashadha","Shravana","Dhanishta","Shatabhisha","Purva Bhadrapada","Uttara Bhadrapada","Revati"];
  function nakOfPlacement(a){ if(!a||a.sign==null||a.degInSign==null) return ""; const si=_SIGN_SEQ.indexOf(a.sign); if(si<0) return ""; const lon=si*30+(+a.degInSign||0); return _NAK27[Math.floor(lon/(360/27))%27]||""; }
  function degNakStr(a){ if(!a||a.degInSign==null) return ""; const nk=nakOfPlacement(a); const d=(+a.degInSign).toFixed(1).replace(/\.0$/,""); return d+"°"+(nk?" "+nk:""); }
  function esc(s){ const d=document.createElement("div"); d.textContent=String(s??""); return d.innerHTML; }
  // Page-1 Chart Identity: Lagna · Rashi · Nakshatra · Active phase — all from existing facts.
  function chartIdentityParts(facts){
    if(!facts||!facts.d1) return null;
    const moon = facts.d1.placements && facts.d1.placements.Moon;
    const dt = facts.dashaTiming || {};
    let phase=null;
    if(dt.current && dt.current.lord){ const ad=dt.currentAD&&dt.currentAD.ad; const until=dt.currentAD&&dt.currentAD.until;
      phase = dt.current.lord + (ad?("–"+ad):"") + (until?(" until "+until):""); }
    const items=[];
    if(facts.d1.lagnaSign) items.push(["Ascendant (Lagna)", facts.d1.lagnaSign]);
    if(moon&&moon.sign) items.push(["Moon Sign (Rashi)", moon.sign]);
    if(moon&&nakOfPlacement(moon)) items.push(["Birth Star", nakOfPlacement(moon)]);
    if(phase) items.push(["Current Phase", phase]);
    return items.length ? items : null;
  }
  function chartIdentityHtml(facts){
    const items = chartIdentityParts(facts); if(!items) return "";
    const pills = items.map(([k,v])=>`<span style="white-space:nowrap"><span style="color:#8a6d1f;font-weight:700">${esc(k)}:</span> <span style="color:#5a4a2a">${esc(v)}</span></span>`).join(' <span style="color:#d8c38a">·</span> ');
    return `<div style="background:#fdf8ec;border:1px solid #e6d49f;border-radius:999px;padding:7px 16px;margin:10px auto 4px;font-size:.8rem;line-height:1.8;text-align:center;display:inline-block">${pills}</div>`;
  }
  // Deterministic Past · Present · Future Dasha table, built entirely from facts.dashaTiming.
  const _DASHA_THEME = {Sun:"Authority & recognition",Moon:"Emotional & family focus",Mars:"Drive & action",Mercury:"Detail & communication",Jupiter:"Expansion & wisdom",Venus:"Comfort & acquisition",Saturn:"Methodical building",Rahu:"Motion & searching",Ketu:"Detachment & simplification"};
  const _DASHA_MEAN = {Sun:"A phase of visibility, authority and recognition.",Moon:"An emotional, family-centred, care-oriented stretch.",Mars:"An active, decisive, high-drive period.",Mercury:"A phase of detail, paperwork, communication and learning.",Jupiter:"A broadening, wisdom-building phase of support and growth.",Venus:"A phase favouring comfort, acquisition and settling in.",Saturn:"Slow, structured, methodical building — patience rewarded.",Rahu:"A stretch of movement, ambition and unconventional shifts.",Ketu:"A detaching, simplifying, inward-turning phase."};
  function dashaTableRows(facts){
    const dt = facts && facts.dashaTiming; if(!dt) return [];
    const rows=[], th=(p)=>_DASHA_THEME[p]||"", mn=(p)=>_DASHA_MEAN[p]||"";
    if(dt.lastCompletedMD && dt.lastCompletedMD.lord){ const m=dt.lastCompletedMD;
      rows.push({ years:m.years||"", phase:m.lord+" major phase", theme:m.theme||th(m.lord), meaning:mn(m.lord), status:"past" }); }
    if(dt.lastCompletedAD && dt.lastCompletedAD.ad){ const a=dt.lastCompletedAD;
      rows.push({ years:a.years||"", phase:a.md+"–"+a.ad, theme:a.theme||th(a.ad), meaning:mn(a.ad), status:"past" }); }
    if(dt.current && dt.current.lord){ const c=dt.current, ca=dt.currentAD||{};
      rows.push({ years:(ca.years||(ca.until?("until "+ca.until):"")), phase:c.lord+(ca.ad?("–"+ca.ad):""), theme:th(ca.ad||c.lord), meaning:(ca.note||mn(ca.ad||c.lord)), status:"active", until:ca.until||"" }); }
    const sy=(w)=>{const m=String(w&&w.years||"").match(/(\d{4})/);return m?+m[1]:9999;};
    (Array.isArray(dt.forwardADs)?dt.forwardADs:[]).filter(w=>w&&w.years&&!w.current).slice().sort((a,b)=>sy(a)-sy(b)).slice(0,3)
      .forEach(w=>rows.push({ years:w.years, phase:w.md+"–"+w.ad, theme:th(w.ad), meaning:mn(w.ad), status:"future" }));
    // 60-day look-ahead: if the current sub-period ends within ~2 months, flag it as closing and
    // mark the next sub-period as the one about to open (a reader cares about the incoming phase).
    const _du=(s)=>{ if(!s) return Infinity; const m=String(s).toLowerCase().match(/([a-z]{3})[a-z]*\s+(\d{4})/); const MO={jan:0,feb:1,mar:2,apr:3,may:4,jun:5,jul:6,aug:7,sep:8,oct:9,nov:10,dec:11}; return (!m||MO[m[1]]==null)?Infinity:Math.round((new Date(+m[2],MO[m[1]],15)-new Date())/86400000); };
    const _act=rows.find(r=>r.status==="active");
    if(_act && _act.until && _du(_act.until)<=60){ _act.endingSoon=true; const _fut=rows.find(r=>r.status==="future"); if(_fut) _fut.openingSoon=true; }
    return rows;
  }
  function dashaActiveUntil(facts){ const dt=facts&&facts.dashaTiming; return (dt&&dt.currentAD&&dt.currentAD.until)||""; }
  // ── "What's next / always current" message (A3) — loud + reversible via LOUD_WHATS_NEXT ──
  //    One switch flips the loud highlighted band back to the old quiet italic note. The WORDS
  //    update either way. No engine / writer change; pure presentation under the dasha table.
  const LOUD_WHATS_NEXT = true;
  const WN_HEAD    = "Looking at what's next";
  const WN_BODY    = "Above is the full reading for your current phase, followed by a quick roadmap of what comes next. The detailed reading for an upcoming period opens up once that period begins — just regenerate your report then to see it.";
  const WN_PROMISE = "Your report is always current: log in and generate a fresh one any time your next Dasha period opens.";
  const DASHA_NOTE_STR = WN_HEAD + " — " + WN_BODY + " " + WN_PROMISE;
  function whatsNextHtml(){
    if (LOUD_WHATS_NEXT) return `<div style="margin:11px 0 12px;padding:12px 15px;background:#fbf3dc;border:1px solid #e3cf8f;border-radius:8px;color:#4a3d1a;font-size:.86rem;line-height:1.55"><div style="font-weight:800;color:#8a6d1f;font-size:.98rem;margin-bottom:3px">${WN_HEAD}</div>${WN_BODY}<div style="margin-top:7px;font-weight:700;color:#8a6d1f">${WN_PROMISE}</div></div>`;
    return `<div style="margin:2px 0 10px;padding:7px 11px;background:#faf8f3;border-left:2px solid #d8c38a;font-size:.69rem;line-height:1.5;color:#6a5a3a;font-style:italic"><b style="font-style:normal;color:#8a6d1f">${WN_HEAD} — </b>${WN_BODY} ${WN_PROMISE}</div>`;
  }
  // Loud "what's next" box for jsPDF; returns the new y. Em-dash is cp1252-safe in helvetica.
  function whatsNextPdf(doc, M, CW, y, size, kbreak){
    const GOLD=[138,109,31], INKC=[74,61,26], MUT=[120,110,90];
    if (!LOUD_WHATS_NEXT){
      const nL=doc.splitTextToSize(DASHA_NOTE_STR, CW-18); kbreak(12+nL.length*8.5);
      doc.setFillColor(250,248,243); doc.rect(M, y, CW, 9+nL.length*8.5, "F"); doc.setFillColor(216,195,138); doc.rect(M, y, 2, 9+nL.length*8.5, "F");
      doc.setFont("helvetica","italic"); doc.setFontSize(size-3.5); doc.setTextColor(...MUT);
      let ny=y+11; nL.forEach(l=>{ doc.text(l, M+9, ny); ny+=8.5; }); doc.setFont("helvetica","normal"); doc.setTextColor(...INKC);
      return y + 9+nL.length*8.5;
    }
    const bodyLines = doc.splitTextToSize(WN_BODY, CW-24);
    const promLines = doc.splitTextToSize(WN_PROMISE, CW-24);
    const h = 16 + bodyLines.length*9 + 6 + promLines.length*9 + 8;
    kbreak(h);
    doc.setFillColor(251,243,220); doc.setDrawColor(227,207,143); doc.roundedRect(M, y, CW, h, 3, 3, "FD");
    let ny = y + 16;
    doc.setFont("helvetica","bold"); doc.setFontSize(size-0.5); doc.setTextColor(...GOLD);
    doc.text(WN_HEAD, M+12, ny); ny += 13;
    doc.setFont("helvetica","normal"); doc.setFontSize(size-2.5); doc.setTextColor(...INKC);
    bodyLines.forEach(l=>{ doc.text(l, M+12, ny); ny+=9; });
    ny += 5;
    doc.setFont("helvetica","bold"); doc.setTextColor(...GOLD);
    promLines.forEach(l=>{ doc.text(l, M+12, ny); ny+=9; });
    doc.setFont("helvetica","normal"); doc.setTextColor(...INKC);
    return y + h;
  }

  function dashaTableHtml(facts){
    const rows = dashaTableRows(facts); if(rows.length<2) return "";
    const head=`<tr style="background:#f3eee1;color:#8a6d1f;text-align:left"><th style="padding:5px 8px">Timeframe</th><th style="padding:5px 8px">Phase</th><th style="padding:5px 8px">Theme</th><th style="padding:5px 8px">What it means</th></tr>`;
    const body=rows.map(r=>{ const act=r.status==="active";
      const bg=act?"background:#fdf8ec;border-left:3px solid #c89d3c":(r.openingSoon?"background:#fbf6ea;border-left:3px solid #e0cf9a":(r.status==="past"?"background:#faf8f3":""));
      const lab=act?`<b style="color:#8a6d1f">◀ NOW${r.endingSoon?" · ending":" ·"} </b>`:(r.openingSoon?`<b style="color:#9a7b2a">▸ opening soon · </b>`:(r.status==="future"?`<span style="color:#9a8a5a">▸ </span>`:`<span style="color:#b8b0a0">· </span>`));
      return `<tr style="${bg};font-weight:${act||r.openingSoon?600:400};border-bottom:1px solid rgba(201,168,76,.12)"><td style="padding:5px 8px;white-space:nowrap">${lab}${esc(r.years)}</td><td style="padding:5px 8px;white-space:nowrap">${esc(r.phase)}</td><td style="padding:5px 8px">${esc(r.theme)}</td><td style="padding:5px 8px">${esc(r.meaning)}</td></tr>`;
    }).join("");
    const note=whatsNextHtml();
    return `<table style="width:100%;border-collapse:collapse;font-size:.76rem;line-height:1.3;margin:8px 0 4px">${head}${body}</table>${note}`;
  }

  // ── TRANSIT WEATHER OVERLAY (presentation-only; corroboration, NOT a second clock) ──────────
  // Reads the slow-planet gochara ALREADY computed by chart.js (window.currentData.chart.transits
  // + .saturnTransit) and shows where Jupiter / Saturn / Rahu / Ketu sit right now, how long each
  // runs, and — honestly graded against the domain house — how each colours the CURRENT Dasha
  // period. It never issues its own dated forecast (the Dasha owns the dates). Fully reversible:
  // set ENABLE_TRANSIT_OVERLAY = false to remove it everywhere. No engine / writer / analyze change.
  const ENABLE_TRANSIT_OVERLAY = true;
  const TRANSIT_LOOKAHEAD_DAYS = 60;   // within this of a sign-change, lead with the INCOMING position
  const _DOMAIN_HOUSE = { self:1, career:10, siblings:3, mother:4, children:5, health:6, marriage:7, wealth:2, fortune:9, foreign:12 };
  const _DOMAIN_WORD  = { self:"character & vitality", career:"career", siblings:"siblings & courage", mother:"home & mother", children:"children", health:"health", marriage:"marriage", wealth:"wealth & assets", fortune:"fortune & father", foreign:"foreign & relocation" };
  // Classical special aspects, matching the engine's own gochara convention (chart.js):
  //   Jupiter 5/7/9 (offsets 4,6,8); Saturn 3/7/10 (2,6,9); the nodes 7th only (6).
  const _TR_ASPECT = { Jupiter:[4,6,8], Saturn:[2,6,9], Rahu:[6], Ketu:[6] };
  const _TR_SIGNS = ["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"];
  const _TR_MON = { jan:0,feb:1,mar:2,apr:3,may:4,jun:5,jul:6,aug:7,sep:8,oct:9,nov:10,dec:11 };
  // what a planet DOES when it sits on / aspects a house (insight, not "colour")
  const _TR_OCC = {
    Jupiter:"brings grace, protection and room to grow there",
    Saturn:"brings testing, structure and slow, durable progress — it rewards patience over speed",
    Rahu:"amplifies and unsettles — ambition runs high, but avoid shortcuts and over-reach",
    Ketu:"brings release and detachment — a time to simplify and let go rather than grasp",
  };
  const _TR_ASPV = {
    Jupiter:"casts its protective, expansive aspect onto",
    Saturn:"casts a sobering, disciplining aspect onto",
    Rahu:"throws an intensifying aspect across to",
    Ketu:"throws a detaching, loosening aspect across to",
  };
  // Sign dignity (exaltation / own / debilitation). Rahu & Ketu are OMITTED — their dignity is
  // disputed in the classical texts, so we never assert one.
  const _DIGN = {
    Sun:{exalt:"Aries",debil:"Libra",own:["Leo"]},
    Moon:{exalt:"Taurus",debil:"Scorpio",own:["Cancer"]},
    Mars:{exalt:"Capricorn",debil:"Cancer",own:["Aries","Scorpio"]},
    Mercury:{exalt:"Virgo",debil:"Pisces",own:["Gemini","Virgo"]},
    Jupiter:{exalt:"Cancer",debil:"Capricorn",own:["Sagittarius","Pisces"]},
    Venus:{exalt:"Pisces",debil:"Virgo",own:["Taurus","Libra"]},
    Saturn:{exalt:"Libra",debil:"Aries",own:["Capricorn","Aquarius"]},
  };
  function dignityOf(planet, sign){ const d=_DIGN[planet]; if(!d||!sign) return "";
    if(d.exalt===sign) return "exalted"; if(d.debil===sign) return "debilitated"; if((d.own||[]).includes(sign)) return "own sign"; return ""; }
  // Classical gochara (transit RESULTS) are read from the MOON sign. These are each planet's
  // favourable houses counted from the natal Moon; 1st-from-Moon (over the Moon) is flagged apart.
  const _GOCHARA_GOOD = { Jupiter:[2,5,7,9,11], Saturn:[3,6,11], Rahu:[3,6,11], Ketu:[3,6,11] };
  function _trDaysUntil(s){
    if(!s) return Infinity;
    const m = String(s).toLowerCase().match(/([a-z]{3})[a-z]*\s+(\d{4})/);
    if(!m || _TR_MON[m[1]]==null) return Infinity;
    return Math.round((new Date(Number(m[2]), _TR_MON[m[1]], 15) - new Date())/86400000);
  }
  function _trHouseOf(sign, lagna){
    const si=_TR_SIGNS.indexOf(sign), li=_TR_SIGNS.indexOf(lagna);
    return (si<0||li<0) ? null : ((si-li+12)%12)+1;
  }
  // Build one structured row per slow planet. "Operative" position = the INCOMING sign/house when a
  // sign-change falls within TRANSIT_LOOKAHEAD_DAYS, else the current one — so a reader sees the phase
  // about to open, not one closing in weeks. Relevance is graded against the domain house (occupies or
  // aspects), using the operative position.
  function transitRows(domainKey){
    const ch = window.currentData && window.currentData.chart; if(!ch) return null;
    const tr = ch.transits || {};
    const stc = (ch.saturnTransit && ch.saturnTransit.current) || null;
    const lagna = (ch.d1 && ch.d1.lagnaSign) || null;
    const dh = _DOMAIN_HOUSE[domainKey] || null;
    const word = _DOMAIN_WORD[domainKey] || "this area";
    // natal Moon sign — the classical reference for transit RESULTS. Read from the chart, else derive
    // it from any transit's engine-supplied houseFromMoon (sign minus (houseFromMoon-1)).
    let moonSign = (ch.d1 && ch.d1.placements && ch.d1.placements.Moon && ch.d1.placements.Moon.sign) || null;
    if(!moonSign){ const j=tr.jupiter||tr.rahu; if(j && j.sign && j.houseFromMoon){ const si=_TR_SIGNS.indexOf(j.sign); if(si>=0) moonSign=_TR_SIGNS[((si-(j.houseFromMoon-1))%12+12)%12]; } }
    const build = (planet, g, extra) => {
      if(!g || g.houseFromLagna==null) return null;
      const nowSign=g.sign||"", nowHouse=g.houseFromLagna, until=g.until||g.untilMonth||"";
      const days=_trDaysUntil(until);
      const shifting = days<=TRANSIT_LOOKAHEAD_DAYS && !!g.nextSign && !!lagna && _trHouseOf(g.nextSign,lagna)!=null;
      const nextSign = shifting ? g.nextSign : null;
      const nextHouse = shifting ? _trHouseOf(nextSign,lagna) : null;
      const opSign = shifting ? nextSign : nowSign;
      const opHouse = shifting ? nextHouse : nowHouse;
      const asp = (_TR_ASPECT[planet]||[]).map(o=>((opHouse-1+o)%12)+1);
      const occ = !!(dh && opHouse===dh);
      const aspf = !!(dh && asp.includes(dh));
      // Moon frame (classical result): operative house from the natal Moon + favourability + over-Moon.
      const hMoon = moonSign ? _trHouseOf(opSign, moonSign) : null;
      const onMoon = hMoon===1;
      const moonFav = hMoon!=null && (_GOCHARA_GOOD[planet]||[]).includes(hMoon);
      const moonLabel = hMoon==null ? "" : (onMoon ? "over your Moon" : (moonFav ? "favourable" : "demanding"));
      const dignity = dignityOf(planet, opSign);
      return { planet, nowSign, nowHouse, until, days, shifting, nextSign, nextHouse, opSign, opHouse, asp, occ, aspf, touches:(occ||aspf), extra:(extra||""), word, dh, hMoon, onMoon, moonFav, moonLabel, dignity };
    };
    const rows=[]; let r;
    if((r=build("Jupiter", tr.jupiter))) rows.push(r);
    if(stc){
      const satExtra = stc.state==="sade_sati" ? ("Sade Sati · "+(stc.phase||"")) : stc.state==="kantaka" ? "Kantaka Shani" : stc.state==="ashtama" ? "Ashtama Shani" : "";
      if((r=build("Saturn", { sign:stc.sign, houseFromLagna:stc.houseFromLagna, untilMonth:stc.untilMonth, nextSign:stc.nextSign }, satExtra))) rows.push(r);
    }
    if((r=build("Rahu", tr.rahu))) rows.push(r);
    if((r=build("Ketu", tr.ketu))) rows.push(r);
    return rows.length ? rows : null;
  }
  function transitPosLine(r){
    const dig = r.dignity ? (", "+r.dignity) : "";
    const now = r.nowSign+" ("+ord(r.nowHouse)+" house)"+(r.extra?(" · "+r.extra):"");
    return (r.shifting && r.nextSign && r.nextHouse) ? (now+" → "+r.nextSign+" ("+ord(r.nextHouse)+" house"+dig+") ~"+r.until) : (now.replace(/\)$/, dig+")")+(r.until?(" · until "+r.until):""));
  }
  // Moon-frame clause (classical transit result): over the Moon, favourable, or demanding.
  function _moonClause(r){
    if(r.hMoon==null) return "";
    if(r.onMoon) return " — and it crosses your natal Moon, a significant transit for the mind and emotions";
    return r.moonFav ? " — a favourable transit read from your Moon" : " — a more testing transit read from your Moon";
  }
  function transitInsight(r){
    if(!r.touches) return null;
    const when = r.shifting ? ("from around "+r.until) : "now";
    const subj = r.planet + (r.dignity ? (", "+r.dignity+" in "+r.opSign+",") : "");
    if(r.occ){
      const verb = r.shifting ? ("moves onto your "+ord(r.dh)+" house of "+r.word) : ("sits in your "+ord(r.dh)+" house of "+r.word);
      return subj+" "+verb+" "+when+_moonClause(r)+" — it "+_TR_OCC[r.planet]+".";
    }
    return subj+" "+_TR_ASPV[r.planet]+" your "+ord(r.dh)+" house of "+r.word+" "+when+", from the "+ord(r.opHouse)+_moonClause(r)+" — it "+_TR_OCC[r.planet]+".";
  }
  // A7 — a short descriptive read for EVERY slow planet (not only the domain-touching ones), so the
  // demanding/favourable chip is backed by a sentence or two: what the transit asks, and how to carry
  // it. For Jupiter and Saturn mid-shift, it also names the houses their aspect falls on.
  function transitReadLine(r){
    const subj = r.planet + " in " + r.opSign + (r.dignity ? (", "+r.dignity+",") : "");
    let moon;
    if(r.hMoon==null) moon = "moves through the long-range backdrop of your chart";
    else if(r.onMoon) moon = "is crossing your natal Moon — a significant stretch for your mind, mood and inner life";
    else if(r.moonFav) moon = "sits in a favourable place from your Moon (the "+ord(r.hMoon)+" from it) — this is the easier, more supportive face of the transit, a time to make use of it";
    else moon = "sits in a more demanding place from your Moon (the "+ord(r.hMoon)+" from it) — the part that asks for patience and steady care";
    let asp = "";
    if((r.planet==="Jupiter"||r.planet==="Saturn") && r.shifting && r.asp && r.asp.length){
      asp = " As it moves in, its "+(r.planet==="Jupiter"?"expansive, protective":"sobering, disciplining")+" aspect falls on your "+r.asp.map(ord).join(", ")+" houses — those areas feel its hand during the shift.";
    }
    return subj+" "+moon+". It "+_TR_OCC[r.planet]+"."+asp;
  }
  const TRANSIT_NOTE_STR = "Positions are as of today; the incoming sign is shown when a shift falls within about two months, so you see the phase about to open. Transit results are read from your Moon sign (the classical rule); the house numbers are counted from your ascendant. Rahu and Ketu always move together, exactly opposite each other. Regenerate the report to refresh these.";
  // B1 — the transit PROSE now lives in the section body as text, so it rides the AI translation
  //       (the section used to be injected post-translation and stayed English). The lead, the
  //       per-planet reads and the methodology note become translatable paragraphs.
  function transitProseText(domainKey){
    if(!ENABLE_TRANSIT_OVERLAY) return "";
    const rows = transitRows(domainKey); if(!rows) return "";
    const word = _DOMAIN_WORD[domainKey] || "this area";
    const touching = rows.filter(r=>r.touches);
    const lead = "The slow planets set the long-range weather — each runs for a year or more, so it colours the backdrop to every Dasha period in this window. Here is where each one stands and what it asks"+(touching.length?(", and which of them touch your "+word+" directly"):"")+":";
    const reads = rows.map(r=>"- "+transitReadLine(r)).join("\n");
    return lead + "\n\n" + reads + "\n\n" + TRANSIT_NOTE_STR;
  }
  // Renders the TABLE ONLY (the prose is carried by the section body above). The sign/planet names
  // translate through the GS/GP glossary, so the table reads in the active language too.
  function transitSectionHtml(domainKey){
    if(!ENABLE_TRANSIT_OVERLAY) return null;
    const rows = transitRows(domainKey); if(!rows) return null;
    const word = _DOMAIN_WORD[domainKey] || "this area";
    const head = `<tr style="background:#f3eee1;color:#8a6d1f;text-align:left"><th style="padding:5px 8px">${esc(GP?GP("Planet"):"Planet")}</th><th style="padding:5px 8px">Position (now → next shift)</th><th style="padding:5px 8px;white-space:nowrap">From your Moon</th><th style="padding:5px 8px;white-space:nowrap">${esc(word)}?</th></tr>`;
    const moonCell = r => { if(!r.moonLabel) return `<span style="color:#b7ab8c">—</span>`;
      const col = r.onMoon ? "#9a6a1f" : (r.moonFav ? "#5a7a3a" : "#9a5a2a");
      return `<span style="color:${col};font-weight:${r.onMoon?700:400}">${esc(r.moonLabel)}</span>`; };
    const body = rows.map(r=>{
      const flag = r.touches ? `<span style="color:#8a6d1f;font-weight:700">● yes</span>` : `<span style="color:#b7ab8c">—</span>`;
      return `<tr style="border-bottom:1px solid rgba(201,168,76,.12)"><td style="padding:5px 8px;white-space:nowrap;font-weight:600">${esc(GP?GP(r.planet):r.planet)}</td><td style="padding:5px 8px">${esc(transitPosLine(r))}</td><td style="padding:5px 8px;white-space:nowrap">${moonCell(r)}</td><td style="padding:5px 8px;text-align:center">${flag}</td></tr>`;
    }).join("");
    return `<table style="width:100%;border-collapse:collapse;font-size:.74rem;line-height:1.3;margin:6px 0">${head}${body}</table>`;
  }
  // Insert "Planet Transitions" as its OWN section right after the Timing section. Done client-side
  // (post-translation) so the marker never passes through translation; skipped when no transit data.
  function withTransitSection(sections, domainKey){
    if(!ENABLE_TRANSIT_OVERLAY || !Array.isArray(sections) || !domainKey) return sections;
    if(!transitRows(domainKey)) return sections;
    if(sections.some(s=>s && /^\s*»?\s*TRANSITTABLE/i.test(String(s.body||"")))) return sections;
    const out = sections.slice();
    const sec = { heading:"Planet Transitions — Jupiter, Saturn, Rahu and Ketu", body: transitProseText(domainKey)+"\n\n» TRANSITTABLE", _pageBreak:true };
    const ti = out.findIndex(s=>s && /timing/i.test(String(s.heading||"")));
    if(ti<0) out.push(sec); else out.splice(ti+1, 0, sec);
    return out;
  }
  function price(key, fallback){ return (window.APP_CONFIG?.prices?.[key]) ?? fallback; }
  // Referral & Reward: the buyer's friendly Client ID (from referral-ui.js).
  // Falls back to deriving it from AI_chartId directly, so it works even if
  // onChartGenerated was never called; returns "" if the module is absent —
  // every caller below renders nothing in that case.
  function clientCode(){
    try {
      if (window.AIref) {
        const got = AIref.getClientCode();
        if (got) return got;
        // AI_chartId is a FUNCTION in this codebase (see _bookChartId) — resolve it.
        const cid = (typeof window.AI_chartId === "function") ? window.AI_chartId() : window.AI_chartId;
        return cid ? AIref.friendlyCode(cid) : "";
      }
    } catch (e) {}
    return "";
  }
  // ── A9 — "Pocket reminder" card: a screenshot cue + a QR back to regenerate the report. Reversible
  //    via ENABLE_POCKET_QR. Uses the vendored qrcode-generator global; degrades to no-QR if absent.
  const ENABLE_POCKET_QR = true;
  const POCKET_HEAD  = "Keep this on your phone";
  const POCKET_BODY  = "Screenshot the Stop · Start · Continue above — that is your whole reading in three lines. When your next planetary period opens, scan the code to come back and generate a fresh report.";
  const POCKET_QRCAP = "Scan to open your report";
  function pocketReturnUrl(){
    const cc = clientCode();
    return "https://astroindicators.com/" + (cc ? ("?id="+encodeURIComponent(cc)) : "");
  }
  function _qrObj(text){
    try{ if(typeof qrcode!=="function") return null; const q=qrcode(0,"M"); q.addData(String(text)); q.make(); return q; }catch(_){ return null; }
  }
  function qrDataUrl(text, cell){ const q=_qrObj(text); if(!q) return ""; try{ return q.createDataURL(cell||4,(cell||4)*2); }catch(_){ return ""; } }
  function pocketCardHtml(){
    if(!ENABLE_POCKET_QR) return "";
    const img = qrDataUrl(pocketReturnUrl(), 4);
    const qr = img ? `<img src="${img}" alt="QR code to reopen your report" style="width:124px;height:124px;display:block;margin:0 auto;background:#fff;padding:5px">` : "";
    return `<div style="margin:12px 0;padding:14px 16px;background:#fbf3dc;border:1px solid #e3cf8f;border-radius:10px;text-align:center">
      <div style="font-weight:800;color:#8a6d1f;font-size:1.05rem;margin-bottom:5px">${POCKET_HEAD}</div>
      <div style="color:#4a3d1a;font-size:.9rem;line-height:1.5;max-width:460px;margin:0 auto 10px">${POCKET_BODY}</div>
      ${qr}
      ${qr?`<div style="color:#8a6d1f;font-size:.78rem;margin-top:6px">${POCKET_QRCAP}</div>`:""}
    </div>`;
  }
  function drawQrPdf(doc, x, y, size, url){
    const q=_qrObj(url); if(!q) return 0; const n=q.getModuleCount(); if(!n) return 0; const cell=size/n;
    doc.setFillColor(255,255,255); doc.rect(x-4, y-4, size+8, size+8, "F");
    doc.setFillColor(0,0,0);
    for(let r=0;r<n;r++) for(let c=0;c<n;c++){ if(q.isDark(r,c)) doc.rect(x+c*cell, y+r*cell, cell+0.25, cell+0.25, "F"); }
    return size;
  }
  // Insert the pocket card right before the Appendix (so it ends the main report), else after the
  // Stop/Start/Continue bookend, else at the end. Renderer-injected like the transit section.
  function withPocketCard(sections, domainKey){
    if(!ENABLE_POCKET_QR || !Array.isArray(sections)) return sections;
    if(sections.some(s=>s && /^\s*»?\s*POCKETQR/i.test(String(s.body||"")))) return sections;
    const out = sections.slice();
    const sec = { heading:POCKET_HEAD, body:"» POCKETQR", _pocket:true };
    const apIdx = out.findIndex(s=>s && s._hardBreak);
    if(apIdx>=0){ out.splice(apIdx, 0, sec); return out; }
    const bkIdx = out.findIndex(s=>s && /before you go/i.test(String(s.heading||"")));
    if(bkIdx>=0){ out.splice(bkIdx+1, 0, sec); return out; }
    out.push(sec); return out;
  }
  function fmtWin(w){ const f=s=>{const d=new Date(s);return d.toLocaleString("en-IN",{month:"short",year:"numeric"});};
    return f(w.start_iso)+" – "+f(w.end_iso); }

  // ── engine facts (fetched once per chart, reused by both products) ──────────
  async function getFacts() {
    const cd = window.currentData;
    if (!cd || !cd.chart) throw new Error("Generate your chart first.");
    const cid = window.AI_chartId ? window.AI_chartId() : "";
    if (_facts && _factsChartId === cid) { window._extras = _extras; return _facts; }
    const res = await fetch("/api/facts", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chart: cd.chart, gender: cd.form?.gender || "unspecified" }),
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || "Engine unavailable.");
    _facts = data.facts; _factsChartId = cid;
    _extras = data.extras || null; window._extras = _extras;
    return _facts;
  }
  const byId = (facts, id) => facts.find(f => f.module_id === id);

  // ── Word (.doc) export: HTML-as-doc, opens in Word/Google Docs, editable for
  //    translation. Zero dependencies. ──
  function esc4doc(s){ return String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }
  function exportWordDoc(fileBase, title, subtitle, sections, chartTableHtml, identityHtml, docFacts){
    try{
      sections = withTransitSection(sections, _domCtx && _domCtx.domainKey);
      sections = withPocketCard(sections, _domCtx && _domCtx.domainKey);
      const f0 = (window.currentData && window.currentData.form) || {};
      const cc = clientCode();
      const noteHtml = `<div style="background:#fbf6e6;border:1px solid #e2cf8f;border-radius:8px;padding:12px 14px;margin:14px 0">
        <p style="margin:0 0 8px;font-weight:bold;color:#8a6d1f">${esc4doc(SC("readTitle",READ_NOTE_TITLE))} <span style="color:#c0392b">${esc4doc(SC("readTag",READ_NOTE_TAG))}</span></p>
        <p style="margin:0 0 8px;font-weight:bold;color:#8a6d1f;font-size:10.5pt">${esc4doc(SC("readOpener",READ_NOTE_OPENER))}</p>
        ${SC("fullLines",READ_NOTE_LINES).map(l=>`<p style="margin:0 0 7px;line-height:1.45;font-size:10.5pt">${esc4doc(l)}</p>`).join("")}
      </div>
      <table style="width:100%;border-collapse:separate;border-spacing:6px;margin:4px 0 14px"><tr>${
        [["1","Snapshot","Your strengths, watch-points & inner blueprint"],
         ["2","Life Arc","How this area shifts, first half to second"],
         ["3","Timing","Past turns, now, and your prime future windows"],
         ["4","Act & Evidence","What you can change, and the chart sheet"]].map(s=>
         `<td valign="top" style="width:25%;background:#fdf9ef;border:1px solid #ecdcac;padding:8px 10px;text-align:center"><p style="margin:0;font-weight:bold;color:#b0821f;font-size:10pt">${s[0]} · ${esc4doc(s[1])}</p><p style="margin:4px 0 0;color:#6a6a6a;font-size:9pt;line-height:1.35">${esc4doc(s[2])}</p></td>`).join("")
      }</tr></table>`;
      let _wFirstSec = true;
      const _wBreak = `<br clear="all" style="mso-special-character:line-break;page-break-before:always">`;
      const bodyHtml = (sections||[]).map(sec=>{
        if(sec._divider){ return `<h1 style="color:#8a6d1f;border-bottom:2px solid #c9a84c;padding-bottom:4px;margin-top:28px">${esc4doc(sec.heading||"")}</h1>`; }
        // numbered section badge (+ page break before sections 2-4) and Appendix hard-break
        let pre = "";
        if(sec._sectionStart){
          // A4 — before the Snapshot (first section): page break + loud "Read this slowly" tip.
          pre = (_wFirstSec ? (SLOW_READ_TIP ? _wBreak + slowReadHtml() : "") : _wBreak) +
            `<p style="margin:14px 0 6px"><span style="background:#c9a84c;color:#ffffff;font-weight:bold;padding:1px 8px;font-size:11pt">&nbsp;${sec._sectionStart.n}&nbsp;</span> <span style="font-weight:bold;letter-spacing:.08em;color:#8a6d1f;font-size:10pt">${esc4doc(String(sec._sectionStart.label).toUpperCase())}</span></p>`;
          _wFirstSec = false;
        } else if(sec._hardBreak){ pre = _wBreak; } else if(sec._pageBreak){ pre = _wBreak; }  // A7: Planet Transitions on its own page
        const mkw = (s)=>esc4doc(s).replace(/\*\*([^*]+)\*\*/g,"<b>$1</b>").replace(/\*([^*]+)\*/g,"<em>$1</em>").replace(/\*/g,"");
        const lines = String(sec.body||"").split(/\n\s*\n|\n/).map(x=>x.trim()).filter(Boolean);
        let paras = "", whyBuf=[], ulBuf=[];
        const flushWhy=()=>{ if(!whyBuf.length)return;
          paras += `<div style="background:#fbf7e9;border:1px solid #e2cf8f;padding:7px 11px;margin:9px 0"><b style="color:#b0821f">WHY THIS READING</b><br>`+whyBuf.map(t=>`<i>${t}</i>`).join("<br>")+`</div>`; whyBuf=[]; };
        const flushUl=()=>{ if(!ulBuf.length)return; paras += `<ul>`+ulBuf.map(li=>`<li>${li}</li>`).join("")+`</ul>`; ulBuf=[]; };
        const TLW=(spec)=>{ const segs=spec.split("|").map(s=>s.trim()).filter(Boolean);
          const F={PAST:"#f3eee1",NOW:"#f6e7bf",NEXT:"#fdf9ef"};
          const td=segs.map(s=>{ const m=s.match(/^([A-Za-z ]+):\s*(.+)$/); const lbl=m?m[1].trim().toUpperCase():""; const txt=m?m[2].trim():s;
            return `<td valign="top" style="width:33%;background:${F[lbl]||"#f8f4e9"};border:1px solid #e2cf8f;padding:7px 9px"><p style="margin:0 0 4px;font-weight:bold;font-size:8pt;color:#8a6d1f">${esc4doc(lbl)}</p><p style="margin:0;font-size:9.5pt;line-height:1.4">${mkw(txt)}</p></td>`; }).join("");
          return `<table style="width:100%;border-collapse:collapse;margin:9px 0"><tr>${td}</tr></table>`; };
        lines.forEach(p=>{
          const TLm=p.replace(/\*/g,"").replace(/^\s*[-•]\s*/,"").trim().match(/^»\s*TIMELINE\s*\|(.+)$/i);
          if(TLm){ flushWhy(); flushUl(); paras += TLW(TLm[1]); }
          else if(/^\s*\**\s*»?\s*\**\s*DASHATABLE\b/i.test(p.replace(/^\s*[-•]\s*/,""))){ flushWhy(); flushUl(); paras += dashaTableHtml(docFacts); }
          else if(/^\s*\**\s*»?\s*\**\s*TRANSITTABLE\b/i.test(p.replace(/^\s*[-•]\s*/,""))){ flushWhy(); flushUl(); paras += (transitSectionHtml(_domCtx && _domCtx.domainKey) || ""); }
          else if(/^\s*\**\s*»?\s*\**\s*POCKETQR\b/i.test(p.replace(/^\s*[-•]\s*/,""))){ flushWhy(); flushUl(); paras += pocketCardHtml(); }
          else if(p.indexOf("» ")===0){ flushUl(); whyBuf.push(mkw(p.slice(2))); }
          else if(p.indexOf("### ")===0){ flushWhy(); flushUl(); paras += `<p style="margin:12px 0 4px;font-weight:bold;color:#b0821f;font-size:12pt">${mkw(p.slice(4))}</p>`; }
          else if(p.indexOf("- ")===0){ flushWhy(); ulBuf.push(mkw(p.slice(2))); }
          else if(p.indexOf("★ ")===0){ flushWhy(); flushUl(); paras += `<p style="margin:12px 0 10px;text-align:left"><span style="font-size:8.5pt;font-weight:bold;letter-spacing:.08em;color:#b0821f">★ THEME TO HOLD &nbsp;</span><span style="font-weight:bold;font-size:11.5pt;color:#3c3014">${mkw(p.slice(2))}</span></p>`; }
          else { flushWhy(); flushUl(); paras += `<p style="margin:0 0 10px;line-height:1.5;text-align:left">${mkw(p)}</p>`; }
        });
        flushWhy(); flushUl();
        return pre + `<h2 style="color:#b0821f;margin:18px 0 8px">${esc4doc(sec.heading||"")}</h2>${paras}`;
      }).join("");
      const doc = `<!DOCTYPE html><html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>${esc4doc(title)}</title></head><body style="font-family:Calibri,Arial,sans-serif;color:#282828;font-size:11pt"><div style="text-align:center;margin-bottom:6px"><span style="color:#c9a84c;font-size:20pt;font-weight:bold">AstroIndicators</span></div><h1 style="text-align:center;margin:2px 0">${esc4doc(title)}</h1>${subtitle?`<p style="text-align:center;color:#666;margin:2px 0">${esc4doc(subtitle)}</p>`:""}<p style="text-align:center;color:#666;font-size:9pt">${esc4doc(fmtDOB(f0.dob,f0.tob)||"")} \u00b7 ${esc4doc(f0.place||"")}${cc?" \u00b7 Client ID "+esc4doc(cc):""}</p>${identityHtml?`<p style="text-align:center;margin:8px 0">${identityHtml}</p>`:""}<hr style="border:none;border-top:1px solid #c9a84c">${noteHtml}${chartTableHtml||""}${bodyHtml}<hr style="border:none;border-top:1px solid #ddd;margin-top:24px"><p style="font-size:8pt;color:#888;font-style:italic">${esc4doc(SC("wordDisc","This report is educational and self-reflective, offering indicative astrological insight, not professional advice or a guarantee of outcomes. Health-related content is not medical advice."))} \u00a9 2026 AstroIndicators \u00b7 astroindicators.com</p></body></html>`;
      // Real .docx (not HTML-renamed-.doc): opens correctly on phones and in Google Translate \u2192 Documents.
      window.AI_DOCX.downloadHTML(doc, fileBase + ".docx");
    }catch(e){ alert("Sorry \u2014 the Word file could not be generated. Please try the PDF instead."); }
  }
  // Owner view: the on-screen "Read in" translator is owner-only (B4); customers translate the
  // downloaded file instead (B5). Detected from the locally-stored owner key.
  function _isOwner(){ try{ return !!(localStorage.getItem("ai_owner_key")||"").trim(); }catch(e){ return false; } }
  function wireDownloadDropdown(onPdf, onWord){
    const btn = $("dlBtn"), menu = $("dlMenu");
    if(btn) btn.onclick = (e)=>{ e.stopPropagation(); if(menu) menu.style.display = (menu.style.display==="block"?"none":"block"); };
    const pdf = $("dlPdf"), word = $("dlWord");
    if(pdf) pdf.onclick = ()=>{ if(menu)menu.style.display="none"; onPdf(); };
    if(word) word.onclick = ()=>{ if(menu)menu.style.display="none"; onWord(); };
    document.addEventListener("click", ()=>{ if(menu) menu.style.display="none"; });
  }
  // Convert LAMP's module-format sections+facts into {heading,body} for Word export.
  function lampSectionsToWord(sections, facts){
    const out = [];
    let lastCat = null;
    for(const sec of (sections||[])){
      const f = byId(facts, sec.module_id); if(!f) continue;
      const cat = (typeof CATEGORY_LABEL!=="undefined" && CATEGORY_LABEL[f.category]) || f.category || "";
      if(cat && cat!==lastCat){ out.push({ _divider:true, heading:cat }); lastCat=cat; }
      let body = String(sec.narrative||"");
      const meta = [];
      if(f.band) meta.push(String(f.band).replace(/_/g," "));
      if(f.confidence!=null) meta.push(f.confidence+"% confidence");
      if(meta.length) body = "("+meta.join(" · ")+")\n\n"+body;
      const win = f.timing_windows && f.timing_windows[0];
      if(win){ try{ body += "\n\nTiming — "+(win.label||"")+": "+fmtWin(win); }catch(_){}}
      out.push({ heading: sec.heading||"", body });
    }
    return out;
  }

  // Shared "how to read + translate" note — placed at the start of every report
  // (flipbook, PDF, Word, LAMP) to lower the barrier for non-astrology readers.
  const READ_NOTE_TITLE = "How to read this report";
  const READ_NOTE_TAG = "(Important)";
  const READ_NOTE_OPENER = "New to astrology? You don't need to know any of it — here's all it takes:";
  const READ_NOTE_LINES = [
    "No knowledge needed. It names a few traditional things (planets, houses, the D1/D9/D10 charts), but the meaning is always written in plain words — just read it straight through.",
    "The small gold 'Why this reading' boxes hold the chart detail underneath, there only if you're curious — skip them and the plain text still carries the full insight. Each section ends with a short theme to carry with you.",
    "Where two or three charts independently agree, trust those points most. Take your time — it deepens as you return to it."
  ];
  // Note: the on-screen "Read in" language menu is a web-only control, so it is deliberately NOT
  // mentioned here — READ_NOTE_LINES feeds the static PDF and Word exports, where no such menu exists.
  // Flipbook 'How to read' page (tightened; the fixed-height page can't hold the full note).
  const SHORT_LINES = [
    "This is a detailed Vedic reading. It names a few traditional terms (planets, houses, D1/D9/D10), but you never need to understand them — the meaning is always written in plain words.",
    "Read it straight through: the plain text carries the insight, and the small gold 'Why this reading' boxes hold the chart detail underneath — skip them unless you're curious. Each section ends with a short theme to carry with you.",
    "Where two or three charts independently agree, the signal is most reliable. Take your time — it deepens as you return to it.",
    "Prefer your own language? Upload the PDF to Google Translate (choose the Documents tab) for a formatted copy — or to ChatGPT, Claude or Gemini for a natural translation or summary in your language.",
    "A mirror for reflection, not a verdict. Read it gently."
  ];

  // ── A4 — "Read this slowly" micro-tip (loud) + page break before the Snapshot. Reversible via
  //    SLOW_READ_TIP. Applied to the linear PDF and Word (where a fast reader skips past it); the
  //    flipbook already gives "How to read" its own page. No engine / writer change.
  const SLOW_READ_TIP  = true;
  const SLOW_READ_HEAD = "Read this slowly.";
  const SLOW_READ_BODY = "Where something isn't clear at first, read it again — this report rewards a second pass more than a fast one. There's no rush; it's yours to keep.";
  function slowReadHtml(){
    return `<div style="margin:16px 0;padding:16px 18px;background:#fbf3dc;border:1px solid #e3cf8f;border-radius:9px;text-align:center"><div style="font-weight:800;color:#8a6d1f;font-size:1.22rem;margin-bottom:5px">${SLOW_READ_HEAD}</div><div style="color:#4a3d1a;font-size:.95rem;line-height:1.55">${SLOW_READ_BODY}</div></div>`;
  }
  function drawSlowReadTip(doc, M, CW){
    // jsPDF centred big-font tip. Caller sets y via newPage first; returns the new y.
    const GOLD=[138,109,31], INKC=[74,61,26];
    const headLines = doc.splitTextToSize(SLOW_READ_HEAD, CW-40);
    const bodyLines = doc.splitTextToSize(SLOW_READ_BODY, CW-70);
    let yy = 150;
    doc.setFont("helvetica","bold"); doc.setFontSize(20); doc.setTextColor(...GOLD);
    headLines.forEach(l=>{ doc.text(l, M+CW/2, yy, {align:"center"}); yy+=24; });
    yy += 8;
    doc.setFont("helvetica","normal"); doc.setFontSize(12.5); doc.setTextColor(...INKC);
    bodyLines.forEach(l=>{ doc.text(l, M+CW/2, yy, {align:"center"}); yy+=18; });
    doc.setFontSize(11); doc.setTextColor(...INKC);
    return yy + 20;
  }

  function readNotePage(pnum){
    // Localised when a language is active (SC falls back to English).
    const lines = SC("shortLines", SHORT_LINES);
    return `<div class="pg"><div class="kick">${esc(SC("readKick","How to Read This"))}</div><div class="rule"></div>
      <h2 style="font-size:1.28rem">${esc(SC("readTitle",READ_NOTE_TITLE))} <span style="color:#c0392b;font-size:.78em">${esc(SC("readTag",READ_NOTE_TAG))}</span></h2>
      <div class="bd" style="font-size:.95rem;line-height:1.6">
        <p style="margin:0 0 10px;font-weight:600;color:#8a6d1f;font-size:1rem">${esc(SC("readOpener",READ_NOTE_OPENER))}</p>
        ${lines.map(l=>`<p style="margin:0 0 9px">${esc(l)}</p>`).join("")}
      </div>
      ${roadmapHtml()}
      <span class="pnum">${pnum}</span></div>`;
  }

  // ── 4-step reading roadmap — a fixed, domain-agnostic signpost so the reader knows the shape of
  //    the report before diving in. Self-contained inline styles (no CSS-file dependency), wraps on
  //    narrow pages. Localised via SC with English fallbacks.
  function roadmapHtml(){
    const steps = [
      ["🧭", SC("roadS1","Snapshot"),  SC("roadS1d","Your strengths, watch-points & inner blueprint")],
      ["🌓", SC("roadS2","Life Arc"),  SC("roadS2d","How this area shifts, first half to second")],
      ["⏳", SC("roadS3","Timing"),    SC("roadS3d","Past turns, now, and your prime future windows")],
      ["✅", SC("roadS4","Act & Evidence"),SC("roadS4d","What you can change, and the chart sheet")]
    ];
    const card = (ic,lb,ds,i)=>`<div style="flex:1 1 120px;min-width:120px;background:#fdf9ef;border:1px solid #ecdcac;border-radius:9px;padding:9px 11px;text-align:center">
      <div style="font-size:18px;line-height:1">${ic}</div>
      <div style="font-weight:800;color:var(--ai-gold,#b0821f);font-size:12px;margin-top:3px;letter-spacing:.02em">${i} · ${esc(lb)}</div>
      <div style="font-size:11px;color:#6a6a6a;margin-top:3px;line-height:1.35">${esc(ds)}</div></div>`;
    return `<div style="display:flex;gap:9px;flex-wrap:wrap;margin:14px 0 2px">${steps.map((s,i)=>card(s[0],s[1],s[2],i+1)).join("")}</div>`;
  }

  // B5 — customer translation route (the on-screen translator is owner-only now).
  const TRANSLATE_TIP = `💡 To read this in your language: upload the <b>PDF</b> to <b>Google Translate</b> (choose the <b>Documents</b> tab) for a formatted copy — or upload it to <b>ChatGPT, Claude or Gemini</b> and ask it to translate or summarise sections into your language.`;
  function downloadDropdownHTML(hasPicker){
    const wordSub = hasPicker ? "" : ` <span class="dl-sub">(for translation)</span>`;
    const pickerTip = `💡 To read this in another language, pick your language from the <b>Read in</b> menu above — it translates the whole report in context. <b>Word</b> downloads in the language you've chosen; the <b>PDF</b> stays in English.`;
    return `<div style="text-align:center" class="dl-col">
      <div id="dlWrap" class="dl-wrap"><button id="dlBtn" class="pp-pay">Download <span style="font-size:.8em">\u25be</span></button><div id="dlMenu" class="dl-menu">${(_reportLang==="EN")?'<button id="dlPdf" class="dl-item">PDF</button>':''}<button id="dlWord" class="dl-item">Word${wordSub}</button></div></div>
      <div class="dl-tip">${hasPicker ? pickerTip : TRANSLATE_TIP}</div>
    </div>`;
  }


  // ── personalization strip: proves the reading is keyed to THEIR birth data ──
  function fmtDOB(dob, tob) {
    try {
      const [y,m,d] = dob.split("-").map(Number);
      const dt = new Date(Date.UTC(y, m-1, d));
      const day = dt.toLocaleDateString("en-IN", { day:"numeric", month:"long", year:"numeric", timeZone:"UTC" });
      let t = "";
      if (tob) { const [hh,mm] = tob.split(":").map(Number);
        const ap = hh >= 12 ? "PM" : "AM"; const h12 = ((hh + 11) % 12) + 1;
        t = h12 + ":" + String(mm).padStart(2,"0") + " " + ap; }
      return t ? day + " at " + t : day;
    } catch (e) { return dob || ""; }
  }
  function readerName() {
    const f = (window.currentData && window.currentData.form) || {};
    return (f.callName || f.name || "").trim();
  }
  function renderPersonalStrip() {
    const f = (window.currentData && window.currentData.form) || {};
    const dob = f.dob || (document.getElementById("inputDOB")||{}).value || "";
    const tob = f.tob || (document.getElementById("inputTOB")||{}).value || "";
    const place = f.place || (document.getElementById("inputPlaceDisplay")||{}).value || "";
    if (!dob) return;
    const html = `<div class="pp-personal-lead">This reading is calculated from your birth details:</div>
      <div class="pp-personal-line"><b>${esc(fmtDOB(dob, tob))}</b></div>` +
      (place ? `<div class="pp-personal-line"><b>${esc(place)}</b></div>` : "");
    ["liPersonal","iccPersonal"].forEach(id => { const el = $(id); if (el) el.innerHTML = html; });
  }

  // ── HOOK & BLUR teaser (free layer on both product tabs) ────────────────────
  function teaserCard(f, hookLine) {
    const win = f.timing_windows[0];
    return `
    <div class="pp-card">
      <div class="pp-band pp-band-${esc(f.intensity.toLowerCase())}">${esc(f.band.replace(/_/g," "))}</div>
      <div class="pp-q">${esc(f.question)}</div>
      <div class="pp-teaser">${esc(f.teaser)}</div>
      <div class="pp-blur-wrap">
        <div class="pp-blurred">
          ${win ? `<div>◈ ${esc(win.label)}: <b>${esc(fmtWin(win))}</b></div>` : ""}
          <div>◈ ${esc(f.proactive_step.slice(0, 55))}…</div>
        </div>
        <div class="pp-blur-hook">${esc(hookLine)}</div>
      </div>
    </div>`;
  }

  function renderTeasers() {
    renderPersonalStrip();
    getFacts().then(facts => {
      const li = $("liTeasers");
      if (li) li.innerHTML = ["MOD-CAREER-BIZEMP","MOD-WEALTH-DHANA","MOD-MARRIAGE-LIFE","MOD-MOBILITY-BHAGYODAYA"]
        .map(id => byId(facts, id)).filter(Boolean)
        .map(f => teaserCard(f, "Your timing windows and action plan are in the full report")).join("");
      const ic = $("iccPicker");
      if (ic) ic.innerHTML = ICC_TEN.map((t,i) => {
        const f = byId(facts, t.id); if (!f) return "";
        return `<label class="icc-pick"><input type="checkbox" data-mid="${t.id}" onchange="AI_iccLimit(this)">
          <span class="icc-num">${i+1}</span>
          <span class="icc-q">${esc(t.q)}<em class="icc-hint">${esc(f.teaser)}</em></span></label>`;
      }).join("");
    }).catch(e => {
      const msg = `<div class="pp-empty">${esc(e.message)}</div>`;
      if ($("liTeasers")) $("liTeasers").innerHTML = msg;
      if ($("iccPicker")) $("iccPicker").innerHTML = msg;
    });
  }
  window.AI_renderPaidTeasers = renderTeasers;
  window.AI_restoreICC = restoreICC;

  window.AI_iccLimit = function (box) {
    const checked = document.querySelectorAll("#iccPicker input:checked");
    if (checked.length > 3) { box.checked = false; return; }
    const btn = $("iccPayBtn");
    if (btn) btn.textContent = checked.length === 3
      ? `Reveal my 3 answers — ₹${price("icc",499)}`
      : `Pick ${3-checked.length} more question${checked.length===2?"":"s"}`;
    if (btn) btn.disabled = checked.length !== 3;
  };

  // ── narrator call ───────────────────────────────────────────────────────────
  async function narrate(kind, facts) {
    const res = await fetch("/api/indicate", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, facts }),   // no name: books cache per chart, not per person
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || "Narrator unavailable.");
    return data.result;
  }

  // ── product 1: Life Indicators flipbook ─────────────────────────────────────
  async function buildLifeIndicators() {
    const host = $("liBook"); if (!host) return;
    host.innerHTML = `<div class="pp-empty">Reading your chart and writing your report.<br>
      <span style="display:inline-block;margin:10px 0;padding:5px 16px;background:rgba(201,168,76,0.16);border:1px solid rgba(201,168,76,0.6);border-radius:999px;color:#c9a84c;font-weight:700;font-size:1.03em">⏱ This usually takes 1–2 minutes</span><br>
      Please keep this page open — it is built once, then saved so it re-opens instantly.</div>`;
    // Bring the progress message into view — after payment the page is often
    // scrolled elsewhere, leaving the user staring at a seemingly frozen screen.
    // rAF lets the DOM paint the message first, then we scroll to it.
    try {
      requestAnimationFrame(function () {
        host.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    } catch (e) {
      try { host.scrollIntoView(); } catch (_) {}
    }
    try {
      const facts = await getFacts();
      const cid = window.AI_chartId();
      // cache first — a paid book is built once per chart, ever
      const cached = await srv({ action:"fetch", chartId: cid, item:"lifeIndicators", lang:"en" });
      let sections = cached && cached.sections;
      if (!sections) {
        const ordered = BOOK_ORDER.map(id => byId(facts, id)).filter(Boolean);
        const out = await narrate("report_section", ordered);
        sections = out.sections || [];
        srv({ action:"store", chartId: cid, item:"lifeIndicators", lang:"en", sections,
              paymentId: (window.AI_lastPayment && window.AI_lastPayment.lifeIndicators) || null });
      }
      renderFlipbook(host, sections, facts);
    } catch (e) { host.innerHTML = `<div class="pp-empty">${esc(e.message)}</div>`; }
  }

  // ═══ DOMAIN REPORTS (Career, Marriage, …) — API-written, same flipbook shell ═══
  // Shared flipbook state (used by both LAMP and domain reports).
  let _book = { pages: [], idx: 0, animating: false, target: 0, meta: "" };
  const DOMAIN_KEYS = ["self","career","siblings","mother","children","health","marriage","wealth","fortune","foreign"];
  const DOMAIN_LABELS = {
    self:"Self & Character", career:"Career", siblings:"Siblings & Courage",
    mother:"Mother & Home", children:"Children & Progeny", health:"Health, Vitality & Well-Being", marriage:"Marriage", wealth:"Wealth, Assets & Financial Flow", fortune:"Father, Fortune & Life Purpose", foreign:"Foreign Settlement & Global Life",
    // Owner-only display label; deliberately NOT in DOMAIN_KEYS, so it never appears in the public catalog.
    exempted:"Exempted"
  };
  const DOMAIN_ITEM = (k) => "domain_" + k;   // paid_reports item string per domain

  // Discount-code widget: validates a code (server-side preview) and remembers it
  // on window._ai_disc so EVERY purchase (LAMP, domains, bundle) picks it up via
  // window.AI_getDiscountCode, which payments.js reads. The price is always
  // recomputed server-side in order.js — the browser never sets the amount.
  window.AI_getDiscountCode = function () { return window._ai_disc || ""; };
  function wireDiscountWidget(wrap) {
    const inp = wrap.querySelector("#aiDiscInput");
    const applyBtn = wrap.querySelector("#aiDiscApply");
    const msg = wrap.querySelector("#aiDiscMsg");
    function setApplied(code, label, confirmed) {
      window._ai_disc = code || "";
      window._ai_disc_ok = !!(code && confirmed);
      if (inp) { inp.value = code || ""; inp.readOnly = !!code; }
      if (applyBtn) applyBtn.textContent = code ? "Remove" : "Apply";
      if (msg) { msg.style.color = code ? "#1a7f4b" : "#888"; msg.textContent = code ? ("\u2713 " + (label || "Discount applied") + " \u2014 shown at payment, on any report.") : ""; }
    }
    async function validate(code) {
      const res = await fetch("/api/order", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ discountCode: code, preview: true }) });
      const d = await res.json().catch(() => ({}));
      return { ok: res.ok && d && d.valid && d.discount, label: d && d.discount && d.discount.label, error: d && d.error };
    }
    if (!applyBtn) return;
    // A code carried in from the ?disc= link (or a prior render) — confirm it once.
    if (window._ai_disc && !window._ai_disc_ok) {
      const pending = window._ai_disc;
      if (msg) { msg.style.color = "#888"; msg.textContent = "Checking your code\u2026"; }
      validate(pending).then(function (v) {
        if (v.ok) setApplied(pending, v.label, true);
        else { setApplied("", "", false); if (msg) { msg.style.color = "#c0392b"; msg.textContent = v.error || "That discount code is no longer valid."; } }
      }).catch(function () { setApplied("", "", false); });
    }
    applyBtn.onclick = async () => {
      if (window._ai_disc) { setApplied("", "", false); return; }        // Remove
      const code = ((inp && inp.value) || "").trim();
      if (!code) { if (msg) { msg.style.color = "#c0392b"; msg.textContent = "Enter a code first."; } return; }
      applyBtn.disabled = true; if (msg) { msg.style.color = "#888"; msg.textContent = "Checking\u2026"; }
      try {
        const v = await validate(code);
        if (v.ok) setApplied(code, v.label, true);
        else if (msg) { msg.style.color = "#c0392b"; msg.textContent = v.error || "This code is not valid."; }
      } catch (e) { if (msg) { msg.style.color = "#c0392b"; msg.textContent = "Couldn\u2019t check the code. Please try again."; } }
      applyBtn.disabled = false;
    };
  }

  // OWNER-ONLY preview toggle: when true, domain reports are fetched as the CLIENT edition (no
  // owner key, no shared cache) so the owner can see exactly what a paying customer receives.
  let _previewAsCustomer = false;
  // Translation helpers for the JS-rendered picker: T(key, englishFallback) returns
  // the current-language string; Tr(...) also fills {n}/{p}/{s} placeholders.
  // The picker is re-rendered on a language switch (window.AI_renderDomainPicker),
  // so these resolve to the active language every time.
  function T(k, fb) { try { const v = window.t && window.t(k); return (v && v !== k) ? v : fb; } catch (e) { return fb; } }
  function Tr(k, fb, repl) { let s = T(k, fb); if (repl) for (const p in repl) s = s.split("{" + p + "}").join(repl[p]); return s; }

  function renderDomainPicker() {
    const wrap = $("domainPicker"); if (!wrap) return;
    try { var _u = new URLSearchParams(location.search).get("disc"); if (_u && !window._ai_disc) { window._ai_disc = _u.trim().toUpperCase(); window._ai_disc_ok = false; } } catch (e) {}
    const ready = !!(window.currentData && window.currentData.chart);
    if (!ready) { wrap.innerHTML = `<div class="pp-empty">${esc(T("pp_empty_chart","Generate your chart first (Birth Data tab)."))}</div>`; return; }
    const P = price;
    const DOMAIN_BLURB = {
      self:"Your soul, character, and life-direction — read from D1 and D9.",
      career:"Career path, timing, and direction — confirmed by the D10 chart.",
      siblings:"Siblings, courage, and initiative — confirmed by the D3 chart.",
      mother:"Mother, home, and inner security — confirmed by the D4 chart.",
      children:"Children, creativity, and progeny — confirmed by the D7 chart.",
      health:"Health, vitality, and resilience — read from D1 (6th & 8th) and D9.",
      marriage:"Marriage, partnership, and timing — confirmed by the D9 chart.",
      wealth:"Wealth, assets, and financial flow — read from D2 (Hora), D4, and D9.",
      fortune:"Fortune, father, and life purpose — read from the 9th house with the D12 (Dwadashamsha) and D9.",
      foreign:"Foreign settlement and global life — read from the 4-9-12 triangle with the D4, D9, D10 and D12.",
    };
    // ── BUNDLE / CART ─────────────────────────────────────────────────────────
    // Any 3 → ₹2,999 · any 4 → ₹3,699 (volume tiers, mirrored server-side in
    // order.js). The three thematic packs are ready-made any-4 selections.
    const PACKS = {
      family:    { label: T("pack_family","Settlement & Family"), keys: ["marriage", "children", "mother", "wealth"], badge: T("pack_badge_popular","Most Popular") },
      global:    { label: T("pack_global","Global & Career"),     keys: ["career", "wealth", "foreign", "fortune"],  badge: T("pack_badge_pros","Pros & NRIs") },
      wellbeing: { label: T("pack_wellbeing","Self & Wellbeing"), keys: ["self", "health", "siblings", "fortune"],   badge: "" },
    };
    const CLIENT_TIER = { 0: 0, 1: 1199, 2: 2398, 3: 2999, 4: 3699 };
    const bundlePriceClient = (n) => { if (n <= 4) return CLIENT_TIER[n] || 0; const p = Math.floor(n / 4), r = n % 4; return p * 3699 + (CLIENT_TIER[r] || 0); };
    const bundleCard = `
      <div class="ai-bundle-builder">
        <div class="icc-q">${esc(T("bundle_q","Build a bundle & save"))}</div>
        <span class="icc-hint">${T("bundle_hint","Tick <b>any 3 reports for ₹2,999</b> or <b>any 4 for ₹3,699</b> below — or start from a ready-made pack:")}</span>
        <div class="ai-packs">
          ${Object.keys(PACKS).map(p => `<button type="button" class="ai-pack-btn" data-pack="${p}">${PACKS[p].badge ? `<span class="ai-pack-badge">${esc(PACKS[p].badge)}</span>` : ""}<b>${esc(PACKS[p].label)}</b><span class="ai-pack-sub">${esc(T("pack_sub","4 reports · ₹3,699"))}</span></button>`).join("")}
        </div>
        <div class="ai-bundle-top" id="aiBundleTop" style="display:none">
          <span class="ai-bundle-top-info" id="aiBundleTopInfo"></span>
          <button type="button" class="ai-bundle-clear" id="aiBundleClear">${esc(T("bar_clear","Clear"))}</button>
        </div>
      </div>`;
    // Transit Reports — three focused, period-scoped products (Saturn, Jupiter,
    // Rahu–Ketu). Each is tied to that planet's current sign-transit and refreshes
    // ~60 days before it moves; ₹499 each, all three for ₹999.
    const trUnit = P("transit_saturn", 499);
    const trBundle = P("transit_bundle", 999);
    const TRANSITS = [
      { planet: "saturn",   item: "transit_saturn",   glyph: "♄", label: T("tr_label_saturn","Saturn Transit"),
        blurb: T("tr_blurb_saturn","Where Saturn stands for you now — Sade Sati, Kantaka or Ashtama if one is live — with the dates and what this stretch asks of you.") },
      { planet: "jupiter",  item: "transit_jupiter",  glyph: "♃", label: T("tr_label_jupiter","Jupiter Transit"),
        blurb: T("tr_blurb_jupiter","Jupiter's year ahead — the houses it blesses with its aspect, and the growth and openings to make the most of.") },
      { planet: "rahuketu", item: "transit_rahuketu", glyph: "☊", label: T("tr_label_rahuketu","Rahu–Ketu Transit"),
        blurb: T("tr_blurb_rahuketu","The nodal axis — where life pulls you (Rahu) and where to let go (Ketu), read from both your Moon and your ascendant.") },
    ];
    const transitBlock = `
      <div class="ai-transit-sec" style="margin-top:20px;border-top:1px solid rgba(201,168,76,.28);padding-top:16px">
        <div class="icc-q" style="font-size:16px">${esc(T("tr_title","Transit Reports"))} <span style="background:#2e7dff;color:#fff;font-size:10px;font-weight:800;padding:1px 7px;border-radius:999px;vertical-align:middle;letter-spacing:.03em">LIVE</span></div>
        <span class="icc-hint">${T("tr_hint","Your live road ahead, one slow planet at a time. Each reading covers that planet's current transit and refreshes about 60 days before it moves — so you always read the latest. <b>₹499 each · all three for ₹999</b>.")}</span>
        ${TRANSITS.map(t => { const _u = unlockedHere(t.item); return `
        <div class="icc-pick" data-transit="${t.planet}" style="margin-top:10px;border:1px solid rgba(46,125,255,.28);background:rgba(46,125,255,.045)">
          <input type="checkbox" class="ai-tcart-cb" data-tcart="${t.item}" aria-label="Add ${esc(t.label)} to the transit bundle"${_u ? " disabled" : ""}>
          <div class="icc-num" style="color:#2e7dff">${t.glyph}</div>
          <div style="flex:1">
            <div class="icc-q">${esc(t.label)}</div>
            <span class="icc-hint">${esc(t.blurb)}</span>
          </div>
          <button class="pp-pay${_u ? " pp-open" : ""}" data-transit-buy="${t.planet}" style="flex:0 0 auto">${_u ? esc(T("btn_open","Open")) : "₹" + trUnit}</button>
        </div>`; }).join("")}
        <div class="ai-bundle-bar" id="aiTransitBar"><div class="ai-bundle-info" id="aiTransitInfo">${esc(T("tr_bar_hint","Tick all three to bundle for ₹999."))}</div><button type="button" class="pp-pay" id="aiTransitBuy" disabled>${esc(T("bar_bundle","Bundle"))}</button></div>
      </div>`;
    const _dc = window._ai_disc || "";
    const discWidget = `
      <div class="ai-disc-wrap" style="border:1px dashed rgba(201,168,76,.55);border-radius:10px;padding:10px 12px;margin:0 0 12px;background:rgba(201,168,76,.05)">
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          <span style="font-weight:600;color:var(--ai-gold,#b0821f);font-size:13px">${esc(T("disc_have","Have a discount code?"))}</span>
          <input id="aiDiscInput" type="text" placeholder="AI-SAVE-XXXX-XXXX" value="${esc(_dc)}" ${_dc?"readonly":""} style="flex:1;min-width:150px;padding:6px 10px;border:1px solid #d8cba8;border-radius:7px;font-size:13px;text-transform:uppercase">
          <button id="aiDiscApply" class="pp-pay ghost" style="flex:0 0 auto">${_dc?esc(T("disc_remove","Remove")):esc(T("disc_apply","Apply"))}</button>
        </div>
        <div id="aiDiscMsg" style="font-size:12px;margin-top:6px;color:${_dc?"#1a7f4b":"#888"}">${_dc?esc(T("disc_applied","\u2713 Code applied \u2014 your discount is shown at payment, on any report.")):""}</div>
      </div>`;
    wrap.innerHTML = discWidget + bundleCard + DOMAIN_KEYS.map(k => {
      const _unl = unlockedHere(DOMAIN_ITEM(k));
      const _lbl = T("dom_label_" + k, DOMAIN_LABELS[k]);
      const _blurb = T("dom_blurb_" + k, DOMAIN_BLURB[k] || "");
      return `
      <div class="icc-pick" data-domain="${k}">
        <input type="checkbox" class="ai-cart-cb" data-cart="${k}" aria-label="${esc(_lbl)}"${_unl ? " disabled" : ""}>
        <div class="icc-num">\u2726</div>
        <div style="flex:1">
          <div class="icc-q">${esc(_lbl)} ${esc(T("dom_suffix","Blueprint"))}</div>
          <span class="icc-hint">${esc(_blurb)}</span>
        </div>
        <button class="pp-pay${_unl ? " pp-open" : ""}" data-domain-buy="${k}" style="flex:0 0 auto">${_unl ? esc(T("btn_open","Open")) : "\u20B9" + P(DOMAIN_ITEM(k),1199)}</button>
      </div>`; }).join("")
      + `<div class="ai-bundle-bar" id="aiBundleBar"><div class="ai-bundle-info" id="aiBundleInfo">${esc(T("bar_hint_0","Tick 3+ reports above to bundle & save."))}</div><button type="button" class="pp-pay" id="aiBundleBuy" disabled>${esc(T("bar_bundle","Bundle"))}</button></div>`
      + transitBlock;
    // OWNER-ONLY: the Exempted preventive-care & vigilance module. Rendered ONLY when the owner key is
    // present in THIS browser; never part of DOMAIN_KEYS, so a public visitor never sees or buys it.
    let _ownerHere=false; try{ _ownerHere = !!(localStorage.getItem("ai_owner_key")||"").trim(); }catch(e){}
    if (_ownerHere) {
      // Owner-only: "Preview as customer" switch. When ON, opening any domain below renders the
      // CLIENT edition (no owner key, no cache) — exactly what a paying customer sees.
      const tgl = document.createElement("label");
      tgl.style.cssText = "display:flex;align-items:center;gap:9px;margin:0 0 12px;padding:9px 13px;border:1px solid #c9a84c;border-radius:9px;background:rgba(201,168,76,.09);font-size:13px;line-height:1.4;cursor:pointer";
      tgl.innerHTML = `<input type="checkbox" id="aiAsCustomer" ${_previewAsCustomer?"checked":""} style="width:16px;height:16px;flex:0 0 auto"> <span><b>Preview as customer edition</b> — then open any domain below to see exactly what a paying customer receives (owner-only strands removed, trimmed length). Owner only; turn off to return to the full owner edition.</span>`;
      wrap.insertBefore(tgl, wrap.firstChild);
      const _cb = tgl.querySelector("#aiAsCustomer");
      if (_cb) _cb.onchange = () => { _previewAsCustomer = _cb.checked; };
      const exCard = document.createElement("div");
      exCard.className = "icc-pick";
      exCard.setAttribute("data-domain","exempted");
      exCard.style.cssText = "border:1.5px dashed #9b7fb0;background:rgba(155,127,176,.07)";
      exCard.innerHTML = `
        <div class="icc-num" style="color:#9b7fb0">⛨</div>
        <div style="flex:1">
          <div class="icc-q">Exempted <span style="background:#9b7fb0;color:#fff;font-size:10px;font-weight:800;padding:1px 7px;border-radius:999px;vertical-align:middle;letter-spacing:.03em">OWNER ONLY</span></div>
          <span class="icc-hint">Confidential preventive-care &amp; vigilance for consultation — screening foci and preventive-care windows. View-only, no download. Hidden from the public report.</span>
        </div>
        <button class="pp-pay ghost" id="exemptedOpenBtn" style="flex:0 0 auto">Open</button>`;
      wrap.appendChild(exCard);
      const exBtn = exCard.querySelector("#exemptedOpenBtn");
      if (exBtn) exBtn.onclick = () => openDomainReport("exempted");
    }
    wireDiscountWidget(wrap);

    // ── Bundle cart: selection → live tiered price → checkout ──
    const _cart = new Set();
    const bar     = wrap.querySelector("#aiBundleBar");
    const barInfo = wrap.querySelector("#aiBundleInfo");
    const barBuy  = wrap.querySelector("#aiBundleBuy");
    const bTop     = wrap.querySelector("#aiBundleTop");     // live total at the top (visible while ticking)
    const bTopInfo = wrap.querySelector("#aiBundleTopInfo");
    const bClear   = wrap.querySelector("#aiBundleClear");   // one-click reset of the whole selection
    function updateBundleBar() {
      const n = _cart.size, pr = bundlePriceClient(n), save = n * 1199 - pr;
      if (n < 2) {
        if (bar) bar.classList.remove("active");
        if (barInfo) barInfo.innerHTML = n === 0
          ? esc(T("bar_hint_0","Tick 3+ reports above to bundle & save."))
          : esc(T("bar_hint_1","1 selected — add 2 more for the ₹2,999 bundle."));
        if (barBuy) { barBuy.disabled = true; barBuy.textContent = T("bar_bundle","Bundle"); }
      } else {
        if (bar) bar.classList.add("active");
        if (barInfo) barInfo.innerHTML = `<b>${n} ${esc(T("bar_reports","reports"))}</b> · ₹${pr}` + (save > 0 ? ` <span class="ai-save">${esc(Tr("bar_save","save ₹{s}",{s:save}))}</span>` : "");
        if (barBuy) { barBuy.disabled = false; barBuy.textContent = Tr("bar_buy","Buy {n} for ₹{p}",{n:n,p:pr}); }
      }
      // Top live total + Clear — so the price is visible the moment you tick, without scrolling.
      if (bTop) bTop.style.display = n >= 1 ? "flex" : "none";
      if (bTopInfo) bTopInfo.innerHTML = n >= 1
        ? `<b>${esc(Tr("bar_selected","{n} selected",{n:n}))}</b> · ₹${pr}` + (save > 0 ? ` <span class="ai-save">${esc(Tr("bar_save","save ₹{s}",{s:save}))}</span>` : "")
        : "";
    }
    function setCart(keys) {
      _cart.clear(); keys.forEach(k => _cart.add(k));
      wrap.querySelectorAll(".ai-cart-cb").forEach(cb => { cb.checked = _cart.has(cb.getAttribute("data-cart")); });
      updateBundleBar();
      if (barBuy) barBuy.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
    wrap.querySelectorAll(".ai-cart-cb").forEach(cb => {
      cb.addEventListener("change", () => {
        const k = cb.getAttribute("data-cart");
        if (cb.checked) _cart.add(k); else _cart.delete(k);
        updateBundleBar();
      });
    });
    wrap.querySelectorAll(".ai-pack-btn").forEach(btn => {
      btn.addEventListener("click", () => { const p = PACKS[btn.getAttribute("data-pack")]; if (p) setCart(p.keys); });
    });
    if (bClear) bClear.onclick = () => {
      _cart.clear();
      wrap.querySelectorAll(".ai-cart-cb").forEach(cb => { cb.checked = false; });
      updateBundleBar();
    };
    if (barBuy) barBuy.onclick = () => { const keys = [..._cart]; if (keys.length >= 2) payThenRunBundle(keys); };
    updateBundleBar();

    wrap.querySelectorAll("[data-domain-buy]").forEach(btn => {
      const k = btn.getAttribute("data-domain-buy");
      if (k === "all") {
        btn.onclick = () => payThenRun("domain_all", bundlePrice, "All Seven Domains — Complete Blueprint", () => openAllDomainsReport());
      } else {
        btn.onclick = () => payThenRun(DOMAIN_ITEM(k), P(DOMAIN_ITEM(k),750),
          DOMAIN_LABELS[k] + " Blueprint", () => openDomainReport(k));
      }
    });

    // ── Transit products: single buys + the all-3 bundle ──
    const TR_LABEL = { saturn: "Saturn Transit", jupiter: "Jupiter Transit", rahuketu: "Rahu–Ketu Transit" };
    wrap.querySelectorAll("[data-transit-buy]").forEach(btn => {
      const planet = btn.getAttribute("data-transit-buy");
      const item = "transit_" + planet;
      btn.onclick = () => payThenRun(item, P(item, 499), TR_LABEL[planet] || "Transit Report", () => openTransitReport(planet));
    });
    const _tcart = new Set();
    const tbar = wrap.querySelector("#aiTransitBar");
    const tinfo = wrap.querySelector("#aiTransitInfo");
    const tbuy = wrap.querySelector("#aiTransitBuy");
    function updateTransitBar() {
      const n = _tcart.size;
      // Transit tiers: 1 = ₹499, 2 = ₹699, 3 = ₹999. KEEP IN SYNC with order.js.
      const price = n >= 3 ? P("transit_bundle", 999) : n === 2 ? 699 : n * P("transit_saturn", 499);
      if (n < 2) {
        if (tbar) tbar.classList.remove("active");
        if (tinfo) tinfo.innerHTML = n === 0
          ? esc(T("tr_bar_hint","Tick all three to bundle for ₹999."))
          : esc(T("tr_bar_hint1","1 selected — add 2 more for the ₹999 bundle."));
        if (tbuy) { tbuy.disabled = true; tbuy.textContent = T("bar_bundle","Bundle"); }
      } else {
        if (tbar) tbar.classList.add("active");
        const save = n * P("transit_saturn", 499) - price;
        if (tinfo) tinfo.innerHTML = `<b>${n} ${esc(T("tr_bar_reports","transit reports"))}</b> · ₹${price}` + (save > 0 ? ` <span class="ai-save">${esc(Tr("bar_save","save ₹{s}",{s:save}))}</span>` : "");
        if (tbuy) { tbuy.disabled = false; tbuy.textContent = Tr("bar_buy","Buy {n} for ₹{p}",{n:n,p:price}); }
      }
    }
    wrap.querySelectorAll(".ai-tcart-cb").forEach(cb => {
      cb.addEventListener("change", () => {
        const it = cb.getAttribute("data-tcart");
        if (cb.checked) _tcart.add(it); else _tcart.delete(it);
        updateTransitBar();
      });
    });
    if (tbuy) tbuy.onclick = () => { const items = [..._tcart]; if (items.length >= 2) payThenRunTransitBundle(items); };
    updateTransitBar();
  }

  // ── Transit Report (inline, like the domain reports) ───────────────────────
  // Generated fresh each time (transit content is perishable; never cached), with
  // PDF + Word download — Word enables the Google-Translate path for any language,
  // the same model as every paid report.
  // Shared body renderer for paid reports — turns a chunk of marked-up text into HTML.
  // Markers (each at the START of a line): "» " a chart-basis note (grouped into a
  // "Why this reading" box), "### " a sub-heading, "- " a bullet, "★ " a theme pill,
  // and **bold** inline. Any other line is an ordinary paragraph. Used by the transit,
  // domain and all-domains flipbooks so every paid report renders identically.
  // Force block markers (» / ### / ★) onto their own lines even when the model ran them
  // inline (the parser keys off line-start, so an inline "### Now" would otherwise print
  // the literal "###"). Safe: these marker strings never occur mid-sentence in real prose.
  function normalizeMarks(s) {
    s = String(s || "");
    s = s.replace(/[ \t]*\n?[ \t]*(»\s)/g, "\n$1");     // why-lines
    s = s.replace(/[ \t]*\n?[ \t]*(###\s)/g, "\n\n$1"); // sub-headings
    s = s.replace(/[ \t]*\n?[ \t]*(★\s)/g, "\n\n$1");   // theme pills
    return s.replace(/\n{3,}/g, "\n\n").replace(/^\n+/, "");
  }
  // A "### " line may carry body text merged onto it ("### Now The current stretch…"). Split a
  // short leading LABEL from the sentence that follows, so the heading stays a heading.
  function splitHeading(h) {
    h = String(h || "").trim();
    let m = h.match(/^(.{1,24}?)\s+[—–-]\s+(.{40,})$/);              // "Label — long body…"
    if (!m) m = h.match(/^(\S+(?:\s+\S+){0,2}?)\s+([A-Z][a-z].{40,})$/); // "Label Capitalised sentence…"
    if (m && !/[.!?:]$/.test(m[1])) return { head: m[1].replace(/[—–-]\s*$/, "").trim(), rest: m[2].trim() };
    // Long heading led by a single short capitalised label ("Ahead the windows begin to open…")
    if (h.length > 40) { const m2 = h.match(/^([A-Z][a-z]{1,11})\s+(.{30,})$/); if (m2) return { head: m2[1], rest: m2[2].trim() }; }
    return { head: h, rest: "" };
  }
  // ── Timeline bar for the Timing section — fed by a single-line marker
  //    "» TIMELINE | PAST: … | NOW: … | NEXT: …" (one line, so pagination can't split it). Any
  //    missing segment is simply omitted; year tokens are bolded for scannability. Wraps on narrow pages.
  function timelineBarHtml(spec){
    const seg = {};
    String(spec).split("|").forEach(s => { const m = s.match(/^\s*(PAST|NOW|NEXT)\s*:\s*(.+)$/i); if (m) seg[m[1].toUpperCase()] = m[2].trim(); });
    const cell = (k,label,bg,grow) => { const v = seg[k]; if (!v) return "";
      const vv = esc(v).replace(/\*\*([^*]+)\*\*/g,"<b>$1</b>")
        .replace(/((?:[A-Z][a-z]{2,8}\s)?\d{4}(?:\s*[–-]\s*(?:[A-Z][a-z]{2,8}\s)?\d{4})?)/g,"<b>$1</b>");
      return `<div style="flex:${grow} 1 150px;padding:10px 13px;background:${bg};min-width:0;break-inside:avoid;page-break-inside:avoid">`
        + `<div style="font-size:10px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:#9a7a1e">${esc(label)}</div>`
        + `<div style="font-size:12.5px;margin-top:4px;line-height:1.4;color:#3c3c3c">${vv}</div></div>`;
    };
    const cells = cell("PAST","Past anchors","#f3eee1","1") + cell("NOW","You are here","#f6e7bf","1.1") + cell("NEXT","Prime windows","#fdf9ef","1");
    if (!cells) return "";
    return `<div style="margin:14px 0;border:1px solid #e7d49e;border-radius:10px;overflow:hidden;display:flex;flex-wrap:wrap;break-inside:avoid;page-break-inside:avoid">${cells}</div>`;
  }
  function reportBodyHtml(chunk, facts) {
    const paras = normalizeMarks(chunk).split(/\n{2,}|\n/).map(x=>x.trim()).filter(Boolean);
    const mk = (x) => esc(x).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/\*([^*]+)\*/g, "<em>$1</em>").replace(/\*/g, "");
    let bodyHtml = "", techBuf = [], ulBuf = [];
    const flushWhy = () => {
      if (!techBuf.length) return;
      bodyHtml += `<div style="margin:10px 0 4px;padding:9px 13px;border-left:3px solid var(--ai-gold,#c9a84c);background:rgba(201,168,76,.07);border-radius:0 8px 8px 0;break-inside:avoid;-webkit-column-break-inside:avoid;page-break-inside:avoid">`
        + `<div style="font-size:10px;font-weight:800;letter-spacing:.07em;text-transform:uppercase;color:var(--ai-gold,#b0821f);margin-bottom:4px">Why this reading</div>`
        + techBuf.map(t => `<div style="font-size:12.5px;opacity:.85;line-height:1.5;margin:3px 0">${t}</div>`).join("")
        + `</div>`;
      techBuf = [];
    };
    const flushUl = () => {
      if (!ulBuf.length) return;
      bodyHtml += `<ul style="margin:6px 0 10px;padding-left:20px">` + ulBuf.map(li => `<li style="margin:4px 0;line-height:1.55">${li}</li>`).join("") + `</ul>`;
      ulBuf = [];
    };
    paras.forEach(p => {
      const TL = p.replace(/\*/g,"").replace(/^\s*[-•]\s*/,"").trim().match(/^»\s*TIMELINE\s*\|(.+)$/i);
      if (TL) { flushWhy(); flushUl(); bodyHtml += timelineBarHtml(TL[1]); return; }
      if (/^\s*\**\s*»?\s*\**\s*DASHATABLE\b/i.test(p.replace(/^\s*[-•]\s*/,""))) { flushWhy(); flushUl(); bodyHtml += dashaTableHtml(facts); return; }
      if (/^\s*\**\s*»?\s*\**\s*TRANSITTABLE\b/i.test(p.replace(/^\s*[-•]\s*/,""))) { flushWhy(); flushUl(); bodyHtml += (transitSectionHtml(_domCtx && _domCtx.domainKey) || ""); return; }
      if (/^\s*\**\s*»?\s*\**\s*POCKETQR\b/i.test(p.replace(/^\s*[-•]\s*/,""))) { flushWhy(); flushUl(); bodyHtml += pocketCardHtml(); return; }
      if (p.indexOf("» ") === 0) { flushUl(); techBuf.push(mk(p.slice(2))); }
      else if (p.indexOf("### ") === 0) { flushWhy(); flushUl(); const sh = splitHeading(p.slice(4)); bodyHtml += `<div style="font-weight:700;color:#5A4410;font-size:1.05em;margin:14px 0 4px">${mk(sh.head)}</div>`; if (sh.rest) bodyHtml += `<p style="margin:6px 0">${mk(sh.rest)}</p>`; }
      else if (p.indexOf("- ") === 0) { flushWhy(); ulBuf.push(mk(p.slice(2))); }
      else if (p.indexOf("★ ") === 0) { flushWhy(); flushUl(); bodyHtml += `<div style="margin:14px 0 6px;display:flex;align-items:center;gap:9px;flex-wrap:wrap"><span style="font-size:10px;font-weight:700;letter-spacing:.09em;text-transform:uppercase;color:var(--ai-gold,#b0821f);opacity:.85">★ Theme to hold</span><span style="display:inline-block;padding:5px 13px;border-radius:999px;background:rgba(201,168,76,.1);border:1px solid rgba(201,168,76,.4);font-weight:700;font-size:1.0em;color:inherit">${mk(p.slice(2))}</span></div>`; }
      else { flushWhy(); flushUl(); bodyHtml += `<p style="margin:8px 0">${mk(p)}</p>`; }
    });
    flushWhy(); flushUl();
    return bodyHtml;
  }

  // Paginate transit sections into flipbook pages (same page classes/budget as the
  // domain flipbook, with a transit cover and closing note; no domain comparison).
  function transitSectionsToPages(sections, facts) {
    const f0 = (window.currentData && window.currentData.form) || {};
    const title = "Saturn & Planetary Transit Report";
    const P = [];
    P.push(`<div class="pg cover"><div class="frame"></div><div class="in">
      <div class="seal">◈</div>
      <div class="logo" style="margin:10px 0 16px">Astro<span>Indicators</span></div>
      <div class="kick" style="color:var(--ai-gold)">Transit Report</div>
      <h1>${esc(title)}</h1>
      <div class="cover-sub">Your road ahead — Saturn, Jupiter, Mars, Rahu &amp; Ketu</div>
      <div class="cover-meta" style="margin-top:14px;opacity:.85">${esc(facts.moonSign||"")} Moon · as of ${esc(facts.asOf||"")} (${esc(facts.tzLabel||"")})</div>
      </div></div>`);
    const _cc = clientCode();
    P.push(`<div class="pg"><div class="kick">Birth Details</div><div class="rule"></div>
      <ul class="toc bdl">
        <li><b>Name</b><i>${esc(f0.name||"—")}</i></li>
        <li><b>Date of birth</b><i>${esc(f0.dob||"—")}</i></li>
        <li><b>Time of birth</b><i>${esc(f0.tob?f0.tob+" (24-hr)":"—")}</i></li>
        <li><b>Place</b><i>${esc(f0.place||"—")}</i></li>
        ${_cc?`<li><b>Client ID</b><i>${esc(_cc)}</i></li>`:""}
      </ul>
      <span class="pnum">2</span></div>`);
    P.push(`<div class="pg"><div class="kick">How to Read This</div><div class="rule"></div>
      <h2 style="font-size:1.28rem">How to read your Transit Report</h2>
      <div class="bd" style="font-size:.95rem;line-height:1.62">
        <p style="margin:0 0 10px;font-weight:600;color:#8a6d1f;font-size:1rem">This report tracks where the slow planets are moving now — Saturn (your headline, including Sade Sati), and Jupiter, Mars, Rahu and Ketu — all read from your Moon sign, and what they mean for the period ahead.</p>
        <p style="margin:0 0 8px">Each section is written in <b>two parts</b>, so you never need to know astrology to get the value:</p>
        <p style="margin:0 0 6px"><b>The meaning</b> — plain, everyday language: what this period tends to bring to your life and what helps. Read this straight through.</p>
        <div style="margin:4px 0 12px;padding:8px 12px;border-left:3px solid var(--ai-gold,#c9a84c);background:rgba(201,168,76,.07);border-radius:0 8px 8px 0">
          <div style="font-size:10px;font-weight:800;letter-spacing:.07em;text-transform:uppercase;color:#8a6d1f;margin-bottom:3px">Why this reading</div>
          <div style="font-size:12.5px;opacity:.85;line-height:1.5">a highlighted block like this gives the chart reasons behind the meaning — the planet, sign, house and strength. Read it for the "why", or skip it; the meaning stands on its own.</div>
        </div>
        <p style="margin:0 0 8px">Transit always works <b>under your current Dasha</b> (life period): it fine-tunes the timing of what your chart and running period already allow — it never overrides them. Sade Sati and the demanding passages are about <b>maturation and responsibility, not misfortune</b>. Dates are approximate and shift slightly with retrograde motion.</p>
        <p style="margin:0 0 8px"><b>This report keeps pace with the sky.</b> The planets move on, so it reflects the transits as of the date on its cover — it is worth re-reading the current version from time to time, as each new window opens.</p>
        <p style="margin:0 0 8px">Prefer your own language? Upload the <b>PDF</b> to <b>Google Translate</b> (Documents tab) for a formatted copy — or to <b>ChatGPT, Claude or Gemini</b> for a natural translation.</p>
        <p style="margin:0">A mirror for reflection, not a verdict. Read it gently.</p>
      </div>
      <span class="pnum">3</span></div>`);
    let n = 4;
    const PAGE_BUDGET = 1050;
    const PAGE_LINES = 19;   // content "line units" that comfortably fit a flipbook page
    const lineCost = (p) => {
      if (p.indexOf("### ") === 0) return 2.0;                                              // sub-heading
      if (p.indexOf("» ") === 0) return 1.0;                                            // why line
      if (p.indexOf("- ") === 0) return Math.max(1, Math.ceil((p.length - 2) / 58)) + 0.4;  // bullet
      if (p.indexOf("★ ") === 0) return 1.8;                                                // theme pill (with spacing)
      return Math.max(1, Math.ceil(p.length / 58)) + 0.7;                                   // paragraph
    };
    const emitSection = (sec) => {
      const heading = esc(sec.heading||"");
      const srcParas = String(sec.body||"").split(/\n\s*\n|\n/).map(s=>s.trim()).filter(Boolean);
      if (!srcParas.length) return;   // skip empty sections — no blank pages
      // Height-aware packing: fill a page up to PAGE_LINES, and never leave a
      // sub-heading stranded at the bottom — carry it to the next page with its content.
      const chunksArr = []; let curArr = [], curCost = 0, whyOpen = false;
      for (const p of srcParas) {
        let cost = lineCost(p);
        const isWhy = p.indexOf("» ") === 0;
        if (isWhy && !whyOpen) cost += 1.4;   // "Why this reading" box overhead
        if (curArr.length && curCost + cost > PAGE_LINES) {
          const carry = [];
          while (curArr.length && curArr[curArr.length - 1].indexOf("### ") === 0) carry.unshift(curArr.pop());
          if (curArr.length) chunksArr.push(curArr);
          curArr = carry.concat([p]);
          curCost = carry.reduce((a, x) => a + lineCost(x), 0) + cost;
        } else { curArr.push(p); curCost += cost; }
        whyOpen = isWhy;
      }
      if (curArr.length) chunksArr.push(curArr);
      if (!chunksArr.length) return;
      const chunks = chunksArr.map(a => a.join("\n\n"));
      const many = chunks.length > 1;
      chunks.forEach((chunk, ci) => {
        const contHead = ci===0 ? heading : heading + (many ? " <span style=\"opacity:.55;font-size:.75em\">(continued)</span>" : "");
        const bodyHtml = reportBodyHtml(chunk);
        P.push(`<div class="pg"><div class="kick">${esc(title)}</div><div class="rule"></div>
          <h2>${contHead}</h2>
          <div class="bd">${bodyHtml}</div>
          <span class="pnum">${n++}</span></div>`);
      });
    };
    sections.forEach(emitSection);
    const disc = "This transit reading offers interpretive guidance for reflection, in the spirit of the classical texts — not a prediction of fixed outcomes. Transit always works under your current Dasha; read it alongside your running periods, and against your own lived experience.";
    P.push(`<div class="pg"><div class="kick">${esc(title)}</div><div class="rule"></div>
      <h2 style="font-size:1.05em">A note on this reading</h2>
      <div class="bd" style="opacity:.82;font-size:.95em">${esc(disc)}</div>
      ${_cc ? `<div class="closing" style="margin-top:14px">Your Client ID<br><b style="font-size:1.3em;letter-spacing:.1em">${esc(_cc)}</b><br><span style="opacity:.85">astroindicators.com</span></div>` : ""}
      <span class="pnum">${n++}</span></div>`);
    return P;
  }

  function renderTransitFlipbook(host, sections, facts) {
    _reportLang = "EN"; _domCtx = null;   // transit has no language picker yet; avoid stale state
    const P = transitSectionsToPages(sections, facts);
    _book.pages = P; _book.idx = 0; _book.animating = false; _book.target = 0;
    host.innerHTML = `
      <div class="stage"><div class="book" id="fbBook">
        <div class="page" id="fbStatic"></div>
        <div class="leaf" id="fbLeaf">
          <div class="leaf-face" id="fbLeafFront"></div>
          <div class="leaf-face leaf-back" id="fbLeafBack"></div>
          <div class="shade" id="fbShade"></div>
        </div></div></div>
      <div class="controls"><button class="fb-nav" id="fbPrev">‹</button>
        <div class="dots" id="fbDots"></div>
        <button class="fb-nav" id="fbNext">›</button></div>
      <div class="hint">Swipe, use ← → keys, or tap the dots</div>
      <div class="fb-dlbar"><button id="fbFull" class="pp-pay ghost">⛶ Full screen</button>
        ${downloadDropdownHTML()}</div>`;
    bindBook();
    bookRender();
    wireDownloadDropdown(
      () => exportTransitPDF(sections, facts),
      () => {
        // Word goes through Google Translate — make the "» " technical notes read
        // as a plain dash prefix rather than the on-screen marker.
        const wsec = sections.map(s => ({ heading: s.heading, body: String(s.body || "").replace(/^»\s+/gm, "— ").replace(/^###\s+/gm, "") }))
          .concat([{ heading: "A closing note", body: "Transit always works under your current Dasha — read this alongside your running periods, and above all against your own lived experience. Because the planets keep moving, this report reflects the sky as of its date; it is worth re-reading as each new window opens." }]);
        exportWordDoc("AstroIndicators_Transit_" + ((clientCode() || "report").replace(/[^a-z0-9]/gi, "_")),
          "Saturn & Planetary Transit Report", "Your transit road ahead — " + (facts.moonSign||"") + " Moon, as of " + (facts.asOf||""), wsec);
      }
    );
    const fsBtn = $("fbFull");
    if (fsBtn) fsBtn.onclick = () => {
      const box = $("domainReport"); if (!box) return;
      if (document.fullscreenElement) { document.exitFullscreen(); return; }
      if (box.requestFullscreen) { box.classList.add("fb-fs"); box.requestFullscreen().catch(()=>{}); }
    };
    if (!window._aiDomFsBound) { window._aiDomFsBound = true;
      document.addEventListener("fullscreenchange", () => {
        const box = $("domainReport"); if (!box) return;
        if (!document.fullscreenElement) box.classList.remove("fb-fs");
        try { bookRender(); } catch (e) {}
      });
    }
    try { requestAnimationFrame(function(){ var bar=document.querySelector("#domainReport .fb-dlbar"); if(bar) bar.scrollIntoView({behavior:"smooth",block:"center"}); }); } catch(e){}
  }

  // The transit endpoint streams a heartbeat during the ~2-minute generation,
  // then the final JSON after a marker — this keeps Cloudflare from 524-ing the
  // long request. Read the whole stream and parse the payload after the marker.
  async function fetchStreamedReport(url, payload) {
    const MARK = "\u0000__RESULT__";
    const INTERRUPTED = "The connection dropped before the report finished. Please try again in a moment.";
    // Owner edition: when the owner's key is present in THIS browser, send it in its own header
    // (X-Owner-Key) and request the owner audience for domain reports. The server validates the key
    // against OWNER_REPORT_KEY; a customer (no key) always gets the client edition.
    const _ownerKey = (function(){ try{ return (localStorage.getItem("ai_owner_key")||"").trim(); }catch(e){ return ""; } })();
    // chartId lets the server verify payment (a paid_reports row for this chart+item)
    // before generating a paid report — the server-side half of the paywall.
    const _cid = (function(){ try { return (typeof window.AI_chartId === "function") ? window.AI_chartId() : (window.AI_chartId || ""); } catch(e){ return ""; } })();
    const once = async () => {
      const headers = { "Content-Type": "application/json" };
      let body = Object.assign({ chartId: _cid }, payload);
      if (_ownerKey && !_previewAsCustomer) {
        headers["X-Owner-Key"] = _ownerKey;
        if (/\/api\/domain-report\b/.test(url)) body = Object.assign({}, body, { audience: "owner" });
      }
      const res = await fetch(url, { method: "POST", headers, body: JSON.stringify(body) });
      if (!res.ok || !res.body) {
        const t = await res.text().catch(() => "");
        try { return JSON.parse(t); } catch (_) { throw new Error("Server error (" + res.status + ")."); }
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      for (;;) { const { done, value } = await reader.read(); if (done) break; buf += dec.decode(value, { stream: true }); }
      buf += dec.decode();
      const i = buf.lastIndexOf(MARK);
      const jsonStr = i >= 0 ? buf.slice(i + MARK.length).trim() : "";
      if (!jsonStr) throw new Error(INTERRUPTED);   // stream cut before the final marker
      return JSON.parse(jsonStr);
    };
    // Auto-retry transient failures ONCE only (2 attempts total). The report is a long LLM stream,
    // so retrying it many times would re-run a 60-90s generation repeatedly and can itself sustain a
    // Cloudflare rate-limit/overload — exactly the "can't generate a second report" symptom. One
    // gentle retry with a longer backoff lets a transient blip clear without hammering. 4xx/auth never retried.
    let lastErr;
    for (let i = 0; i < 2; i++) {
      try { return await once(); }
      catch (e) {
        lastErr = e; const m = String((e && e.message) || "");
        if ((m === INTERRUPTED || /^Server error \(5\d\d\)/.test(m)) && i < 1) { await new Promise(s => setTimeout(s, 1500)); continue; }
        throw e;
      }
    }
    throw lastErr;
  }

  // planet: "saturn" | "jupiter" | "rahuketu" for a focused report; omitted → the
  // legacy all-planet report. The server generates the focused report for the item
  // and gates it per the planet's current transit passage.
  async function openTransitReport(planet) {
    const host = $("domainReport"); if (!host) return;
    const NM = { saturn: "Saturn", jupiter: "Jupiter", rahuketu: "Rahu & Ketu" };
    const nm = NM[planet] || "Saturn, Jupiter, Mars, Rahu & Ketu";
    const TR_LABEL = { saturn: "Saturn Transit", jupiter: "Jupiter Transit", rahuketu: "Rahu–Ketu Transit" };
    host.innerHTML = `<div class="pp-empty">Preparing your ${esc(nm)} Transit Report against your chart…<br><span style="opacity:.7">this usually takes 1–2 minutes · please keep this page open</span></div>`;
    try { host.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (_) {}
    let facts = null;
    try { facts = window.AI_transitFacts && window.AI_transitFacts(); } catch (e) {}
    if (!facts) { host.innerHTML = `<div class="pp-empty">Please generate your chart first (Birth Data tab), then try again.</div>`; return; }
    const payload = planet ? { facts, item: "transit_" + planet, transit: planet } : { facts };
    try {
      const data = await fetchStreamedReport("/api/transit-report", payload);
      // Period rolled over (or this passage isn't paid yet): the server returns 402
      // "requires payment". Send the buyer to pay for the CURRENT passage, then retry.
      if (planet && data && data.error && /requires payment|requires? a? ?payment|^payment/i.test(String(data.error))) {
        payThenRun("transit_" + planet, P("transit_" + planet, 499), TR_LABEL[planet] || "Transit Report",
          () => openTransitReport(planet), /*forcePay*/ true);
        return;
      }
      if (!data.success || !Array.isArray(data.sections) || !data.sections.length) throw new Error(data.error || "No report was returned.");
      renderTransitFlipbook(host, data.sections, facts);
    } catch (e) {
      host.innerHTML = `<div class="pp-empty">Couldn't generate the report: ${esc(String(e.message || e))}<br>Please try again in a moment.</div>`;
    }
  }

  // Centred "N of M" footer on every page of a jsPDF doc.
  function addPdfPageNumbers(doc) {
    try {
      const pc = doc.internal.getNumberOfPages();
      const pw = doc.internal.pageSize.getWidth(), ph = doc.internal.pageSize.getHeight();
      for (let i = 1; i <= pc; i++) {
        doc.setPage(i);
        if (i === pc) { // re-reading note once, as a closing line — not on every page
          doc.setFont("helvetica", "bold"); doc.setFontSize(7.5); doc.setTextColor(168, 120, 24);
          doc.text("Read this report more than once — its deeper meaning reveals itself on repeated reading.", pw / 2, ph - 36, { align: "center" });
        }
        doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(150, 150, 158);
        doc.text(i + " of " + pc, pw / 2, ph - 22, { align: "center" });
      }
    } catch (_) {}
  }

  // Render ONE report section (gold heading + marked-up body) into a jsPDF doc,
  // honouring the "» / ### / - / ★ / **bold**" markers. Returns the new y cursor.
  // Shared by the transit, domain and all-domains PDFs so they render identically.
  // Brand emblem (compass mark) embedded for the PDF covers — self-contained, no async load.
  const AI_PDF_LOGO = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAMAAAADACAIAAADdvvtQAAAABmJLR0QA/wD/AP+gvaeTAAAYlklEQVR4nO2dWXAjx3mA/557cIMgQAIgCZBL7n1pV6vDWkuWLVmxc8hy4gcnLtuVt+QllVTykHLylPJbUpW8xJVXVbkqZVciVyopW5ZtOYosydpDq72X3F2AF0gCIHHPPdN5AJfi8uYOgR7u9vegIkEK09z50P3/3f90I38oBRTKo8KQbgBlf0MForiCCkRxBRWI4goqEMUVVCCKK6hAFFdQgSiuoAJRXEEForiCCkRxBRWI4goqEMUVVCCKK6hAFFdQgSiuoAJRXEEForiCCkRxBRWI4goqEMUVVCCKK6hAFFdQgSiuoAJRXEEForiCCkRxBRWI4goqEMUVVCCKK6hAFFdQgSiuoAJRXEEForiCCkRxBRWI4goqEMUVHOkGeAiEgOcQixDDgsgzPM/atgMAtgOAwbRt2wIbY9PCGJNuq2d4cgVCCPwy6xMZSWRlkTl7NLBUM2tNu/3TgxmfwDHX7zXb3/aE+ZNjgV9frAAAxlg18GCfdDuv1Bumojst1X5ilXqyBEIIfBIbDrA9Ie5Lz8Y+uVM3zeU7HwvzGMOKQIrq2AIYJgYAlkGAoanYD94Ehf3sM8eCjaYZj3AAYDsQCbD5OX22qCma80TJ9EQIhBD0RvjTB4PVpsWxyy+KPOoJ8dPzuqrbmuH87INqvWnWWpbjYNuBD6/W17wJyyKWAYZBksCE/dyvL1VLVVMWWYFHHAvPHA+zbD0W5iwbqnWzXDOrDetJMAk93jvVyyIbi3CJKO+X2S+ei354rd5oWZruNBTbMPHCoq6bbm8yz6FoiDsxFixVTL+E2i+eOxbKzWrX7rZKFb2lOq7/Du/y2ArU1yO8/Ex0el51Hty+UIAbz6uFkuZems0QBSYS4Pp7ha+ej314taYbDgA0FHu+bJarRocuSpbHUKBoiB/oE4M+9sWzkTu5Vm5WK9fMcsXUjF33BLLIAoCq27v9H0UexSJ8IirIEgMIPn86cvFm49pEs1wzH7Nx7bESaGxQ7gnxzIMoB2OYmFYXq+Yjv+HhkTDG+E5ubTy0c4J+9siw/8Wnwh9crWOMVd2ZKerlyqM3yWs8JgJJIjOSll77XGyxak5MKZW6Nb2guQ8+Xvt8CmP4+fsFl+/jk9hUXOiN8AgBy6BETPj5h5WmYrl8Wy+w77MwlkUDCTHZKyAEt+63HIyv3G6qux+tNiSbCuzJgKNo9t1pdaaoD/VJz58K9YT54wd8c2VjZkG3nf09pO1vgdIJ8dnjobmyDgCq5ty4X6839/JjnUkHMOzZDdZ0Z3xKaSjWSFpGCFJxIRbh782otcY+7or2q0AIQTohHh3xHR/1NxX7Zq5VKBp7PoWXTfv3POadKxvzi0Z/TBzsF0Uevf5S7+28cuFGfZ8G1/tSIJFHo0O+kJ9ttOxfXah+crPR2n2itBMyaf/edUCfgTHMlfVKzXzqaCCbkgpF/ciI/+6UYnRsfqFz7D+B0gnxUNanajYAzBaN6QWtQ59dv8z1RiUACPj4prL3eZNmOh9drS/WrFiIC/vZk2OBien9N5zts3KOeIT/wtnIs8dDAOhWXpma75Q9ADA8EGh/kUn5O3QJjGE8r9y8r5gm5jn03PHQwSFfh67VIfaTQKm4MDok359Vr4w3P7nTqNY7+2HNpB8IlO6UQG1qTevavZZlw7njoTNHgsm40NHL7S37ZggbSkrpuAAAtab18Y2GbXc8XMg+8Cb7wKTOoRvO5VsNv4x0A2eTksiz+YLa6YvuCfujB/rC05HXnu8BgMWqeSundsEeWDVyZTovEADYDn7vUn2xagFAspc/MCB34aLu2QcCZZISw0AkyOkGHp9Su1YOmEkHH3zR2SFsBQfj8SmlUDYYhF59Lvr8qUh3rusGrwuUigupuKBqzn/8snj5dqObl/5sCEt1owdaYbKgWQ72yazAgffjIU/HQIkePpOUAKBcNe/PaN28dCjAR0LLNy8aFsJBvtbo3grob6/Vq3WrJ8xlk5Jt4aKHF1+92wP1x4Tv/n4yFuZrTevudFftgVU5fJvOZfKbMTGl1poWAIwMyOGAdz/nHhVI5NFAn5ib1QI+7s5k9+KeFdYEzivxUNdwML4zqTZVJ9kr/MlX+kQBdbkBO8SLAiEEo0M+nkP5gvrWu6Xu5FxrWCdQt3sgALBtPDHZSiXEuUVjdNCHPKmQFwUa7JNCfhYA7s5o+h4VZuyW7MPGDHclk1+PZuAf/nRhvqyH/OxAQiTShq3xnEDphPjV8z08j2aLRqVOLHjMPhz0EOmB2lTrVqFkAMBAn+jBYMhbArEsyiYlhkGJqDC90O3AeTVrhrDhrsdAq5ma1+otWxKYLz8fZRlvjWTeEmggIToYX7rZ+J/3FgnWx8QiYtDPr34l4Od6wsRGEIzh3rT61JFgLCwMJr01kHlIIFlkk70CAEwXtb2qSX00Nly7IDiKAYBmOG/9qvTpeKO/h28/K+IRPCTQ6YM+hEDVnfkS4Xmz7EaubPhiN8kXdFVzEELDAxLZlqzGKwIlY8LLz/ScOhTMzZJ/uHzDzqb7U0FrwBjn5jQACPvZvh6vLHF4QiCEoL9XeP+T6tWJZm1Pq+IfjexGrhDvgQCg1rBUHT9zLPTV8zHSbVnGEwLFIrwkMoaJL9/q6nLpZmzSA5GZClrDvRl1qW7en1FiEU+k9J4QKBUXAWCpZmo6+X0IEIKh5MYxkBfmghst67fXG4aF0wlPRELkBRrslw5lfAih2ZJOui0AAPEeyS9v8OH2SVxvjydS6JkFHQD8EhMN8dv+cqchL9BwWhwZkGJh3iPboGwxVGVShOPoNopmV+sWIDh2gHwFPmGBfBJrmvi9y9X3r1TItmSFLSqghz0QR7eZKennT0deOB0mPidEOBCLR3kAUDWnUu/Ik4GPwBalPx6JowGg0bIvXKsbNo738FNzJP/pCPdAvREeAEpeqrjbIl3Pdr2sbAvuzqoY43iEJxvakxQoGReOjvhkiVn0kkBbVG5kB7zSAwFAeckEAIFHIT/JYYSoQD1COMj3hnnN9ET4DAAMgwY2yuHbDCb9jGcWwzXTqbdsnkMHBkk+AERMIISA5ZhLN+u/vlgj1Yb19MckafOwVBLZvpgnZl/a6LrzxXM9Zw+R7BeJCeST2PaOu7UW+bWLFbYNk8muya9hpqT/76Xq9fstv0zsPhK7cDjQ3r/SIVW0uiHbLnh1+RmxrdF0p9o0ASAcIDajSEygQxlfoodvaV7J3ttsu+TunUy+TXtHtnYJORHICIQQ9PWKh4f9FoknLrZg2xHKU4kYANRaNgD0RQVSyTyZDNAvs5MFdbKgtpd1vMPwdn54oahjNfWm9blTkaCf/WSiubf7Q+4QMgL5RAYADBObXtrUjWXQQN82fgz2B1gGeWdrVcPEH1+vYQwiR6YLIjOESdIj7gDfUVJ9Pp7f5jbwPEolyC9hrmapbtkOliQyt5LMVRMRPuBjO3dmxaOR2VmG5alMHgDa20WSWlUlI9BYRn7hVCQge+jpAthxfNP9jRa2RtMxAMgimVvJCmK3a1wQAp/M5GbVezOqF0oQfRI7OiifOx76g5fifsEWZQltktI4jlMpL4YDSDcsnkWK5pgW+U5UlpjfPd872CdeuEGgIJhAEM1ziEEIY1BJ2BPwsam4mE1JmZScTUqZlJSMiSvCqIrCcmwoGm2/YFkYADgOAQDGuFGvqYoylGD/5tuZ9u83FTtfUPNzWr6gTRbUXEFbqnV7YbipolwtbmIxENEalcUuX53AYSuSyDx1KAAAl241Or21dsDHZtNytl9KJsS2LqnercpSRVnsjScwoP/8+dSbP7l3+34NAI6MhL/9xoE3Xh1CgMuloq5uNfWwotRcUZ+c1/KzWqHcqakKluMPv/StA8++zovLcf3i1I2rb//b0sztDl1xPQQE8svMybEAAHx8vbG3+fCKLtm0lEnKwympJ7yLOX4GoUQ6xTDs3//zJz/+2eSan37jK9l/+IvTjm0XC4VdPbnWVOxCSZ+cU/OzWlupuUXd/aNvDMu+8K3vJ0bOrHndsa3f/PDvivcuu73AziAwhMkS99oLPdW6tf5c0l0Ri/DZpJRJydmUlOwVDwzIkaCrP8cXDLAs+x9vT623BwB+/NP82WOxN14d9AUDzfouoo2Ajz2Y8R3MfJb8K5o9s6DPlY18Qc0X1Mk5fWpu149TDj/9e+vtAQCG5Z7+2l+//S/fta1unJFIQCDHwe9fqtm7jH9W65JNSqOD8hZ1F4+G7PMBwJs/udf+9vhY5Ht/fhIAvv+vV69PVAHgzbfuvvHqoCTLuxJoPT5pWamXzi7vw2pauFDU8nP6Z0rNa86W3XPm9Kub/iGh3vjw6fmJj900cocQEIhhoKXZW0Q/LIv6okI2LWUeDEZDSUkSOp6mshxnmvhObrk+6Xt/duLM0Z72F9/8q/8DgNu5umVhjtv7pW+eQ5mUnEnJK0pZNhQr+mRBy89pkwU1X9Am5x7abisYH9riDYPxoe4IRP6xHg+BMUKwWQ6/DMLgjZpEtM2Q16X5BQI9kG0DAGyxUZJt40JZL5T1Dz79rFixC0OYZVmixB3MhtrJ1/d/cG15CPvBtfYvHB4OcSyja3u/89UjDGH18nQ0dXCznzZK03veyA0hIBBCcOZI0DDwxzd2EUQvVs3Fqnlp1cPzex5Ea6oqStJ33jjwt/90GQCuT1S/+Zfvrf6F73x9FAA0xa1AexJET155ZzOB1Hq5lLvispE7hIBApuksVk3dwC6Xtdcr5TKNVxrNQCj0xqtDl28u/fin+TU//cZXsl97ZdC2bKW5uwi6Q2l87uJ/pw4/v2Eaf/En/9idFAzoROIa2hOJgNBb70y/+dbdWw8mEr/z9dGvvTIIGJeLpa2HMDqR2HEEHp09EgSAT+40u78WtvVSBgA4wCT6+0SRh4eXMnTdXJhbYNFDDfbCUoZPFv70j8+qlvCj/7re/aUMEkOYhR2MGYQkgem+QE3FHp9UxieVlVd8EptJitm0/Mq50HBanpmr3rozPzgYTySifr8EALWaVixWpqdLGJyBZCQ3q/7iQj0/q07O6YoHarolAc/cm2BYaFa7bQ8QEQhj8EnsUL9UbdhVDxwRqmj2rZxyK6c0GtofvhwCAAA7l5/P5efX//LkTOWtd2vvf6qs/xEpJIFZWDIUQjsDkpkH4llGFBhSJSybUa7uyOZSlXyvsxpJQABkShuAVE307bzSUCzN8NadKO/MjHLFW82WidYHkxFI00lWYW7GUt22bOC2bJRlQ6XhLYFOjAZEAU0WyGzsT2YQUXQHAAQeCdsVsXcTB+Ol7U6CXqpZxHchXo3AI9O0ZYltaWSiSTICtVRb4JjBPjEZ88SugysUtxueih4LgMIBrlA2Lt9s1FtkYiAyAmEMsQifSoi9UU/sVbvCtnF0uUI+bVxNe3Ogessi1S0Su38fXavNlSWHfE39Q2zrR2lnmVrXCAVYAKg3ifWLxBLp9o70ksiInS/02TnF7fzwlECyyJw5FOiLCVVy2/sTu3mK5lg2AEDES4eobZvJeyqH7wnx7f8SnBAnJhDGUKmb0RB3csxDz+lVm/YWj3qZFq62PCRQJMTdzCnvXaoSbAPJ4aOl2mcOh1IJUeK9MophDIu1TYeDcpVYrLoeiWfa2wKVqiS3KCV55+bKxs8+WBqfVGJR8lv2r7BFJl/y0vjV28MDgGHiOtE9Agl/9IsVAx5sN+4RtsjkS5t3Tt3n/OlwJiUv1Ql3ioQFKldMAJBFJkhuk7Y1bLFWusPFsi4Q8rOWjeMRjvge7YQFUjS7pTrphHj+VJhsS1bYQqBtk/yukU6Is0X93YvVpkK4SeSj10rdOjAg+2SW4F61qylvHpN6ZBraLzPtxwdmi10qfN4C8vdsekH76QdLhZKejntiD+9609E32jnfMHGD0HrTGob6ZABoaU6lTv6ICPICAUChqANALMJ5ocADbxLrFKse2AsIIODjXn+593DWN7tApn5jDZ4QaLFmtgvqMklPHEa8oUAeiaDTceHKnUa1aW0xX9VNPCEQxjBT1LMp6etfSrQPgCLLhsFyyQMBUCTI9YS5WtN67zLJ2efVeEIgAChXzKbqfDreHOgTGdKH224YLBNfRmUQyqYkAKi37EXSjVnBKwIBwC8+qixWTVlkknHCA9mGmTzxWvpThwLJXgFjfH/GE9FPGw8JpOp2oWwAwADp1bENOxuyObwkMKOD0jPHQoqGPbW/tocEAoCZBV03nHCA/Z3zPdtss9JJmoqj6g+lXJqBm+QOlUYIRofkmQX9nY+WbtxrkWrGhnhLIMfB+Tn97NFQOMAN9pMsl16zIlYkumIwlJSCPhYAbtxXvHPKQhtvCQQASzXzR+8UxyeVdFxoF0wRYc0oRjCHTyfEoT4RAKYX9Bq5ysPN8JxAAHBvWm3/Sx0YlEkVvK4Jmbd9WqNDiALzyrPRF06HLRtmi9462aiNFwUCgLvTqmlhgYcvP9fDsgSCoTUh8w6fet5bOBYdyvomppQ7OfXaRNM7tWyr8ahAhoknptUTo8GDGfnYiK/7M0PrhrBuC8QgdCgj+yXGcfCvLlY0Lx0MuhoPFbSvodaw3v5oMR0X/TI7NiSPTynd/AgWH+6Buj8JdO5YiGEwANyb0TwY+qzg0R6oTW5GuzulAkBPmBtOd3WtXtWxoi1/6Fuqs/J1dxgb8n3p2cihYf9kQSdeMrY1nhYIAOYXjULJAICnDgdfPBPt5qVXAududj8IwXBa6o1wH12r3bzb6tz2eHuF1wUCgMk5rd6yj434QwHm4FD34qGVyrKurYIxCI0N+fpjAgDkZ7Vd7WJLCu/GQKu5ca+lm048wsciHM/JtydVu/PHPa90PN1ZxGAZ9PoXYqruVBvWXNnME9quZbfsgx6ozd0pdXJOB4BQgDt7JOiTOl56VvpsCOu4QKLAHBv1iwJzciwwNafnC2qnr7hX7I8eqE2hpJuWczjr+/xT4aE+8ZcXqh2t6VxJ3TsdA0VD/OiAxHEoN6u9f6U+W/J63LOa/SQQAJQqJseqw2l5tqwfzsqFEjs1r3Uove9CEI0Qeu5kkGOQZWPTxBMPpuD3EftmCFthrmz8+9sL7Q1NUnHhxJjf35nDe3XTaSh2o2XrnZnEkwTm2AHf00dCJ8b89aZ19W5z39kDRA7ddY/tQLlqYoCQnzt1KHhqLFCsGE117/eeOzEitTT88c09jkgQQqm4cDAjSwJTrhpT88an403bQ0U+u2CfDWErYAwzC7qiOScPBu7PqIN9Ym+EzxW02p5uPF2s2nt+blKyVzh/OjxT1AFAN5yb9z090bwt+7IHWkHVnSt3mqaNgz6W51A8yo8O+har5l4dwdEf41oqzhX25vk9WWIPpOWhlHj2aKilWONT2viUJw4+d8P+FggAMIZa02oXU6cT4nMnQ7qBZZFR9T041D3oZ1oaXlhy20OEA1wmKQ6nJJ/EOA5MzmkfXW+UKoY3F9h3xb4XqI1l41LVNB1sGril2bLI9MWEsI/DAG6WsVgGFM1pKI/+DiE/OzIg/9Gr8YCPqzctRbNzBf1OXjE2evh1P/KYCNSmWrcmptWW6kgiK/BoZFB+8UxENxyeZ3TDsXY/ea0bWNHwbs8HBgBZZAf6xGxKSsVFSWRsBxgWXb7ZyBW0Lq/LdhoCxz11h2iIf+lsRODR9PzymoBpQUuxc7Oq1rFPv8Qz4SDXG+WfPRFiELQL4OuKXSgaXniOvRM8tgK1kUU2FuHiUV4SmIMZnyQyV8ebhokbLbvRspcapvs5Hp5HIT97JOML+LmVfCoa4pMx8ZcXKqWK3iL3OEcXeMwFWiEc4J4+EhQFVHmQ56fiYjoh/uZKTdNtVXcME2PAizXLcbDjwPrxjmOBYRDDIFlkZJEdSYsASNWd9mkNw2k5FuYu3mxYFq7UrVLV3NfJ+c55UgRawS8z4QAf9rNPHQnyPBrPL5/8FQ3xpw8F3r1QaX+LEDp3LPTx9ZphYpZBLAtPHw3lCurigxqPYyN+28G38woA2Hb7FD24O916vPub9ezXicRHpqU6LVUvlOD2pOKTWJ/EyCIriYxPYucXP1vF5FgUC3M8xwAsC8Fzy0fDOBhrOr5+X9ENe2ZeV3Sb1GFvXuCJ64G2ACHgOcQgxLLAcUzQx7WPpbIdsB1s245tg4OxaeEnVpf1PHE90BZgDIaJH6xdOHu7KvK4sv9W4ymeggpEcQUViOIKKhDFFVQgiiuoQBRXUIEorqACUVxBBaK4ggpEcQUViOIKKhDFFVQgiiuoQBRXUIEorqACUVxBBaK4ggpEcQUViOIKKhDFFVQgiiuoQBRXUIEorqACUVxBBaK4ggpEcQUViOIKKhDFFVQgiiuoQBRXUIEorqACUVxBBaK4ggpEcQUViOIKKhDFFVQgiiv+H9lqAaTmWDepAAAAAElFTkSuQmCC";
  function renderPdfSection(doc, s, W, H, M, y) {
    const CW = W - M * 2;
    const GOLD=[201,164,76], INK=[40,40,48], BROWN=[176,130,38], THEMEINK=[60,48,20],
          WHYFILL=[251,247,233], WHYLINE=[226,207,143], WHYLBL=[150,120,40], WHYTXT=[104,96,84],
          TBLLINE=[224,210,176];
    const kbreak = (need) => { if (y + need > H - M) { doc.addPage(); y = M; } };
    const tokenize=(pg)=>{ const words=[];
      String(pg).split(/(\*\*[^*]+\*\*)/g).filter(Boolean).forEach(seg=>{
        if(/^\*\*[^*]+\*\*$/.test(seg)){ seg.slice(2,-2).split(/\s+/).forEach(w=>{ if(w) words.push({w,b:true}); }); return; }
        seg.split(/(\*[^*]+\*)/g).filter(Boolean).forEach(s2=>{
          if(/^\*[^*]+\*$/.test(s2)){ s2.slice(1,-1).split(/\s+/).forEach(w=>{ if(w) words.push({w,i:true}); }); return; }
          s2.replace(/\*/g,"").split(/\s+/).forEach(w=>{ if(w) words.push({w}); }); }); });
      return words; };
    // Same-style words drawn as ONE string so jsPDF's exact spacing is used (word-by-word
    // placement drifts via getTextWidth↔render kerning mismatch and fuses words).
    const richText=(pg,x,size,color,maxW,lh)=>{ const words=tokenize(pg); if(!words.length) return;
      const fsOf=(t)=> t.b?"bold":t.i?"italic":"normal";
      const wstr=(s2,st)=>{ doc.setFont("helvetica",st); return doc.getTextWidth(s2); };
      doc.setFontSize(size); doc.setFont("helvetica","normal"); const sp=doc.getTextWidth(" ");
      if(!words.some(t=>t.b||t.i)){
        doc.setFont("helvetica","normal"); doc.setTextColor(...color);
        for(const ln of doc.splitTextToSize(words.map(t=>t.w).join(" "), maxW)){ kbreak(lh); doc.text(ln,x,y); y+=lh; }
        return; }
      const lines=[]; let line=[], lw=0;
      for(const tok of words){ const tw=wstr(tok.w, fsOf(tok));
        if(!line.length){ line=[tok]; lw=tw; }
        else if(lw+sp+tw>maxW){ lines.push(line); line=[tok]; lw=tw; }
        else { line.push(tok); lw+=sp+tw; } }
      if(line.length) lines.push(line);
      for(const ln of lines){ kbreak(lh); let px=x, i=0;
        while(i<ln.length){ const st=fsOf(ln[i]); const grp=[]; let j=i;
          while(j<ln.length && fsOf(ln[j])===st){ grp.push(ln[j].w); j++; }
          const str=grp.join(" "); doc.setFont("helvetica",st); doc.setTextColor(...color);
          doc.text(str, px, y); px += wstr(str, st);
          if(j<ln.length && !/^[,.;:!?)]/.test(ln[j].w)) px += sp;
          i=j; }
        y+=lh; } };
    // heading with two-tone gold underline
    kbreak(40);
    doc.setFont("helvetica","bold"); doc.setFontSize(13.5); doc.setTextColor(...BROWN);
    const hl=doc.splitTextToSize(s.heading||"",CW); doc.text(hl,M,y); y+=hl.length*16;
    doc.setDrawColor(...TBLLINE); doc.setLineWidth(0.5); doc.line(M,y+3,W-M,y+3);
    doc.setDrawColor(...GOLD); doc.setLineWidth(1.6); doc.line(M,y+3,M+46,y+3); y+=15;
    const size=11, lh=size+3.5;
    const paras=String(s.body||"").split(/\n\s*\n|\n/).map(x=>x.trim()).filter(Boolean);
    for(let pi=0; pi<paras.length; pi++){
      const pg=paras[pi];
      if (pg.indexOf("### ")===0){
        const txt=pg.slice(4).replace(/\*/g,""); doc.setFont("helvetica","bold"); doc.setFontSize(size+1);
        const L=doc.splitTextToSize(txt,CW); kbreak(L.length*(size+3)+14); y+=6;
        doc.setTextColor(...BROWN); doc.text(L,M,y); y+=L.length*(size+3)+5; continue;
      }
      if (pg.indexOf("★ ")===0){
        const txt=pg.slice(2).replace(/\*/g,""); doc.setFontSize(size+1.5);
        const L=doc.splitTextToSize(txt, CW-46); const bandH=16 + L.length*(size+4) + 12;
        kbreak(bandH+8); y+=4;
        doc.setFillColor(250,246,235); doc.setDrawColor(...WHYLINE); doc.setLineWidth(0.5);
        doc.roundedRect(M, y, CW, bandH, 5,5, "FD");
        doc.setFillColor(...GOLD); doc.rect(M, y, 4, bandH, "F");
        doc.setFont("helvetica","bold"); doc.setFontSize(7.5); doc.setTextColor(...WHYLBL);
        doc.text("THEME TO HOLD", M+18, y+16);
        doc.setFont("helvetica","bold"); doc.setFontSize(size+1.5); doc.setTextColor(...THEMEINK);
        doc.text(L, M+18, y+30); y += bandH + 10; continue;
      }
      { const TLm = pg.replace(/\*/g,"").replace(/^\s*[-•]\s*/,"").trim().match(/^»\s*TIMELINE\s*\|(.+)$/i);
        if (TLm){
          const segs=TLm[1].split("|").map(s=>s.trim()).filter(Boolean);
          const cells=segs.map(s=>{ const m=s.match(/^([A-Za-z ]+):\s*(.+)$/); return m?{lbl:m[1].trim().toUpperCase(),txt:m[2].trim()}:{lbl:"",txt:s}; });
          const n=cells.length||1; const gap=6; const colW=(CW-gap*(n-1))/n;
          const FILLS={PAST:[243,238,225],NOW:[246,231,191],NEXT:[253,249,239]};
          doc.setFontSize(size-2);
          const bodyLines=cells.map(c=>doc.splitTextToSize(c.txt.replace(/\*/g,""), colW-10));
          const maxBody=Math.max(1,...bodyLines.map(b=>b.length));
          const tlh=size-0.5; const bandH=14 + maxBody*tlh + 8;
          kbreak(bandH+8); y+=4;
          cells.forEach((c,ci)=>{ const cx=M+ci*(colW+gap);
            doc.setFillColor(...(FILLS[c.lbl]||[248,244,233])); doc.setDrawColor(...WHYLINE); doc.setLineWidth(0.4);
            doc.roundedRect(cx, y, colW, bandH, 4,4, "FD");
            doc.setFont("helvetica","bold"); doc.setFontSize(7.5); doc.setTextColor(...WHYLBL);
            doc.text(c.lbl, cx+8, y+12);
            doc.setFont("helvetica","normal"); doc.setFontSize(size-2); doc.setTextColor(...INK);
            let by=y+12+10; (bodyLines[ci]||[]).forEach(bl=>{ doc.text(bl, cx+8, by); by+=tlh; });
          });
          y += bandH + 8; continue;
        }
      }
      if (/^\s*\**\s*»?\s*\**\s*DASHATABLE\b/i.test(pg.replace(/^\s*[-•]\s*/,""))){
        const dtf=(window.currentData&&window.currentData.analysis&&window.currentData.analysis.domainFacts&&window.currentData.analysis.domainFacts[domainKey])||null;
        const rows=dashaTableRows(dtf);
        if(rows.length>=2){
          const cTf=M+4, cPh=M+120, cTh=M+212, cMe=M+306, meW=(W-M)-cMe-4;
          y+=4; kbreak(22);
          doc.setFillColor(243,238,225); doc.rect(M, y, CW, 15, "F");
          doc.setFont("helvetica","bold"); doc.setTextColor(...WHYLBL); doc.setFontSize(7.5);
          doc.text("Timeframe",cTf+4,y+10); doc.text("Phase",cPh,y+10); doc.text("Theme",cTh,y+10); doc.text("What it means",cMe,y+10);
          y+=15; doc.setFontSize(size-2.5);
          rows.forEach(r=>{
            const act=r.status==="active";
            const meLines=doc.splitTextToSize(String(r.meaning||""), meW);
            const thLines=doc.splitTextToSize(String(r.theme||""), cMe-cTh-8);  // wrap theme so long past-row themes don't run into the meaning column
            const rh=Math.max(14, 5+Math.max(thLines.length, meLines.length)*8);
            kbreak(rh+2);
            if(act){ doc.setFillColor(253,248,236); doc.rect(M, y, CW, rh, "F"); doc.setFillColor(200,157,60); doc.rect(M, y, 3, rh, "F"); }
            else if(r.openingSoon){ doc.setFillColor(251,246,234); doc.rect(M, y, CW, rh, "F"); doc.setFillColor(224,207,154); doc.rect(M, y, 3, rh, "F"); }
            else if(r.status==="past"){ doc.setFillColor(250,248,243); doc.rect(M, y, CW, rh, "F"); }
            const ty=y+9; const emph=act||r.openingSoon;
            doc.setFont("helvetica",emph?"bold":"normal"); doc.setTextColor(...(emph?[138,109,31]:INK)); doc.setFontSize(size-2.5);
            const lbl = act?("NOW"+(r.endingSoon?" · ending ":"  ")) : (r.openingSoon?"> opening soon ":(r.status==="future"?"> ":""));
            doc.text(lbl+String(r.years||""), cTf+4, ty);
            doc.setFont("helvetica","normal");
            doc.setTextColor(...(emph?[138,109,31]:INK)); doc.text(String(r.phase||""), cPh, ty);
            doc.setTextColor(...MUTE); let thy=ty; thLines.forEach(tl=>{ doc.text(tl, cTh, thy); thy+=8; });
            doc.setTextColor(...INK); let my=ty; meLines.forEach(ml=>{ doc.text(ml, cMe, my); my+=8; });
            y+=rh;
          });
          { y+=6; y = whatsNextPdf(doc, M, CW, y, size, kbreak); }
          y+=10;
        }
        continue;
      }
      if (pg.indexOf("» ")===0){
        const whyLines=[]; let k=pi; doc.setFontSize(size-1.5);
        for(; k<paras.length && paras[k].indexOf("» ")===0
              && !/^»\s*TIMELINE\s*\|/i.test(paras[k])
              && !/^\s*»?\s*DASHATABLE\b/i.test(paras[k]); k++){
          doc.splitTextToSize(paras[k].slice(2).replace(/\*/g,""), CW-26).forEach(x=>whyLines.push(x)); }
        const wlh=size+0.5; const panelH=16 + 10 + whyLines.length*wlh + 6;
        kbreak(panelH+6); y+=4;
        doc.setFillColor(...WHYFILL); doc.setDrawColor(...WHYLINE); doc.setLineWidth(0.5);
        doc.roundedRect(M, y, CW, panelH, 5,5, "FD");
        doc.setFillColor(...GOLD); doc.rect(M, y, 4, panelH, "F");
        doc.setFont("helvetica","bold"); doc.setFontSize(7.5); doc.setTextColor(...WHYLBL);
        doc.text("WHY THIS READING", M+16, y+15);
        doc.setFont("helvetica","italic"); doc.setFontSize(size-1.5); doc.setTextColor(...WHYTXT);
        let wy=y+15+13; for(const wl of whyLines){ doc.text(wl, M+16, wy); wy+=wlh; }
        y += panelH + 8; pi=k-1; continue;
      }
      if (pg.indexOf("- ")===0){
        const txt=pg.slice(2); const L=doc.splitTextToSize(txt.replace(/\*/g,""), CW-22);
        kbreak(L.length*lh+6);
        doc.setFillColor(...GOLD); doc.circle(M+6, y-3, 1.6, "F");
        richText(txt, M+16, size, INK, CW-16, lh); y+=4; continue;
      }
      if (/^\*\*[^*]+\*\*$/.test(pg)){
        const txt=pg.slice(2,-2); doc.setFont("helvetica","bold"); doc.setFontSize(size+0.5);
        const L=doc.splitTextToSize(txt,CW); kbreak(L.length*(size+3)+12); y+=5;
        doc.setTextColor(...INK); doc.text(L,M,y); y+=L.length*(size+3)+4; continue;
      }
      kbreak(lh+2); richText(pg, M, size, INK, CW, lh); y+=8;
    }
    y += 6;
    return y;
  }

  function exportTransitPDF(sections, facts) {
    if (!window.jspdf || !window.jspdf.jsPDF) { alert("PDF library not loaded. Refresh and retry."); return; }
    const jsPDF = window.jspdf.jsPDF;
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 48;
    let y = M;
    const kbreak = (need) => { if (y + need > H - M) { doc.addPage(); y = M; } };
    doc.setFillColor(11,14,26); doc.rect(0,0,W,4,"F");
    try { const S=40; doc.addImage(AI_PDF_LOGO,"PNG",W/2-S/2,40,S,S); } catch(_){}
    y = 40+40+16;
    doc.setFont("helvetica","bold"); doc.setFontSize(19); doc.setTextColor(201,164,76);
    doc.text("AstroIndicators", W/2, y, {align:"center"}); y+=6;
    doc.setDrawColor(201,164,76); doc.setLineWidth(0.8); doc.line(W/2-28,y+6,W/2+28,y+6); y+=26;
    doc.setFont("helvetica", "bold"); doc.setFontSize(18); doc.setTextColor(30, 30, 40);
    doc.text("Saturn & Planetary Transit Report", W/2, y, {align:"center"}); y += 20;
    doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(120, 120, 130);
    doc.text("For " + (facts.moonSign || "") + " Moon  ·  as of " + (facts.asOf || "") + " (" + (facts.tzLabel || "") + ")", W/2, y, {align:"center"}); y += 22;
    sections.forEach(s => { y = renderPdfSection(doc, s, W, H, M, y); });
    kbreak(48);
    doc.setFont("helvetica", "bold"); doc.setFontSize(10.5); doc.setTextColor(150, 120, 40);
    doc.text("A note on this reading", M, y); y += 15;
    doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.setTextColor(95, 95, 105);
    const closeTxt = "Transit always works under your current Dasha — read this alongside your running periods, and above all against your own lived experience, which is the truest test of any reading. Because the planets keep moving, this report reflects the sky as of the date above; it is worth re-reading as each new window opens.";
    const cL = doc.splitTextToSize(closeTxt, W - M * 2); kbreak(cL.length * 13 + 12); doc.text(cL, M, y); y += cL.length * 13 + 12;
    kbreak(30);
    doc.setFont("helvetica", "italic"); doc.setFontSize(8.5); doc.setTextColor(140, 140, 150);
    doc.text(doc.splitTextToSize("Educational guidance for self-reflection, not a prediction or professional advice.  © AstroIndicators · astroindicators.com", W - M * 2), M, y);
    addPdfPageNumbers(doc);
    const safe = ((clientCode && clientCode()) || "report").replace(/[^a-z0-9]/gi, "_");
    try {
      const blob = doc.output("blob"); const url = URL.createObjectURL(blob);
      const a = document.createElement("a"); a.href = url; a.download = "AstroIndicators_Transit_" + safe + ".pdf";
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1500);
    } catch (e) { doc.save("AstroIndicators_Transit_" + safe + ".pdf"); }
  }

  // All-Domains bundle: generate/fetch all 7 domains and render one combined book.
  async function openAllDomainsReport() {
    const host = $("domainReport"); if (!host) return;
    host.innerHTML = `<div class="pp-empty">Building your complete Life Domains blueprint — all seven areas.<br>
      <span style="display:inline-block;margin:10px 0;padding:5px 16px;background:rgba(201,168,76,0.16);border:1px solid rgba(201,168,76,0.6);border-radius:999px;color:#c9a84c;font-weight:700">⏱ This takes about 5–7 minutes — seven detailed readings are being written</span><br>
      Please keep this page open and don't refresh — your blueprint is being prepared.</div>`;
    try { host.scrollIntoView(); } catch (_) {}
    try {
      const cid = window.AI_chartId();
      const bundleItem = "domain_all";
      // If the combined book is already cached, use it.
      const cached = await srv({ action:"fetch", chartId: cid, item: bundleItem, lang:"en" });
      let combined = cached && cached.sections;
      if (!combined) {
        combined = [];
        // Resilience: after each domain we store partial progress under a progress
        // key, so a dropped connection / refresh resumes instead of losing paid work.
        const progressKey = "domain_all_progress";
        let done = {};
        try {
          const prog = await srv({ action:"fetch", chartId: cid, item: progressKey, lang:"en" });
          if (prog && prog.sections && Array.isArray(prog.sections)) {
            combined = prog.sections;
            // which domains are already in the partial combined book
            for (const s of combined) if (s._divider) done[s.domain] = true;
          }
        } catch (_) {}
        for (const k of DOMAIN_KEYS) {
          if (done[k]) continue;  // already built in a previous (interrupted) run
          host.querySelector(".pp-empty") && (host.querySelector(".pp-empty").innerHTML =
            `Building your complete blueprint…<br><span style="color:#c9a84c;font-weight:700">Now reading: ${esc(DOMAIN_LABELS[k])}</span><br><span style="opacity:.7">(${DOMAIN_KEYS.indexOf(k)+1} of ${DOMAIN_KEYS.length}) · about 5–7 minutes total · please don't refresh</span>`);
          let secs = null;
          const one = await srv({ action:"fetch", chartId: cid, item: DOMAIN_ITEM(k), lang:"en" });
          // Use the cached section only if it was written for the current Mahadasha.
          if (one && one.sections && (!one.period || one.period === currentMdKey(k))) secs = one.sections;
          if (!secs) {
            const facts = (window.currentData && window.currentData.analysis
                          && window.currentData.analysis.domainFacts
                          && window.currentData.analysis.domainFacts[k]) || null;
            if (facts) {
              try {
                const data = await fetchStreamedReport("/api/domain-report", { domainKey:k, facts });
                if (data.success && Array.isArray(data.sections) && data.sections.length) {
                  secs = data.sections;
                  srv({ action:"store", chartId: cid, item: DOMAIN_ITEM(k), lang:"en", sections: secs, paymentId: null });
                }
              } catch (_) {}
            }
          }
          if (secs && secs.length) {
            combined.push({ _divider:true, domain:k, heading: DOMAIN_LABELS[k] + " Blueprint" });
            secs.forEach(s => combined.push({ ...s, _domain:k }));
            // persist partial progress so an interruption resumes here
            try { await srv({ action:"store", chartId: cid, item: progressKey, lang:"en", sections: combined, paymentId: null }); } catch (_) {}
          }
        }
        if (!combined.length) throw new Error("Could not build the combined report. Please try again — any completed sections are saved.");
        srv({ action:"store", chartId: cid, item: bundleItem, lang:"en", sections: combined,
              paymentId: (window.AI_lastPayment && window.AI_lastPayment[bundleItem]) || null });
      }
      renderAllDomainsFlipbook(host, combined);
    } catch (e) { host.innerHTML = `<div class="pp-empty">${esc(e.message)}</div>`; }
  }

  // The current Mahadasha key for a domain, matching the server's mdPeriodKey()
  // exactly ("md:<lord>:<years-without-spaces>"). Used to tell whether a cached
  // domain report was written for the CURRENT MD or a past one.
  function currentMdKey(domainKey) {
    try {
      const f = window.currentData && window.currentData.analysis && window.currentData.analysis.domainFacts
                && window.currentData.analysis.domainFacts[domainKey];
      const c = f && f.dashaTiming && f.dashaTiming.current;
      if (!c || !c.lord) return null;
      return "md:" + c.lord + ":" + String(c.years == null ? "" : c.years).replace(/\s+/g, "");
    } catch (e) { return null; }
  }

  async function openDomainReport(domainKey) {
    const host = $("domainReport"); if (!host) return;
    try { primeAudio(); } catch (_) {}   // unlock audio inside the click gesture, for the ready-chime
    const prep = startPreparing(host, `Reading your ${esc(DOMAIN_LABELS[domainKey]||"domain")} blueprint…`, 140000);
    try { host.scrollIntoView(); } catch (_) {}
    try {
      const cid = window.AI_chartId();
      const item = DOMAIN_ITEM(domainKey);
      // EXEMPTED is owner-only and view-only: never read from or written to the server cache — it is
      // always regenerated fresh in the owner's session and never persisted (the requested safety net).
      const _noCache = (domainKey === "exempted") || _previewAsCustomer;
      const cached = _noCache ? null : await srv({ action:"fetch", chartId: cid, item, lang:"en" });
      let sections = cached && cached.sections;
      // Period-aware cache: if the cached report was written for a PAST Mahadasha,
      // the reading has moved on — drop the cache and regenerate, which hits the
      // paywall for the current MD. A null stored period = legacy/owner cache → keep.
      if (sections && cached.period) {
        const curKey = currentMdKey(domainKey);
        if (curKey && cached.period !== curKey) { sections = null; }
      }
      let freshlyGenerated = false;
      if (!sections) {
        const facts = (window.currentData && window.currentData.analysis
                      && window.currentData.analysis.domainFacts
                      && window.currentData.analysis.domainFacts[domainKey]) || null;
        if (!facts) throw new Error(_noCache ? "Owner-only module unavailable — regenerate the chart with the owner key set in this browser." : "Chart facts unavailable — please regenerate your chart.");
        const data = await fetchStreamedReport("/api/domain-report", { domainKey, facts });
        // Mahadasha rolled over (or not yet paid for this MD): the server returns 402.
        // Send the buyer to pay for the current Mahadasha, then retry the open.
        if (data && !data.success && data.error && /requires payment|^payment/i.test(String(data.error)) && domainKey !== "exempted" && !_previewAsCustomer) {
          prep.stop();
          payThenRun(item, P(item, 1199), (DOMAIN_LABELS[domainKey] || "Domain") + " Blueprint",
            () => openDomainReport(domainKey), /*forcePay*/ true);
          return;
        }
        if (!data.success) throw new Error(data.error || "Report writer unavailable.");
        freshlyGenerated = true;
        sections = data.sections || [];
        if (!Array.isArray(sections) || sections.length === 0)
          throw new Error("The report came back empty. Please try again in a moment.");
        // sanity: every section must have a heading and some body
        sections = sections.filter(s => s && (s.heading || s.body));
        if (!sections.length) throw new Error("The report came back without readable content. Please try again.");
        if (!_noCache) srv({ action:"store", chartId: cid, item, lang:"en", sections,
              paymentId: (window.AI_lastPayment && window.AI_lastPayment[item]) || null });
      }
      if (!Array.isArray(sections) || !sections.length) {
        host.innerHTML = `<div class="pp-empty">This report has no content yet. Please try opening it again.</div>`;
        return;
      }
      _reportLang = "EN";
      // B1 — enrich ONCE (transit + pocket) so the transit prose is part of the cached English and
      // rides the AI translation; render-time injections then see the markers and no-op (idempotent).
      const enriched = withPocketCard(withTransitSection(sections, domainKey), domainKey);
      _domCtx = { domainKey, host, cache: { EN: enriched } };   // English source for the language picker
      prep.done();
      if (freshlyGenerated) { try { ringReminder(); } catch (_) {} }  // ring (up to 3×, stops on tab focus) when ready
      renderDomainFlipbook(host, domainKey, enriched);
    } catch (e) { prep.stop(); host.innerHTML = `<div class="pp-empty">${esc(e.message)}</div>`; }
  }

  // ── Chart glossary (AI-translation era) ──────────────────────────────────────
  // The report's PROSE is translated in context by the API; the chart TABLE is
  // rendered from this deterministic glossary so the structured terms are always the
  // owner-approved native words (not a translator's guess). _reportLang is set by the
  // in-report language picker; "EN" renders plain English. Only a handful of standard
  // astrological terms per language — small enough to verify by hand.
  let _reportLang = "EN";
  let _domCtx = null;   // { domainKey, host, cache:{ EN:[sections], TA:[...] } } for the open domain report
  // Languages offered in the in-report picker. Add the four others once their chart
  // glossary (CHART_I18N) is filled in — the picker reads from CHART_I18N presence.
  const UI_LANGS = [{ code:"EN", label:"English" }, { code:"TA", label:"தமிழ் · Tamil" }];
  // Scaffold string getter: translated value for the active report language, else English.
  function SC(key, en){
    const t = _domCtx && _domCtx.scaffoldT && _domCtx.scaffoldT[_reportLang];
    return (t && t[key] != null) ? t[key] : en;
  }
  // The fixed (non-AI) strings on the cover, birth-details, how-to-read and re-read pages.
  // Translated alongside the report so a non-English report reads fully in-language.
  function scaffoldEN(domainKey){
    const L = DOMAIN_LABELS[domainKey] || "";
    return {
      coverKick: L + " Report",
      title: (L || "Domain") + " Blueprint",
      coverSub: "A Vedic reading of your " + L,
      birthTitle: "Birth Details",
      lblName: "Name", lblDob: "Date of birth", lblTob: "Time of birth", lblPlace: "Place", lblClient: "Client ID",
      readKick: "How to Read This", readTitle: READ_NOTE_TITLE, readTag: READ_NOTE_TAG, readOpener: READ_NOTE_OPENER,
      shortLines: SHORT_LINES, fullLines: READ_NOTE_LINES,
      reRead: "Re-reading reveals its deeper meaning.",
      closeTitle: "A closing note",
      closeDisc: (domainKey==="health")
        ? "This wellbeing blueprint is for self-reflection only and is NOT medical advice, diagnosis, or treatment. Always consult a qualified doctor for any health concern."
        : (domainKey==="wealth")
        ? "This wealth blueprint describes financial temperament for self-reflection only and is NOT financial, investment, or tax advice. It never guarantees returns. Always consult a licensed financial advisor before any financial decision."
        : (domainKey==="fortune")
        ? "This fortune blueprint reads luck, life-purpose and the paternal bond as symbolic tendencies for self-reflection only. It makes NO prediction about anyone's health, lifespan, or wellbeing; any note about a parent is a gentle prompt for care and connection, never a forecast."
        : (domainKey==="foreign")
        ? "This foreign-settlement blueprint describes relocation tendencies and timing windows for self-reflection only. It is NOT immigration, legal, or tax advice and makes NO promise that any visa, PR, or citizenship application will succeed. Always consult a licensed immigration professional before any filing or move."
        : (domainKey==="exempted")
        ? "This owner-only module offers preventive-care and vigilance guidance for the practitioner's confidential consultation. It is NOT medical advice, diagnosis, prognosis, or any statement about life expectancy. Every window is only a prompt for proactive health screenings and preparedness; any real symptom deserves a qualified doctor."
        : "This blueprint offers interpretive guidance for reflection, in the spirit of the classical texts — not a prediction of fixed outcomes.",
      closeFoot: "You are encouraged to sit with this reading against your own lived experience — that is the truest test of any blueprint.",
      lblClientId: "Your Client ID",
      wordDisc: "This report is educational and self-reflective, offering indicative astrological insight, not professional advice or a guarantee of outcomes. Health-related content is not medical advice.",
    };
  }
  const CHART_I18N = {
    TA: {
      planets: { Sun:"சூரியன்", Moon:"சந்திரன்", Mars:"செவ்வாய்", Mercury:"புதன்", Jupiter:"குரு", Venus:"சுக்கிரன்", Saturn:"சனி", Rahu:"ராகு", Ketu:"கேது" },
      signs: { Aries:"மேஷம்", Taurus:"ரிஷபம்", Gemini:"மிதுனம்", Cancer:"கடகம்", Leo:"சிம்மம்", Virgo:"கன்னி", Libra:"துலாம்", Scorpio:"விருச்சிகம்", Sagittarius:"தனுசு", Capricorn:"மகரம்", Aquarius:"கும்பம்", Pisces:"மீனம்" },
      dignity: { Exalted:"உச்சம்", Debilitated:"நீசம்", "Own sign":"ஆட்சி" },
      house: (n)=> n+"-ஆம் வீடு",
      col: { planet:"கிரகம்", d1:"D1 (பிறப்பு)", d9:"D9", note:"குறிப்பு" },
      title: (v)=> "ஜாதக ஒப்பீடு — D1 · D9"+(v?" · "+v:""),
      intro: "ஒரு கிரகம் ஒன்றுக்கு மேற்பட்ட ஜாதகங்களில் வலிமையுடன் இருக்கும்போது, அந்த ஒற்றுமையே உங்கள் பலனில் மிகவும் நம்பகமான சமிக்ஞை. வீடுகள் அந்தந்த ஜாதகத்தின் லக்னத்திலிருந்து எண்ணப்படுகின்றன.",
      foot: "“—” என்பது அந்தக் கிரகத்தின் அம்ச நிலை இந்தத் துறைக்கு முக்கியமில்லை என்பதைக் குறிக்கிறது.",
      note: { exalted:"வலிமையானது — உண்மையான பலம்", debilitated:"அழுத்தத்தில் — கவனம் தேவை", own:"ஆட்சியில் — நம்பகமான பலம்", karaka:(k)=>"உங்கள் "+k+" — இத்துறையின் முக்கிய கிரகம்", lord:"இந்தத் துறையின் வீட்டை ஆளும் கிரகம்" },
    },
  };
  const _cl = () => CHART_I18N[_reportLang] || null;            // active chart locale, or null for EN
  const GP = (p)=> { const g=_cl(); return (g && g.planets[p]) || p; };       // planet name
  const GS = (s)=> { const g=_cl(); return (g && g.signs[s]) || s; };         // sign name
  const GDIG = (d)=> { const g=_cl(); return (g && g.dignity[d]) || d; };     // dignity word
  const GHOUSE = (n)=> { const g=_cl(); return g ? g.house(n) : ordK(n); };   // "8th" / "8-ஆம் வீடு"
  // Legacy aliases used by the on-screen flipbook table (now language-aware):
  const GRAHA = (p)=> GP(p);
  const RASI  = (s)=> GS(s);
  // Shared, language-aware chart text (used by both the flipbook and Word tables).
  const chartNote = (p, d1P, facts) => {
    const a = d1P[p]; if (!a) return ""; const g=_cl();
    // DIGNITY ISOLATION (master shared fix #1): dignity is shown per-chart in each column (D1, D9 and
    // the domain's varga each read their OWN dignity), so the Note carries only the chart-INDEPENDENT
    // role — the karaka and house-lordship. It must NOT emit a D1 dignity label here, because a single
    // Note sits across all the divisional columns and a D1 'Exalted — a genuine asset' would misread
    // onto a D9/D4 row where the planet is actually weak.
    if (p===facts.karakaPlanet)    return g? g.note.karaka(facts.karaka) : "your "+facts.karaka+" — key to this domain";
    if (facts.d1.houseLord===p)    return g? g.note.lord        : "rules your "+facts.houseName+" house";
    // A stellium (3+ planets sharing one house) is a strong, reading-shaping concentration.
    // Flag it on the otherwise-unnoted planets so the table explains why that house's themes
    // (e.g. a 10th-house career cluster behind a career-marriage overlap) weigh so heavily.
    const houseCount = Object.keys(d1P).filter(k=>k!=="Lagna" && d1P[k] && d1P[k].house===a.house).length;
    if (houseCount>=3)             return GHOUSE(a.house)+" cluster";
    return "";
  };
  const chartCol     = (k)=> { const g=_cl(); const en={planet:"Planet",d1:"D1 (birth)",d9:"D9",note:"Note"}; return (g && g.col[k]) || en[k]; };
  const chartHeading = (vLabel,showVarga)=> { const g=_cl(); const v=showVarga?vLabel:""; return g? g.title(v) : ("Chart Comparison — D1 · D9"+(showVarga?" · "+vLabel:"")); };
  const chartIntro   = ()=> { const g=_cl(); return g? g.intro : "Where a planet holds strength across more than one chart, that agreement is the most reliable signal in your reading. Houses are counted from each chart's own ascendant."; };
  const chartFoot    = ()=> { const g=_cl(); return g? g.foot : "“—” means the planet's divisional position isn't a focus for this domain."; };

  // Comparison page: D1 · D9 · divisional side-by-side, per planet, with a short note.
  function domainComparisonPage(domainKey, pnum) {
    const facts = (window.currentData && window.currentData.analysis
                  && window.currentData.analysis.domainFacts
                  && window.currentData.analysis.domainFacts[domainKey]) || null;
    if (!facts || !facts.d1 || !facts.d1.placements) return "";
    const PLANETS = ["Sun","Moon","Mars","Mercury","Jupiter","Venus","Saturn","Rahu","Ketu"];
    const d1P = facts.d1.placements;
    // D9 placements: prefer the engine's d9.placements (carries sign + house + its OWN navamsha
    // dignity); fall back to inverting d9.houses (house-only) for older payloads.
    let d9P = (facts.d9 && facts.d9.placements) || null;
    if (!d9P && facts.d9 && facts.d9.houses) {
      d9P = {};
      for (const h of Object.keys(facts.d9.houses)) for (const p of (facts.d9.houses[h]||[])) d9P[p] = { house:+h };
    }
    d9P = d9P || {};
    const vP = (facts.vargaChart && facts.vargaChart.placements) || null;
    const vLabel = facts.divisional || (domainKey==="marriage"?"D9":"—");
    const showVarga = domainKey !== "marriage";  // marriage's divisional IS D9 — drop the redundant 4th column
    // dignity suffix for a divisional cell — read STRICTLY from that chart's own dignity, shown only
    // when non-Neutral so the compact columns don't widen for ordinary placements.
    const digSuffix = (pl)=> (pl && pl.dignity && pl.dignity!=="Neutral") ? " · "+GDIG(pl.dignity) : "";
    // A8 — Lagna (Asc) row so the ascendant is always visible, even with no planet in the 1st house.
    const d1Lag = facts.d1.lagnaSign || "";
    const d9Lag = (facts.d9 && facts.d9.lagnaSign) || "";
    const vLag  = (facts.vargaChart && facts.vargaChart.lagnaSign) || "";
    const lagDeg = (facts.d1.lagnaDegree!=null) ? (" "+facts.d1.lagnaDegree.toFixed(1)+"°") : "";
    const lagnaRow = d1Lag ? `<tr style="border-bottom:1px solid rgba(201,168,76,.35);background:#fbf3dc">
        <td style="font-weight:700;padding:2px 4px;color:#8a6d1f">Lagna (Asc)</td>
        <td style="padding:2px 4px;font-weight:600">${esc(GS(d1Lag))}${esc(lagDeg)}</td>
        <td style="padding:2px 4px">${d9Lag?esc(GS(d9Lag)):"—"}</td>
        ${showVarga?`<td style="padding:2px 4px">${vLag?esc(GS(vLag)):"—"}</td>`:""}
        <td style="opacity:.8;padding:2px 4px">Your ascendant — the point all houses count from.</td>
      </tr>` : "";
    const rows = PLANETS.filter(p=>d1P[p]).map(p => {
      const a = d1P[p];
      const d9h = d9P[p] ? ((d9P[p].sign ? GS(d9P[p].sign)+" " : "")+GHOUSE(d9P[p].house)+digSuffix(d9P[p])) : "—";
      const vh = (vP && vP[p]) ? (GS(vP[p].sign)+" "+GHOUSE(vP[p].house)+digSuffix(vP[p])) : "—";
      return `<tr style="border-bottom:1px solid rgba(201,168,76,.12)">
        <td style="font-weight:600;padding:2px 4px">${esc(GP(p))}</td>
        <td style="padding:2px 4px">${esc(GS(a.sign))} ${esc(GHOUSE(a.house))}${a.dignity&&a.dignity!=="Neutral"?" · "+esc(GDIG(a.dignity)):""}${degNakStr(a)?`<div style="font-size:.84em;opacity:.55;margin-top:1px">${esc(degNakStr(a))}</div>`:""}</td>
        <td style="padding:2px 4px">${esc(d9h)}</td>
        ${showVarga?`<td style="padding:2px 4px">${esc(vh)}</td>`:""}
        <td style="opacity:.8;padding:2px 4px">${esc(chartNote(p,d1P,facts))}</td>
      </tr>`;
    }).join("");
    return `<div class="pg"><div class="rule"></div>
      <h2 style="font-size:1.15rem">${esc(chartHeading(vLabel,showVarga))}</h2>
      <div class="bd" style="margin-bottom:6px;font-size:.82rem">${esc(chartIntro())}</div>
      <table class="cmp-table" style="width:100%;border-collapse:collapse;font-size:.72rem;line-height:1.25">
        <thead><tr style="color:var(--ai-gold);text-align:left;border-bottom:1px solid rgba(201,168,76,.4)">
          <th style="padding:3px 4px">${esc(chartCol('planet'))}</th><th style="padding:3px 4px">${esc(chartCol('d1'))}</th>
          <th style="padding:3px 4px">${esc(chartCol('d9'))}</th>${showVarga?`<th style="padding:3px 4px">${esc(vLabel)}</th>`:""}
          <th style="padding:3px 4px">${esc(chartCol('note'))}</th></tr></thead>
        <tbody>${lagnaRow}${rows}</tbody>
      </table>
      <div class="foot" style="margin-top:8px;font-size:.72rem">${esc(chartFoot())}</div>
      <span class="pnum">${pnum}</span></div>`;
  }

  // Chart-comparison table as standalone HTML for the Word export. Word renders it
  // cleanly and Word→Google Translate keeps the table intact (unlike the PDF, whose
  // layout Google mangles). Mirrors domainComparisonPage's data and column logic.
  function domainChartTableHtml(domainKey){
    const facts = (window.currentData && window.currentData.analysis
                  && window.currentData.analysis.domainFacts
                  && window.currentData.analysis.domainFacts[domainKey]) || null;
    if (!facts || !facts.d1 || !facts.d1.placements) return "";
    const PLANETS = ["Sun","Moon","Mars","Mercury","Jupiter","Venus","Saturn","Rahu","Ketu"];
    const d1P = facts.d1.placements;
    let d9P = (facts.d9 && facts.d9.placements) || null;   // prefer sign+house+dignity; fall back to house-only
    if (!d9P && facts.d9 && facts.d9.houses) { d9P = {}; for (const h of Object.keys(facts.d9.houses)) for (const p of (facts.d9.houses[h]||[])) d9P[p] = { house:+h }; }
    d9P = d9P || {};
    const vP = (facts.vargaChart && facts.vargaChart.placements) || null;
    const vLabel = facts.divisional || (domainKey==="marriage"?"D9":"—");
    const showVarga = domainKey !== "marriage";
    // A8 — Lagna (Asc) so the ascendant is visible even with no planet in the 1st house.
    const d1Lag = facts.d1.lagnaSign || "";
    const d9Lag = (facts.d9 && facts.d9.lagnaSign) || "";
    const vLag  = (facts.vargaChart && facts.vargaChart.lagnaSign) || "";
    const lagDeg = (facts.d1.lagnaDegree!=null) ? (" "+facts.d1.lagnaDegree.toFixed(1)+"°") : "";
    // ENGLISH Word may still be run through Google Translate by the reader, so it uses the
    // context-safe LINE format (isolated cells become "Ford"/"மீனா"). The AI-translated path
    // (picker) renders a proper TABLE from the glossary — nothing context-blind touches it.
    if (_reportLang === "EN") {
      const lines = PLANETS.filter(p=>d1P[p]).map(p=>{
        const a=d1P[p];
        const dig = (a.dignity && a.dignity!=="Neutral") ? " ("+a.dignity+")" : "";
        const d9h = d9P[p] ? (" · D9 "+ordK(d9P[p].house)+" house") : "";
        const vh  = (showVarga && vP && vP[p]) ? (" · "+vLabel+" "+vP[p].sign+" "+ordK(vP[p].house)) : "";
        const nt = chartNote(p,d1P,facts); const note = nt ? (" — "+nt) : "";
        const dn = degNakStr(a) ? (" · "+degNakStr(a)) : "";
        return `<p style="margin:3px 0;font-size:10.5pt"><b>${esc(p)}</b> — ${esc(a.sign)}, ${esc(ordK(a.house))} house${esc(dig)}${esc(dn)}${esc(d9h)}${esc(vh)}${esc(note)}</p>`;
      }).join("");
      const lagLine = d1Lag ? `<p style="margin:3px 0 7px;font-size:10.5pt;background:#fbf3dc;padding:4px 7px"><b>Lagna (Asc)</b> — ${esc(d1Lag)} rising${esc(lagDeg)}${d9Lag?" · D9 "+esc(d9Lag):""}${(showVarga&&vLag)?" · "+esc(vLabel)+" "+esc(vLag):""} — your ascendant, the point all houses are counted from.</p>` : "";
      return `<h2 style="color:#b0821f;margin:18px 0 6px">Chart Comparison — D1 · D9${showVarga?" · "+esc(vLabel):""}</h2>
        <p style="margin:0 0 8px;font-size:10pt;color:#555">Where a planet holds strength across more than one chart, that agreement is the most reliable signal in your reading. Houses are counted from each chart's own ascendant.</p>
        ${lagLine}${lines}`;
    }
    const cell = 'style="padding:3px 7px;border:1px solid #e2cf8f"';
    const th = 'style="padding:3px 7px;border:1px solid #e2cf8f;text-align:left;background:#fbf6e6;color:#8a6d1f"';
    const rows = PLANETS.filter(p=>d1P[p]).map(p=>{
      const a=d1P[p];
      const d9h = d9P[p] ? ((d9P[p].sign ? GS(d9P[p].sign)+" " : "")+GHOUSE(d9P[p].house)) : "—";
      const vh = (vP && vP[p]) ? (GS(vP[p].sign)+" "+GHOUSE(vP[p].house)) : "—";
      return `<tr>
        <td ${cell}><b>${esc(GP(p))}</b></td>
        <td ${cell}>${esc(GS(a.sign))} ${esc(GHOUSE(a.house))}${a.dignity&&a.dignity!=="Neutral"?" · "+esc(GDIG(a.dignity)):""}${degNakStr(a)?`<br><span style="color:#999;font-size:8.5pt">${esc(degNakStr(a))}</span>`:""}</td>
        <td ${cell}>${esc(d9h)}</td>
        ${showVarga?`<td ${cell}>${esc(vh)}</td>`:""}
        <td ${cell}>${esc(chartNote(p,d1P,facts))}</td>
      </tr>`;
    }).join("");
    const lagRowT = d1Lag ? `<tr style="background:#fbf3dc"><td ${cell}><b>Lagna (Asc)</b></td><td ${cell}><b>${esc(GS(d1Lag))}${esc(lagDeg)}</b></td><td ${cell}>${d9Lag?esc(GS(d9Lag)):"—"}</td>${showVarga?`<td ${cell}>${vLag?esc(GS(vLag)):"—"}</td>`:""}<td ${cell}>Your ascendant</td></tr>` : "";
    return `<h2 style="color:#b0821f;margin:18px 0 6px">${esc(chartHeading(vLabel,showVarga))}</h2>
      <p style="margin:0 0 8px;font-size:10pt;color:#555">${esc(chartIntro())}</p>
      <table style="border-collapse:collapse;font-size:10pt;width:100%">
        <thead><tr><th ${th}>${esc(chartCol('planet'))}</th><th ${th}>${esc(chartCol('d1'))}</th><th ${th}>${esc(chartCol('d9'))}</th>${showVarga?`<th ${th}>${esc(vLabel)}</th>`:""}<th ${th}>${esc(chartCol('note'))}</th></tr></thead>
        <tbody>${lagRowT}${rows}</tbody>
      </table>
      <p style="margin:6px 0 0;font-size:9pt;color:#777;font-style:italic">${esc(chartFoot())}</p>`;
  }

  function allDomainsToPages(combined) {
    const f0 = (window.currentData && window.currentData.form) || {};
    const _cc = clientCode();
    const P = [];
    // Cover
    P.push(`<div class="pg cover"><div class="frame"></div><div class="in">
      <div class="seal">◈</div>
      <div class="logo" style="margin:10px 0 16px">Astro<span>Indicators</span></div>
      <div class="kick" style="color:var(--ai-gold)">Complete Life Domains</div>
      <h1>Your Seven Blueprints</h1>
      <div class="cover-sub">Career · Marriage · Children · Health · Home · Courage · Self</div>
      <div class="cover-meta" style="margin-top:14px;opacity:.85">${esc(fmtDOB(f0.dob,f0.tob)||"")} · ${esc(f0.place||"")}</div>
      </div></div>`);
    // Contents
    const domains = combined.filter(s=>s._divider).map(s=>s.domain);
    P.push(`<div class="pg"><div class="kick">Contents</div><div class="rule"></div>
      <h2>What's inside</h2>
      <ul class="toc">${domains.map(k=>`<li><b>${esc(DOMAIN_LABELS[k])} Blueprint</b></li>`).join("")}</ul>
      <div class="foot" style="margin-top:12px">Each blueprint reads one life-area across your D1, D9, and its dedicated divisional chart — with the convergences that make the reading credible.</div>
      <span class="pnum">2</span></div>`);
    let n = 3;
    const CHARS = 1050;
    combined.forEach(item => {
      if (item._divider) {
        P.push(`<div class="pg cover"><div class="frame"></div><div class="in">
          <div class="seal" style="font-size:1.6rem">✦</div>
          <div class="kick" style="color:var(--ai-gold);margin-top:10px">Blueprint</div>
          <h1 style="font-size:2rem">${esc(item.heading)}</h1>
          <div class="cover-sub">${esc((DOMAIN_BLURB_MAP[item.domain])||"")}</div>
          </div><span class="pnum">${n++}</span></div>`);
        return;
      }
      // paginate this section
      const heading = esc(item.heading||"");
      const paras = String(item.body||"").split(/\n\s*\n|\n/).map(s=>s.trim()).filter(Boolean);
      const total = paras.reduce((a,p)=>a+p.length+2,0);
      const pagesNeeded = Math.max(1, Math.ceil(total/CHARS));
      const target = Math.ceil(total/pagesNeeded);
      const chunks=[]; let cur="",cl=0;
      for(const p of paras){ const add=p.length+2;
        if(cur && cl+add>target && chunks.length<pagesNeeded-1){chunks.push(cur);cur=p;cl=add;}
        else{cur=cur?cur+"\n\n"+p:p;cl+=add;} }
      if(cur)chunks.push(cur); if(!chunks.length)chunks.push("");
      const many=chunks.length>1;
      chunks.forEach((chunk,ci)=>{
        const hh = ci===0?heading:heading+(many?" <span style=\"opacity:.55;font-size:.75em\">(continued)</span>":"");
        const bodyHtml = reportBodyHtml(chunk, (window.currentData&&window.currentData.analysis&&window.currentData.analysis.domainFacts&&window.currentData.analysis.domainFacts[item._domain])||null);
        P.push(`<div class="pg"><div class="kick">${esc(DOMAIN_LABELS[item._domain]||"")}</div><div class="rule"></div>
          <h2>${hh}</h2><div class="bd">${bodyHtml}</div>
          <span class="pnum">${n++}</span></div>`);
      });
    });
    // Close
    P.push(`<div class="pg"><div class="kick">Complete Blueprint</div><div class="rule"></div>
      <h2>A closing note</h2>
      <div class="bd">These seven blueprints together map the major arcs of your life. Read them not as fixed fate but as the structural shape of your path — and let your own lived experience be the truest test of each.</div>
      ${_cc?`<div class="closing" style="margin-top:14px">Your Client ID<br><b style="font-size:1.3em;letter-spacing:.1em">${esc(_cc)}</b><br><span style="opacity:.85">astroindicators.com</span></div>`:""}
      <span class="pnum">${n++}</span></div>`);
    return P;
  }

  const DOMAIN_BLURB_MAP = {
    self:"Soul, character, and life-direction", career:"Career path, timing, and direction",
    siblings:"Siblings, courage, and initiative", mother:"Mother, home, and inner security",
    children:"Children, creativity, and progeny", health:"Health, vitality, and resilience",
    marriage:"Marriage, partnership, and timing", wealth:"Wealth, assets, and financial flow"
  };

  function renderAllDomainsFlipbook(host, combined) {
    _reportLang = "EN"; _domCtx = null;   // all-domains has no language picker yet; avoid stale state
    const P = allDomainsToPages(combined);
    _book.pages = P; _book.idx = 0; _book.animating = false; _book.target = 0;
    host.innerHTML = `
      <div class="stage"><div class="book" id="fbBook">
        <div class="page" id="fbStatic"></div>
        <div class="leaf" id="fbLeaf">
          <div class="leaf-face" id="fbLeafFront"></div>
          <div class="leaf-face leaf-back" id="fbLeafBack"></div>
          <div class="shade" id="fbShade"></div>
        </div></div></div>
      <div class="controls"><button class="fb-nav" id="fbPrev">‹</button>
        <div class="dots" id="fbDots"></div>
        <button class="fb-nav" id="fbNext">›</button></div>
      <div class="hint">Swipe, use ← → keys, or tap the dots</div>
      <div class="fb-dlbar"><button id="fbFull" class="pp-pay ghost">⛶ Full screen</button>
        ${downloadDropdownHTML()}</div>`;
    bindBook(); bookRender();
    wireDownloadDropdown(()=>exportAllDomainsPDF(combined), ()=>exportWordDoc("AstroIndicators_AllDomains_"+((clientCode()||"report").replace(/[^a-z0-9]/gi,"_")), "Complete Life Domains — Seven Blueprints", "", combined));
    const fsBtn = $("fbFull");
    if (fsBtn) fsBtn.onclick = () => {
      const box = $("domainReport"); if (!box) return;
      if (document.fullscreenElement) { document.exitFullscreen(); return; }
      if (box.requestFullscreen) { box.classList.add("fb-fs"); box.requestFullscreen().catch(()=>{}); }
    };
    if (!window._aiDomFsBound) { window._aiDomFsBound = true;
      document.addEventListener("fullscreenchange", () => {
        const box = $("domainReport"); if (!box) return;
        if (!document.fullscreenElement) box.classList.remove("fb-fs");
        try { bookRender(); } catch(e){}
      });
    }
  }

  function exportAllDomainsPDF(combined) {
    if (!window.jspdf || !window.jspdf.jsPDF) { alert("PDF library not loaded. Refresh and retry."); return; }
    try {
      const jsPDF = window.jspdf.jsPDF;
      const doc = new jsPDF({ unit:"pt", format:"a4" });
      const W=doc.internal.pageSize.getWidth(), H=doc.internal.pageSize.getHeight(), M=56; let y=0;
      const GOLD=[201,164,76], INK=[40,40,44], MUTE=[110,110,120];
      const f0=(window.currentData&&window.currentData.form)||{};
      const newPage=()=>{doc.addPage();y=M;};
      const kbreak=(need)=>{if(y+need>H-M)newPage();};
      // ── centered masthead cover (brand emblem + wordmark) ────────────────────
      doc.setFillColor(11,14,26); doc.rect(0,0,W,4,"F");
      try { const S=46; doc.addImage(AI_PDF_LOGO,"PNG",W/2-S/2,46,S,S); } catch(_){}
      y=46+46+18;
      doc.setFont("helvetica","bold"); doc.setFontSize(21); doc.setTextColor(...GOLD);
      doc.text("AstroIndicators", W/2, y, {align:"center"}); y+=6;
      doc.setDrawColor(...GOLD); doc.setLineWidth(0.8); doc.line(W/2-30,y+6,W/2+30,y+6); y+=28;
      doc.setFont("helvetica","bold"); doc.setFontSize(19); doc.setTextColor(...INK);
      doc.splitTextToSize("Complete Life Domains — Seven Blueprints", W-M*2).forEach(l=>{ doc.text(l, W/2, y, {align:"center"}); y+=22; });
      doc.setFont("helvetica","normal"); doc.setFontSize(10); doc.setTextColor(...MUTE);
      doc.text("Vedic reading · Lahiri Ayanamsha", W/2, y, {align:"center"}); y+=14;
      doc.setFontSize(10); doc.setTextColor(...INK); doc.text((fmtDOB(f0.dob,f0.tob)||""), W/2, y, {align:"center"}); y+=13;
      if(f0.place){ doc.setTextColor(...MUTE); doc.text(String(f0.place), W/2, y, {align:"center"}); y+=16; } else { y+=3; }
      doc.setDrawColor(...GOLD); doc.setLineWidth(1); doc.line(M,y,W-M,y); y+=18;
      // Each content item is rendered by the shared, upgraded section renderer so the
      // bundle reads identically to the single-domain report; dividers stay custom.
      combined.forEach(item=>{
        if(item._divider){ kbreak(60); y+=8;
          doc.setFont("helvetica","bold"); doc.setFontSize(15); doc.setTextColor(176,130,38);
          doc.text(item.heading,M,y); y+=8; doc.setDrawColor(...GOLD); doc.setLineWidth(0.8); doc.line(M,y,W-M,y); y+=16; return; }
        y = renderPdfSection(doc, item, W, H, M, y);
      });
      kbreak(60); y+=6; doc.setDrawColor(210,190,150); doc.setLineWidth(0.4); doc.line(M,y,W-M,y); y+=12;
      doc.setFont("helvetica","italic"); doc.setFontSize(8.5); doc.setTextColor(...MUTE);
      const disc="Disclaimer: This report is educational and self-reflective, offering indicative astrological insight, not professional advice or a guarantee of outcomes. Health-related content is not medical advice.";
      doc.text(doc.splitTextToSize(disc,W-M*2),M,y);
      const pages=doc.internal.getNumberOfPages();
      for(let i=1;i<=pages;i++){ doc.setPage(i);
        if(i===pages){ // re-reading note once, as a closing line
          doc.setFont("helvetica","bold"); doc.setFontSize(7.5); doc.setTextColor(168,120,24);
          doc.text("Read this report more than once — its deeper meaning reveals itself on repeated reading.",W/2,H-40,{align:"center"});
        }
        doc.setFont("helvetica","normal"); doc.setFontSize(7.5); doc.setTextColor(...MUTE);
        doc.text("(c) 2026 AstroIndicators · astroindicators.com",M,H-26);
        doc.text("Page "+i+" of "+pages,W-M,H-26,{align:"right"}); }
      const safe=(clientCode()||"report").replace(/[^a-z0-9]/gi,"_");
      const blob=doc.output("blob"); const url=URL.createObjectURL(blob);
      const a=document.createElement("a"); a.href=url; a.download="AstroIndicators_AllDomains_"+safe+".pdf";
      document.body.appendChild(a); a.click(); setTimeout(()=>{URL.revokeObjectURL(url);a.remove();},4000);
    } catch(e){ alert("Sorry — the PDF could not be generated. Please try again or use the on-screen book."); }
  }

  function domainSectionsToPages(domainKey, sections) {
    sections = withTransitSection(sections, domainKey);
    sections = withPocketCard(sections, domainKey);
    const f0 = (window.currentData && window.currentData.form) || {};
    const _idf = (window.currentData && window.currentData.analysis && window.currentData.analysis.domainFacts && window.currentData.analysis.domainFacts[domainKey]) || null;
    const title = (DOMAIN_LABELS[domainKey]||"Domain") + " Blueprint";
    const P = [];
    // Cover
    P.push(`<div class="pg cover"><div class="frame"></div><div class="in">
      <div class="seal">◈</div>
      <div class="logo" style="margin:10px 0 16px">Astro<span>Indicators</span></div>
      <div class="kick" style="color:var(--ai-gold)">${esc(SC("coverKick",(DOMAIN_LABELS[domainKey]||"")+" Report"))}</div>
      <h1>${esc(SC("title",title))}</h1>
      <div class="cover-sub">${esc(SC("coverSub","A Vedic reading of your "+(DOMAIN_LABELS[domainKey]||"")))}</div>
      <div class="cover-meta" style="margin-top:14px;opacity:.85">${esc(fmtDOB(f0.dob,f0.tob)||"")} · ${esc(f0.place||"")}</div>
      ${chartIdentityHtml(_idf)}
      </div></div>`);
    // Birth details
    const _cc = clientCode();
    P.push(`<div class="pg"><div class="kick">${esc(SC("birthTitle","Birth Details"))}</div><div class="rule"></div>
      <ul class="toc bdl">
        <li><b>${esc(SC("lblName","Name"))}</b><i>${esc(f0.name||"—")}</i></li>
        <li><b>${esc(SC("lblDob","Date of birth"))}</b><i>${esc(f0.dob||"—")}</i></li>
        <li><b>${esc(SC("lblTob","Time of birth"))}</b><i>${esc(f0.tob?f0.tob+" (24-hr)":"—")}</i></li>
        <li><b>${esc(SC("lblPlace","Place"))}</b><i>${esc(f0.place||"—")}</i></li>
        ${_cc?`<li><b>${esc(SC("lblClient","Client ID"))}</b><i>${esc(_cc)}</i></li>`:""}
      </ul>
      <span class="pnum">2</span></div>`);
    P.push(readNotePage(3));
    const cmp = domainComparisonPage(domainKey, 0);
    let n = 4;
    const PAGE_BUDGET = 760;   // chars a single page comfortably holds at a comfortable reading size
                               // (lower = fewer chars/page = larger font; more pages is fine in a flip book)
    const emitSection = (sec) => {
      const heading = esc(sec.heading||"");
      const badge = sec._sectionStart
        ? `<div style="display:flex;align-items:center;gap:9px;margin:2px 0 12px"><span style="display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:5px;background:#c9a84c;color:#fff;font-weight:700;font-size:.82rem">${sec._sectionStart.n}</span><span style="font-weight:700;letter-spacing:.11em;font-size:.72rem;color:#8a6d1f">${esc(String(sec._sectionStart.label).toUpperCase())}</span></div>`
        : "";
      const paras = normalizeMarks(sec.body).split(/\n\s*\n|\n/).map(s=>s.trim()).filter(Boolean);
      const total = paras.reduce((a,p)=>a+p.length+2, 0);
      // How many pages this section needs, then a BALANCED target per page so the
      // last page is never left with a lone orphan line.
      const pagesNeeded = Math.max(1, Math.ceil(total / PAGE_BUDGET));
      const targetPerPage = Math.ceil(total / pagesNeeded);
      const chunks = [];
      let cur = "", curLen = 0;
      for (const p of paras) {
        const add = p.length + 2;
        // start a new page only when we've reached the balanced target AND there's
        // already content — keeps whole paragraphs together, pages evenly filled.
        if (cur && curLen + add > targetPerPage && chunks.length < pagesNeeded - 1) {
          chunks.push(cur); cur = p; curLen = add;
        } else {
          cur = cur ? (cur + "\n\n" + p) : p; curLen += add;
        }
      }
      if (cur) chunks.push(cur);
      if (!chunks.length) chunks.push("");
      const many = chunks.length > 1;
      chunks.forEach((chunk, ci) => {
        const contHead = ci===0 ? heading : heading + (many ? " <span style=\"opacity:.55;font-size:.75em\">(continued)</span>" : "");
        const bodyHtml = reportBodyHtml(chunk, _idf);
        P.push(`<div class="pg"><div class="kick">${esc(title)}</div><div class="rule"></div>
          ${ci===0 ? badge : ""}
          <h2>${contHead}</h2>
          <div class="bd">${bodyHtml}</div>
          <span class="pnum">${n++}</span></div>`);
      });
    };
    sections.forEach((sec) => { emitSection(sec); });
    // Chart Comparison table → moved to the BACK as a TECHNICAL APPENDIX (reader-flow fix):
    // beginners get the plain reading first instead of hitting a 9-planet "table wall" on page 2,
    // while the astrology-literate reader still has the full cross-chart table, now clearly labelled.
    if (cmp) {
      const appendix = cmp
        .replace('<div class="pg"><div class="rule">', '<div class="pg"><div class="kick">Technical Appendix</div><div class="rule">')
        .replace(/<span class="pnum">0<\/span>/, `<span class="pnum">${n++}</span>`);
      P.push(appendix);
    }
    // Close with disclaimer (stronger for health)
    const disc = (domainKey==="health")
      ? "This wellbeing blueprint is for self-reflection only and is NOT medical advice, diagnosis, or treatment. Always consult a qualified doctor for any health concern."
      : (domainKey==="wealth")
      ? "This wealth blueprint describes financial temperament for self-reflection only and is NOT financial, investment, or tax advice. It never guarantees returns. Always consult a licensed financial advisor before any financial decision."
      : "This blueprint offers interpretive guidance for reflection, in the spirit of the classical texts — not a prediction of fixed outcomes.";
    P.push(`<div class="pg"><div class="kick">${esc(SC("title",title))}</div><div class="rule"></div>
      <h2>${esc(SC("closeTitle","A closing note"))}</h2>
      <div class="bd">${esc(SC("closeDisc",disc))}</div>
      <div class="foot" style="margin-top:12px">${esc(SC("closeFoot","You are encouraged to sit with this reading against your own lived experience — that is the truest test of any blueprint."))}</div>
      ${(function(){ const _cc = clientCode(); return _cc ? `<div class="closing" style="margin-top:14px">${esc(SC("lblClientId","Your Client ID"))}<br><b style="font-size:1.3em;letter-spacing:.1em">${esc(_cc)}</b><br><span style="opacity:.85">astroindicators.com</span></div>` : ""; })()}
      <span class="pnum">${n++}</span></div>`);
    return P;
  }

  // ── In-report language picker (AI translation) ───────────────────────────────
  function langSelectHTML(){
    const opts = UI_LANGS.map(l=>`<option value="${l.code}"${l.code===_reportLang?" selected":""}>${esc(l.label)}</option>`).join("");
    return `<label class="fb-langpick" style="display:inline-flex;align-items:center;gap:7px;align-self:flex-start;color:#c9a84c;font-size:.9rem;white-space:nowrap">🌐 <span style="font-weight:600">Read in</span>
      <select id="fbLang" title="Translate this report into your language" style="padding:9px 12px;border-radius:10px;background:rgba(255,255,255,.06);color:#f0e6c8;border:1px solid rgba(201,168,76,.45);font-size:.9rem;cursor:pointer;max-width:190px">${opts}</select></label>`;
  }
  function wireLangSelect(host, domainKey){
    const sel = $("fbLang"); if(!sel) return;
    sel.value = _reportLang;
    sel.onchange = ()=> onDomainLang(host, domainKey, sel.value);
  }
  function showTranslateOverlay(host, lang){
    const label = (UI_LANGS.find(l=>l.code===lang)||{}).label || lang;
    host.style.position = host.style.position || "relative";
    let ov = document.getElementById("fbXlateOv");
    if(!ov){ ov = document.createElement("div"); ov.id="fbXlateOv";
      ov.style.cssText="position:absolute;inset:0;background:rgba(20,16,30,.82);display:flex;align-items:center;justify-content:center;z-index:60;border-radius:inherit";
      host.appendChild(ov); }
    ov.innerHTML = `<div style="text-align:center;color:#f0e6c8;max-width:360px;padding:24px">
      <div style="font-size:1.6rem;margin-bottom:12px">🌐</div>
      <div style="font-weight:600;margin-bottom:10px">Translating to ${esc(label)}…</div>
      <div style="margin:0 0 7px;height:9px;background:rgba(201,168,76,.18);border:1px solid rgba(201,168,76,.45);border-radius:999px;overflow:hidden">
        <div id="fbXlateBar" style="height:100%;width:4%;background:linear-gradient(90deg,#b0821f,#e8d9ae);border-radius:999px;transition:width .6s ease"></div></div>
      <div style="font-size:.85rem;opacity:.82;line-height:1.5">This takes about 2–3 minutes. The report is translated in context, so the astrological meaning stays right.</div></div>`;
    // B3 — animated, greening progress bar for the translation path too.
    const t0=Date.now(), EST=150000; let shown=4;
    try{ if(ov._iv) clearInterval(ov._iv); }catch(_){}
    ov._iv = setInterval(()=>{
      const el=document.getElementById("fbXlateBar"); if(!el) return;
      const frac=(Date.now()-t0)/EST; if(frac<1) shown=Math.max(shown,4+frac*84); else shown=shown+(96-shown)*0.05;
      const pct=Math.min(96,Math.round(shown)); el.style.width=pct+"%";
      const g=Math.min(1,pct/100),L=(a,b)=>Math.round(a+(b-a)*g);
      el.style.background=`linear-gradient(90deg,rgb(${L(176,74)},${L(130,143)},${L(31,58)}),rgb(${L(232,150)},${L(217,201)},${L(174,120)}))`;
    }, 700);
  }
  function hideTranslateOverlay(){ const ov=document.getElementById("fbXlateOv"); if(ov){ try{ if(ov._iv) clearInterval(ov._iv); }catch(_){} ov.remove(); } }

  async function onDomainLang(host, domainKey, lang){
    if (!_domCtx || lang === _reportLang) return;
    try { primeAudio(); } catch (_) {}   // unlock audio in this click gesture, for the ready-chime
    const enSecs = _domCtx.cache.EN;
    if (lang === "EN"){ _reportLang = "EN"; renderDomainFlipbook(host, domainKey, enSecs); return; }
    if (_domCtx.cache[lang]){ _reportLang = lang; renderDomainFlipbook(host, domainKey, _domCtx.cache[lang]); return; }
    showTranslateOverlay(host, lang);
    try {
      const reportSlim = enSecs.map(s=>({ heading: String(s.heading||""), body: String(s.body||"") }));
      // Bundle the fixed scaffold strings so the cover, how-to-read and re-read lines translate too.
      const scEN = scaffoldEN(domainKey);
      const scMap = [], scStrings = [];
      for (const k of Object.keys(scEN)) {
        const v = scEN[k];
        if (Array.isArray(v)) v.forEach((s,i)=>{ scMap.push({ k, i }); scStrings.push(String(s)); });
        else { scMap.push({ k, i:-1 }); scStrings.push(String(v)); }
      }
      const slim = reportSlim.concat(scStrings.map(s=>({ heading:"", body:s })));
      const data = await fetchStreamedReport("/api/translate-report", { sections: slim, lang });
      if (!data || data.error || !Array.isArray(data.sections)) throw new Error((data && data.error) || "No translation returned.");
      const t = data.sections;
      const merged = enSecs.map((s,i)=> ({ ...s, heading: (t[i] && t[i].heading) || s.heading, body: (t[i] && t[i].body) || s.body }));
      // Rebuild the translated scaffold from the tail of the results.
      const scT = {};
      scMap.forEach((m, idx)=>{
        const r = t[reportSlim.length + idx];
        const val = (r && r.body != null && r.body !== "") ? r.body : scStrings[idx];
        if (m.i === -1) scT[m.k] = val; else { (scT[m.k] = scT[m.k] || [])[m.i] = val; }
      });
      _domCtx.cache[lang] = merged;
      _domCtx.scaffoldT = _domCtx.scaffoldT || {};
      _domCtx.scaffoldT[lang] = scT;
      _reportLang = lang;
      hideTranslateOverlay();                            // clear the overlay timer before rebuild
      renderDomainFlipbook(host, domainKey, merged);     // rebuilds host → removes the overlay
      try { ringReminder(); } catch (_) {}               // B3 — ring when the translation is ready
    } catch(e){
      hideTranslateOverlay();
      const sel = $("fbLang"); if(sel) sel.value = _reportLang;
      alert("Couldn't translate the report right now: " + (e.message||e) + "\nThe English version is still shown.");
    }
  }

  function renderDomainFlipbook(host, domainKey, sections) {
    const P = domainSectionsToPages(domainKey, sections);
    _book.pages = P; _book.idx = 0; _book.animating = false; _book.target = 0;
    host.innerHTML = `
      <div class="stage"><div class="book" id="fbBook">
        <div class="page" id="fbStatic"></div>
        <div class="leaf" id="fbLeaf">
          <div class="leaf-face" id="fbLeafFront"></div>
          <div class="leaf-face leaf-back" id="fbLeafBack"></div>
          <div class="shade" id="fbShade"></div>
        </div></div></div>
      <div class="controls"><button class="fb-nav" id="fbPrev">‹</button>
        <div class="dots" id="fbDots"></div>
        <button class="fb-nav" id="fbNext">›</button></div>
      <div class="hint">Swipe, use ← → keys, or tap the dots</div>
      <div class="fb-dlbar">${(domainKey==="exempted" || !_isOwner()) ? "" : langSelectHTML()}<button id="fbFull" class="pp-pay ghost">⛶ Full screen</button>
        ${domainKey==="exempted" ? '<span style="opacity:.65;font-size:.85em;margin-left:10px">Owner-only · view-only (no download)</span>' : downloadDropdownHTML(_isOwner())}</div>`;
    bindBook();
    bookRender();
    const enSecs = (_domCtx && _domCtx.cache && _domCtx.cache.EN) || sections;
    // EXEMPTED is a strictly owner-only, view-only module: no PDF/Word download and no translate path
    // (translate rides the Word export) — the deliberate safety net the owner asked for.
    if (domainKey !== "exempted") {
      wireDownloadDropdown(
        ()=>exportDomainPDF(domainKey, enSecs),   // PDF stays English (jsPDF can't render Indic script)
        ()=>exportWordDoc("AstroIndicators_"+domainKey+(_reportLang!=="EN"?"_"+_reportLang:"")+"_"+((clientCode()||"report").replace(/[^a-z0-9]/gi,"_")), SC("title",(DOMAIN_LABELS[domainKey]||"Domain")+" Blueprint"), SC("coverSub","A Vedic reading of your "+(DOMAIN_LABELS[domainKey]||"")), sections, domainChartTableHtml(domainKey), chartIdentityHtml((window.currentData&&window.currentData.analysis&&window.currentData.analysis.domainFacts&&window.currentData.analysis.domainFacts[domainKey])||null), (window.currentData&&window.currentData.analysis&&window.currentData.analysis.domainFacts&&window.currentData.analysis.domainFacts[domainKey])||null)
      );
      wireLangSelect(host, domainKey);
    }
    // Localise the per-page re-reading reminder (CSS ::after on .pg) for the active language.
    try { host.style.setProperty("--reread", '"↻ ' + String(SC("reRead","Re-reading reveals its deeper meaning.")).replace(/["\\]/g,"'") + '"'); } catch(_){}
    const fsBtn = $("fbFull");
    if (fsBtn) fsBtn.onclick = () => {
      const box = $("domainReport"); if (!box) return;
      if (document.fullscreenElement) { document.exitFullscreen(); return; }
      if (box.requestFullscreen) { box.classList.add("fb-fs"); box.requestFullscreen().catch(()=>{}); }
    };
    if (!window._aiDomFsBound) { window._aiDomFsBound = true;
      document.addEventListener("fullscreenchange", () => {
        const box = $("domainReport"); if (!box) return;
        if (!document.fullscreenElement) box.classList.remove("fb-fs");
        try { bookRender(); } catch(e){}
      });
    }
    try { requestAnimationFrame(function(){ var bar=document.querySelector("#domainReport .fb-dlbar")||$("fbPdf"); if(bar) bar.scrollIntoView({behavior:"smooth",block:"center"}); }); } catch(e){}
  }

  function exportDomainPDF(domainKey, sections) {
    if (!window.jspdf || !window.jspdf.jsPDF) { alert("PDF library not loaded. Refresh and retry."); return; }
    sections = withTransitSection(sections, domainKey);
    sections = withPocketCard(sections, domainKey);
    try {
      const jsPDF = window.jspdf.jsPDF;
      const doc = new jsPDF({ unit:"pt", format:"a4" });
      const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
      const M = 56; let y = 0;
      // Design tokens — shared with the Word export so PDF & Word read as one system.
      const GOLD=[201,164,76], NAVY=[11,14,26], INK=[40,40,44], MUTE=[110,110,120],
            BROWN=[176,130,38], THEMEINK=[60,48,20],
            WHYFILL=[251,247,233], WHYLINE=[226,207,143], WHYLBL=[150,120,40], WHYTXT=[104,96,84],
            NOTEFILL=[251,246,230], NOTELINE=[226,207,143], NOTETTL=[138,109,31], NOTETAG=[192,57,43],
            TBLHEAD=[246,240,224], TBLZEBRA=[250,247,238], TBLLINE=[224,210,176];
      const f0 = (window.currentData && window.currentData.form) || {};
      const title = (DOMAIN_LABELS[domainKey]||"Domain") + " Blueprint";
      const CW = W - M*2;            // content width
      const FOOT = H - 48;           // body must stop above the footer zone
      const newPage=()=>{ doc.addPage(); y=M+6; };
      const kbreak=(need)=>{ if(y+need>FOOT) newPage(); };
      // ── rich inline text: true **bold** runs, greedy word-wrap, page-aware ──────
      // Inline marks: **bold** and *italic*; any stray single * is stripped so it never prints.
      const tokenize=(pg)=>{
        const words=[];
        String(pg).split(/(\*\*[^*]+\*\*)/g).filter(Boolean).forEach(seg=>{
          if(/^\*\*[^*]+\*\*$/.test(seg)){ seg.slice(2,-2).split(/\s+/).forEach(w=>{ if(w) words.push({w,b:true}); }); return; }
          seg.split(/(\*[^*]+\*)/g).filter(Boolean).forEach(s2=>{
            if(/^\*[^*]+\*$/.test(s2)){ s2.slice(1,-1).split(/\s+/).forEach(w=>{ if(w) words.push({w,i:true}); }); return; }
            s2.replace(/\*/g,"").split(/\s+/).forEach(w=>{ if(w) words.push({w}); });
          });
        });
        return words;
      };
      // Draws wrapped text with inline **bold**/*italic*. Same-style words are drawn as ONE
      // string so jsPDF's own (exact) spacing is used — placing words individually drifts via
      // getTextWidth↔render kerning mismatch and fuses words ("Yourfirst"). Only at a style
      // boundary is a space added manually.
      const richText=(pg,x,size,color,maxW,lh)=>{
        const words=tokenize(pg); if(!words.length) return;
        const fsOf=(t)=> t.b?"bold":t.i?"italic":"normal";
        const wstr=(s,st)=>{ doc.setFont("helvetica",st); return doc.getTextWidth(s); };
        doc.setFontSize(size); doc.setFont("helvetica","normal"); const sp=doc.getTextWidth(" ");
        if(!words.some(t=>t.b||t.i)){                 // plain paragraph — jsPDF handles it fully
          doc.setFont("helvetica","normal"); doc.setTextColor(...color);
          for(const ln of doc.splitTextToSize(words.map(t=>t.w).join(" "), maxW)){ kbreak(lh); doc.text(ln,x,y); y+=lh; }
          return;
        }
        const lines=[]; let line=[], lw=0;               // mixed style — wrap by word
        for(const tok of words){ const tw=wstr(tok.w, fsOf(tok));
          if(!line.length){ line=[tok]; lw=tw; }
          else if(lw+sp+tw>maxW){ lines.push(line); line=[tok]; lw=tw; }
          else { line.push(tok); lw+=sp+tw; } }
        if(line.length) lines.push(line);
        for(const ln of lines){ kbreak(lh); let px=x, i=0;   // draw same-style runs as strings
          while(i<ln.length){ const st=fsOf(ln[i]); const grp=[]; let j=i;
            while(j<ln.length && fsOf(ln[j])===st){ grp.push(ln[j].w); j++; }
            const str=grp.join(" "); doc.setFont("helvetica",st); doc.setTextColor(...color);
            doc.text(str, px, y); px += wstr(str, st);
            if(j<ln.length && !/^[,.;:!?)]/.test(ln[j].w)) px += sp;
            i=j; }
          y+=lh; }
      };
      // paragraph-aware body: ### sub-head, » why-panel, - bullet, ★ theme, **bold**.
      const bodyBlock=(t,size,gap)=>{
        const paras = String(t||"").split(/\n\s*\n|\n/).map(s=>s.trim()).filter(Boolean);
        const lh = size+3.5;
        for(let pi=0; pi<paras.length; pi++){
          const pg = paras[pi];
          if (pg.indexOf("### ")===0){
            const txt=pg.slice(4).replace(/\*/g,""); doc.setFont("helvetica","bold"); doc.setFontSize(size+1);
            const L=doc.splitTextToSize(txt,CW); kbreak(L.length*(size+3)+14); y+=6;
            doc.setTextColor(...BROWN); doc.text(L,M,y); y+=L.length*(size+3)+5; continue;
          }
          // ★ theme — tinted band with a gold accent bar (no glyph printed)
          if (pg.indexOf("★ ")===0){
            const txt=pg.slice(2).replace(/\*/g,""); doc.setFontSize(size+1.5);
            const L=doc.splitTextToSize(txt, CW-46); const bandH=16 + L.length*(size+4) + 12;
            kbreak(bandH+8); y+=4;
            doc.setFillColor(250,246,235); doc.setDrawColor(...WHYLINE); doc.setLineWidth(0.5);
            doc.roundedRect(M, y, CW, bandH, 5,5, "FD");
            doc.setFillColor(...GOLD); doc.rect(M, y, 4, bandH, "F");
            doc.setFont("helvetica","bold"); doc.setFontSize(7.5); doc.setTextColor(...WHYLBL);
            doc.text("THEME TO HOLD", M+18, y+16);
            doc.setFont("helvetica","bold"); doc.setFontSize(size+1.5); doc.setTextColor(...THEMEINK);
            doc.text(L, M+18, y+30); y += bandH + 10; continue;
          }
          // » TIMELINE | PAST: … | NOW: … | NEXT: …  → three tinted cards (Life-Arc band)
          { const TLm = pg.replace(/\*/g,"").replace(/^\s*[-•]\s*/,"").trim().match(/^»\s*TIMELINE\s*\|(.+)$/i);
            if (TLm){
              const segs=TLm[1].split("|").map(s=>s.trim()).filter(Boolean);
              const cells=segs.map(s=>{ const m=s.match(/^([A-Za-z ]+):\s*(.+)$/); return m?{lbl:m[1].trim().toUpperCase(),txt:m[2].trim()}:{lbl:"",txt:s}; });
              const n=cells.length||1; const gp=6; const colW=(CW-gp*(n-1))/n;
              const FILLS={PAST:[243,238,225],NOW:[246,231,191],NEXT:[253,249,239]};
              doc.setFontSize(size-2);
              const bodyLines=cells.map(c=>doc.splitTextToSize(c.txt.replace(/\*/g,""), colW-10));
              const maxBody=Math.max(1,...bodyLines.map(b=>b.length));
              const tlh=size-0.5; const bandH=14 + maxBody*tlh + 8;
              kbreak(bandH+8); y+=4;
              cells.forEach((c,ci)=>{ const cx=M+ci*(colW+gp);
                doc.setFillColor(...(FILLS[c.lbl]||[248,244,233])); doc.setDrawColor(...WHYLINE); doc.setLineWidth(0.4);
                doc.roundedRect(cx, y, colW, bandH, 4,4, "FD");
                doc.setFont("helvetica","bold"); doc.setFontSize(7.5); doc.setTextColor(...WHYLBL);
                doc.text(c.lbl, cx+8, y+12);
                doc.setFont("helvetica","normal"); doc.setFontSize(size-2); doc.setTextColor(...INK);
                let by=y+12+10; (bodyLines[ci]||[]).forEach(bl=>{ doc.text(bl, cx+8, by); by+=tlh; });
              });
              y += bandH + 8; continue;
            }
          }
          // » DASHATABLE  → deterministic Past · Present · Future dasha table (NOW row highlighted)
          if (/^\s*\**\s*»?\s*\**\s*DASHATABLE\b/i.test(pg.replace(/^\s*[-•]\s*/,""))){
            const dtf=(window.currentData&&window.currentData.analysis&&window.currentData.analysis.domainFacts&&window.currentData.analysis.domainFacts[domainKey])||null;
            const rows=dashaTableRows(dtf);
            if(rows.length>=2){
              const cTf=M+4, cPh=M+120, cTh=M+212, cMe=M+306, meW=(W-M)-cMe-4;
              y+=4; kbreak(22);
              doc.setFillColor(243,238,225); doc.rect(M, y, CW, 15, "F");
              doc.setFont("helvetica","bold"); doc.setTextColor(...WHYLBL); doc.setFontSize(7.5);
              doc.text("Timeframe",cTf+4,y+10); doc.text("Phase",cPh,y+10); doc.text("Theme",cTh,y+10); doc.text("What it means",cMe,y+10);
              y+=15; doc.setFontSize(size-2.5);
              rows.forEach(r=>{
                const act=r.status==="active";
                const meLines=doc.splitTextToSize(String(r.meaning||""), meW);
                const thLines=doc.splitTextToSize(String(r.theme||""), cMe-cTh-8);  // wrap theme so long past-row themes don't run into the meaning column
                const rh=Math.max(14, 5+Math.max(thLines.length, meLines.length)*8);
                kbreak(rh+2);
                if(act){ doc.setFillColor(253,248,236); doc.rect(M, y, CW, rh, "F"); doc.setFillColor(200,157,60); doc.rect(M, y, 3, rh, "F"); }
                else if(r.openingSoon){ doc.setFillColor(251,246,234); doc.rect(M, y, CW, rh, "F"); doc.setFillColor(224,207,154); doc.rect(M, y, 3, rh, "F"); }
                else if(r.status==="past"){ doc.setFillColor(250,248,243); doc.rect(M, y, CW, rh, "F"); }
                const ty=y+9; const emph=act||r.openingSoon;
                doc.setFont("helvetica",emph?"bold":"normal"); doc.setTextColor(...(emph?[138,109,31]:INK)); doc.setFontSize(size-2.5);
                const lbl = act?("NOW"+(r.endingSoon?" · ending ":"  ")) : (r.openingSoon?"> opening soon ":(r.status==="future"?"> ":""));
                doc.text(lbl+String(r.years||""), cTf+4, ty);
                doc.setFont("helvetica","normal");
                doc.setTextColor(...(emph?[138,109,31]:INK)); doc.text(String(r.phase||""), cPh, ty);
                doc.setTextColor(...MUTE); let thy=ty; thLines.forEach(tl=>{ doc.text(tl, cTh, thy); thy+=8; });
                doc.setTextColor(...INK); let my=ty; meLines.forEach(ml=>{ doc.text(ml, cMe, my); my+=8; });
                y+=rh;
              });
              { y+=6; y = whatsNextPdf(doc, M, CW, y, size, kbreak); }
              y+=10;
            }
            continue;
          }
          // » TRANSITTABLE → Planet Transitions (look-ahead + aspects + domain relevance)
          if (/^\s*\**\s*»?\s*\**\s*TRANSITTABLE\b/i.test(pg.replace(/^\s*[-•]\s*/,""))){
            const rows = (typeof transitRows==="function") ? transitRows(domainKey) : null;
            if (rows) {
              const word = _DOMAIN_WORD[domainKey] || "this area";
              const touching = rows.filter(r=>r.touches);
              // Prose (lead + per-planet reads + note) is rendered from the section body above;
              // this marker draws only the scannable table.
              y += 2;
              const cPl=M+4, cPos=M+58, cMoon=M+276, cFl=M+374, posW=cMoon-cPos-6;
              kbreak(20);
              doc.setFillColor(243,238,225); doc.rect(M, y, CW, 14, "F");
              doc.setFont("helvetica","bold"); doc.setFontSize(7.5); doc.setTextColor(...WHYLBL);
              doc.text("Planet",cPl+4,y+9); doc.text("Position (now / next shift)",cPos,y+9); doc.text("From your Moon",cMoon,y+9); doc.text(word+"?",cFl,y+9);
              y += 14; doc.setFontSize(size-2.5);
              rows.forEach((r,i)=>{
                const posL = doc.splitTextToSize(transitPosLine(r).replace(/→/g,"->"), posW);
                const rh = Math.max(14, 5 + posL.length*8);
                kbreak(rh+2);
                if(i%2===1){ doc.setFillColor(250,248,243); doc.rect(M, y, CW, rh, "F"); }
                const ty=y+9;
                doc.setFont("helvetica","bold"); doc.setTextColor(...INK); doc.setFontSize(size-2.5); doc.text(r.planet, cPl+4, ty);
                doc.setFont("helvetica","normal"); doc.setTextColor(...MUTE); let py=ty; posL.forEach(l=>{ doc.text(l, cPos, py); py+=8; });
                if(r.moonLabel){ doc.setFont("helvetica",r.onMoon?"bold":"normal"); doc.setTextColor(...(r.onMoon?[154,106,31]:(r.moonFav?[90,122,58]:[154,90,42]))); doc.text(r.moonLabel, cMoon, ty); }
                else { doc.setTextColor(...MUTE); doc.text("-", cMoon, ty); }
                if(r.touches){ doc.setFont("helvetica","bold"); doc.setTextColor(138,109,31); doc.text("yes", cFl, ty); }
                else { doc.setFont("helvetica","normal"); doc.setTextColor(...MUTE); doc.text("-", cFl, ty); }
                y += rh;
              });
              y += 8;
            }
            continue;
          }
          // » POCKETQR → A9 pocket-reminder card (screenshot cue + QR back to regenerate)
          if (/^\s*\**\s*»?\s*\**\s*POCKETQR\b/i.test(pg.replace(/^\s*[-•]\s*/,""))){
            const url = pocketReturnUrl();
            const bodyL = doc.splitTextToSize(POCKET_BODY, CW-44);
            const qrSize = 92;
            const cardH = 24 + bodyL.length*11 + 10 + qrSize + 22;
            kbreak(cardH+6); y+=2;
            doc.setFillColor(251,243,220); doc.setDrawColor(227,207,143); doc.setLineWidth(0.6);
            doc.roundedRect(M, y, CW, cardH, 3, 3, "FD");
            doc.setFont("helvetica","bold"); doc.setFontSize(12); doc.setTextColor(138,109,31);
            doc.text(POCKET_HEAD, M+CW/2, y+19, {align:"center"});
            doc.setFont("helvetica","normal"); doc.setFontSize(9.5); doc.setTextColor(74,61,26);
            let yy=y+35; bodyL.forEach(l=>{ doc.text(l, M+CW/2, yy, {align:"center"}); yy+=11; });
            yy += 8;
            const drew = drawQrPdf(doc, M+CW/2 - qrSize/2, yy, qrSize, url);
            if(drew){ doc.setFont("helvetica","normal"); doc.setFontSize(8); doc.setTextColor(138,109,31);
              doc.text(POCKET_QRCAP, M+CW/2, yy+qrSize+14, {align:"center"}); }
            y += cardH + 8;
            continue;
          }
          // » why-block — one filled gold panel around the whole consecutive run
          if (pg.indexOf("» ")===0){
            const whyLines=[]; let k=pi;
            doc.setFontSize(size-1.5);
            // stop the run at a TIMELINE/DASHATABLE marker so it is never absorbed as why-text
            for(; k<paras.length && paras[k].indexOf("» ")===0
                  && !/^»\s*TIMELINE\s*\|/i.test(paras[k])
                  && !/^\s*»?\s*DASHATABLE\b/i.test(paras[k]); k++){
              doc.splitTextToSize(paras[k].slice(2).replace(/\*/g,""), CW-26).forEach(x=>whyLines.push(x));
            }
            const wlh=size+0.5; const panelH=16 + 10 + whyLines.length*wlh + 6;
            kbreak(panelH+6); y+=4;
            doc.setFillColor(...WHYFILL); doc.setDrawColor(...WHYLINE); doc.setLineWidth(0.5);
            doc.roundedRect(M, y, CW, panelH, 5,5, "FD");
            doc.setFillColor(...GOLD); doc.rect(M, y, 4, panelH, "F");
            doc.setFont("helvetica","bold"); doc.setFontSize(7.5); doc.setTextColor(...WHYLBL);
            doc.text("WHY THIS READING", M+16, y+15);
            doc.setFont("helvetica","italic"); doc.setFontSize(size-1.5); doc.setTextColor(...WHYTXT);
            let wy=y+15+13; for(const wl of whyLines){ doc.text(wl, M+16, wy); wy+=wlh; }
            y += panelH + 8; pi = k-1; continue;
          }
          // - bullet, with a gold dot (no glyph printed)
          if (pg.indexOf("- ")===0){
            const txt=pg.slice(2); const L=doc.splitTextToSize(txt.replace(/\*/g,""), CW-22);
            kbreak(L.length*lh+6);
            doc.setFillColor(...GOLD); doc.circle(M+6, y-3, 1.6, "F");
            richText(txt, M+16, size, INK, CW-16, lh); y+=4; continue;
          }
          // fully-bold line → sub-heading (fixes literal ** showing in the old build)
          if (/^\*\*[^*]+\*\*$/.test(pg)){
            const txt=pg.slice(2,-2); doc.setFont("helvetica","bold"); doc.setFontSize(size+0.5);
            const L=doc.splitTextToSize(txt,CW); kbreak(L.length*(size+3)+12 + (paras[pi+1]?size*2:0)); y+=5;
            doc.setTextColor(...INK); doc.text(L,M,y); y+=L.length*(size+3)+4; continue;
          }
          kbreak(lh+2);
          richText(pg, M, size, INK, CW, lh); y += 8;
        }
        y += (gap||0);
      };
      const sectionHeading=(t,firstBodyLen)=>{
        // Reserve room for the heading AND the opening lines of its body.
        const need = 40 + Math.min(70, Math.ceil((firstBodyLen||0)/70)*14 + 28);
        kbreak(need); y+=4;
        doc.setFont("helvetica","bold"); doc.setFontSize(13.5); doc.setTextColor(...BROWN);
        const L=doc.splitTextToSize(t,CW); doc.text(L,M,y); y+=L.length*16;
        // two-tone underline: a short heavy gold accent over a faint full-width hairline
        doc.setDrawColor(...TBLLINE); doc.setLineWidth(0.5); doc.line(M,y+3,W-M,y+3);
        doc.setDrawColor(...GOLD); doc.setLineWidth(1.6); doc.line(M,y+3,M+46,y+3);
        y+=15; doc.setFont("helvetica","normal");
      };
      // ── centered masthead cover (brand emblem + wordmark) ────────────────────
      doc.setFillColor(...NAVY); doc.rect(0,0,W,4,"F");           // thin navy top edge
      try { const S=46; doc.addImage(AI_PDF_LOGO, "PNG", W/2-S/2, 46, S, S); } catch(_){}
      y = 46+46+18;
      doc.setFont("helvetica","bold"); doc.setFontSize(21); doc.setTextColor(...GOLD);
      doc.text("AstroIndicators", W/2, y, {align:"center"}); y+=6;
      doc.setDrawColor(...GOLD); doc.setLineWidth(0.8); doc.line(W/2-30, y+6, W/2+30, y+6); y+=28;
      doc.setFont("helvetica","bold"); doc.setFontSize(22); doc.setTextColor(...INK);
      doc.text(title, W/2, y, {align:"center"}); y+=20;
      doc.setFont("helvetica","normal"); doc.setFontSize(10.5); doc.setTextColor(...MUTE);
      doc.text("Vedic reading · Lahiri Ayanamsha", W/2, y, {align:"center"}); y+=16;
      doc.setFontSize(10); doc.setTextColor(...INK);
      doc.text((fmtDOB(f0.dob,f0.tob)||""), W/2, y, {align:"center"}); y+=14;
      if (f0.place){ doc.setTextColor(...MUTE); doc.text(String(f0.place), W/2, y, {align:"center"}); y+=16; } else { y+=4; }
      // ── Chart Identity strip (Lagna · Rashi · Nakshatra · Active phase) ───────
      (function(){
        const idf=(window.currentData&&window.currentData.analysis&&window.currentData.analysis.domainFacts&&window.currentData.analysis.domainFacts[domainKey])||null;
        const parts = idf ? chartIdentityParts(idf) : null; if(!parts) return;
        const txt = parts.map(([k,v])=>k+": "+v).join("    ·    ");
        doc.setFont("helvetica","normal"); doc.setFontSize(8.5);
        const lines = doc.splitTextToSize(txt, CW-40);
        const bh = 9 + lines.length*11;
        doc.setFillColor(253,248,236); doc.setDrawColor(230,212,159); doc.setLineWidth(0.5);
        doc.roundedRect(M+16, y, CW-32, bh, 6,6, "FD");
        let ly=y+13; doc.setTextColor(120,96,52);
        lines.forEach(l=>{ doc.text(l, W/2, ly, {align:"center"}); ly+=11; });
        y += bh + 10;
      })();
      doc.setDrawColor(...GOLD); doc.setLineWidth(1); doc.line(M,y,W-M,y); y+=20;
      // ── how-to-read note box (gold accent bar) ───────────────────────────────
      (function(){
        const padX=12; doc.setFontSize(9.5);
        const noteLines=[];
        doc.splitTextToSize(READ_NOTE_OPENER, CW-padX*2).forEach(x=>noteLines.push({t:x,b:true})); noteLines.push({t:""});
        for(const l of READ_NOTE_LINES){ doc.splitTextToSize(l, CW-padX*2).forEach(x=>noteLines.push({t:x})); noteLines.push({t:""}); }
        const lhN=11.5; const boxH = 20 + 16 + noteLines.length*lhN;
        if(y+boxH>FOOT) newPage();
        doc.setFillColor(...NOTEFILL); doc.setDrawColor(...NOTELINE); doc.setLineWidth(0.6);
        doc.roundedRect(M, y, CW, boxH, 5,5, "FD");
        doc.setFillColor(...GOLD); doc.rect(M, y, 4, boxH, "F");
        let ny=y+18; doc.setFont("helvetica","bold"); doc.setFontSize(10.5); doc.setTextColor(...NOTETTL);
        doc.text(READ_NOTE_TITLE+"  ", M+padX, ny);
        const tw=doc.getTextWidth(READ_NOTE_TITLE+"  ");
        doc.setTextColor(...NOTETAG); doc.text(READ_NOTE_TAG, M+padX+tw, ny); ny+=18;
        for(const ln of noteLines){ if(ln.t){ doc.setFont("helvetica",ln.b?"bold":"normal"); doc.setTextColor(...(ln.b?NOTETTL:[82,78,70])); doc.setFontSize(9.5); doc.text(ln.t, M+padX, ny); } ny+=lhN; }
        y += boxH + 16;
      })();
      // ── 4-step reader roadmap band + TOC page-ranges (mirrors the flipbook roadmap).
      // The "pp. X–Y" line in each box is stamped AFTER the whole report is laid out
      // (two-pass), since section start pages aren't known until the sections are drawn.
      const tocSlots=[]; let tocPage=1;
      (function(){
        const steps=[["1","Snapshot","Your strengths, watch-points & inner blueprint"],
                     ["2","Life Arc","How this area shifts, first half to second"],
                     ["3","Timing","Past turns, now, and your prime future windows"],
                     ["4","Act & Evidence","What you can change, and the chart sheet"]];
        const gap=7, n=steps.length, cw=(CW-gap*(n-1))/n;
        doc.setFontSize(8);
        const descLines=steps.map(s=>doc.splitTextToSize(s[2], cw-12));
        const maxL=Math.max(1,...descLines.map(d=>d.length));
        const bh=30 + maxL*9 + 12;   // +12 reserves the page-range line stamped later
        if(y+bh>FOOT) newPage();
        steps.forEach((s,i)=>{ const cx=M+i*(cw+gap);
          doc.setFillColor(253,249,239); doc.setDrawColor(236,220,172); doc.setLineWidth(0.5);
          doc.roundedRect(cx,y,cw,bh,4,4,"FD");
          doc.setFont("helvetica","bold"); doc.setFontSize(8.5); doc.setTextColor(176,130,31);
          doc.text(s[0]+" · "+s[1], cx+cw/2, y+15, {align:"center"});
          doc.setFont("helvetica","normal"); doc.setFontSize(8); doc.setTextColor(106,106,106);
          let dy=y+26; (descLines[i]||[]).forEach(dl=>{ doc.text(dl, cx+cw/2, dy, {align:"center"}); dy+=9; });
          tocSlots.push({ cx: cx+cw/2, y: y+bh-6 });
        });
        tocPage=doc.internal.getNumberOfPages();
        y += bh + 18;
      })();
      // A4 — page break + big-font slow-reading tip, so the Snapshot starts on a fresh page led by
      //      the "Read this slowly" cue a fast reader can't skip. Reversible via SLOW_READ_TIP.
      if (SLOW_READ_TIP) { newPage(); y = drawSlowReadTip(doc, M, CW); }
      // Comparison table renderer (called AFTER the first/context section)
      const drawComparison = () => {
        try {
          const facts = (window.currentData && window.currentData.analysis
                        && window.currentData.analysis.domainFacts
                        && window.currentData.analysis.domainFacts[domainKey]) || null;
          if (!(facts && facts.d1 && facts.d1.placements)) return;
          const PLANETS=["Sun","Moon","Mars","Mercury","Jupiter","Venus","Saturn","Rahu","Ketu"];
          const d1P=facts.d1.placements, vP=(facts.vargaChart&&facts.vargaChart.placements)||null;
          let d9P=(facts.d9&&facts.d9.placements)||null; if(!d9P&&facts.d9&&facts.d9.houses){ d9P={}; for(const h of Object.keys(facts.d9.houses)) for(const p of (facts.d9.houses[h]||[])) d9P[p]={house:+h}; } d9P=d9P||{};
          const vLabel=facts.divisional||(domainKey==="marriage"?"D9":"—");
          const ordP=(x)=>{var s=["th","st","nd","rd"],v=x%100;return x+(s[(v-20)%10]||s[v]||s[0]);};
          // Build rows first so the varga column can be dropped when it carries no data.
          const rows = PLANETS.map(p=>{ const a=d1P[p]; if(!a) return null;
            const d9h=d9P[p]?((d9P[p].sign?d9P[p].sign+" ":"")+ordP(d9P[p].house)):"—";
            const vh=(vP&&vP[p])?(vP[p].sign+" "+ordP(vP[p].house)):"—";  // PDF stays ENGLISH (jsPDF can't render Indic)
            let note=""; if(a.dignity==="Exalted")note="strong asset"; else if(a.dignity==="Debilitated")note="under pressure"; else if(a.dignity==="Own sign")note="at home"; else if(p===facts.karakaPlanet)note=facts.karaka; else if(facts.d1.houseLord===p)note="rules "+facts.houseName;
            const d1txt=a.sign+" "+ordP(a.house)+(a.dignity==="Exalted"?" (Ex)":a.dignity==="Debilitated"?" (Db)":a.dignity==="Own sign"?" (Own)":"");
            return { p, d1txt, dn:degNakStr(a), d9h:String(d9h), vh:String(vh), note:String(note) };
          }).filter(Boolean);
          // marriage's divisional IS D9 → redundant; and drop any domain's varga column
          // when no planet actually has a varga placement (avoids a column of dashes).
          const showVarga = domainKey !== "marriage" && rows.some(r=>r.vh!=="—");
          // A8 — Lagna (Asc) as the first row, so the ascendant is visible even with no planet in H1.
          const d1Lag = facts.d1.lagnaSign || "";
          const lagDeg = (facts.d1.lagnaDegree!=null) ? (" "+facts.d1.lagnaDegree.toFixed(1)+"°") : "";
          const lagnaRowP = d1Lag ? { p:"Lagna (Asc)", d1txt: d1Lag+lagDeg, dn:"", d9h:((facts.d9&&facts.d9.lagnaSign)||"—"), vh:((facts.vargaChart&&facts.vargaChart.lagnaSign)||"—"), note:"your ascendant", _lagna:true } : null;
          const allRows = lagnaRowP ? [lagnaRowP, ...rows] : rows;
          const rowH=20, headH=18;   // taller: the D1 cell carries a second line (degree · nakshatra)
          sectionHeading("Chart Comparison — D1 · D9"+(showVarga?" · "+vLabel:""), 200);
          const tableH = headH + allRows.length*rowH;
          kbreak(tableH+6);
          const cP=M+8;
          // Column x-positions rebalanced so the D9 cell (sign + house, e.g. "Sagittarius 11th")
          // has ~104pt of room before the next column — the old 48pt gap let long D9 values run
          // straight into the D4 / Note column ("Capricorn 12thTaurus 6th"). Holds for both the
          // 4-column (no varga) and 5-column (with varga) layouts within the A4 usable width.
          const colD1=M+70, colD9=M+172, colVx=M+276, colNote=M+(showVarga?380:276);
          const x0=M, x1=W-M, yTop=y;
          // header band
          doc.setFillColor(...TBLHEAD); doc.rect(x0, y, x1-x0, headH, "F");
          doc.setFont("helvetica","bold"); doc.setFontSize(8.5); doc.setTextColor(...BROWN);
          const ty=y+12;
          doc.text("Planet",cP,ty); doc.text("D1 (birth)",colD1,ty); doc.text("D9",colD9,ty);
          if(showVarga)doc.text(vLabel,colVx,ty); doc.text("Note",colNote,ty);
          y+=headH;
          // rows with zebra striping
          doc.setFontSize(8.5);
          allRows.forEach((r,i)=>{
            if(r._lagna){ doc.setFillColor(251,243,220); doc.rect(x0, y, x1-x0, rowH, "F"); }
            else if(i%2===1){ doc.setFillColor(...TBLZEBRA); doc.rect(x0, y, x1-x0, rowH, "F"); }
            const by=y+9;
            doc.setFont("helvetica","bold"); doc.setFontSize(8.5); doc.setTextColor(...(r._lagna?[138,109,31]:INK)); doc.text(r.p, cP, by);
            doc.setFont("helvetica",r._lagna?"bold":"normal"); doc.setTextColor(...(r._lagna?[138,109,31]:MUTE));
            doc.text(r.d1txt, colD1, by); doc.text(r.d9h, colD9, by);
            if(showVarga)doc.text(r.vh, colVx, by);
            doc.setFont("helvetica","normal"); doc.setTextColor(120,96,52); doc.text(r.note, colNote, by);   // warm ink: the takeaway
            if(r.dn){ doc.setFont("helvetica","normal"); doc.setFontSize(6.5); doc.setTextColor(150,150,150); doc.text(r.dn, colD1, by+8); doc.setFontSize(8.5); }
            y+=rowH;
          });
          // frame + header separator
          doc.setDrawColor(...TBLLINE); doc.setLineWidth(0.6); doc.rect(x0, yTop, x1-x0, tableH);
          doc.setLineWidth(0.4); doc.line(x0, yTop+headH, x1, yTop+headH);
          y+=16;
        } catch(_){}
      };
      // numbered section badge (1 · Snapshot …) — a gold number pill + label + rule
      const drawSectionBadge = (nnum, label) => {
        y += 8; kbreak(40);
        doc.setFillColor(201,168,76); doc.roundedRect(M, y, 24, 18, 3, 3, "F");
        doc.setFont("helvetica","bold"); doc.setFontSize(11); doc.setTextColor(255,255,255);
        doc.text(String(nnum), M+12, y+13, {align:"center"});
        doc.setFont("helvetica","bold"); doc.setFontSize(12.5); doc.setTextColor(...BROWN);
        doc.text(String(label||"").toUpperCase(), M+34, y+13);
        y += 23; doc.setDrawColor(...GOLD); doc.setLineWidth(1); doc.line(M, y, W-M, y); y += 16;
      };
      const secStartPage = {}; let _firstSection = true;
      // A section opens on a fresh page — EXCEPT when the current page is still nearly empty
      // (e.g. the previous section's trailing 'why' box just spilled onto it). Forcing a break
      // there would strand a mostly-blank page, so continue on it instead. ~230pt ≈ the top
      // third of the usable height.
      const needFreshPage = () => y > M + 230;
      sections.forEach((sec) => {
        if (sec && sec._sectionStart) {
          if (!_firstSection && needFreshPage()) newPage();   // section 1 flows after the roadmap
          drawSectionBadge(sec._sectionStart.n, sec._sectionStart.label);
          secStartPage[sec._sectionStart.n] = doc.internal.getNumberOfPages();
        } else if (sec && sec._hardBreak) {
          if (needFreshPage()) newPage();       // Appendix starts clean (orphan fix)
        } else if (sec && sec._pageBreak) {
          if (y > M + 40) newPage();            // A7: Planet Transitions gets its own page
        }
        _firstSection = false;
        const firstPara = (String(sec.body||"").split(/\n\s*\n|\n/).find(s=>s.trim())||"").length;
        sectionHeading(sec.heading||"", firstPara);
        bodyBlock(String(sec.body||""), 10.5, 10);
      });
      // Chart Comparison table → TECHNICAL APPENDIX at the very end, matching the flip-book flow
      // (previously drawn after the first section as a page-2 "table wall").
      drawComparison();
      // disclaimer
      kbreak(70); y+=6;
      doc.setDrawColor(210,190,150); doc.setLineWidth(0.4); doc.line(M,y,W-M,y); y+=12;
      const disc=(domainKey==="health")
        ? "Disclaimer: This wellbeing blueprint is for self-reflection only and is NOT medical advice, diagnosis, or treatment. Always consult a qualified doctor."
        : (domainKey==="wealth")
        ? "Disclaimer: This wealth blueprint is financial-temperament reflection only — NOT financial, investment, or tax advice, and never a guarantee of returns. Consult a licensed financial advisor."
        : "Disclaimer: This report is educational and self-reflective, offering indicative astrological insight, not professional advice or a guarantee of outcomes.";
      doc.setFont("helvetica","italic"); doc.setFontSize(8.5); doc.setTextColor(...MUTE);
      const dL=doc.splitTextToSize(disc,W-M*2); doc.text(dL,M,y); y+=dL.length*11+4;
      doc.setFont("helvetica","normal");
      const pages=doc.internal.getNumberOfPages();
      // ── two-pass TOC: stamp real page ranges into the page-1 roadmap boxes ──
      try {
        const st=[secStartPage[1]||1, secStartPage[2], secStartPage[3], secStartPage[4]];
        const nextStart=i=>{ for(let k=i+1;k<4;k++){ if(st[k]) return st[k]; } return pages+1; };
        doc.setPage(tocPage);
        tocSlots.forEach((slot,i)=>{ const a=st[i]; if(!a) return;
          const b=(i===3)?pages:(nextStart(i)-1);
          const lbl=(a>=b)?("p. "+a):("pp. "+a+"–"+b);
          doc.setFont("helvetica","bold"); doc.setFontSize(7.5); doc.setTextColor(176,130,31);
          doc.text(lbl, slot.cx, slot.y, {align:"center"}); });
      } catch(_){}
      for(let i=1;i<=pages;i++){ doc.setPage(i);
        doc.setDrawColor(...TBLLINE); doc.setLineWidth(0.4); doc.line(M,H-46,W-M,H-46);
        if(i===pages){ // the re-reading note appears ONCE, as a closing line — not on every page
          doc.setFont("helvetica","bold"); doc.setFontSize(7.5); doc.setTextColor(168,120,24);
          doc.text("Read this report more than once — its deeper meaning reveals itself on repeated reading.",W/2,H-34,{align:"center"});
        }
        doc.setFont("helvetica","normal"); doc.setFontSize(7.5); doc.setTextColor(...MUTE);
        doc.text("(c) 2026 AstroIndicators · astroindicators.com", M, H-20);
        doc.text("Page "+i+" of "+pages, W-M, H-20, {align:"right"}); }
      const safe=(clientCode()||"report").replace(/[^a-z0-9]/gi,"_");
      // Use a Blob URL rather than doc.save() — some browser PDF viewers render the
      // default jsPDF save() output blank; a proper Blob download is standards-clean.
      try {
        const fname = "AstroIndicators_"+domainKey+"_"+safe+".pdf";
        const blob = doc.output("blob");
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url; a.download = fname;
        document.body.appendChild(a); a.click();
        setTimeout(function(){ URL.revokeObjectURL(url); a.remove(); }, 4000);
      } catch(_) {
        doc.save("AstroIndicators_"+domainKey+"_"+safe+".pdf");  // fallback
      }
    } catch(e){ alert("Sorry — the PDF could not be generated. Please try again or use the on-screen book."); }
  }


  let _bookChartId = null;   // which chart the currently rendered book belongs to

  function renderFlipbook(host, sections, facts) {
    const f0 = (window.currentData && window.currentData.form) || {};
    const cd = window.currentData || {};
    // Snapshot the engine extras for THIS chart now, and pass it explicitly into
    // the pages that use it — so the strengths/guidance pages can never paint a
    // stale module-level _extras left over from a previously viewed chart.
    const extras = _extras;
    _bookChartId = window.AI_chartId ? window.AI_chartId() : null;
    const rn = readerName();
    const name = esc(f0.name || "");
    const coverName = esc(readerName() || f0.name || "");   // same source the letter greets
    const nameComma = rn ? ", " + esc(rn) : "";
    const meta = [f0.dob, f0.tob, f0.place].filter(Boolean).join(" · ");
    _book.meta = meta;
    const _m = chartModel() || {};
    const d1 = _m.d1 || {}, d9 = _m.d9 || {};
    const pl = (chartSource().planets) || {};
    const P = [];

    // ── 1. cover ─────────────────────────────────────────────────────────────
    P.push(`<div class="pg cover"><div class="frame"></div><div class="in">
      <div class="seal">◈</div>
      <div class="logo" style="margin:10px 0 16px">Astro<span>Indicators</span></div>
      <div class="kick" style="color:var(--ai-gold)">Life Indicators Report</div>
      <h1>Life Analysis &amp;<br>Mapping Profile — LAMP</h1>
      <div class="cover-sub">Your personalized blueprint for conscious self-reflection</div>
      <div class="who">${coverName || "&nbsp;"}</div>
      </div>
      <div class="disclaim cover-disc"><b>Disclaimer:</b> ${esc(COVER_DISCLAIMER)}</div>
      </div>`);

    // ── 2. birth details ─────────────────────────────────────────────────────
    const row = (k, v) => v ? `<li><b>${esc(k)}</b><i>${esc(v)}</i></li>` : "";
    P.push(`<div class="pg"><div class="kick">Birth Details</div><div class="rule"></div>
      <ul class="toc bdl">
        ${row("Name", f0.name)}
        ${row("Date of birth", f0.dob)}
        ${row("Time of birth", f0.tob ? f0.tob + " (24-hr)" : "")}
        ${row("Place", f0.place)}
        ${row("Client ID", clientCode())}
        ${row("Ascendant (D1)", d1.lagnaSign ? d1.lagnaSign + " " + (d1.lagnaDegree||0).toFixed(1) + "°" : "")}
        ${row("Navamsa lagna (D9)", d9.lagnaSign)}
        ${row("Moon sign", (_m.lons && _m.lons.Moon != null) ? _m.sign(_m.lons.Moon) : (pl.Moon && pl.Moon.sign))}
      </ul><span class="pnum">2</span></div>`);

    // ── 3. index ─────────────────────────────────────────────────────────────
    const groups = [];
    let curg = null;
    for (const sec of sections) {
      const f = byId(facts, sec.module_id); if (!f) continue;
      const cat = CATEGORY_LABEL[f.category] || f.category;
      if (!curg || curg.cat !== cat) { curg = { cat, items: [] }; groups.push(curg); }
      curg.items.push({ sec, f });
    }
    // The Karakas chapter is inserted after Life Axis (page 8). It adds 0 or 2
    // pages depending on whether karakas can be computed for this chart — so the
    // contents must shift the pages that follow by the same amount.
    const _ckToc = computeCharaKarakas(_m);
    // Karaka chapter = opener + 7 karaka pages + big-picture close = 9 pages (or 0).
    const kCount = (_ckToc && _ckToc.karakas && _ckToc.karakas.length === 7) ? 9 : 0;
    let at = 10 + kCount;                            // domains begin after karaka pages
    const fixed = [["A Note Before You Begin", 4], ["Your Birth Chart · D1", 5],
                   ["Your Birth Chart · D9", 6], ["Your Planetary Strengths", 7], ["Your Life Axis", 8]]
      .concat(kCount ? [["The Karakas", 9]] : [])
      .concat([["Your Life Theme", 9 + kCount]]);
    const tocRows = fixed.map(([t, n]) => `<li><b>${esc(t)}</b><i>${String(n).padStart(2,"0")}</i></li>`)
      .concat(groups.map(gp => { const a = at; at += gp.items.length + 1;
        return `<li><b>${esc(gp.cat)}</b><i>${String(a).padStart(2,"0")}</i></li>`; }))
      .concat([`<li><b>What To Actually Do With This</b><i>${String(at++).padStart(2,"0")}</i></li>`,
               `<li><b>A Closing Note</b><i>${String(at).padStart(2,"0")}</i></li>`]).join("");
    P.push(`<div class="pg"><div class="kick">Contents</div><div class="rule"></div>
      <ul class="toc">${tocRows}</ul><span class="pnum">3</span></div>`);

    // ── 4. opening letter (may run to a second leaf; that's fine) ─────────────
    P.push(openingLetterPage(4));

    // ── 5 & 6. D1 / D9 charts, with beginner metaphors ───────────────────────
    P.push(`<div class="pg"><div class="kick">Your Birth Chart</div><div class="rule"></div>
      <h2>The house from the street</h2>
      <div class="chart-label">Rāśi chart · D1</div>
      <div class="fb-chart" id="fbD1Wrap"></div>
      <div class="chart-note"><b>New to charts? Picture a house you're about to buy.</b> D1 is what you
      see from the street — the shape, the rooms, the life visibly on offer: your body, circumstances,
      and the events others can see. Lagna: <b>${esc(d1.lagnaSign || "")}</b></div>
      ${chartLegend()}<span class="pnum">5</span></div>`);
    P.push(`<div class="pg"><div class="kick">Your Birth Chart</div><div class="rule"></div>
      <h2>The foundation you walk in to inspect</h2>
      <div class="chart-label">Navāṁśa chart · D9</div>
      <div class="fb-chart" id="fbD9Wrap"></div>
      <div class="chart-note"><b>Now you step inside and check the foundation.</b> D9 is what the house is
      truly built on — what will hold, and what will manifest as you actually live in it. A room that
      looks fine from the street (strong D1) but rests on a weak footing (weak D9) tends to need work;
      strong here, it lasts. Lagna: <b>${esc(d9.lagnaSign || "")}</b></div>
      ${chartLegend()}<span class="pnum">6</span></div>`);

    // ── 7. planetary strengths table ─────────────────────────────────────────
    P.push(planetStrengthPage(7, extras));

    // ── 8. life axis (with house lords) ──────────────────────────────────────
    P.push(lifeAxisPage(_m, facts, 8));

    // ── 9(+). the karakas — inserted after Life Axis. 0, 1, or 2 pages. ───────
    const kPages = karakaPages(_m, 9);
    kPages.forEach(pg => P.push(pg));
    // running page number continues after the karaka pages (9 if none added)
    let n = 9 + kPages.length;

    // ── life theme ───────────────────────────────────────────────────────────
    P.push(lifeThemePage(_m, n++));

    // ── domains ──────────────────────────────────────────────────────────────
    for (const gp of groups) {
      P.push(`<div class="pg sec-divider"><div class="in">
        <div class="seal">◈</div><div class="domain">${esc(gp.cat)}</div>
        <div class="rule"></div></div><span class="pnum">${n++}</span></div>`);
      for (const { sec, f } of gp.items) {
        const win = f.timing_windows[0];
        P.push(`<div class="pg"><div class="kick">${esc(gp.cat)}</div><div class="rule"></div>
          <h2>${esc(sec.heading)}</h2>
          <div class="chiprow"><span class="chip">${esc(f.band.replace(/_/g," "))}</span>
            <span class="chip ghost">${f.confidence}% confidence</span></div>
          <div class="bd">${esc(sec.narrative)}</div>
          ${win ? `<div class="ref">◈ ${esc(win.label)}<b>${esc(fmtWin(win))}</b></div>` : ""}
          <span class="pnum">${n++}</span></div>`);
      }
    }

    // ── what to actually do (concrete, behaviour-level) ──────────────────────
    P.push(guidancePage(n++, extras));

    // ── go deeper: Domain Reports (lead-gen) ─────────────────────────────────
    P.push(domainLeadPage(n++));

    // ── closing letter ───────────────────────────────────────────────────────
    P.push(closingLetterPage(n++));

    // ── final page ───────────────────────────────────────────────────────────
    P.push(`<div class="pg cover close"><div class="frame"></div><div class="in">
      <div class="seal">◈</div>
      <div class="closing" style="margin-top:16px">May this book help you see, with a little more clarity,
      how you are navigating and where you are heading${nameComma}.</div>
      <div class="closing">If it served you, please share it with those you care about. And if our
      work was useful, we'd value a short review — the <b>Leave a Review</b> button is on the
      Birth Details page.</div>
      ${(function(){ const _cc = clientCode(); return _cc ? `<div class="closing" style="margin-top:14px">Your Client ID<br>
      <b style="font-size:1.3em;letter-spacing:.1em">${esc(_cc)}</b><br>
      <span style="opacity:.85">astroindicators.com</span></div>` : ""; })()}
      <div class="final-signoff"><div class="who">Best wishes,</div>
      <div class="logo">Team Astro<span>Indicators</span></div></div></div></div>`);

    _book.pages = P; _book.idx = 0; _book.animating = false; _book.target = 0;

    host.innerHTML = `
      <div class="stage"><div class="book" id="fbBook">
        <div class="page" id="fbStatic"></div>
        <div class="leaf" id="fbLeaf">
          <div class="leaf-face" id="fbLeafFront"></div>
          <div class="leaf-face leaf-back" id="fbLeafBack"></div>
          <div class="shade" id="fbShade"></div>
        </div></div></div>
      <div class="controls"><button class="fb-nav" id="fbPrev">‹</button>
        <div class="dots" id="fbDots"></div>
        <button class="fb-nav" id="fbNext">›</button></div>
      <div class="hint">Swipe, use ← → keys, or tap the dots</div>
      <div class="fb-dlbar"><button id="fbFull" class="pp-pay ghost">⛶ Full screen</button>
        ${downloadDropdownHTML()}</div>`;

    bindBook();
    bookRender();
    wireDownloadDropdown(
      ()=>exportPDF(sections, facts),
      ()=>exportWordDoc("AstroIndicators_LifeIndicators_"+(((cd&&cd.form&&cd.form.name)||"report").replace(/[^a-z0-9]/gi,"_")), "Life Analysis & Mapping Profile — LAMP", "Your personalized life blueprint", lampSectionsToWord(sections, facts))
    );
    const fsBtn = $("fbFull");
    if (fsBtn) fsBtn.onclick = () => {
      const box = $("liBook");
      if (!box) return;
      if (document.fullscreenElement) { document.exitFullscreen(); return; }
      if (box.requestFullscreen) { box.classList.add("fb-fs"); box.requestFullscreen().catch(()=>{}); }
      else alert("Full screen isn't supported in this browser.");
    };
    document.addEventListener("fullscreenchange", () => {
      const box = $("liBook"); if (box && !document.fullscreenElement) box.classList.remove("fb-fs");
    });

    // Report is ready — bring the Download / Full screen bar into view so the
    // user sees the next actions instead of having to hunt/scroll for them.
    try {
      requestAnimationFrame(function () {
        var bar = document.querySelector("#liBook .fb-dlbar") || $("fbPdf");
        if (bar) bar.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    } catch (e) {}
  }


  // ── the dominant life theme: which house-axis carries the most weight ───────
  const AXES = [
    { pair:"1 × 7",  name:"Self and Partnership",   houses:[1,7],
      theme:"Your life is organised around the meeting of self and other. Who you become is worked out through relationship — partnership, marriage, business alliances. Independence and intimacy are the two poles you keep negotiating.",
      work:"Learning to stay yourself inside a bond, without disappearing into it or defending against it." },
    { pair:"2 × 8",  name:"Wealth and Transformation", houses:[2,8],
      theme:"Your life turns on what you accumulate and what you must let go of. Resources, family assets, shared money, and periodic upheaval are the recurring machinery of your story.",
      work:"Building security while accepting that some of it will be dismantled and rebuilt — more than once." },
    { pair:"3 × 9",  name:"Effort and Fortune",      houses:[3,9],
      theme:"Your life is a dialogue between your own initiative and the larger current carrying you. Courage, siblings, communication, teaching, belief, and long journeys keep reappearing.",
      work:"Knowing when to push with your own hand and when to let the wider current do the work." },
    { pair:"4 × 10", name:"Roots and Standing",      houses:[4,10],
      theme:"Your life is built between home and the world — the private ground you stand on and the public position you occupy. Property, mother, inner peace, career, and reputation form your central axis.",
      work:"Keeping the foundation intact while you climb, so the standing you win still has somewhere to rest." },
    { pair:"5 × 11", name:"Creation and Gain",       houses:[5,11],
      theme:"Your life moves through what you create and what it returns to you. Children, intelligence, creative output, networks, and the fruits of your work are the through-line.",
      work:"Creating for its own sake while still letting the returns arrive — neither pure idealism nor pure calculation." },
    { pair:"6 × 12", name:"Service and Release",     houses:[6,12],
      theme:"Your life is shaped by what you overcome and what you surrender. Work, health, obstacles, debts, solitude, foreign lands, and the inner world are its recurring terrain.",
      work:"Meeting difficulty without being defined by it, and letting go of what no longer needs carrying." },
  ];
  function pickTheme(m) {
    if (!m || !m.d1 || !m.d1.houses) return null;
    const h = m.d1.houses;
    const KEY = { Sun:1.2, Moon:1.2, Mars:1, Mercury:1, Jupiter:1.2, Venus:1, Saturn:1.2, Rahu:.9, Ketu:.9 };
    const scored = AXES.map(a => {
      let s = 0;
      for (const hn of a.houses) for (const p of (h[hn] || [])) s += (KEY[p] || 1);
      return { a, s };
    }).sort((x,y) => y.s - x.s);
    const top = scored[0];
    const occ = top.a.houses.map(hn => (h[hn]||[]).map(p => P_ABBR[p]||p).join(" ")).filter(Boolean);
    return { a: top.a, second: scored[1], score: top.s,
      evidence: occ.length ? "Why this axis: your " + top.a.houses.join("th and ") + "th houses carry "
        + occ.join(" / ") + " — the heaviest concentration in your chart." : "" };
  }

  function lifeThemePage(m, pnum) {
    if (!m || !m.d1 || !m.d1.houses) return `<div class="pg"><div class="kick">Your Life Theme</div>
      <div class="rule"></div><div class="bd">Chart data unavailable.</div><span class="pnum">${pnum}</span></div>`;
    const h = m.d1.houses;
    const KEY = { Sun:1.2, Moon:1.2, Mars:1, Mercury:1, Jupiter:1.2, Venus:1, Saturn:1.2, Rahu:.9, Ketu:.9 };
    const scored = AXES.map(a => {
      let s = 0;
      for (const hn of a.houses) for (const p of (h[hn] || [])) s += (KEY[p] || 1);
      return { a, s };
    }).sort((x,y) => y.s - x.s);
    const top = scored[0], second = scored[1];
    const tenanted = (ax) => ax.houses.map(hn => (h[hn]||[]).map(p => P_ABBR[p]||p).join(" ")).filter(Boolean);
    const occ = tenanted(top.a);
    return `<div class="pg"><div class="kick">Your Life Theme</div><div class="rule"></div>
      <h2>${esc(top.a.pair)} — ${esc(top.a.name)}</h2>
      <div class="chiprow"><span class="chip">Primary axis</span>
        ${second && second.s > 0 ? `<span class="chip ghost">then ${esc(second.a.pair)} · ${esc(second.a.name)}</span>` : ""}</div>
      <div class="bd">
        <p>${esc(top.a.theme)}</p>
        <p class="theme-work"><b>The work of this birth:</b> ${esc(top.a.work)}</p>
        ${occ.length ? `<p class="theme-ev">Why this axis: your ${esc(top.a.houses.join("th and "))}th houses carry
          ${esc(occ.join(" / "))} — the heaviest concentration in your chart.</p>` : ""}
        <p class="theme-ev">Every domain that follows is a different window onto this same theme. Where a
        reading feels unexpectedly heavy or unexpectedly easy, it is usually because it sits on or away
        from this axis.</p>
      </div>
      <span class="pnum">${pnum}</span></div>`;
  }


  // ── reader letters (name-aware; "Dear reader" when no name) ─────────────────
  function letterSalutation() { const rn = readerName(); return rn ? "Dear " + esc(rn) + "," : "Dear friend,"; }

  function openingLetterPage(pnum) {
    return `<div class="pg letter"><div class="kick">A Note Before You Begin</div><div class="rule"></div>
      <h2>Why we built this for you</h2>
      <div class="bd letter-bd">
        <p>${letterSalutation()}</p>
        <p>For most of us, the need to consult astrology arises only when something is
        <i>not going as we hoped</i> — rarely when life is going well. That was true for us too. In
        seeking guidance for our own lives, the answers were often hard to interpret, felt clear in the
        moment then <i>dissolved once we left</i>, and an appointment could take <i>weeks to get</i>. And
        still, the two questions that mattered most were left unanswered.</p>
        <p>So we built <b>AstroIndicators</b> — after much learning, research, and testing against real
        charts — with one goal: to give you not <i>prediction</i>, but <b>clarity</b>. A clarity that
        stays within your reach, so you can answer for yourself:</p>
        <p class="letter-q">“Why am I going through what I am going through?”<br>
        “How do I see the road ahead?”</p>
        <p>To do this, the system reads both your <b>D1</b> — what is <i>promised in your foundation</i> —
        and your <b>D9</b> — what <i>takes shape as you grow beyond it</i> — and lays out the reasoning so
        you connect the dots yourself. Our hope is that it helps you <b>relax, reflect, and rejuvenate</b>,
        and begin to meet your questions with understanding.</p>
        <p style="text-align:center;font-style:italic">Happy reading. We'll meet you again at the end.</p>
        <div style="margin-top:12px;padding:10px 12px;background:rgba(201,168,76,.10);border:1px solid rgba(201,168,76,.4);border-radius:8px;font-size:.82rem">
          <b>How to read this:</b> you don't need to know astrology to get the value. On a first pass, read the plain-language parts and let the technical detail wash over you; return to it over days — it deepens with re-reading. <b>Prefer your own language?</b> Upload the <b>PDF</b> to <b>Google Translate</b> (Documents tab) for a formatted copy — or to <b>ChatGPT, Claude or Gemini</b> and ask for a translation or summary in your language.
        </div>
      </div>
      <span class="pnum">${pnum}</span></div>`;
  }

  function domainLeadPage(pnum) {
    return `<div class="pg"><div class="kick">Go Deeper</div><div class="rule"></div>
      <h2>Domain Blueprints — one life-area, in real depth</h2>
      <div class="bd">This LAMP report maps your <b>whole</b> chart across every area of life. But for the one question that matters most to you right now — your <b>career</b>, your <b>marriage</b>, your <b>children</b>, your <b>health</b> — there is a deeper reading.</div>
      <div class="bd" style="margin-top:8px">Each <b>Domain Blueprint</b> takes a single karaka and reads it across <b>three charts</b>: your birth chart (D1), your Navamsha (D9), and the divisional chart built specifically for that area — <b>D10 for career, D7 for children, D4 for home</b>, and so on. Where two independent charts agree, that convergence becomes the most trustworthy signal in the reading — the kind of confirmation a single chart can never give.</div>
      <div class="bd" style="margin-top:8px">Where LAMP tells you <i>what</i> your chart holds, a Domain Blueprint tells you <i>how</i> that one area unfolds — first half of life versus second, with dasha timing for when it activates.</div>
      <div class="bd" style="margin-top:8px">Want the complete picture? The <b>All Seven Domains</b> bundle brings every life-area — career, marriage, children, health, home, courage, and self — into one blueprint, at a saving of over ₹1,250 versus buying them individually.</div>
      <div class="closing" style="margin-top:14px">Open the <b>Domain Reports</b> tab · ₹750 each, or all seven for ₹3,999</div>
      <span class="pnum">${pnum}</span></div>`;
  }

  function closingLetterPage(pnum) {
    const _cc = clientCode();
    const _refPara = _cc ? `<p>If this reading brought you clarity, pass it on. Share this with someone
        who may need it — and mention your Client ID, <b>${esc(_cc)}</b>, when they get their own
        report, so we can send you a small gift of thanks.</p>` : "";
    return `<div class="pg letter"><div class="kick">A Closing Note</div><div class="rule"></div>
      <h2>Awareness is where it begins</h2>
      <div class="bd letter-bd">
        <p>${letterSalutation()}</p>
        <p>We hope these indications have given you a genuine sense of awareness, and some answers to the
        questions that may have been quietly weighing on you.</p>
        <p>If a few don't seem to fit, hold them this way: each indication is a <b>signboard on a road</b> —
        it tells you, reliably, <i>what lies ahead and how far</i>. But this signboard carries something
        extra: a <b>weather forecast for the journey</b>. The road is your chart; the weather is your
        <i>timing</i>. Many people share birth details close to yours and travel much the same road — but
        each sets out in a <i>different season</i>. The signboard reads the same for all; the weather each
        meets does not. That is why some indications land squarely and others feel a step away.</p>
        <p>With that awareness, you can begin to sort what lies <b>within your control</b> from what lies
        <b>beyond it</b> — where a quiet, hard-won peace begins.</p>
        <p class="letter-q">“God, grant me the serenity to accept the things I cannot change, the courage
        to change the things I can, and the wisdom to know the difference.”</p>
        <p class="letter-attrib">— the Serenity Prayer, attributed to Dr Reinhold Niebuhr</p>
        <p>That wisdom is well within your reach. Because in the end — <b>awareness and acceptance are
        where suffering ends.</b></p>
        ${_refPara}
      </div>
      <span class="pnum">${pnum}</span></div>`;
  }

  // ── planetary-strength table ────────────────────────────────────────────────
  // ── Functional-status nudge (display-layer) ─────────────────────────────────
  // Mirrors the domain engine's per-lagna benefic/malefic map. The engine's
  // planetStrengths() scores on dignity + house + D9 only; this adds a modest
  // per-lagna functional weight (Y+2, B+1, M-1) at display time, so a yogakaraka
  // or benefic no longer reads identically to a functional malefic in the same
  // dignity/house. It re-derives nature/grade from the adjusted score using the
  // SAME thresholds as the engine. Falls back to the engine's values if the lagna
  // is unknown or a row lacks a numeric score — so it can never blank the table.
  const FS_MAP = {
    Aries:{Sun:"N",Moon:"B",Mars:"Y",Mercury:"N",Jupiter:"N",Venus:"N",Saturn:"M",Rahu:"N",Ketu:"N"},
    Taurus:{Sun:"M",Moon:"N",Mars:"M",Mercury:"N",Jupiter:"N",Venus:"B",Saturn:"Y",Rahu:"N",Ketu:"N"},
    Gemini:{Sun:"M",Moon:"M",Mars:"M",Mercury:"Y",Jupiter:"B",Venus:"M",Saturn:"N",Rahu:"N",Ketu:"N"},
    Cancer:{Sun:"B",Moon:"N",Mars:"Y",Mercury:"M",Jupiter:"N",Venus:"N",Saturn:"M",Rahu:"N",Ketu:"N"},
    Leo:{Sun:"N",Moon:"M",Mars:"Y",Mercury:"B",Jupiter:"N",Venus:"M",Saturn:"M",Rahu:"N",Ketu:"N"},
    Virgo:{Sun:"M",Moon:"M",Mars:"M",Mercury:"N",Jupiter:"B",Venus:"M",Saturn:"N",Rahu:"N",Ketu:"N"},
    Libra:{Sun:"M",Moon:"M",Mars:"M",Mercury:"B",Jupiter:"N",Venus:"N",Saturn:"Y",Rahu:"N",Ketu:"N"},
    Scorpio:{Sun:"M",Moon:"B",Mars:"Y",Mercury:"N",Jupiter:"M",Venus:"M",Saturn:"M",Rahu:"N",Ketu:"N"},
    Sagittarius:{Sun:"N",Moon:"M",Mars:"M",Mercury:"M",Jupiter:"N",Venus:"N",Saturn:"M",Rahu:"N",Ketu:"N"},
    Capricorn:{Sun:"M",Moon:"M",Mars:"Y",Mercury:"B",Jupiter:"N",Venus:"M",Saturn:"N",Rahu:"N",Ketu:"N"},
    Aquarius:{Sun:"M",Moon:"M",Mars:"N",Mercury:"B",Jupiter:"N",Venus:"M",Saturn:"N",Rahu:"N",Ketu:"N"},
    Pisces:{Sun:"M",Moon:"N",Mars:"M",Mercury:"N",Jupiter:"B",Venus:"N",Saturn:"M",Rahu:"N",Ketu:"N"}
  };
  const FS_W = { Y:2, B:1, N:0, M:-1 };
  const FS_G2E = { Surya:"Sun",Ravi:"Sun",Chandra:"Moon",Soma:"Moon",Mangala:"Mars",Mangal:"Mars",Kuja:"Mars",Budha:"Mercury",Guru:"Jupiter",Brihaspati:"Jupiter",Shukra:"Venus",Shani:"Saturn",Rahu:"Rahu",Ketu:"Ketu" };
  function fsAdjustRows(rows) {
    try {
      const src = chartSource() || {};
      const lagna = (src.d1 && src.d1.lagnaSign) || "";
      const row = FS_MAP[lagna];
      if (!row || !Array.isArray(rows)) return rows;
      return rows.map(p => {
        if (!p || typeof p.score !== "number") return p;
        const gk = row[p.graha] ? p.graha : (FS_G2E[p.graha] || p.graha);
        const w = FS_W[row[gk] || "N"] || 0;
        if (!w) return p;
        const s = p.score + w;
        const nature = s >= 2 ? "FAVOURABLE" : s <= -2 ? "CHALLENGING" : "NEUTRAL";
        const mag = Math.abs(s);
        const grade = mag >= 4 ? "HIGH" : mag >= 2 ? "MEDIUM" : "LOW";
        return Object.assign({}, p, { score: s, nature, grade });
      });
    } catch (e) { return rows; }
  }

  function planetStrengthPage(pnum, extras) {
    const ex = extras || _extras;
    const rows = fsAdjustRows((ex && ex.strengths) || []);
    const Pl = (chartSource().planets) || {};
    // Navamsha (D9) dignity — computed from each planet's D9 sign, so we can show
    // whether the D1 strength deepens or softens over time. Classical exaltation
    // signs; own sign via SIGN_LORD; everything else neutral.
    const G2E = { Surya:"Sun",Ravi:"Sun",Chandra:"Moon",Soma:"Moon",Mangala:"Mars",Mangal:"Mars",Kuja:"Mars",Budha:"Mercury",Guru:"Jupiter",Brihaspati:"Jupiter",Shukra:"Venus",Shani:"Saturn",Rahu:"Rahu",Ketu:"Ketu" };
    const EXALT = { Sun:"Aries",Moon:"Taurus",Mars:"Capricorn",Mercury:"Virgo",Jupiter:"Cancer",Venus:"Pisces",Saturn:"Libra" };
    const DEBIL = { Sun:"Libra",Moon:"Scorpio",Mars:"Cancer",Mercury:"Pisces",Jupiter:"Capricorn",Venus:"Virgo",Saturn:"Aries" };
    const dignOf = (planet, sign) => { if(!sign) return ""; if(EXALT[planet]===sign) return "ex"; if(DEBIL[planet]===sign) return "de"; if(SIGN_LORD[sign]===planet) return "own"; return "neu"; };
    const tierOf = d => d==="ex"?3:d==="own"?2:d==="neu"?1:d==="de"?0:1;
    const digLbl = d => d==="ex"?"Exalt":d==="de"?"Debil":d==="own"?"Own":d==="neu"?"Neutral":"—";
    const d9Cell = (graha) => {
      const gp = Pl[graha] ? graha : (G2E[graha] || graha);
      const pl = Pl[gp];
      if(!pl || !pl.d9sign) return `<span style="color:#9a9a9a">—</span>`;
      const d9 = dignOf(gp, pl.d9sign), dt = tierOf(d9) - tierOf(dignOf(gp, pl.sign));
      const arrow = dt>0?"▲":dt<0?"▼":"▬";
      const col = dt>0?"#2e6e3a":dt<0?"#9a3b2e":"#8a7a45";
      return `<span style="color:${col};font-weight:700;white-space:nowrap">${digLbl(d9)} <span style="font-size:.82em">${arrow}</span></span>`;
    };
    const cell = (p, nat) => {
      if (p.nature !== nat) return "";
      const g = p.grade === "HIGH" ? "H" : p.grade === "MEDIUM" ? "M" : "L";
      return `<span class="ps-dot ps-${p.grade.toLowerCase()}">${g}</span>`;
    };
    const body = rows.map(p => `<tr>
      <td class="ps-name">${esc(p.graha)}</td>
      <td class="ps-fav">${cell(p,"FAVOURABLE")}</td>
      <td class="ps-cha">${cell(p,"CHALLENGING")}</td>
      <td class="ps-neu">${cell(p,"NEUTRAL")}</td>
      <td class="ps-d9" style="text-align:center">${d9Cell(p.graha)}</td></tr>`).join("");
    return `<div class="pg"><div class="kick">Your Planetary Strengths</div><div class="rule"></div>
      <h2>How each planet tends to act for you</h2>
      <div class="ps-legend"><span>H strong · M moderate · L mild</span><span class="ps-legend-d9"><b>In D9:</b> Stronger <b style="color:#2e6e3a">▲</b> · Holds ▬ · Softer <b style="color:#9a3b2e">▼</b></span></div>
      <table class="ps-table"><thead><tr>
        <th>Planet</th><th class="ps-fav">Favourable</th><th class="ps-cha">Challenging</th><th class="ps-neu">Neutral</th><th class="ps-d9" style="text-align:center">In D9</th>
      </tr></thead><tbody>${body}</tbody></table>
      <div class="foot">D1 = how a planet acts now; D9 shows whether that strength deepens or softens over time. See the <b>References</b> page for what each planet signifies.</div>
      <span class="pnum">${pnum}</span></div>`;
  }

  // ── what to actually do (behaviour-level guidance) ──────────────────────────
  function guidancePage(pnum, extras) {
    const lines = ((extras || _extras) && (extras || _extras).guidance) || [];
    const rows = lines.map(l => `<li><b>${esc(l.actor)} · ${ord(l.house)} house</b>${esc(l.text)}</li>`).join("");
    return `<div class="pg"><div class="kick">What To Actually Do With This</div><div class="rule"></div>
      <h2>The few choices that change the most</h2>
      <ul class="guide-list">${rows || '<li>Your chart carries no single dominant friction — steadiness across the board serves you best.</li>'}</ul>
      <div class="ref">◈ Read this again in six months<b>The chart does not change; your position in its timeline does.</b></div>
      <span class="pnum">${pnum}</span></div>`;
  }

  // Life Axis — the anchors the whole book is read against.
  function lifeAxisPage(m, facts, pnum) {
    const d1 = (m && m.d1) || {}, d9 = (m && m.d9) || {};
    const Pl = chartSource().planets || {};
    const lordOf = (sign) => sign ? SIGN_LORD[sign] : "";
    const moonSign = (m && m.lons && m.lons.Moon != null) ? m.sign(m.lons.Moon) : (Pl.Moon && Pl.Moon.sign);
    const sunSign  = (m && m.lons && m.lons.Sun != null) ? m.sign(m.lons.Sun) : (Pl.Sun && Pl.Sun.sign);
    const moonNak  = (Pl.Moon && Pl.Moon.nakshatra) || "";
    const axis = (label, sign, extra, note) => sign
      ? `<div class="axis-row"><div class="axis-k">${esc(label)}</div>
         <div class="axis-v">${esc(sign)}${extra ? " " + esc(extra) : ""} <span class="axis-lord">(lord: ${esc(lordOf(sign))})</span></div>
         <div class="axis-n">${esc(note)}</div></div>` : "";
    let soon = null;
    for (const f of facts) { const w = f.timing_windows[0]; if (!w) continue;
      if (!soon || w.start_iso < soon.start_iso) soon = w; }
    return `<div class="pg"><div class="kick">Your Life Axis</div><div class="rule"></div>
      <h2>The four anchors of your chart</h2>
      ${axis("Lagna — the life you build", d1.lagnaSign, d1.lagnaDegree != null ? d1.lagnaDegree.toFixed(1)+"°" : "", "How you meet the world, and the body you do it in.")}
      ${axis("Moon — the mind you carry", moonSign, moonNak ? "· "+moonNak : "", "How you feel and find rest. Your dasha clock is set from here.")}
      ${axis("Sun — the self you become", sunSign, "", "What you stand for, and where you seek recognition.")}
      ${axis("Navamsa lagna — what endures", d9.lagnaSign, "", "The inner chart. It decides whether what you build holds when tested.")}
      <div class="foot">Please see the <b>References</b> page on this site to learn what each sign, house,
      and planetary lord signifies.</div>
      <span class="pnum">${pnum}</span></div>`;
  }

  // The Karakas — Atmakaraka … Darakaraka. ONE karaka per page (avoids the
  // overflow/font-shrink seen when many were crammed on one page): an opener page,
  // then 7 karaka pages (each with definition, your-planet, degree, D1→D9 arc),
  // then a Big-Picture close. Returns an ARRAY of page HTML strings, or [].
  function karakaPages(m, pStart) {
    const ck = computeCharaKarakas(m);
    if (!ck || !ck.karakas || ck.karakas.length !== 7) return [];
    let pn = pStart;
    const pages = [];

    const tieNote = ck.tie && ck.excluded
      ? `<div class="foot">Two of your planets shared the same whole degree, so Rahu entered the ranking (counted in reverse) and ${esc(ck.excluded.planet)} falls outside the seven portfolios for this chart.</div>` : "";

    // Opener
    pages.push(`<div class="pg"><div class="kick">The Karakas</div><div class="rule"></div>
      <h2>The planets that carry your life's themes</h2>
      <div class="bd">Drawn from the sage Jaimini, this system asks a subtler question than “which planet sits in which house.” By the exact degree each planet occupies, one planet steps forward to carry each major theme of your life — from your soul (<b>Atmakaraka</b>, highest degree) down to your partnerships (<b>Darakaraka</b>, lowest degree).</div>
      <div class="bd" style="margin-top:8px">For each, we read two layers: <b>the reality now</b> (your D1 birth chart — the daily grind) and <b>the promise as you mature</b> (your D9 chart — how it deepens in the second half of life).</div>
      ${tieNote}
      <div class="foot" style="margin-top:10px"><i>This chapter offers interpretive guidance for reflection, in the spirit of the classical texts. Read it as a mirror for your own life, not as fixed fate.</i></div>
      <span class="pnum">${pn++}</span></div>`);

    // One page per karaka
    for (const k of ck.karakas) {
      const revBadge = k.reversed ? ` <span class="axis-lord">(Rahu, reversed)</span>` : "";
      const digBadge = k.d1Dig ? ` · <span class="axis-lord">${esc(k.d1Dig)} in D1</span>` : "";
      pages.push(`<div class="pg"><div class="kick">The Karakas · ${esc(k.short)}</div><div class="rule"></div>
        <h2>${esc(k.role)} — ${esc(k.title)}</h2>
        <div class="axis-v" style="margin-bottom:6px">${esc(k.planet)} · ${k.degInSign.toFixed(1)}°${revBadge}${digBadge} <span class="axis-lord">· ${esc(k.domain)}</span></div>
        <div class="bd">${esc(k.roleDef)}</div>
        <div class="bd" style="margin-top:6px">${esc(k.planetRole)} ${esc(k.stage)}</div>
        ${k.reality ? `<div class="bd" style="margin-top:6px">${esc(k.reality)}</div>` : ""}
        ${k.promise ? `<div class="bd" style="margin-top:4px">${esc(k.promise)}</div>` : ""}
        ${k.arc ? `<div class="bd" style="margin-top:4px"><b>${esc(k.arc)}</b></div>` : ""}
        <span class="pnum">${pn++}</span></div>`);
    }

    // Big Picture close
    const bp = ck.bigPicture
      ? `<div class="bd">${esc(ck.bigPicture)}</div>`
      : `<div class="bd">Taken together, your seven karakas map where your life's major themes are concentrated — and how each one is invited to mature from its D1 reality into its D9 promise.</div>`;
    pages.push(`<div class="pg"><div class="kick">The Karakas</div><div class="rule"></div>
      <h2>The big picture</h2>
      ${bp}
      <div class="foot" style="margin-top:10px">You are free to learn more about each of these planets and the karakas they carry from the many sources available — and to see how the themes connect with your own circumstances. Your lived experience is the real test of any reading.</div>
      <span class="pnum">${pn++}</span></div>`);

    return pages;
  }

  // Worth Considering  // Worth Considering — one action-oriented line per domain, derived from bands.
  function worthConsideringPage(groups, pnum) {
    const rows = worthConsideringLines(groups)
      .map(r => `<li><b>${esc(r.cat)}</b>${esc(r.action)}</li>`).join("");
    return `<div class="pg"><div class="kick">Worth Considering</div><div class="rule"></div>
      <h2>What to actually do with this</h2>
      <ul class="wc-list">${rows}</ul>
      <div class="ref">◈ Read this page again in six months<b>The chart does not change; your position in its timeline does.</b></div>
      <span class="pnum">${pnum}</span></div>`;
  }

  // ── chart data: read from the SAME object we send to /api/facts, and derive
  // houses from longitudes so we never depend on an assumed `houses` shape ────
  const SIGNS_FULL2 = ["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio",
                       "Sagittarius","Capricorn","Aquarius","Pisces"];

  // ── Chara Karakas (Atmakaraka … Darakaraka) — shared by PDF + flipbook ──────
  // Locked rule: 7 frozen portfolios; ranked high→low by degree-in-sign; on an
  // integer-degree tie between two classical planets, Rahu enters with reversed
  // degree (30−dis), all 8 rank, top 7 fill the portfolios, the lowest (8th) is
  // excluded. Enhanced with D1/D9 synthesis. KEEP IN SYNC with the mirror copy in
  // functions/api/analyze.js.
  const KARAKA_PORTF = [
    ["Atmakaraka","AK","Soul / Self","The King"],
    ["Amatyakaraka","AmK","Career / Intellect","The Prime Minister"],
    ["Bhratrukaraka","BK","Siblings / Guru","The Ally"],
    ["Matrukaraka","MK","Mother and Father / Home","The Home Base"],
    ["Putrakaraka","PK","Children / Education","The Future Engine"],
    ["Gnathikaraka","GK","Obstacles / Debts","The Gym"],
    ["Darakaraka","DK","Spouse / Partnerships","The Mirror"]
  ];
  const KARAKA_ROLE_DEF = {
    Atmakaraka:"The King of your chart. This is your soul's deepest drive and the rawest version of who you are when nobody is watching — the one life-theme your soul came here to master.",
    Amatyakaraka:"Your Prime Minister — the chief advisor to your soul. It runs your career, how your mind solves problems under pressure, and the energy you must channel to earn your living and your respect.",
    Bhratrukaraka:"Your siblings, closest allies, and mentors — and your everyday courage, the resilience you reach for when the world turns competitive.",
    Matrukaraka:"Your one home-base portfolio: mother and father both, your domestic happiness, your physical home, and the heart-centre you return to.",
    Putrakaraka:"The engine of your future — children, your raw creativity, your higher intelligence, and your education.",
    Gnathikaraka:"The gym and the dustbin of your chart — your obstacles, health, debts, and rivals, and the discipline it takes to master them.",
    Darakaraka:"Your Mirror — your spouse, your long-term partner, key partnerships, and how you meet another person one-to-one."
  };
  const KARAKA_PLANET_ROLE = {
    Sun:"With the Sun here, this runs on authority, pride, and visibility. You are asked to lead from your true self, not your ego.",
    Moon:"With the Moon here, this runs on feeling and care. It thrives when your inner world is calm, and wobbles when it isn't.",
    Mars:"With Mars here, this runs on drive, courage, and heat. Your work is to turn raw force and impatience into disciplined strength.",
    Mercury:"With Mercury here, this runs on intellect and words. You work it out by thinking, talking, analysing, and staying curious.",
    Jupiter:"With Jupiter here, this expands toward wisdom and meaning. You naturally want to teach, guide, and find the higher purpose.",
    Venus:"With Venus here, this softens toward harmony, beauty, and union. You seek balance, comfort, and the grace of good relationship.",
    Saturn:"With Saturn here, this is built slowly through duty and endurance. Nothing comes by shortcut; it comes by showing up, for years.",
    Rahu:"With Rahu here, this hungers for the new, the foreign, and the unconventional. It pulls you off the well-worn path."
  };
  // Vivid planet×role interpretation (felt daily life + soul's lesson), per source materials.
  const KARAKA_PLANET_BY_ROLE = {
    Atmakaraka: {
      Sun:"Your soul is wired for authority, recognition, and standing at the centre. In daily life you feel a pull to be seen and to lead — and your deepest lesson is to build a self worth following from the inside, so your worth no longer depends on applause.",
      Moon:"Your soul is wired for feeling, care, and belonging. In daily life your inner weather colours everything — when you are at peace you flourish, when unsettled you struggle. Your lesson is to become the steady source of your own comfort rather than needing the world to supply it.",
      Mars:"You naturally possess a warrior spirit, but your soul's lesson is to evolve from raw aggression or impatience into conscious, disciplined strength. In daily interactions you will notice an intense drive to protect your independence and a low tolerance for stagnation — the work is to aim that fire, not extinguish it.",
      Mercury:"Your soul is wired for intelligence, communication, and understanding. In daily life you meet everything first with the mind — analysing, questioning, connecting. Your lesson is to let that brilliant mind serve wisdom and truth, not just cleverness or endless noise.",
      Jupiter:"Your soul is wired for meaning, wisdom, and faith. In daily life you seek the larger picture and the higher why behind things. Your lesson is to grow into a genuine guide for others while staying humble enough to keep learning yourself.",
      Venus:"Your soul is wired for love, beauty, and connection. In daily life you are drawn to harmony, relationship, and the finer things — and can lose yourself in them. Your lesson is to love fully while keeping your discernment, so the heart leads without being deceived.",
      Saturn:"Your soul is wired for endurance, responsibility, and mastery through time. In daily life you carry weight others don't, and success rarely comes quick or easy. Your lesson is to keep building patiently until restriction itself becomes a strange kind of freedom."
    },
    Amatyakaraka: {
      Sun:"Your career runs on visibility and authority — you're built to lead, be seen, and hold responsibility. Day to day, work satisfies you most when you're recognised and in charge; the growth is to lead from competence and heart, not ego.",
      Moon:"Your career runs on care, intuition, and connection with people. Day to day, you succeed through empathy and reading the room — the growth is to stay emotionally steady so others' moods don't run your professional life.",
      Mars:"Your career runs on drive, competition, and decisive action. Day to day, you thrive on challenge and hate being idle; the growth is to channel that force into disciplined execution rather than burning out on constant urgency.",
      Mercury:"Your career runs on intellect, communication, and versatility. Day to day, your professional edge is your mind — analysis, writing, negotiation, quick learning; the growth is to go deep, not just wide.",
      Jupiter:"Your career runs on wisdom, teaching, and expansion. Day to day, you rise by guiding, advising, and seeing the bigger strategy; the growth is to turn vast knowledge into practical, grounded action.",
      Venus:"Your career runs on relationship, aesthetics, and diplomacy. Day to day, you succeed through charm, taste, and the ability to bring people together; the growth is to hold firm standards beneath the harmony.",
      Saturn:"Your professional life operates on the laws of patience, structure, and sheer endurance. Career success comes not from shortcuts but from showing up consistently, building systems, and carrying heavy responsibility. Your mind is geared toward long-term planning and duty — and that is exactly what earns you lasting authority."
    },
    Darakaraka: {
      Sun:"You are drawn to partners with presence, dignity, and strength of self — someone whose light is clear. Partnership becomes a mirror for your own authority, teaching you as much about yourself as about them.",
      Moon:"You are drawn to partners who feel like home — nurturing, emotionally present, safe. Partnership is where your need for belonging is both met and tested, and where you learn what real emotional security means.",
      Mars:"You are drawn to partners with drive, directness, and strength. There is heat here — passion and, at times, friction; the relationship teaches you to handle conflict cleanly and to let another's fire meet yours without a war.",
      Mercury:"You are drawn to partners who are quick, communicative, and youthful in spirit. Your bond lives in conversation and the meeting of minds; partnership stays alive when the talking, learning, and laughing never stop.",
      Jupiter:"You are drawn to partners who are wise, principled, and expansive — someone who widens your world. There is a note of the teacher in your partner, and the relationship grows you toward greater meaning.",
      Venus:"Your partnerships orient around harmony, beauty, comfort, and unconditional support. Your spouse or closest partners bring a balancing, soothing, diplomatic energy that softens your sharper edges — union sits close to the very centre of your path.",
      Saturn:"You are drawn to partners who are steady, serious, and enduring — often older in spirit. Partnership is built slowly and asks for commitment, patience, and staying power; what it lacks in early fireworks it repays in lasting reliability."
    },
    Bhratrukaraka: {
      Sun:"Your courage and your allies carry a proud, leaderly quality — you brave the world by standing tall, and your mentors are authority figures who show you how to command respect.",
      Moon:"Your everyday courage is emotional and intuitive; you face the world best when inwardly at peace, and your siblings or closest allies act as an emotional anchor. You seek mentors who offer safety, not just facts.",
      Mars:"Your courage is raw and ready — you meet competition head-on. Siblings and peers may be a source of both rivalry and fierce loyalty; the growth is turning combativeness into protective strength.",
      Mercury:"Your courage is mental and verbal — you win through wit, communication, and adaptability. Your mentors and peers are the ones you can think out loud with.",
      Jupiter:"Your courage is moral and hopeful — you brave things by believing in a larger good. Your mentors are genuine guides and teachers, and you often become one for others.",
      Venus:"Your courage is relational — you face the world with grace and the support of harmonious bonds. Allies and siblings bring beauty, comfort, and diplomacy into your struggles.",
      Saturn:"Your courage is quiet endurance — you outlast difficulty rather than charge it. Relationships with siblings or mentors may carry duty and distance, and mature slowly into deep respect."
    },
    Matrukaraka: {
      Sun:"Home and parents carry a strong, authoritative tone; your sense of inner peace is tied to pride, dignity, and being seen within the family. You settle when you can stand tall at home.",
      Moon:"Home is deeply emotional and nurturing for you; your inner peace rises and falls with the emotional climate of your household. A calm, caring home is oxygen to you.",
      Mars:"Home carries energy and can carry friction; your domestic life is passionate and active, and your peace depends on channelling that heat into protection and provision rather than conflict.",
      Mercury:"Having Mercury here brings a communicative, intellectual, fluid dynamic to home and parents. A happy home for you is full of books, ideas, and lively conversation; inner peace is sustained by curiosity and a mentally vibrant environment.",
      Jupiter:"Home is a place of wisdom, generosity, and growth; your parents feel like guides, and your inner peace deepens when your household holds meaning, faith, and room to expand.",
      Venus:"Home is your sanctuary of beauty, comfort, and affection; domestic happiness comes through harmony, pleasant surroundings, and warm relationships under your roof.",
      Saturn:"Home carries responsibility and structure; early domestic life may feel heavy or restrained, and your peace is built slowly through duty, stability, and the security that endures."
    },
    Putrakaraka: {
      Sun:"Your creativity and your bond with children carry authority and pride — you create to be seen and to lead, and you guide the young with a strong, radiant presence.",
      Moon:"Your creativity flows from feeling and imagination; your bond with children is deeply nurturing and intuitive, and your best ideas arrive when your heart is at ease.",
      Mars:"Your creativity is bold and energetic; you produce through drive and courage, and your relationship with children is active, protective, and direct.",
      Mercury:"Your creativity is intellectual and expressive — ideas, words, design; you connect with children and students through communication, play, and shared curiosity.",
      Jupiter:"Jupiter excels here: your creative expression and bond with children are philosophical, generous, and wisdom-seeking. You manifest intelligence through teaching and mentoring, and your creative work is rarely shallow — it wants to expand and do good.",
      Venus:"Your creativity is artistic and beauty-driven; you create what is lovely and harmonious, and your bond with children is affectionate, playful, and warm.",
      Saturn:"Your creativity is disciplined and structural; you build lasting works slowly and take your responsibilities to children seriously, offering steadiness more than spontaneity."
    },
    Gnathikaraka: {
      Sun:"With the Sun handling your obstacles, daily friction often involves ego, authority figures, or your visibility. When problems arise you overcome them by burning away pride and stepping into leadership — you conquer by facing things head-on, not hiding.",
      Moon:"Your obstacles are often emotional — moods, sensitivities, and the weight of others' needs. You overcome them by tending your inner world and finding calm; your discipline is emotional, not brute force.",
      Mars:"Your obstacles show up as conflict, rivals, and impatience; you overcome them through direct, courageous action — the discipline is to fight the right battles and let the rest go.",
      Mercury:"Your obstacles are often mental — overthinking, miscommunication, scattered focus; you overcome them through clear analysis, planning, and turning anxiety into organised thought.",
      Jupiter:"Your obstacles can come from over-optimism or excess; you overcome them through wisdom, ethics, and faith — standing on higher principles to burn difficulty away.",
      Venus:"Your obstacles often touch relationships, comfort, or indulgence; you overcome them through balance, fairness, and the discipline to not let pleasure or people-pleasing steer you off course.",
      Saturn:"Your obstacles are the classic Saturnian ones — delay, debt, hard work, endurance; you overcome them exactly as Saturn demands: patience, discipline, and refusing to quit until the weight is carried."
    }
  };


  const KARAKA_HOUSE_MEAN = {
    1:"your identity, body, and the way you meet the world",
    2:"family, speech, savings, and what you truly value",
    3:"courage, self-effort, communication, and skills you build yourself",
    4:"home, mother, inner peace, and your emotional foundations",
    5:"children, creativity, intelligence, and self-expression",
    6:"daily work, service, debts, rivals, and health",
    7:"partnership, marriage, and one-to-one public life",
    8:"crises, sudden change, secrets, and deep transformation",
    9:"beliefs, higher law, fortune, teachers, and long journeys",
    10:"career, status, and visible worldly action",
    11:"gains, networks, and the rewards you aim for",
    12:"solitude, letting go, foreign lands, and the inner and spiritual world"
  };
  const KARAKA_EX = { Sun:"Aries",Moon:"Taurus",Mars:"Capricorn",Mercury:"Virgo",Jupiter:"Cancer",Venus:"Pisces",Saturn:"Libra",Rahu:"Gemini",Ketu:"Sagittarius" };
  const KARAKA_DE = { Sun:"Libra",Moon:"Scorpio",Mars:"Cancer",Mercury:"Pisces",Jupiter:"Capricorn",Venus:"Virgo",Saturn:"Aries",Rahu:"Sagittarius",Ketu:"Gemini" };
  const KARAKA_OWN = { Sun:["Leo"],Moon:["Cancer"],Mars:["Aries","Scorpio"],Mercury:["Gemini","Virgo"],Jupiter:["Sagittarius","Pisces"],Venus:["Taurus","Libra"],Saturn:["Capricorn","Aquarius"],Rahu:[],Ketu:[] };
  function karakaDIS(lon){ return ((((lon)%30)+30)%30); }
  function karakaDig(p,s){ if(KARAKA_EX[p]===s)return"Exalted"; if(KARAKA_DE[p]===s)return"Debilitated"; if((KARAKA_OWN[p]||[]).includes(s))return"Own sign"; return""; }
  function karakaDigPhrase(l){ return l==="Exalted"?", at peak strength":l==="Debilitated"?", under real pressure":l==="Own sign"?", strong and at home":""; }
  function karakaOrd(n){var s=["th","st","nd","rd"],v=n%100;return n+(s[(v-20)%10]||s[v]||s[0]);}
  function karakaStage(dis){
    if(dis>=15) return "At "+dis.toFixed(0)+"° this is a high degree — a mature, heavy portfolio you cannot ignore; it presses on you with daily prominence.";
    if(dis<=5)  return "At "+dis.toFixed(0)+"° this is a low, fresh degree — nascent potential that wakes up through the people and situations around you.";
    return "At "+dis.toFixed(0)+"° this is a developing degree — ripening steadily through lived experience.";
  }
  function karakaHouseOf(houses,p){ if(!houses)return null; for(let h=1;h<=12;h++){ if((houses[h]||[]).includes(p))return h; } return null; }
  function karakaSignOfHouse(lagnaSign,h){ const i=SIGNS_FULL2.indexOf(lagnaSign); if(i<0)return""; return SIGNS_FULL2[(i+h-1)%12]; }

  // ── D1/D9 interpretation library (hybrid: composed base + enriched cells) ─────

  // House arena (lived) — used by the composed base
  const CK_HOUSE_ARENA = {
    1:"your identity, body, and how you meet the world",
    2:"money, family, speech, and self-worth",
    3:"effort, courage, communication, and your dealings with peers",
    4:"home, mother, and inner emotional security",
    5:"children, creativity, romance, and self-expression",
    6:"daily work, health, debts, service, and rivals",
    7:"partnership, marriage, and one-to-one dealings",
    8:"crises, secrets, sudden change, and deep psychological shifts",
    9:"beliefs, fortune, teachers, ethics, and long journeys",
    10:"career, status, and public responsibility",
    11:"gains, networks, ambitions, and your social circles",
    12:"solitude, foreign lands, spirituality, and the inner world"
  };
  // What the house becomes as a MATURE strength (D9 evolution arena)
  const CK_HOUSE_PROMISE = {
    1:"a grounded, self-possessed presence",
    2:"real security, resources, and a steadying voice",
    3:"courageous self-effort, skill, and independent action",
    4:"deep inner peace and an emotionally rich home",
    5:"creative mastery and wise guidance of the young",
    6:"the power to defeat obstacles and serve with discipline",
    7:"balanced, righteous partnership and counsel",
    8:"mastery of crisis, depth, and transformation",
    9:"wisdom, higher truth, and the role of a guide",
    10:"visible authority and lasting achievement",
    11:"abundant networks and fulfilled ambitions",
    12:"spiritual wealth, release, and inner freedom"
  };
  const CK_PLANET_LESSON = {
    Sun:"lead from genuine self-worth rather than pride or the need for applause",
    Moon:"stay emotionally steady rather than be ruled by moods and others' needs",
    Mars:"act with disciplined courage rather than out of panic, anger, or defense",
    Mercury:"think and speak with clarity rather than scatter into overthinking",
    Jupiter:"grow through wisdom and restraint rather than excess or easy optimism",
    Venus:"seek balance and true value rather than indulgence or people-pleasing",
    Saturn:"carry responsibility with patience rather than fear, delay, or bitterness"
  };
  const CK_PLANET_FEEL = {
    Sun:"a drive to be seen and to matter",
    Moon:"a strong emotional sensitivity",
    Mars:"an intense, restless drive",
    Mercury:"a busy, questioning mind",
    Jupiter:"a search for meaning and the larger picture",
    Venus:"a pull toward harmony, beauty, and closeness",
    Saturn:"a weight of duty and quiet pressure"
  };
  const CK_PLANET_BECOMES = {
    Sun:"a confident, principled authority",
    Moon:"a calm, emotionally wealthy centre",
    Mars:"a disciplined protector and strategist",
    Mercury:"a clear, masterful communicator",
    Jupiter:"a genuine teacher and guide",
    Venus:"a source of harmony, beauty, and grace",
    Saturn:"an unshakeable, enduring builder"
  };

  // ENRICHED CELLS — hand-written for highest impact (from source examples).
  // Keyed "planet-house". D1 = daily reality+lesson; D9 = evolution+promise.
  const CK_D1_ENRICH = {
    "Mars-8":"Your daily life forces you to confront crises, sudden changes, secrets, or deep psychological shifts. Your first instinct may be defensive aggression or hidden anxiety — and your real lesson is to stop reacting from panic and act from steadiness instead.",
    "Saturn-1":"You carry immense pressure directly on your shoulders. Daily life can feel like a constant test of your authority, reputation, and self-discipline, as though the weight of everything rests on you.",
    "Moon-6":"Your emotional courage is tested by daily routines, debts, service, or draining dynamics with others. It is easy to feel worn down here, as if your inner reserves are always being spent.",
    "Mercury-8":"Early home life, inner peace, or communication may feel ungrounded, chaotic, or prone to misunderstanding — a mind that churns on what lies hidden beneath the surface.",
    "Jupiter-12":"Your wisdom and insight run deep, spiritual, and private. You process the world in solitude and feel pulled toward what lies beyond the material — sometimes at the cost of worldly footing.",
    "Sun-9":"You possess a powerful, almost blinding drive to stand on higher law, ethics, and truth. Obstacles and ego-clashes are met head-on, with conviction — the work is to lead without needing to dominate.",
    "Venus-8":"Your closest relationships begin intense, private, and transformative. Love is never casual for you; it involves deep bonding and navigating life's hidden currents together."
  };
  const CK_D9_ENRICH = {
    "Mars-7":"Your soul ultimately evolves into a protector, counselor, and strategist. Your raw survival drive matures into a quest for higher truth, shared through balanced, righteous partnerships.",
    "Saturn-3":"The pressure pays off. Your professional intellect channels into powerful self-effort — writing, communication, and highly independent executing skill. You become the author of your own work.",
    "Moon-12":"An incredible shift: when you step back into quiet, solitude, or foreign spaces, your mind becomes deeply stable and emotionally wealthy. Your true strength is a private, untouchable inner sanctuary.",
    "Mercury-4":"A complete reversal. Through lived experience you master your environment, building a home life that is organized, brilliant, and intellectually peaceful — clear logic curing the early confusion.",
    "Jupiter-3":"You do not stay a silent mystic. You bring deep wisdom down to earth — teaching, writing, and guiding others with confident authority in your everyday circle.",
    "Sun-12":"Your ultimate lesson is surrender: true victory over obstacles comes when you learn when to step back and channel your powerful ego into selfless service and spiritual detachment.",
    "Venus-2":"The intense bond settles into a nurturing reality — your partner brings tangible security, warm family focus, sweet speech, and shared resources into your everyday life."
  };

  function ckDignTone(dig, layer){
    // layer: 'd1' or 'd9'
    if(dig==="Exalted") return layer==="d9" ? " Here it reaches its peak — an incredible strengthening as life matures." : " Even here it holds real power.";
    if(dig==="Debilitated") return layer==="d9" ? " And it is reborn at full strength — a striking reversal from difficult beginnings." : " It works under real pressure here, and asks to be handled with care.";
    if(dig==="Own sign") return " It stands strong and at home.";
    return "";
  }

  // Compose a D1 reading
  function ckReadD1(planet, house, sign, dig){
    const key=planet+"-"+house;
    let base = CK_D1_ENRICH[key] ||
      ("In daily life your "+planet+" here brings "+CK_PLANET_FEEL[planet]+" into "+(CK_HOUSE_ARENA[house]||"this area of life")+". The lesson is to "+CK_PLANET_LESSON[planet]+".");
    return "The reality now (D1) — "+planet+" in your "+ordK(house)+" house"+(sign?" in "+sign:"")+(dig?" ("+dig+")":"")+": "+base+ckDignTone(dig,"d1");
  }
  // Compose a D9 reading
  function ckReadD9(planet, house, sign, dig){
    const key=planet+"-"+house;
    let base = CK_D9_ENRICH[key] ||
      ("As it matures your "+planet+" moves toward "+(CK_HOUSE_PROMISE[house]||"a deeper expression")+", so this part of you grows into "+CK_PLANET_BECOMES[planet]+" in the second half of life.");
    return "The promise as you mature (D9) — "+planet+" in your "+ordK(house)+" house"+(sign?" in "+sign:"")+(dig?" ("+dig+")":"")+": "+base+ckDignTone(dig,"d9");
  }
  function ordK(n){var s=["th","st","nd","rd"],v=n%100;return n+(s[(v-20)%10]||s[v]||s[0]);}


  // ── Enriched Big Picture — resonates with the source "Exaltation Alchemy" voice ─
  function ckBigPictureRich(karakas){
    let rev=0, rise=0, transf=0, exD9=0, exD1=0, ownD9=0;
    const transfList=[], exaltList=[];
    for(const k of karakas){
      if(k.reversal) rev++;
      if(k.rise) rise++;
      if(k.d1House===8||k.d1House===12){ transf++; transfList.push(k.role); }
      if(k.d9Dig==="Exalted"){ exD9++; exaltList.push(k.role); }
      if(k.d1Dig==="Exalted") exD1++;
      if(k.d9Dig==="Own sign") ownD9++;
    }
    const strongD9 = exD9 + ownD9;

    // Strongest pattern: transformation-house D1 → exalted/strong D9 = "Exaltation Alchemy"
    if((rev+rise)>=2 && (transf>=2 || strongD9>=3)){
      return "Read as a whole, your chart carries an unmistakable arc — what the tradition calls exaltation alchemy: initial struggle systematically refined into brilliant strength. Several of your karakas begin in the houses of crisis, loss, and letting-go (the hard, hidden, exhausting side of daily life) and resolve into their most powerful placements as life matures. This is the signature of someone built for a strong second half. Your path asks you to lean into discipline, trust your quieter and more inward side, and hold faith that the difficulty of the early chapters is not a verdict — it is actively building the mastery of the later ones. What drains you now is, quite literally, training the strength you are meant to become.";
    }
    if(strongD9>=3){
      return "Read as a whole, your chart concentrates its real power in the second half of life — several of your karakas reach their strongest placements only in the maturing D9 chart. What you build slowly and patiently now ripens into genuine authority and inner wealth later. You are rewarded not for speed, but for staying the course.";
    }
    if(rev>=1 || rise>=1){
      return "Read as a whole, your chart holds a clear upward turn — at least one core portfolio begins under pressure and is rebuilt into strength as life matures. Where things have felt hardest is often exactly where your later mastery is quietly forming. Trust the direction of travel: it bends toward strength.";
    }
    if(exD1>=2){
      return "Read as a whole, your chart carries real early strength — several karakas begin already well-placed. Your work is less about transformation and more about stewardship: honouring and building on the gifts you were given, rather than letting them sit idle.";
    }
    return null;
  }

  function computeCharaKarakas(m){
    if(!m || !m.lons) return null;
    const lons=m.lons;
    const CL=["Sun","Moon","Mars","Mercury","Jupiter","Venus","Saturn"];
    const list=[];
    for(const p of CL){ if(lons[p]==null) return null; list.push({planet:p,dis:karakaDIS(lons[p]),reversed:false}); }
    let tie=false;
    for(let a=0;a<list.length&&!tie;a++) for(let b=a+1;b<list.length;b++){ if(Math.floor(list[a].dis)===Math.floor(list[b].dis)){tie=true;break;} }
    if(tie && lons.Rahu!=null) list.push({planet:"Rahu",dis:30-karakaDIS(lons.Rahu),reversed:true});
    list.sort((x,y)=>y.dis-x.dis);
    const assigned=list.slice(0,7), excluded=list.length>7?list[7]:null;

    const d1H=(m.d1&&m.d1.houses)||null, d9H=(m.d9&&m.d9.houses)||null;
    const d1L=(m.d1&&m.d1.lagnaSign)||"", d9L=(m.d9&&m.d9.lagnaSign)||"";

    const karakas=assigned.map((b,i)=>{
      const p=b.planet;
      const d1house=karakaHouseOf(d1H,p), d9house=karakaHouseOf(d9H,p);
      const d1sign=d1house?karakaSignOfHouse(d1L,d1house):"", d9sign=d9house?karakaSignOfHouse(d9L,d9house):"";
      const d1dig=d1sign?karakaDig(p,d1sign):"", d9dig=d9sign?karakaDig(p,d9sign):"";
      const reversal=(d1dig==="Debilitated"&&(d9dig==="Exalted"||d9dig==="Own sign"));
      const rise=(d1dig!=="Exalted"&&d9dig==="Exalted");
      let reality="", promise="", arc="";
      if(d1house){ reality=ckReadD1(p, d1house, d1sign, d1dig); }
      if(d9house){ promise=ckReadD9(p, d9house, d9sign, d9dig); }
      if(reversal) arc="This is a striking reversal — what began strained or ungrounded is rebuilt into genuine mastery. The early struggle was the training.";
      else if(rise) arc="The direction is upward — early friction refines into real strength.";
      return {
        role:KARAKA_PORTF[i][0], short:KARAKA_PORTF[i][1], domain:KARAKA_PORTF[i][2], title:KARAKA_PORTF[i][3],
        planet:p, degInSign:parseFloat(b.dis.toFixed(1)), reversed:b.reversed,
        roleDef:KARAKA_ROLE_DEF[KARAKA_PORTF[i][0]],
        planetRole:(KARAKA_PLANET_BY_ROLE[KARAKA_PORTF[i][0]] && KARAKA_PLANET_BY_ROLE[KARAKA_PORTF[i][0]][p]) || KARAKA_PLANET_ROLE[p] || "",
        stage:karakaStage(b.dis),
        d1House:d1house, d1Sign:d1sign, d1Dig:d1dig, d9House:d9house, d9Sign:d9sign, d9Dig:d9dig,
        reality, promise, arc, reversal, rise
      };
    });
    const ak=karakas[0], dk=karakas[karakas.length-1];
    return { tie, rahuUsed:tie&&lons.Rahu!=null,
      excluded: excluded?{planet:excluded.planet,degInSign:parseFloat(excluded.dis.toFixed(1)),reversed:excluded.reversed}:null,
      karakas, atmakaraka:ak, darakaraka:dk, bigPicture:ckBigPictureRich(karakas) };
  }
  function karakaBigPicture(karakas){
    let rev=0,rise=0,transf=0,exD9=0;
    for(const k of karakas){ if(k.reversal)rev++; if(k.rise)rise++; if(k.d1House===8||k.d1House===12)transf++; if(k.d9Dig==="Exalted")exD9++; }
    if((rev+rise)>=2 && (transf>=2||exD9>=3))
      return "Read as a whole, your chart carries one clear arc: hard, hidden, or unsettled beginnings that are built — deliberately — into real strength. Several of your karakas start in the houses of crisis and letting-go and resolve into their most powerful placements as life matures. You are made for a strong second half. The difficulty in the early chapters is not a verdict; it is the training your later mastery is standing on.";
    if(exD9>=3)
      return "Read as a whole, your chart concentrates its power in the second half of life — several karakas reach their strongest placements only in the maturing D9 chart. What you build slowly now ripens into genuine authority later.";
    if(rev>=1)
      return "Read as a whole, your chart holds at least one deep reversal — a portfolio that begins under pressure and is rebuilt into strength. Where life has felt hardest is often exactly where your later mastery is forming.";
    return null;
  }

  function chartSource() {
    const cd = window.currentData || {};
    return cd.chart || cd;                     // /api/chart response
  }
  function chartModel() {
    const src = chartSource();
    const d1 = src.d1 || {}, d9 = src.d9 || {};
    const deg = d1.degrees || {};
    let asc = null;
    if (typeof d1.lagnaSign === "string" && SIGNS_FULL2.indexOf(d1.lagnaSign) >= 0)
      asc = SIGNS_FULL2.indexOf(d1.lagnaSign) * 30 + (d1.lagnaDegree || 0);
    else if (typeof src.ascendant === "number") asc = src.ascendant;
    if (asc == null) return null;

    const norm = x => ((x % 360) + 360) % 360;
    const si = l => Math.floor(norm(l) / 30);
    const nav = l => SIGNS_FULL2[Math.floor(norm(l) / (30 / 9)) % 12];
    const names = ["Sun","Moon","Mars","Mercury","Jupiter","Venus","Saturn","Rahu","Ketu"];
    const lons = {};
    for (const n of names) if (typeof deg[n] === "number") lons[n] = deg[n];
    if (lons.Rahu != null && lons.Ketu == null) lons.Ketu = norm(lons.Rahu + 180);
    if (!Object.keys(lons).length) return null;

    const h1 = {}, h9 = {};
    for (let h = 1; h <= 12; h++) { h1[h] = []; h9[h] = []; }
    const li = si(asc), d9li = SIGNS_FULL2.indexOf(nav(asc));
    for (const n of names) {
      if (lons[n] == null) continue;
      h1[((si(lons[n]) - li + 12) % 12) + 1].push(n);
      h9[((SIGNS_FULL2.indexOf(nav(lons[n])) - d9li + 12) % 12) + 1].push(n);
    }
    return {
      d1: { lagnaSign: SIGNS_FULL2[li], lagnaDegree: norm(asc) % 30, houses: h1 },
      d9: { lagnaSign: d9.lagnaSign || SIGNS_FULL2[d9li], houses: h9 },
      lons, sign: l => SIGNS_FULL2[si(l)], nav,
    };
  }

  // ── South-Indian chart, drawn self-contained (no dependency on app.js scope) ─
  const P_ABBR = { Sun:"Su", Moon:"Mo", Mars:"Ma", Mercury:"Me", Jupiter:"Ju",
                   Venus:"Ve", Saturn:"Sa", Rahu:"Ra", Ketu:"Ke" };
  function chartLegend() {
    return `<div class="fb-legend">` + Object.keys(P_ABBR).map(k =>
      `<span><b>${P_ABBR[k]}</b> = ${k}</span>`).join("") + `</div>`;
  }
  const SIGN_ABBR = ["Ari","Tau","Gem","Can","Leo","Vir","Lib","Sco","Sag","Cap","Aqu","Pis"];
  const SIGNS_FULL = ["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio",
                      "Sagittarius","Capricorn","Aquarius","Pisces"];
  const CELL_HOUSE = { "0,0":11,"0,1":12,"0,2":1,"0,3":2, "1,0":10,"1,3":3,
                       "2,0":9,"2,3":4, "3,0":8,"3,1":7,"3,2":6,"3,3":5 };

  // Standard South-Indian layout: sign positions are FIXED; the house number in
  // each cell is counted from the lagna sign (lagna cell = house 1).
  const CELL_SIGN = { "0,0":11,"0,1":0,"0,2":1,"0,3":2,   // Pisces, Aries, Taurus, Gemini
                      "1,0":10,            "1,3":3,        // Aquarius … Cancer
                      "2,0":9,             "2,3":4,        // Capricorn … Leo
                      "3,0":8,"3,1":7,"3,2":6,"3,3":5 };   // Sagittarius, Scorpio, Libra, Virgo
  function chartSVG(lagnaSign, houses) {
    const li = SIGNS_FULL.indexOf(lagnaSign);
    if (li < 0) return "";
    const S = 300, C = S / 4;
    let out = `<svg viewBox="0 0 ${S} ${S}" xmlns="http://www.w3.org/2000/svg" class="fbchart-svg">`;
    out += `<rect x="0" y="0" width="${S}" height="${S}" fill="none" stroke="#8A6E2F" stroke-width="1.5"/>`;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      const key = r + "," + c;
      if (!(key in CELL_SIGN)) continue;
      const signIdx = CELL_SIGN[key];
      const h = ((signIdx - li + 12) % 12) + 1;      // house number from the lagna
      const x = c * C, y = r * C;
      out += `<rect x="${x}" y="${y}" width="${C}" height="${C}" fill="${h===1?"rgba(201,164,76,.22)":"none"}" stroke="#8A6E2F" stroke-width=".7"/>`;
      const lord = SIGN_LORD[SIGNS_FULL[signIdx]] || "";
      const lordAb = P_ABBR[lord] || "";
      out += `<text x="${x+4}" y="${y+11}" font-size="8.5" font-weight="600" fill="#5A4410">${SIGN_ABBR[signIdx]}</text>`;
      out += `<text x="${x+4}" y="${y+C-5}" font-size="7.5" fill="#7A5E1E">${lordAb}</text>`;
      out += `<text x="${x+C-4}" y="${y+C-5}" font-size="10" font-weight="700" fill="${h===1?"#5A4410":"#8A6E2F"}" text-anchor="end">${h}</text>`;
      if (h === 1) out += `<text x="${x+C-4}" y="${y+11}" font-size="8" fill="#8A6E2F" text-anchor="end">Asc</text>`;
      const occ = (houses && (houses[h] || houses[String(h)])) || [];
      occ.forEach((pl, i) => {
        const col = i % 2, row = Math.floor(i / 2);
        out += `<text x="${x + 8 + col*32}" y="${y + 30 + row*15}" font-size="11.5" font-weight="600" fill="#23252E">${P_ABBR[pl] || pl.slice(0,2)}</text>`;
      });
    }
    out += `</svg>`;
    return out;
  }

  function paintCharts() {
    const m = chartModel(); if (!m) return;
    const w1 = $("fbD1Wrap"), w9 = $("fbD9Wrap");
    if (w1 && !w1.firstChild) w1.innerHTML = chartSVG(m.d1.lagnaSign, m.d1.houses);
    if (w9 && !w9.firstChild) w9.innerHTML = chartSVG(m.d9.lagnaSign, m.d9.houses);
  }

  // Fit each visible page's body to the fixed page box: shrink the font just enough that the
  // content fits with NO manual scroll and NO top/bottom overshoot. Only if it still can't fit at
  // the floor do we fall back to a quiet scroll. Deterministic — runs on every render/flip.
  function fitPage(root) {
    if (!root || !root.querySelectorAll) return;
    root.querySelectorAll(".pg .bd").forEach(function (bd) {
      bd.style.fontSize = ""; bd.style.lineHeight = ""; bd.style.overflowY = "hidden";
      var size = parseFloat(getComputedStyle(bd).fontSize) || 15.5;
      var floor = size * 0.9, guard = 0;   // never shrink below 90% — pages flow on instead of cramming
      while (bd.scrollHeight > bd.clientHeight + 1 && size > floor && guard < 20) {
        size -= 0.3; guard++; bd.style.fontSize = size + "px";
      }
      if (bd.scrollHeight > bd.clientHeight + 1) bd.style.overflowY = "auto";  // last resort only
    });
  }
  function bookRender() {
    const P = _book.pages;
    $("fbStatic").innerHTML = P[_book.idx];
    paintCharts();
    requestAnimationFrame(function () { fitPage($("fbStatic")); });

    $("fbPrev").disabled = _book.idx === 0;
    $("fbNext").disabled = _book.idx === P.length - 1;
    const d = $("fbDots"); d.innerHTML = "";
    P.forEach((_, i) => {
      const s = document.createElement("div");
      s.className = "dot" + (i === _book.idx ? " on" : "");
      s.onclick = () => bookJump(i);
      d.appendChild(s);
    });
  }
  function bookFlip(forward) {
    if (_book.animating) return;
    _book.animating = true;
    const to = _book.target, P = _book.pages;
    const leaf = $("fbLeaf");
    $("fbStatic").innerHTML = P[to];
    paintCharts();
    $("fbLeafFront").innerHTML = forward ? P[_book.idx] : P[to];
    $("fbLeafBack").innerHTML  = forward ? P[to] : P[_book.idx];
    requestAnimationFrame(function () { fitPage($("fbStatic")); fitPage($("fbLeafFront")); fitPage($("fbLeafBack")); });
    leaf.style.transition = "none";
    leaf.style.transform = "rotateY(" + (forward ? 0 : -180) + "deg)";
    leaf.style.display = "block";
    $("fbShade").style.opacity = forward ? 0 : .5;
    void leaf.offsetWidth;
    leaf.style.transition = "transform .72s cubic-bezier(.3,.1,.2,1)";
    leaf.style.transform = "rotateY(" + (forward ? -180 : 0) + "deg)";
    $("fbShade").style.opacity = forward ? .5 : 0;
  }
  function bookJump(i) { if (_book.animating || i === _book.idx) return; _book.target = i; bookFlip(i > _book.idx); }
  function bookNext() { if (_book.animating || _book.idx >= _book.pages.length-1) return; _book.target = _book.idx+1; bookFlip(true); }
  function bookPrev() { if (_book.animating || _book.idx <= 0) return; _book.target = _book.idx-1; bookFlip(false); }

  let _bookBound = false;
  function bindBook() {
    const leaf = $("fbLeaf");
    leaf.addEventListener("transitionend", function (e) {
      if (e.propertyName !== "transform") return;
      leaf.style.display = "none"; _book.animating = false; _book.idx = _book.target; bookRender();
    });
    $("fbNext").onclick = bookNext;
    $("fbPrev").onclick = bookPrev;
    let sx = 0;
    const bk = $("fbBook");
    bk.addEventListener("touchstart", e => { sx = e.touches[0].clientX; }, { passive:true });
    bk.addEventListener("touchend", e => {
      const dx = e.changedTouches[0].clientX - sx;
      if (Math.abs(dx) < 40) return; dx < 0 ? bookNext() : bookPrev();
    });
    if (!_bookBound) {
      document.addEventListener("keydown", e => {
        if (!$("fbBook")) return;
        if (e.key === "ArrowRight") bookNext();
        if (e.key === "ArrowLeft") bookPrev();
      });
      _bookBound = true;
    }
  }

  // ── product 2: ICC answer cards ─────────────────────────────────────────────
  // A purchase = one SET of 3 answers, stored server-side. Re-entry replays the
  // sets already bought; a new set of questions requires a new payment.
  let _iccRenderedFor = null;

  async function buildICC(pickedIds, existingSets) {
    const host = $("iccAnswers"); if (!host) return;
    host.innerHTML = `<div class="pp-empty">Reading your chart and preparing your answers.<br>
      <span style="display:inline-block;margin:10px 0;padding:5px 16px;background:rgba(201,168,76,0.16);border:1px solid rgba(201,168,76,0.6);border-radius:999px;color:#c9a84c;font-weight:700;font-size:1.03em">⏱ This usually takes 1–2 minutes</span><br>
      Please keep this page open.</div>`;
    // Bring the progress message into view (see buildLifeIndicators for why).
    try {
      requestAnimationFrame(function () {
        host.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    } catch (e) {
      try { host.scrollIntoView(); } catch (_) {}
    }
    try {
      const facts = await getFacts();
      const picked = pickedIds.map(id => byId(facts, id)).filter(Boolean);
      const out = await narrate("icc_answer", picked);
      const sets = (existingSets || []).concat([{ answers: out.answers || [] }]);
      srv({ action:"store", chartId: window.AI_chartId(), item:"icc", lang:"en", sections: sets,
            paymentId: (window.AI_lastPayment && window.AI_lastPayment.icc) || null });
      renderICC(host, sets, facts);
    } catch (e) { host.innerHTML = `<div class="pp-empty">${esc(e.message)}</div>`; }
  }

  function renderICC(host, sets, facts) {
    let html = "";
    sets.forEach((set, i) => {
      if (sets.length > 1) html += `<div class="icc-setlabel">Set ${i+1}</div>`;
      html += (set.answers || []).map(a => {
        const f = byId(facts, a.module_id); if (!f) return "";
        const win = f.timing_windows[0];
        return `<div class="pp-card icc-answer">
          <div class="pp-band pp-band-${esc(f.intensity.toLowerCase())}">${esc(f.band.replace(/_/g," "))}</div>
          <div class="pp-q">${esc(f.question)}</div>
          <div class="icc-nar">${esc(a.narrative)}</div>
          ${win ? `<div class="fb-win">◈ ${esc(win.label)} — <b>${esc(fmtWin(win))}</b></div>` : ""}
          <div class="icc-conf">Confidence: <b>${f.confidence}%</b> <span class="icc-confbar"><i style="width:${f.confidence}%"></i></span></div>
        </div>`;
      }).join("");
    });
    html += `<div class="pp-paybar"><button id="iccPdf" class="pp-pay">Download PDF</button>
      <button id="iccMoreBtn" class="pp-pay ghost">Ask 3 new questions — ₹${price("icc",499)}</button>
      <span class="pp-guar">Your answered sets stay saved on this chart</span></div>`;
    host.innerHTML = html;
    _iccRenderedFor = window.AI_chartId ? window.AI_chartId() : null;
    const w = $("iccPickerWrap"); if (w) w.style.display = "none";
    const pdfBtn = $("iccPdf");
    if (pdfBtn) pdfBtn.onclick = () => exportICCPDF(sets, facts);
    const more = $("iccMoreBtn");
    if (more) more.onclick = () => {
      if (w) w.style.display = "";
      host.innerHTML = ""; _iccRenderedFor = null;
      document.querySelectorAll("#iccPicker input:checked").forEach(b => b.checked = false);
      window.AI_iccLimit({ checked:false });
      window._iccExistingSets = sets;
      if (w) w.scrollIntoView({ behavior:"smooth", block:"start" });
    };

    // Answers are ready — bring the Download bar into view.
    try {
      requestAnimationFrame(function () {
        var bar = document.querySelector("#iccAnswers .pp-paybar") || $("iccPdf");
        if (bar) bar.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    } catch (e) {}
  }

  async function restoreICC() {
    const host = $("iccAnswers"); if (!host || !window.AI_chartId) return false;
    const cached = await srv({ action:"fetch", chartId: window.AI_chartId(), item:"icc", lang:"en" });
    let sets = cached && cached.sections;
    if (!sets || !sets.length) return false;
    if (Array.isArray(sets) && sets[0] && sets[0].module_id) sets = [{ answers: sets }];
    try { renderICC(host, sets, await getFacts()); return true; } catch (e) { return false; }
  }

  // If the birth chart has changed since the flipbook / facts were built, drop the
  // cached facts + extras and clear the rendered book, so it rebuilds from scratch
  // for the new chart. Without this, switching charts left the previous chart's
  // strengths/guidance (and rendered pages) on screen.
  function resetLifeIndicatorsIfChartChanged() {
    const cid = window.AI_chartId ? window.AI_chartId() : null;
    if (_factsChartId && _factsChartId !== cid) {
      _facts = null; _extras = null; _factsChartId = null; window._extras = null;
    }
    if (_bookChartId && _bookChartId !== cid) {
      const host = $("liBook"); if (host) host.innerHTML = "";
      _book = { pages: [], idx: 0, animating: false, target: 0, meta: "" };
      _bookChartId = null;
    }
  }

  function resetICCIfChartChanged() {
    const cid = window.AI_chartId ? window.AI_chartId() : null;
    if (_iccRenderedFor && _iccRenderedFor !== cid) {
      const host = $("iccAnswers"); if (host) host.innerHTML = "";
      const w = $("iccPickerWrap"); if (w) w.style.display = "";
      _iccRenderedFor = null; window._iccExistingSets = null;
      document.querySelectorAll("#iccPicker input:checked").forEach(b => b.checked = false);
    }
  }


  // ── ICC PDF export ─────────────────────────────────────────────────────────
  function exportICCPDF(sets, facts) {
    try {
    const J = (window.jspdf && window.jspdf.jsPDF) || window.jsPDF;
    if (!J) { alert("PDF library not loaded."); return; }
    const doc = new J({ unit:"pt", format:"a4" });
    const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
    const M = 56; let y = 0;
    const NAVY = [11,14,26], GOLD = [201,164,76], INK = [40,40,44], MUTE = [110,110,120];
    const f0 = (window.currentData && window.currentData.form) || {};
    const name = f0.name || "";

    doc.setFillColor(...NAVY); doc.rect(0,0,W,H,"F");
    doc.setDrawColor(...GOLD); doc.rect(M/2,M/2,W-M,H-M);
    doc.setTextColor(...GOLD); doc.setFontSize(11);
    doc.text("INSTANT CLARITY COMMAND", W/2, H/2-70, { align:"center" });
    doc.setTextColor(255,255,255); doc.setFontSize(26);
    doc.text("Your Questions,", W/2, H/2-28, { align:"center" });
    doc.text("Answered", W/2, H/2+2, { align:"center" });
    doc.setFontSize(13); doc.setTextColor(...GOLD);
    if (name) doc.text(name, W/2, H/2+40, { align:"center" });
    doc.setFontSize(8); doc.setTextColor(200,200,205);
    const _cc = clientCode();
    const meta = [f0.dob, f0.tob, f0.place, _cc ? "Client ID " + _cc : ""].filter(Boolean).join(" · ");
    if (meta) doc.text(doc.splitTextToSize(meta, W-M*2), W/2, H/2+64, { align:"center" });
    doc.setFontSize(7.5); doc.setTextColor(180,180,188);
    const iccDisc = doc.splitTextToSize("DISCLAIMER: " + CANON_DISCLAIMER, W-M*2.2);
    doc.text(iccDisc, W/2, H-84 - iccDisc.length*9, { align:"center" });
    doc.setFontSize(8); doc.setTextColor(200,200,205);
    doc.text("Swiss Ephemeris · Lahiri ayanamsa", W/2, H-70, { align:"center" });

    doc.addPage(); y = M;
    sets.forEach((set, si) => {
      if (sets.length > 1) {
        if (y + 40 > H - M) { doc.addPage(); y = M; }
        doc.setFontSize(9); doc.setTextColor(...GOLD);
        doc.text("SET " + (si+1), M, y); y += 6;
        doc.setDrawColor(...GOLD); doc.line(M, y, W-M, y); y += 20;
      }
      (set.answers || []).forEach(a => {
        const f = byId(facts, a.module_id); if (!f) return;
        const win = f.timing_windows[0];
        doc.setFontSize(13); const q = doc.splitTextToSize(f.question, W-M*2);
        doc.setFontSize(12.5); const body = doc.splitTextToSize(a.narrative, W-M*2-4);
        const need = q.length*16 + body.length*16 + (win ? 34 : 0) + 50;
        if (y + need > H - M) { doc.addPage(); y = M; }
        doc.setFontSize(13); doc.setTextColor(...INK); doc.text(q, M, y); y += q.length*16 + 6;
        doc.setFontSize(9); doc.setTextColor(...GOLD);
        doc.text(f.band.replace(/_/g," ") + "  ·  " + f.confidence + "% confidence", M, y); y += 18;
        doc.setFontSize(12.5); doc.setLineHeightFactor(1.5); doc.setTextColor(...INK); doc.text(body, M, y); doc.setLineHeightFactor(1.15); y += body.length*18 + 8;
        if (win) { doc.setDrawColor(...GOLD); doc.line(M, y, W-M, y); y += 14;
          doc.setFontSize(9.5); doc.setTextColor(...GOLD);
          doc.text(win.label + ": " + fmtWin(win), M, y); y += 20; }
        y += 16;
      });
    });
    const total = doc.internal.getNumberOfPages();
    for (let i = 2; i <= total; i++) { doc.setPage(i); doc.setFontSize(8); doc.setTextColor(150,150,150);
      doc.text(String(i-1), W/2, H-28, { align:"center" }); }
      doc.save("AstroIndicators_InstantClarity_" + (name||"report").replace(/[^\w-]+/g,"_") + ".pdf");
    } catch (err) {
      console.error("ICC PDF build error:", err);
      try { doc.save("AstroIndicators_InstantClarity.pdf"); }
      catch (e2) { alert("Sorry — the PDF could not be generated. Please try again."); }
    }
  }

  // ── PDF export (jsPDF) — mirrors the flipbook structure ────────────────────
  function exportPDF(sections, facts) {
    try {
    const J = (window.jspdf && window.jspdf.jsPDF) || window.jsPDF;
    if (!J) { alert("PDF library not loaded."); return; }
    const doc = new J({ unit:"pt", format:"a4" });
    const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
    const M = 56; let y = 0;
    const NAVY = [11,14,26], GOLD = [201,164,76], INK = [40,40,44], MUTE = [110,110,120];
    const cd = window.currentData || {};
    const _m = chartModel() || {};
    const f0 = cd.form || {}, d1 = _m.d1 || {}, d9 = _m.d9 || {}, pl = (chartSource().planets) || {};
    const mSign = (k) => (_m.lons && _m.lons[k] != null) ? _m.sign(_m.lons[k]) : ((pl[k] && pl[k].sign) || "");
    const name = readerName() || f0.name || "";

    // ── cover ────────────────────────────────────────────────────────────────
    doc.setFillColor(...NAVY); doc.rect(0,0,W,H,"F");
    doc.setDrawColor(...GOLD); doc.setLineWidth(1); doc.rect(M/2,M/2,W-M,H-M);
    doc.setTextColor(...GOLD); doc.setFontSize(12);
    doc.text("LAMP REPORT", W/2, H/2-140, { align:"center" });
    doc.setTextColor(255,255,255); doc.setFontSize(28);
    doc.text("Life Analysis &", W/2, H/2-98, { align:"center" });
    doc.text("Mapping Profile — LAMP", W/2, H/2-66, { align:"center" });
    doc.setFontSize(11); doc.setTextColor(...GOLD);
    doc.text("Your personalized blueprint for conscious self-reflection", W/2, H/2-38, { align:"center" });
    doc.setFontSize(15); doc.setTextColor(255,255,255);
    if (name) doc.text(String(name), W/2, H/2+6, { align:"center" });
    if (_book.meta) { doc.setFontSize(9); doc.setTextColor(210,210,215);
      doc.text(_book.meta, W/2, H/2+24, { align:"center" }); }
    // hardened disclaimer, larger + readable
    doc.setTextColor(215,215,220); doc.setFontSize(9);
    const disc = doc.splitTextToSize("DISCLAIMER: " + CANON_DISCLAIMER, W-M*2.2);
    doc.text(disc, W/2, H - M - disc.length*11 - 4, { align:"center" });

    const newPage = () => { doc.addPage(); y = M; doc.setTextColor(...INK); };
    const heading = (txt) => { doc.setFont("helvetica","bold"); doc.setFontSize(12); doc.setTextColor(176,130,38);
      doc.text(txt.toUpperCase(), M, y); doc.setFont("helvetica","normal"); y += 7;
      doc.setDrawColor(176,130,38); doc.setLineWidth(1); doc.line(M, y, W-M, y); doc.setLineWidth(.8); y += 20; };

    // ── birth details ────────────────────────────────────────────────────────
    newPage(); heading("Birth Details");
    const rows = [["Name", name], ["Date of birth", f0.dob], ["Time of birth", f0.tob],
      ["Place", f0.place],
      ["Client ID", clientCode()],
      ["Ascendant (D1)", d1.lagnaSign ? d1.lagnaSign + " " + (d1.lagnaDegree||0).toFixed(1) + "°" : ""],
      ["Navamsa lagna (D9)", d9.lagnaSign],
      ["Moon sign", mSign("Moon")],
      ["Nakshatra", pl.Moon ? (pl.Moon.nakshatra||"") + (pl.Moon.pada ? " · pada " + pl.Moon.pada : "") : ""]];
    doc.setFontSize(12);
    for (const [k,v] of rows) { if (!v) continue;
      doc.setTextColor(...MUTE); doc.text(String(k), M, y);
      doc.setTextColor(...INK); doc.text(String(v), M+150, y); y += 20; }

    // ── charts (drawn as grids) ──────────────────────────────────────────────
    const CELLS = { "0,0":11,"0,1":0,"0,2":1,"0,3":2, "1,0":10,"1,3":3,
                    "2,0":9,"2,3":4, "3,0":8,"3,1":7,"3,2":6,"3,3":5 };   // fixed SIGN index per cell
    const SG = ["Ari","Tau","Gem","Can","Leo","Vir","Lib","Sco","Sag","Cap","Aqu","Pis"];
    const SF = ["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"];
    const AB = { Sun:"Su",Moon:"Mo",Mars:"Ma",Mercury:"Me",Jupiter:"Ju",Venus:"Ve",Saturn:"Sa",Rahu:"Ra",Ketu:"Ke" };
    function drawChart(lagnaSign, houses, label, note) {
      const li = SF.indexOf(lagnaSign); if (li < 0) return;
      if (y + 300 > H - M) newPage();
      doc.setFontSize(12); doc.setTextColor(...INK); doc.text(label, M, y); y += 15;
      doc.setFont("helvetica","bold"); doc.setFontSize(10.5); doc.setTextColor(...GOLD);
      doc.text("Lagna: " + lagnaSign, M, y); doc.setFont("helvetica","normal"); y += 16;
      const S = Math.min(300, W - M*2), C = S/4, x0 = M;
      doc.setDrawColor(...GOLD); doc.setLineWidth(.8);
      for (let r=0;r<4;r++) for (let c=0;c<4;c++) {
        const key = r+","+c; if (!(key in CELLS)) continue;
        const signIdx = CELLS[key];
        const h = ((signIdx - li + 12) % 12) + 1;      // house counted from the lagna
        const x = x0 + c*C, yy = y + r*C;
        if (h === 1) {
          // ascendant cell tint — GState is unavailable in the UMD build, so
          // fall back to a light solid gold fill instead of opacity.
          if (typeof doc.GState === "function" && doc.setGState) {
            doc.setFillColor(201,164,76); doc.setGState(new doc.GState({opacity:.18}));
            doc.rect(x,yy,C,C,"F"); doc.setGState(new doc.GState({opacity:1}));
          } else {
            doc.setFillColor(245,225,170); doc.rect(x,yy,C,C,"F");
          }
        }
        doc.rect(x,yy,C,C);
        doc.setFontSize(6.5); doc.setTextColor(...MUTE);
        doc.text(SG[signIdx], x+3, yy+9);
        doc.setFontSize(7.5); doc.text(String(h), x+C-3, yy+C-4, { align:"right" });
        doc.setFontSize(6.5);
        if (h===1) doc.text("Asc", x+C-3, yy+9, { align:"right" });
        const occ = (houses && (houses[h] || houses[String(h)])) || [];
        doc.setFontSize(9); doc.setTextColor(...INK);
        occ.forEach((p,i) => doc.text(AB[p]||String(p).slice(0,2), x+6+(i%2)*28, yy+24+Math.floor(i/2)*11));
      }
      y += S + 14;
      doc.setFontSize(8.5); doc.setTextColor(...MUTE);
      const nt = doc.splitTextToSize(note, W-M*2);
      doc.text(nt, M, y); y += nt.length*11 + 8;
      // legend (English — jsPDF core fonts cannot render Tamil glyphs)
      doc.setFontSize(7); doc.setTextColor(...MUTE);
      const leg = Object.keys(AB).map(k => AB[k] + " = " + k).join("   ·   ");
      doc.text(doc.splitTextToSize(leg, W-M*2), M, y); y += 22;
    }
    // opening letter
    newPage(); heading("A Note Before You Begin");
    doc.setFont("helvetica","bold"); doc.setFontSize(14); doc.setTextColor(176,130,38); doc.text("Why we built this for you", M, y); doc.setFont("helvetica","normal"); y += 24;
    const rn = readerName();
    doc.setFontSize(12);
    const para = (t) => { doc.setFontSize(12); const tx = doc.splitTextToSize(t, W-M*2); if (y+tx.length*17>H-M) newPage();
      doc.setTextColor(...INK); doc.setLineHeightFactor(1.5); doc.text(tx, M, y); doc.setLineHeightFactor(1.15); y += tx.length*17 + 8; };
    para((rn ? "Dear " + rn + "," : "Dear reader,"));
    para("For most of us, the need to consult astrology arises only when something is not going as we hoped — rarely when life is going well. That was true for us too. The guidance we sought was often hard to interpret, felt clear in the moment then dissolved once we left, and still left the two questions that mattered most unanswered.");
    para("So we built AstroIndicators with one goal: to give you not prediction, but clarity — a clarity that stays within your reach, so you can answer for yourself:");
    if (y + 70 > H - M) newPage();
    y += 6;
    doc.setFont("helvetica","bold"); doc.setFontSize(12.5); doc.setTextColor(...GOLD);
    doc.text("Why am I going through what I am going through?", M+18, y); y += 20;
    doc.text("And how do I see the road ahead?", M+18, y); y += 28;
    doc.setFont("helvetica","normal"); doc.setTextColor(...INK);
    para("The system reads both your D1 (what is promised in your foundation) and your D9 (what takes shape as you grow beyond it), and lays out the reasoning so you connect the dots yourself. Our hope is that it helps you relax, reflect, and rejuvenate. Happy reading — we'll meet you again at the end.");

    newPage(); heading("Your Birth Charts");
    drawChart(d1.lagnaSign, d1.houses, "Rasi · D1 — the stage",
      "Think of D1 as the play as it is performed: the set, the cast, the entrances and exits — your body, your circumstances, and the events people can see.");
    drawChart(d9.lagnaSign, d9.houses, "Navamsa · D9 — the root system",
      "If D1 is the tree, D9 is the root. Nobody sees it, and it decides whether the tree survives a storm. A promise strong in D1 but weak here tends to arrive and not stay.");

    // ── planetary strengths ──────────────────────────────────────────────────
    const strengths = fsAdjustRows((window._extras && window._extras.strengths) || []);
    if (strengths.length) {
      newPage(); heading("Your Planetary Strengths");
      const Pl9 = (chartSource().planets) || {};
      const G2E = { Surya:"Sun",Ravi:"Sun",Chandra:"Moon",Soma:"Moon",Mangala:"Mars",Mangal:"Mars",Kuja:"Mars",Budha:"Mercury",Guru:"Jupiter",Brihaspati:"Jupiter",Shukra:"Venus",Shani:"Saturn",Rahu:"Rahu",Ketu:"Ketu" };
      const EX = { Sun:"Aries",Moon:"Taurus",Mars:"Capricorn",Mercury:"Virgo",Jupiter:"Cancer",Venus:"Pisces",Saturn:"Libra" };
      const DE = { Sun:"Libra",Moon:"Scorpio",Mars:"Cancer",Mercury:"Pisces",Jupiter:"Capricorn",Venus:"Virgo",Saturn:"Aries" };
      const dg = (pn,sg) => { if(!sg) return ""; if(EX[pn]===sg) return "ex"; if(DE[pn]===sg) return "de"; if(SIGN_LORD[sg]===pn) return "own"; return "neu"; };
      const trk = d => d==="ex"?3:d==="own"?2:d==="neu"?1:d==="de"?0:1;
      const dl = d => d==="ex"?"Exalted":d==="de"?"Debilit.":d==="own"?"Own":d==="neu"?"Neutral":"-";
      doc.setFontSize(10.5); doc.setTextColor(...INK);
      doc.text("How each planet tends to act for you", M, y); y += 16;
      doc.setFontSize(8); doc.setTextColor(...MUTE);
      doc.text("High/Med/Low = D1 influence.   In D9 = Navamsha standing (^ strengthens, - holds, v softens from D1).", M, y); y += 18;
      const cw = (W-M*2)/5;
      doc.setFontSize(8.5); doc.setTextColor(...GOLD);
      ["Planet","Favourable","Challenging","Neutral","In D9"].forEach((hd,i)=>doc.text(hd, M+cw*i+4, y));
      y += 6; doc.setDrawColor(...GOLD); doc.line(M,y,W-M,y); y += 14;
      doc.setFontSize(10);
      const gr = { HIGH:"High", MEDIUM:"Med", LOW:"Low" };
      for (const p of strengths) {
        if (y > H-M-16) { newPage(); }
        doc.setTextColor(...INK); doc.text(p.graha, M+4, y);
        const col = p.nature==="FAVOURABLE"?1:p.nature==="CHALLENGING"?2:3;
        doc.setTextColor(...(p.nature==="CHALLENGING"?[154,59,46]:p.nature==="FAVOURABLE"?[46,110,58]:MUTE));
        doc.text(gr[p.grade], M+cw*col+4, y);
        const gp9 = Pl9[p.graha] ? p.graha : (G2E[p.graha] || p.graha);
        const pl9 = Pl9[gp9];
        if (pl9 && pl9.d9sign) {
          const d9 = dg(gp9, pl9.d9sign), dt = trk(d9) - trk(dg(gp9, pl9.sign));
          doc.setTextColor(...(dt>0?[46,110,58]:dt<0?[154,59,46]:MUTE));
          doc.text(dl(d9) + (dt>0?" ^":dt<0?" v":" -"), M+cw*4+4, y);
        } else { doc.setTextColor(...MUTE); doc.text("-", M+cw*4+4, y); }
        y += 16;
      }
      y += 4; doc.setFontSize(8); doc.setTextColor(...MUTE);
      doc.text(doc.splitTextToSize("D1 shows how a planet acts now; D9 (Navamsha) shows whether that strength deepens or softens over time. See the References page to learn what each planet signifies.", W-M*2), M, y);
    }

    // ── life axis ────────────────────────────────────────────────────────────
    newPage(); heading("Your Life Axis");
    const moon = { sign: mSign("Moon"), nakshatra: (pl.Moon && pl.Moon.nakshatra) || "" };
    const sun = { sign: mSign("Sun") };
    const axes = [
      ["Lagna — the life you build", (d1.lagnaSign||"") + (d1.lagnaDegree!=null ? "  "+d1.lagnaDegree.toFixed(1)+"°" : ""), "How you meet the world, and the body you do it in."],
      ["Moon — the mind you carry", (moon.sign||"") + (moon.nakshatra ? " · "+moon.nakshatra : ""), "How you feel, react, and find rest. Your dasha clock is set from here."],
      ["Sun — the self you become", sun.sign||"", "What you are here to stand for, and where you seek recognition."],
      ["Navamsa lagna — what endures", d9.lagnaSign||"", "The inner chart. It decides whether what you build holds when tested."]];
    const LORD = { Aries:"Mars",Taurus:"Venus",Gemini:"Mercury",Cancer:"Moon",Leo:"Sun",Virgo:"Mercury",Libra:"Venus",Scorpio:"Mars",Sagittarius:"Jupiter",Capricorn:"Saturn",Aquarius:"Saturn",Pisces:"Jupiter" };
    const signOf = (v) => (v||"").split(" ")[0];
    for (const [k,v,n] of axes) { if (!v) continue;
      doc.setFontSize(9); doc.setTextColor(...GOLD); doc.text(k, M, y); y += 15;
      const lord = LORD[signOf(v)] ? "  (lord: " + LORD[signOf(v)] + ")" : "";
      doc.setFontSize(12.5); doc.setTextColor(...INK); doc.text(String(v)+lord, M, y); y += 15;
      doc.setFontSize(10.5); doc.setTextColor(...MUTE);
      doc.text(doc.splitTextToSize(n, W-M*2), M, y); y += 26; }
    y += 6; doc.setFontSize(10); doc.setTextColor(...MUTE);
    doc.text(doc.splitTextToSize("Please see the References page on this site to learn what each sign, house, and planetary lord signifies.", W-M*2), M, y);

    // ── the karakas (Atmakaraka … Darakaraka) — D1/D9 synthesis ───────────────
    const ck = computeCharaKarakas(_m);
    if (ck && ck.karakas && ck.karakas.length === 7) {
      const kbreak = (need) => { if (y + need > H - M) newPage(); };
      const kpara = (txt, size, color, gap) => {
        doc.setFontSize(size); doc.setTextColor(...color);
        const lines = doc.splitTextToSize(txt, W-M*2);
        kbreak(lines.length * (size + 2.5) + 6);
        doc.text(lines, M, y);
        y += lines.length * (size + 2.5) + (gap || 0);
      };

      newPage(); heading("The Karakas — The Planets That Carry Your Life's Themes");
      kpara("Drawn from the sage Jaimini, this system asks a subtler question than 'which planet sits in which house.' By the exact degree each planet occupies, one planet steps forward to carry each major theme of your life — from your soul (Atmakaraka, highest degree) down to your partnerships (Darakaraka, lowest degree).", 10.5, MUTE, 8);
      kpara("For each karaka we read two layers: the reality now (your D1 birth chart, the daily grind) and the promise as you mature (your D9 chart, how it deepens in the second half of life).", 10.5, MUTE, 8);
      if (ck.tie && ck.excluded) {
        kpara("Two of your planets shared the same whole degree, so Rahu entered the ranking (counted in reverse) and " + ck.excluded.planet + " falls outside the seven portfolios for this chart.", 9.5, MUTE, 8);
      }
      kpara("This chapter offers interpretive guidance for reflection, in the spirit of the classical texts. Read it as a mirror for your own life, not as fixed fate.", 9, MUTE, 6);

      for (const k of ck.karakas) {
        kbreak(150);
        doc.setFontSize(10); doc.setTextColor(...GOLD);
        doc.text(k.role + "  (" + k.short + ")  —  " + k.title, M, y); y += 15;
        doc.setFontSize(12); doc.setTextColor(...INK);
        const revNote = k.reversed ? "  (Rahu, reversed)" : "";
        const digNote = k.d1Dig ? "  ·  " + k.d1Dig + " in D1" : "";
        doc.text(k.planet + "  ·  " + k.degInSign.toFixed(1) + "\u00b0" + revNote + digNote + "  ·  " + k.domain, M, y); y += 16;
        kpara(k.roleDef, 10, MUTE, 5);
        kpara(k.planetRole + " " + k.stage, 10, MUTE, 5);
        if (k.reality) kpara(k.reality, 10, INK, 4);
        if (k.promise) kpara(k.promise, 10, INK, 4);
        if (k.arc)     kpara(k.arc, 10, GOLD, 12);
      }

      newPage(); heading("The Karakas — The Big Picture");
      if (ck.bigPicture) kpara(ck.bigPicture, 11, INK, 10);
      else kpara("Taken together, your seven karakas map where your life's major themes are concentrated — and how each is invited to mature from its D1 reality into its D9 promise.", 11, INK, 10);
      kpara("You are free to learn more about each of these planets and the karakas they carry from the many sources available — and to see for yourself how the themes connect with your own circumstances. Your lived experience is the real test of any reading.", 9.5, MUTE, 4);
    }

    // ── life theme ───────────────────────────────────────────────────────────
    const themePick = pickTheme(_m);
    if (themePick) {
      newPage(); heading("Your Life Theme");
      doc.setFontSize(15); doc.setTextColor(...INK);
      doc.text(themePick.a.pair + " — " + themePick.a.name, M, y); y += 26;
      doc.setFontSize(12);
      let tx = doc.splitTextToSize(themePick.a.theme, W-M*2); doc.text(tx, M, y); y += tx.length*16 + 12;
      doc.setFontSize(9); doc.setTextColor(...GOLD); doc.text("THE WORK OF THIS BIRTH", M, y); y += 14;
      doc.setFontSize(12); doc.setTextColor(...INK);
      tx = doc.splitTextToSize(themePick.a.work, W-M*2); doc.text(tx, M, y); y += tx.length*16 + 14;
      if (themePick.evidence) {
        doc.setFontSize(10.5); doc.setTextColor(...MUTE);
        tx = doc.splitTextToSize(themePick.evidence, W-M*2); doc.text(tx, M, y); y += tx.length*14 + 10;
      }
      doc.setFontSize(10.5); doc.setTextColor(...MUTE);
      tx = doc.splitTextToSize("Every domain that follows is a different window onto this same theme. Where a reading feels unexpectedly heavy or unexpectedly easy, it is usually because it sits on or away from this axis.", W-M*2);
      doc.text(tx, M, y);
    }

    // ── domains ──────────────────────────────────────────────────────────────
    newPage();
    let lastCat = "";
    const groups = [];
    for (const sec of sections) {
      const f = byId(facts, sec.module_id); if (!f) continue;
      const cat = CATEGORY_LABEL[f.category] || f.category;
      const g = groups.find(x => x.cat === cat) || (groups.push({cat, items:[]}), groups[groups.length-1]);
      g.items.push({ sec, f });
      const win = f.timing_windows[0];
      doc.setFontSize(12.5);                        // set BEFORE splitting so wrap width matches render
      const body = doc.splitTextToSize(sec.narrative, W - M*2 - 4);
      const need = 96 + body.length*18 + (win ? 34 : 0);
      if (y + need > H - M) newPage();
      if (cat !== lastCat) { lastCat = cat;
        if (y + need + 40 > H - M) newPage();
        doc.setFillColor(...NAVY); doc.rect(M, y, W-M*2, 30, "F");
        doc.setTextColor(...GOLD); doc.setFontSize(10); doc.text(cat.toUpperCase(), M+12, y+20); y += 46; }
      doc.setTextColor(...INK); doc.setFontSize(16); doc.text(sec.heading, M, y); y += 24;
      doc.setFont("helvetica","bold"); doc.setFontSize(10); doc.setTextColor(170,128,40);
      doc.text(f.band.replace(/_/g," ").toUpperCase() + "   ·   " + f.confidence + "% confidence", M, y);
      doc.setFont("helvetica","normal"); y += 19;
      doc.setFontSize(12.5); doc.setLineHeightFactor(1.5); doc.setTextColor(...INK); doc.text(body, M, y); doc.setLineHeightFactor(1.15); y += body.length*18 + 8;
      if (win) { doc.setDrawColor(...GOLD); doc.setLineWidth(1); doc.line(M, y, W-M, y); doc.setLineWidth(.8); y += 15;
        doc.setFont("helvetica","bold"); doc.setFontSize(10); doc.setTextColor(170,128,40);
        doc.text(win.label + ":  ", M, y); const _lw = doc.getTextWidth(win.label + ":  ");
        doc.setTextColor(...INK); doc.text(fmtWin(win), M + _lw, y); doc.setFont("helvetica","normal"); y += 22; }
      y += 14;
    }

    // ── what to actually do (concrete guidance) ──────────────────────────────
    newPage(); heading("What To Actually Do With This");
    doc.setFont("helvetica","bold"); doc.setFontSize(14); doc.setTextColor(176,130,38); doc.text("The few choices that change the most", M, y); doc.setFont("helvetica","normal"); y += 26;
    const guide = (window._extras && window._extras.guidance) || [];
    for (const l of guide) {
      const label = l.actor + " · " + l.house + (l.house===1?"st":l.house===2?"nd":l.house===3?"rd":"th") + " house";
      doc.setFontSize(12); const txt = doc.splitTextToSize(l.text, W - M*2 - 14);
      if (y + txt.length*16 + 30 > H - M) newPage();
      doc.setFontSize(9); doc.setTextColor(...GOLD); doc.text(label.toUpperCase(), M+12, y); y += 14;
      doc.setDrawColor(...GOLD); doc.setLineWidth(1.6);
      doc.line(M+2, y-17, M+2, y + txt.length*16 - 4); doc.setLineWidth(.8);
      doc.setFontSize(12); doc.setTextColor(...INK); doc.setLineHeightFactor(1.5); doc.text(txt, M+12, y); doc.setLineHeightFactor(1.15); y += txt.length*16 + 16;
    }

    // ── closing letter ───────────────────────────────────────────────────────
    newPage(); heading("A Closing Note");
    doc.setFont("helvetica","bold"); doc.setFontSize(14); doc.setTextColor(176,130,38); doc.text("Awareness is where it begins", M, y); doc.setFont("helvetica","normal"); y += 24;
    doc.setFontSize(10.5);
    para((rn ? "Dear " + rn + "," : "Dear reader,"));
    para("We hope these indications have given you a genuine sense of awareness, and some answers to the questions that may have been quietly weighing on you.");
    para("If a few don't seem to fit, hold them this way: each indication is a signboard on a road — it tells you, reliably, what lies ahead and how far. But this signboard carries a weather forecast too. The road is your chart; the weather is your timing. Many people share birth details close to yours and travel much the same road, but each sets out in a different season. The signboard reads the same for all; the weather each meets does not — which is why some indications land squarely and others feel a step away.");
    para("With that awareness, you can begin to sort what lies within your control from what lies beyond it. As the Serenity Prayer asks:");
    if (y + 80 > H - M) newPage();
    y += 6;
    doc.setFont("helvetica","bolditalic"); doc.setFontSize(12.5); doc.setTextColor(176,130,38);
    var _spr = doc.splitTextToSize("\u201Cgrant me the serenity to accept what I cannot change, the courage to change what I can, and the wisdom to know the difference.\u201D", W-M*2-36);
    doc.setLineHeightFactor(1.5); doc.text(_spr, M+18, y); doc.setLineHeightFactor(1.15); y += _spr.length*18 + 6;
    doc.setFont("helvetica","bold"); doc.setFontSize(10); doc.setTextColor(...MUTE);
    doc.text("\u2014 Reinhold Niebuhr", M+18, y); y += 18;
    doc.setFont("helvetica","normal"); doc.setTextColor(...INK);
    para("Because in the end — awareness and acceptance are where suffering ends.");
    { const _cc = clientCode();
      if (_cc) para("If this reading brought you clarity, pass it on. Share this with someone who may need it — and mention your Client ID, " + _cc + ", when they get their own report, so we can send you a small gift of thanks."); }

    // ── final page ─────────────────────────────────────────────────────────────
    doc.addPage();
    doc.setFillColor(...NAVY); doc.rect(0,0,W,H,"F");
    doc.setDrawColor(...GOLD); doc.rect(M/2,M/2,W-M,H-M);
    doc.setTextColor(...GOLD); doc.setFontSize(24);
    doc.text("Best wishes from", W/2, H/2-44, { align:"center" });
    doc.text("Team AstroIndicators", W/2, H/2-14, { align:"center" });
    doc.setFontSize(12.5); doc.setTextColor(225,225,230); doc.setLineHeightFactor(1.5);
    const close = doc.splitTextToSize("We hope you find this useful in getting an indication of how you are navigating and where you are heading" + (name ? ", " + name : "") + ". If you find it useful, please don't hesitate to share it with all those whom you care about. If our work was useful, we'd be grateful for a short review — the Leave a Review button is on the Birth Details page.", W-M*3);
    doc.text(close, W/2, H/2+30, { align:"center" }); doc.setLineHeightFactor(1.15);
    { const _cc = clientCode();
      if (_cc) {
        const _cy = H/2 + 30 + close.length*19 + 34;
        doc.setFontSize(15); doc.setTextColor(...GOLD);
        doc.text("Client ID  " + _cc, W/2, _cy, { align:"center" });
        doc.setFontSize(10.5); doc.setTextColor(200,200,205);
        doc.text("astroindicators.com", W/2, _cy + 20, { align:"center" });
      } }

    const total = doc.internal.getNumberOfPages();
    for (let i = 2; i < total; i++) { doc.setPage(i); doc.setFontSize(8); doc.setTextColor(150,150,150);
      doc.text(String(i-1), W/2, H-28, { align:"center" }); }
      doc.save("AstroIndicators_LifeIndicators_" + (name||"report").replace(/[^\w-]+/g,"_") + ".pdf");
    } catch (err) {
      console.error("PDF build error:", err);
      try { doc.save("AstroIndicators_LifeIndicators.pdf"); }
      catch (e2) { alert("Sorry — the PDF could not be generated. Please try again or use the on-screen book."); }
    }
  }

  function srv(payload) {
    return fetch("/api/report", { method:"POST", headers:{ "Content-Type":"application/json" },
      body: JSON.stringify(payload) }).then(r => r.ok ? r.json() : null).catch(() => null);
  }

  // ── payment wiring (mirrors uiv4 pattern: session unlock → server status → pay) ─
  // ── pre-checkout gate: mandatory email + no-refund confirm (mirrors ui-v4) ──
  // Email is MANDATORY for the invoice. Read from the birth form; if empty or
  // invalid, BLOCK payment, go to the Birth Data tab, cue the field, and explain.
  function requireEmail(resumeItem, resumeAmount, resumeLabel, resumeRun) {
    var email = "";
    try { email = (document.getElementById("inputEmail") || {}).value || ""; } catch (e) {}
    email = email.trim();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return email;
    // arrange a one-shot return to the paid tab + payment once a valid email is typed
    if (resumeItem) {
      var ef2 = document.getElementById("inputEmail");
      if (ef2) {
        var resume = function () {
          var v = (ef2.value || "").trim();
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return;
          ef2.removeEventListener("blur", resume); ef2.removeEventListener("change", resume);
          var backTab = (resumeItem && resumeItem.indexOf("domain_") === 0) ? "domainReportTab" : "lifeIndTab";
          document.querySelector('.nav-tab[data-tab="'+backTab+'"]')?.click();
          setTimeout(function(){ payThenRun(resumeItem, resumeAmount, resumeLabel, resumeRun); }, 200);
        };
        ef2.addEventListener("blur", resume);
        ef2.addEventListener("change", resume);
      }
    }
    var ef = document.getElementById("inputEmail");
    try {
      if (window.goToTab) window.goToTab("inputTab");
      else document.querySelector('.nav-tab[data-tab="inputTab"]')?.click();
    } catch (e) {}
    if (ef) {
      ef.style.border = "2px solid #c9a84c";
      ef.style.boxShadow = "0 0 0 2px rgba(201,168,76,0.25)";
      try { ef.focus(); ef.scrollIntoView({ behavior: "smooth", block: "center" }); } catch (e) {}
      var clearHi = function () {
        ef.style.border = ""; ef.style.boxShadow = "";
        ef.removeEventListener("input", clearHi);
      };
      ef.addEventListener("input", clearHi);
    }
    alert(window.t ? window.t("email_required")
      : "Please enter a valid email — your invoice will be sent there.");
    return null;
  }

  function unlockedHere(item) {
    return window.AI_unlocked && window.AI_unlocked[item] === (window.AI_chartId && window.AI_chartId());
  }
  async function payThenRun(item, amount, label, run, forcePay) {
    if (!window.currentData || !window.currentData.chart) {
      alert(T("al_gen_first","Generate your chart first (Birth Data tab).")); return;
    }
    const cid = window.AI_chartId();
    if (!cid) {
      alert(T("al_finalizing","Your chart is still finalizing (location not resolved yet). Please wait a moment and try again."));
      return;
    }
    if (!forcePay) {
      if (unlockedHere(item)) { run(); return; }
      const _pid = (window.AI_lastPayment && window.AI_lastPayment[item]) || null;
      const st = await srv({ action:"status", chartId: cid, item, paymentId: _pid });
      if (st && st.paid) { (window.AI_unlocked=window.AI_unlocked||{})[item]=cid; run(); return; }
    }
    let owner=false; try{ owner = !!(localStorage.getItem("ai_owner_key")||"").trim(); }catch(e){}
    if (owner) { (window.AI_unlocked=window.AI_unlocked||{})[item]=cid; run(); return; }

    const email = requireEmail(item, amount, label, run);
    if (!email) return;
    // No-refund confirmation removed here — it is covered by the onboarding
    // click-wrap terms the user must accept before using the app.

    window.startPayment({ item, amount, label: label + " — pay once & download", email, chartId: cid })
      .then(res => {
        if (!res || !res.paymentId) { alert(T("al_pay_incomplete","Payment not completed.")); return; }
        (window.AI_unlocked=window.AI_unlocked||{})[item]=cid;
        window.AI_lastPayment = window.AI_lastPayment || {};
        window.AI_lastPayment[item] = res.paymentId;
        run();
      })
      .catch(err => { if (err !== "dismissed") alert(T("al_pay_failed","Payment failed: ") + err); });
  }

  // Bundle checkout: buy a SET of domain reports in one payment (volume-tiered).
  // The price is recomputed server-side in order.js; this amount is display-only.
  async function payThenRunBundle(keys) {
    if (!window.currentData || !window.currentData.chart) { alert(T("al_gen_first","Generate your chart first (Birth Data tab).")); return; }
    const cid = window.AI_chartId();
    if (!cid) { alert(T("al_finalizing","Your chart is still finalizing (location not resolved yet). Please wait a moment and try again.")); return; }
    const items = keys.map(k => "domain_" + k);
    const n = items.length;
    const T = { 0: 0, 1: 1199, 2: 2398, 3: 2999, 4: 3699 };
    const amount = n <= 4 ? (T[n] || 0) : (Math.floor(n / 4) * 3699 + (T[n % 4] || 0));
    const label = n + " Domain Reports — bundle";
    const unlockAll = (pid) => {
      window.AI_unlocked = window.AI_unlocked || {};
      window.AI_lastPayment = window.AI_lastPayment || {};
      items.forEach(it => { window.AI_unlocked[it] = cid; if (pid) window.AI_lastPayment[it] = pid; });
    };
    let owner = false; try { owner = !!(localStorage.getItem("ai_owner_key") || "").trim(); } catch (e) {}
    if (owner) { unlockAll(null); renderDomainPicker(); alert("Owner: " + n + " reports unlocked."); return; }
    // resumeItem = null: requireEmail's one-shot resume is single-domain only, so
    // for a bundle we just prompt for the email and let the buyer re-click Buy.
    const email = requireEmail(null, amount, label, null);
    if (!email) return;
    window.startPayment({ items, amount, label, email, chartId: cid })
      .then(res => {
        if (!res || !res.paymentId) { alert(T("al_pay_incomplete","Payment not completed.")); return; }
        unlockAll(res.paymentId);
        renderDomainPicker();
        alert(Tr("al_unlocked_n","✓ {n} reports unlocked — open any of them below.",{n:n}));
      })
      .catch(err => { if (err !== "dismissed") alert(T("al_pay_failed","Payment failed: ") + err); });
  }

  // Transit bundle checkout: buy a SET of transit reports in one payment. Price is
  // recomputed server-side in order.js (all-3 = ₹999); this amount is display-only.
  async function payThenRunTransitBundle(items) {
    if (!window.currentData || !window.currentData.chart) { alert(T("al_gen_first","Generate your chart first (Birth Data tab).")); return; }
    const cid = window.AI_chartId();
    if (!cid) { alert(T("al_finalizing","Your chart is still finalizing (location not resolved yet). Please wait a moment and try again.")); return; }
    const n = items.length;
    // Transit tiers: 1 = ₹499, 2 = ₹699, 3 = ₹999 (server re-computes in order.js).
    const amount = n >= 3 ? price("transit_bundle", 999) : n === 2 ? 699 : n * price("transit_saturn", 499);
    const label = n + " Transit Reports — bundle";
    const unlockAll = (pid) => {
      window.AI_unlocked = window.AI_unlocked || {};
      window.AI_lastPayment = window.AI_lastPayment || {};
      items.forEach(it => { window.AI_unlocked[it] = cid; if (pid) window.AI_lastPayment[it] = pid; });
    };
    let owner = false; try { owner = !!(localStorage.getItem("ai_owner_key") || "").trim(); } catch (e) {}
    if (owner) { unlockAll(null); renderDomainPicker(); alert("Owner: " + n + " transit reports unlocked."); return; }
    const email = requireEmail(null, amount, label, null);
    if (!email) return;
    window.startPayment({ items, amount, label, email, chartId: cid })
      .then(res => {
        if (!res || !res.paymentId) { alert(T("al_pay_incomplete","Payment not completed.")); return; }
        unlockAll(res.paymentId);
        renderDomainPicker();
        alert(Tr("al_tr_unlocked_n","✓ {n} transit reports unlocked — open any of them below.",{n:n}));
      })
      .catch(err => { if (err !== "dismissed") alert(T("al_pay_failed","Payment failed: ") + err); });
  }

  document.addEventListener("DOMContentLoaded", function () {
    // owner mode: reveal the internal tabs (Dasa/Domains/Summary) hidden from customers
    try { if (!!(localStorage.getItem("ai_owner_key")||"").trim())
      document.body.classList.add("ai-owner"); } catch (e) {}
    const liBtn = $("liPayBtn");
    if (liBtn) { liBtn.textContent = `Unlock the full report — ₹${price("lifeIndicators",999)}`;
      liBtn.onclick = () => payThenRun("lifeIndicators", price("lifeIndicators",999),
        "Life Indicators Report", buildLifeIndicators); }
    // Domain Reports — build the 7-karaka picker + wire each to pay→openDomainReport
    renderDomainPicker();
    // Expose so a language switch can re-render the picker in the new language.
    try { window.AI_renderDomainPicker = renderDomainPicker; } catch (e) {}
    // teasers render when the tabs are first opened
    document.querySelectorAll('.nav-tab[data-tab="lifeIndTab"], .nav-tab[data-tab="domainReportTab"]')
      .forEach(b => b.addEventListener("click", function () {
        resetLifeIndicatorsIfChartChanged();
        renderTeasers();
        if (b.dataset.tab === "domainReportTab") { renderDomainPicker(); }
      }));
  });
})();
