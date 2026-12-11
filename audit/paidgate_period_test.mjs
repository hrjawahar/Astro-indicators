// Unit test for the period-scoped payment gate (functions/api/_paidgate.js).
// No network, no real D1 — an in-memory mock that mimics the SQL the gate runs.
import {
  mdPeriodKey, transitPeriodKey, transitKeyForItem, periodKeyFor, mayGenerate,
} from "../functions/api/_paidgate.js";

let pass = 0, fail = 0;
const ok  = (c, m) => { if (c) { pass++; } else { fail++; console.log("  ✗ " + m); } };

// ── Mock D1: one table keyed by chart_id|item → { period, payment_id } ──────────
function makeDB({ hasPeriodColumn = true } = {}) {
  const rows = new Map();
  const key = (c, i) => c + "|" + i;
  return {
    _rows: rows,
    prepare(sql) {
      return {
        _a: [],
        bind(...a) { this._a = a; return this; },
        async first() {
          if (/SELECT period, payment_id/.test(sql)) {
            if (!hasPeriodColumn) throw new Error("D1_ERROR: no such column: period");
            const r = rows.get(key(this._a[0], this._a[1]));
            return r ? { period: r.period, payment_id: r.payment_id } : null;
          }
          if (/SELECT 1 AS ok/.test(sql)) {
            const r = rows.get(key(this._a[0], this._a[1]));
            return r ? { ok: 1 } : null;
          }
          return null;
        },
        async run() {
          if (/^INSERT INTO paid_reports/.test(sql)) {
            // bind order: chart_id, item, payment_id, period, created_at, updated_at
            const [c, i, pay, per] = this._a;
            rows.set(key(c, i), { period: per === undefined ? null : per, payment_id: pay });
          } else if (/UPDATE paid_reports SET period = \?, payment_id = \?/.test(sql)) {
            const [per, pay, , c, i] = this._a;
            const r = rows.get(key(c, i)) || {}; r.period = per; r.payment_id = pay; rows.set(key(c, i), r);
          } else if (/UPDATE paid_reports SET period = \?, updated_at/.test(sql)) {
            const [per, , c, i] = this._a;
            const r = rows.get(key(c, i)) || {}; r.period = per; rows.set(key(c, i), r);
          }
          return { success: true };
        },
      };
    },
  };
}
const envNoRzp = (db) => ({ DB: db });   // no Razorpay keys → paymentCoversItem()=false

// ── 1. mdPeriodKey ────────────────────────────────────────────────────────────
const fA = { dashaTiming: { current: { lord: "Venus", years: "2021–2041" } } };
const fB = { dashaTiming: { current: { lord: "Sun",   years: "2041–2047" } } };
ok(mdPeriodKey(fA) === "md:Venus:2021–2041", "mdPeriodKey builds a stable key");
ok(mdPeriodKey(fA) !== mdPeriodKey(fB), "mdPeriodKey differs across Mahadashas");
ok(mdPeriodKey({}) === null, "mdPeriodKey null when dasha absent");

// ── 2. transitPeriodKey: current vs 60-day flip, and preview==live invariant ────
const DAY = 86400000;
const now = Date.parse("2025-01-01");
// Passage ending far out (>60d) → keyed to its START (since).
const farPass  = { sign: "Gemini", since: "Apr 2024", until: "Apr 2025" };
ok(transitPeriodKey(farPass, "jupiter", Parse("2024-10-01")) === "tr:jupiter:Apr2024",
   "transit key uses current start when >60d from boundary");
// Within 60 days of 'until' → flips to the INCOMING passage, keyed to the boundary.
const preview  = transitPeriodKey(farPass, "jupiter", Parse("2025-03-15")); // ~17d before Apr 2025
ok(preview === "tr:jupiter:Apr2025", "transit key flips to incoming passage within 60d (preview)");
// After the boundary, the now-live passage's since == old until → SAME key.
const livePass = { sign: "Cancer", since: "Apr 2025", until: "Apr 2026" };
const live     = transitPeriodKey(livePass, "jupiter", Parse("2025-05-01"));
ok(live === preview, "preview key == live key for the same passage (one payment covers both)");
function Parse(s){ return Date.parse(s); }

// ── 3. periodKeyFor routing + transitKeyForItem ─────────────────────────────────
ok(periodKeyFor(fA, "domain_career") === "md:Venus:2021–2041", "periodKeyFor routes domain→MD");
const tf = { current: { sign: "Pisces", since: "Mar 2023", until: "Mar 2025" },
             transits: { jupiter: { sign: "Gemini", since: "Apr 2024", until: "Apr 2025" },
                         rahu:    { sign: "Pisces", since: "Oct 2023", until: "Apr 2025" } } };
ok(transitKeyForItem(tf, "transit_saturn", Parse("2024-01-01")) === "tr:saturn:Mar2023", "saturn item key");
ok(transitKeyForItem(tf, "transit_jupiter", Parse("2024-01-01")) === "tr:jupiter:Apr2024", "jupiter item key");
ok(transitKeyForItem(tf, "transit_rahuketu", Parse("2024-01-01")) === "tr:rahuketu:Oct2023", "rahu/ketu item key");

// ── 4. mayGenerate branches ─────────────────────────────────────────────────────
const CUR = "md:Venus:2021–2041", OLD = "md:Saturn:2002–2021";
async function run() {
  // (a) unclaimed credit (period NULL) → claimed to current, allowed
  let db = makeDB(); db._rows.set("c1|domain_self", { period: null, payment_id: "pay_1" });
  let r = await mayGenerate(envNoRzp(db), { chartId: "c1", item: "domain_self", periodKey: CUR });
  ok(r === true, "unclaimed credit is allowed");
  ok(db._rows.get("c1|domain_self").period === CUR, "unclaimed credit gets bound to the current period");

  // (b) row already bound to the current period → allowed
  db = makeDB(); db._rows.set("c2|domain_self", { period: CUR, payment_id: "pay_1" });
  r = await mayGenerate(envNoRzp(db), { chartId: "c2", item: "domain_self", periodKey: CUR });
  ok(r === true, "row matching current period is allowed");

  // (c) row bound to an OLD period, no payment → DENIED (the 'pay again' case)
  db = makeDB(); db._rows.set("c3|domain_self", { period: OLD, payment_id: "pay_old" });
  r = await mayGenerate(envNoRzp(db), { chartId: "c3", item: "domain_self", periodKey: CUR });
  ok(r === false, "old period with no new payment is denied");
  ok(db._rows.get("c3|domain_self").period === OLD, "denied case leaves the old period untouched");

  // (d) old period + replay of the SAME payment id → DENIED (no replay)
  const envRzpYes = { DB: makeDB().__proto__ ? null : null }; // placeholder, replaced below
  db = makeDB(); db._rows.set("c4|domain_self", { period: OLD, payment_id: "pay_old" });
  // Stub fetch so paymentCoversItem() would succeed IF it were a new id.
  global.fetch = async (url) => ({
    ok: true,
    json: async () => url.includes("/orders/")
      ? { notes: { item: "domain_self" } }
      : { status: "captured", order_id: "order_x" },
  });
  const envRzp = { DB: db._rowsEnv || db, RAZORPAY_KEY_ID: "k", RAZORPAY_KEY_SECRET: "s" };
  r = await mayGenerate(envRzp, { chartId: "c4", item: "domain_self", periodKey: CUR, paymentId: "pay_old" });
  ok(r === false, "replay of the same (already-recorded) payment id cannot unlock a new period");

  // (e) old period + a genuinely NEW verified payment → re-armed & allowed
  db = makeDB(); db._rows.set("c5|domain_self", { period: OLD, payment_id: "pay_old" });
  const envRzp5 = { DB: db, RAZORPAY_KEY_ID: "k", RAZORPAY_KEY_SECRET: "s" };
  r = await mayGenerate(envRzp5, { chartId: "c5", item: "domain_self", periodKey: CUR, paymentId: "pay_new" });
  ok(r === true, "a new verified payment re-arms an old row for the current period");
  ok(db._rows.get("c5|domain_self").period === CUR, "re-armed row is now bound to the current period");

  // (f) migration not run (no period column) → legacy one-time fallback (row present → allow)
  db = makeDB({ hasPeriodColumn: false }); db._rows.set("c6|domain_self", { period: null, payment_id: "p" });
  r = await mayGenerate(envNoRzp(db), { chartId: "c6", item: "domain_self", periodKey: CUR });
  ok(r === true, "no period column → legacy fallback allows a pre-existing paid row");

  // (g) no row, no payment → denied
  db = makeDB();
  r = await mayGenerate(envNoRzp(db), { chartId: "c7", item: "domain_self", periodKey: CUR });
  ok(r === false, "no row and no payment is denied");

  // (h) legacy path (no periodKey) still works for one-time items (e.g. transit_report)
  db = makeDB(); db._rows.set("c8|transit_report", { period: null, payment_id: "p" });
  r = await mayGenerate(envNoRzp(db), { chartId: "c8", item: "transit_report" });
  ok(r === true, "legacy no-periodKey path unlocks on any paid row");

  console.log("\n" + pass + " passed, " + fail + " failed");
  if (fail) process.exit(1);
}
run();
