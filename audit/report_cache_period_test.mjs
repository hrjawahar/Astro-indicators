// Tests that report.js `fetch` returns the stored entitlement `period` (so the
// client can detect a cache written for a past Mahadasha), and degrades safely
// when the period column has not been migrated yet.
import { onRequestPost } from "../functions/api/report.js";

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log("  ✗ " + m); } };

function ctx(body, { row = null, hasPeriodColumn = true } = {}) {
  const DB = {
    prepare(sql) {
      return {
        bind() { return this; },
        async first() {
          if (/SELECT .* period FROM paid_reports/.test(sql)) {
            if (!hasPeriodColumn) throw new Error("D1_ERROR: no such column: period");
            return row ? { doc: row.doc, period: row.period ?? null } : null;
          }
          // fallback select without period
          return row ? { doc: row.doc } : null;
        },
        async run() { return { success: true }; },
      };
    },
  };
  return { request: { json: async () => body }, env: { DB } };
}
const CUR = "md:Venus:2021–2041";

const r1 = await onRequestPost(ctx({ action: "fetch", chartId: "c1", item: "domain_self", lang: "en" },
  { row: { doc: JSON.stringify([{ heading: "H", body: "B" }]), period: CUR } }));
const b1 = await r1.json();
ok(b1.paid === true && Array.isArray(b1.sections) && b1.period === CUR, "fetch returns sections + stored period");

const r2 = await onRequestPost(ctx({ action: "fetch", chartId: "c2", item: "domain_self", lang: "en" },
  { row: { doc: JSON.stringify([{ heading: "H", body: "B" }]), period: CUR }, hasPeriodColumn: false }));
const b2 = await r2.json();
ok(b2.paid === true && Array.isArray(b2.sections) && b2.period === null, "pre-migration: falls back, period null, still serves");

const r3 = await onRequestPost(ctx({ action: "fetch", chartId: "c3", item: "domain_self", lang: "en" }, { row: null }));
const b3 = await r3.json();
ok(b3.paid === false, "no row → not paid");

// Client-side key parity: the client's currentMdKey formula must match the server's
// mdPeriodKey ("md:<lord>:<years-no-spaces>"). Mirror it here and compare.
const clientKey = (lord, years) => "md:" + lord + ":" + String(years == null ? "" : years).replace(/\s+/g, "");
ok(clientKey("Venus", "2021–2041") === CUR, "client MD-key formula matches server key");
ok(clientKey("Venus", "2021–2041") !== clientKey("Sun", "2041–2047"), "client key differs across MDs (stale cache detected)");

console.log("\n" + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
