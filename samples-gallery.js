// ─────────────────────────────────────────────────────────────────────────────
//  FILE: samples-gallery.js
//  AstroIndicators — image-based "See a sample report" gallery.
//  Shows REAL reports for one example chart (details anonymised: natal name →
//  "Anonymous", birthplace → "Madurai"; date/time kept). The opening page is
//  shown clean as the hook; the deeper pages are blurred behind a paywall lock.
//  English only. Add a domain by dropping {key}_hook.jpg + {key}_depth.jpg in
//  /samples/ and adding a row below.
// ─────────────────────────────────────────────────────────────────────────────
(function () {
  "use strict";

  // Domains with a real sample built. `pages` = full report length (for the lock copy).
  var SAMPLE_DOMAINS = [
    { key: "self",     label: "Self & Character", pages: 18 },
    { key: "career",   label: "Career",           pages: 12 },
    { key: "siblings", label: "Siblings & Courage", pages: 16 },
    { key: "wealth",   label: "Wealth",           pages: 17 },
    { key: "marriage", label: "Marriage",         pages: 14 },
    { key: "children", label: "Children",         pages: 16 },
    { key: "health",   label: "Health",           pages: 16 },
    { key: "fortune",  label: "Father & Fortune", pages: 17 },
    { key: "foreign",  label: "Foreign",          pages: 15 },
    { key: "mother",   label: "Mother & Home",    pages: 5  }
  ];

  function injectCSS() {
    if (document.getElementById("smpg-css")) return;
    var css = ""
      + "#smpgOverlay{position:fixed;inset:0;z-index:10050;background:rgba(10,8,24,.72);display:flex;align-items:center;justify-content:center;padding:16px}"
      + "#smpgBox{background:#201c42;border:1px solid #f0c43a;border-radius:16px;max-width:860px;width:100%;max-height:92vh;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 30px 80px -20px rgba(0,0,0,.7)}"
      + "#smpgHead{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 18px;border-bottom:1px solid rgba(240,196,58,.28);flex-wrap:wrap}"
      + "#smpgTabs{display:flex;gap:8px;flex-wrap:wrap}"
      + ".smpg-tab{border:1px solid rgba(240,196,58,.5);background:transparent;color:#f0c43a;border-radius:8px;padding:7px 15px;font-weight:600;font-size:.9rem;cursor:pointer;transition:all .16s ease}"
      + ".smpg-tab:hover{border-color:#f0c43a}"
      + ".smpg-tab.active{background:#f0c43a;color:#201c42}"
      + "#smpgClose{background:transparent;color:#f0c43a;border:none;font-size:26px;line-height:1;cursor:pointer}"
      + "#smpgBody{overflow-y:auto;padding:0}"
      + ".smpg-note{padding:13px 20px;color:#c9c2e0;font-size:.82rem;line-height:1.5;border-bottom:1px solid rgba(255,255,255,.06);background:rgba(0,0,0,.14)}"
      + ".smpg-note b{color:#f6efdc}"
      + ".smpg-hook{display:block;width:100%;border-bottom:1px solid rgba(255,255,255,.06)}"
      + ".smpg-depthwrap{position:relative}"
      + ".smpg-depth{display:block;width:100%;filter:saturate(.9)}"
      + ".smpg-fade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(32,28,66,0) 0%,rgba(32,28,66,.1) 30%,rgba(32,28,66,.86) 78%,rgba(32,28,66,.97) 100%)}"
      + ".smpg-lock{position:absolute;left:50%;top:46%;transform:translate(-50%,-50%);width:88%;max-width:460px;text-align:center;background:rgba(32,28,66,.92);border:1px solid #f0c43a;border-radius:14px;padding:22px 20px;box-shadow:0 20px 50px -14px rgba(0,0,0,.6)}"
      + ".smpg-lock h4{margin:0 0 6px;color:#f6efdc;font-size:1.05rem}"
      + ".smpg-lock p{margin:0 0 14px;color:#c9c2e0;font-size:.86rem;line-height:1.5}"
      + ".smpg-lock .smpg-price{color:#f0c43a;font-weight:700}"
      + ".smpg-cta{background:#f0c43a;color:#201c42;border:none;border-radius:10px;padding:11px 20px;font-weight:700;font-size:.92rem;cursor:pointer;transition:transform .15s ease}"
      + ".smpg-cta:hover{transform:translateY(-1px)}";
    var s = document.createElement("style");
    s.id = "smpg-css"; s.textContent = css;
    document.head.appendChild(s);
  }

  function domainByKey(k) {
    for (var i = 0; i < SAMPLE_DOMAINS.length; i++) if (SAMPLE_DOMAINS[i].key === k) return SAMPLE_DOMAINS[i];
    return SAMPLE_DOMAINS[0];
  }

  function render(ov, key) {
    var d = domainByKey(key);
    var body = ov.querySelector("#smpgBody");
    body.innerHTML =
      '<div class="smpg-note">A <b>real report for an example chart</b> — personal details anonymised (shown as Madurai). '
        + 'The opening is shown in full; the deeper analysis is blurred. Your own report is built from <b>your</b> chart.</div>'
      + '<img class="smpg-hook" src="/samples/' + d.key + '_hook.jpg" alt="' + d.label + ' sample — opening">'
      + '<div class="smpg-depthwrap">'
        + '<img class="smpg-depth" src="/samples/' + d.key + '_depth.jpg" alt="further pages (blurred)">'
        + '<div class="smpg-fade"></div>'
        + '<div class="smpg-lock">'
          + '<h4>🔒 The full ' + d.label + ' report runs ' + d.pages + ' pages</h4>'
          + '<p>Timing windows, chart-by-chart evidence and what to do next — read for <b>your own</b> chart, in plain English. <span class="smpg-price">₹1,199</span></p>'
          + '<button class="smpg-cta" id="smpgCta">Generate my free chart →</button>'
        + '</div>'
      + '</div>';
    body.scrollTop = 0;
    // tabs active state
    ov.querySelectorAll(".smpg-tab").forEach(function (t) {
      t.classList.toggle("active", t.getAttribute("data-k") === key);
    });
    var cta = body.querySelector("#smpgCta");
    if (cta) cta.addEventListener("click", function () {
      ov.remove();
      var tab = document.querySelector('.nav-tab[data-tab="inputTab"]');
      if (tab) tab.click();
      var form = document.getElementById("inputName") || document.getElementById("inputTab");
      if (form) form.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  function openSampleGallery(initialKey) {
    if (document.getElementById("smpgOverlay")) return;
    injectCSS();
    var ov = document.createElement("div");
    ov.id = "smpgOverlay";
    var tabs = SAMPLE_DOMAINS.map(function (d) {
      return '<button class="smpg-tab" data-k="' + d.key + '">' + d.label + '</button>';
    }).join("");
    ov.innerHTML =
      '<div id="smpgBox">'
      + '<div id="smpgHead">'
        + '<div id="smpgTabs">' + tabs + '</div>'
        + '<button id="smpgClose" aria-label="Close">&times;</button>'
      + '</div>'
      + '<div id="smpgBody"></div>'
      + '</div>';
    document.body.appendChild(ov);
    ov.querySelector("#smpgClose").addEventListener("click", function () { ov.remove(); });
    ov.addEventListener("click", function (e) { if (e.target === ov) ov.remove(); });
    ov.querySelectorAll(".smpg-tab").forEach(function (t) {
      t.addEventListener("click", function () { render(ov, t.getAttribute("data-k")); });
    });
    render(ov, domainByKey(initialKey).key);
  }

  window.AI_openSampleGallery = openSampleGallery;

  // Bind any [data-sample-gallery] buttons (avoids inline onclick handlers).
  function bindButtons() {
    document.querySelectorAll("[data-sample-gallery]").forEach(function (btn) {
      if (btn._smpgBound) return;
      btn._smpgBound = true;
      btn.addEventListener("click", function () {
        openSampleGallery(btn.getAttribute("data-sample-gallery") || "career");
      });
    });
  }
  if (document.readyState !== "loading") bindButtons();
  else document.addEventListener("DOMContentLoaded", bindButtons);
})();

