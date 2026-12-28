// @ts-nocheck: written as plain JavaScript before the test suite existed (moved 2026-12-23)
// The laundry demo's two months of test data: every number has to agree with the others.
import { step } from "@/tests/helpers/story";
import "@/tests/helpers/signed-in";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
const dir = process.env.DATA_DIR;
const NOW = "2026-12-20T06:30:00Z",
  now = new Date(NOW);
const im = (p) => import("@/" + p);
const D = await im("lib/data/demo.ts"),
  H = await im("lib/data/demo-history.ts"),
  sl = await im("lib/data/sales.ts"),
  pk = await im("lib/data/parked.ts"),
  cu = await im("lib/data/customers.ts"),
  iv = await im("lib/data/inventory.ts"),
  I = await im("lib/inventory.ts"),
  tc = await im("lib/data/timeclock.ts"),
  T = await im("lib/timeclock.ts"),
  dr = await im("lib/data/cash-drawer.ts"),
  rq = await im("lib/data/requests.ts"),
  pf = await im("lib/data/payroll-file.ts"),
  pr = await im("lib/data/payroll.ts"),
  pl = await im("lib/data/pl.ts"),
  st = await im("lib/data/staff.ts"),
  dt = await im("lib/date.ts"),
  cart = await im("lib/cart.ts"),
  L = await im("lib/transactions.ts");
const read = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));

delete process.env.DEMO_MODE;
await step("off the demo: seed, reset and test data all refuse, nothing is written", async () => {
  assert.equal((await D.seedDemoIfEmpty(now)).ok, false);
  assert.equal((await D.resetDemo("laundry", "testData", now)).ok, false);
  await assert.rejects(H.seedDemoHistory(now), /not the demo/);
  assert.deepEqual(fs.existsSync(dir) ? fs.readdirSync(dir) : [], []);
});
process.env.DEMO_MODE = "1";
process.env.DEMO_PIN = "4321";
const t0 = Date.now();
const r = await D.seedDemoIfEmpty(now);
const took = Date.now() - t0;
console.log(r.ok ? r.message : r.error, `(${took} ms)`);
if (!r.ok) process.exit(1);
const today = dt.getShopToday(now),
  day = (iso) => dt.getShopToday(new Date(iso));
const sales = await sl.readSales(),
  parked = await pk.readParked(),
  shifts = await tc.readShifts(),
  inv = await iv.readInventory(),
  cust = await cu.readCustomers(),
  reqs = await rq.readRequests();
const from = day(sales[0].createdAt);
await step("nothing is dated after now, in any file", () => {
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".json"))) {
    const bad = [...JSON.stringify(read(f)).matchAll(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z/g)]
      .map((m) => m[0])
      .filter((x) => x > now.toISOString());
    assert.deepEqual(bad.slice(0, 3), [], f);
  }
});
await step("receipts 1, 2, 3… in time order; totals, payment and change add up", () => {
  sales.forEach((s, i) => {
    assert.equal(s.receiptNo, i + 1);
    assert.ok(!i || s.createdAt >= sales[i - 1].createdAt);
    assert.equal(cart.roundMoney(s.lines.reduce((n, l) => n + l.total, 0)), s.subtotal);
    assert.equal(cart.roundMoney(s.subtotal - s.discount), s.total);
    assert.ok(s.total > 0);
    assert.equal(cart.roundMoney(cart.salePayments(s).reduce((n, p) => n + p.amount, 0)), s.total);
    assert.ok(s.change >= 0);
  });
});
await step("every day but today, both branches, every way to pay, discounts, splits, walk-ins", () => {
  for (let d = from; d < today; d = dt.addDays(d, 1))
    for (const b of [1, 2])
      assert.ok(
        sales.some((s) => s.branchId === b && day(s.createdAt) === d),
        `${d} ${b}`,
      );
  const m = {};
  for (const s of sales) m[s.method] = (m[s.method] ?? 0) + 1;
  for (const k of ["Cash", "GCash", "Maya", "Card", "Split"]) assert.ok(m[k] > 5, k);
  assert.ok(sales.some((s) => s.discount > 0));
  assert.ok(sales.some((s) => s.walkIn));
  return JSON.stringify(m);
});
await step("every sale: a saved customer or walk-in with a phone, who existed by then", () => {
  for (const s of sales) {
    if (s.customer) {
      const c = cust.find((x) => x.id === s.customer.id);
      assert.ok(c && c.createdAt <= s.createdAt && s.customer.phone);
    } else assert.ok(s.walkIn && s.walkInContact.phone);
  }
});
await step("phones are all 0900 000 / 0900 111 and unique", () => {
  assert.ok(cust.every((c) => /^0900 000 0\d{3}$/.test(c.phone)));
  assert.equal(new Set(cust.map((c) => c.phone)).size, 32);
  assert.ok(sales.every((s) => !s.walkInContact || /^0900 111 0\d{3}$/.test(s.walkInContact.phone)));
});
await step("cashiers were clocked in at that branch", () => {
  const live = T.liveShifts(shifts);
  const bad = sales.filter(
    (s) =>
      !live.some(
        (x) =>
          x.staff.id === s.cashier.id &&
          x.branchId === s.branchId &&
          x.clockIn <= s.createdAt &&
          (!x.clockOut || x.clockOut >= s.createdAt),
      ),
  );
  assert.deepEqual(
    bad.map((s) => s.receiptNo),
    [],
  );
});
await step("parked: claim numbers per branch; paid ones match their sale; open, paid and cancelled", () => {
  for (const b of [1, 2]) {
    const mine = parked.filter((o) => o.branchId === b);
    mine.forEach((o, i) => assert.equal(o.claimNo, i + 1));
    assert.ok(mine.filter((o) => o.status === "open").length >= 5);
  }
  for (const o of parked.filter((o) => o.status === "paid")) {
    const s = sales[o.paid.receiptNo - 1];
    assert.equal(s.parked.claimNo, o.claimNo);
    assert.equal(s.branchId, o.branchId);
    assert.equal(s.total, o.total);
    assert.ok(o.parkedAt < s.createdAt);
  }
  for (const s of sales.filter((s) => s.parked))
    assert.equal(
      parked.find((o) => o.branchId === s.branchId && o.claimNo === s.parked.claimNo).paid.receiptNo,
      s.receiptNo,
    );
  const n = {};
  for (const o of parked) n[o.status] = (n[o.status] ?? 0) + 1;
  assert.ok(n.cancelled >= 1);
  return JSON.stringify(n);
});
await step("stock never goes below 0 at any moment; three products end low", () => {
  for (const b of [1, 2])
    for (const p of inv.products) {
      let n = 0;
      for (const c of inv.changes.filter((c) => c.branchId === b && c.productId === p.id)) {
        n += c.change;
        assert.ok(n >= 0, `${p.name}@${b} ${c.at} ${n}`);
      }
    }
  assert.ok(inv.changes.every((c, i) => !i || c.at >= inv.changes[i - 1].at));
  const low = I.stockRows(inv, [1, 2])
    .filter((r) => r.low)
    .map((r) => `${r.product.name}@${r.branchId}:${r.stock}`);
  assert.equal(low.length, 3, low.join());
  return low.join(" ");
});
await step("stock took exactly what the sales sold; refunds went back", () => {
  const back = I.returnedReceipts(inv.changes);
  for (const s of sales) {
    const uses = I.usesForLines(s.lines, inv.links);
    const took = inv.changes.filter((c) => c.kind === "sale" && c.receiptNo === s.receiptNo);
    assert.equal(took.length, uses.length);
    if (uses.length) assert.equal(back.has(s.receiptNo), Boolean(s.refund), `receipt ${s.receiptNo}`);
  }
});
await step("refunds: 7 refunded, one with refund, revert, refund; approved after the sale", () => {
  const ref = sales.filter((s) => s.refund);
  assert.equal(ref.length, 7);
  assert.ok(ref.every((s) => s.refund.at > s.createdAt && s.refund.approvedBy));
  assert.deepEqual(
    sales.map((s) => L.refundHistory(s).map((x) => x.kind)).filter((h) => h.length === 3),
    [["refunded", "reverted", "refunded"]],
  );
});
await step("the drawer never goes below ₱0 on any evening; deposits happen", async () => {
  let min = 1e9,
    max = 0;
  for (let d = from; d <= today; d = dt.addDays(d, 1))
    for (const b of [1, 2]) {
      const c = (await dr.getDrawerView(d, d, b)).summary.cashInDrawer;
      min = Math.min(min, c);
      max = Math.max(max, c);
    }
  assert.ok(min >= 0, `min ${min}`);
  assert.ok(max < 25000, `max ${max}`);
  const e = (await dr.getDrawerView(from, today, "all")).entries;
  assert.ok(e.some((x) => x.deleted) && e.some((x) => x.edits.length) && e.some((x) => x.kind === "cashAdded"));
  return `${min} to ${max}`;
});
await step("requests: 4 pending, 4 completed (1 reverted), 2 declined; pending ones can still be done", () => {
  const n = (s) => reqs.filter((r) => r.status === s);
  assert.deepEqual(
    [n("waiting").length, n("done").length, n("declined").length, reqs.filter((r) => r.reverted).length],
    [4, 4, 2, 1],
  );
  for (const r of n("waiting")) {
    const x = r.target;
    if (x.kind === "refund") {
      const s = sales[x.receiptNo - 1];
      assert.ok(!s.refund && s.createdAt < r.at);
    }
    if (x.kind === "cancelParked") {
      const o = parked.find((o) => o.branchId === r.branchId && o.claimNo === x.claimNo);
      assert.ok(o.status === "open" && o.parkedAt < r.at);
    }
  }
});
await step("the bell: Alex sees 4 pending, Dina sees her answers", async () => {
  const who = async (n) => (await st.listActiveStaff()).find((s) => s.name.startsWith(n));
  const a = await rq.bellListFor(await who("Alex"), now);
  assert.equal(a.waitingCount, 4);
  const d = await rq.bellListFor(await who("Dina"), now);
  assert.ok(d.answered.length >= 3);
});
await step("payroll: all but the last finished cut-off are closed; that one only needs one day marked", async () => {
  const f = await pf.readPayroll();
  assert.ok(f.closures.length >= 2);
  assert.ok(f.closures.every((c) => c.people.every((p) => p.summary.notMarked === 0)));
  const last = f.closures.at(-1);
  const C = await im("lib/cutoff-settings.ts");
  const open = C.cutoffFor(dt.addDays(last.to, 1), C.DEFAULT_RULES);
  assert.ok(open.to < today);
  const v = await pr.loadCutoff(open, now);
  assert.deepEqual(
    v.people.filter((p) => p.summary.notMarked).map((p) => `${p.name} ${p.summary.notMarked}`),
    ["Eli Attendant 1"],
  );
  const eli = v.people.find((p) => p.name.startsWith("Eli"));
  const d = eli.days.find((d) => d.attendance === "not_marked");
  const by = { id: "x", name: "T" };
  const no = await pr.closeCutoff(open.from, by, now);
  assert.match(no.error, /Not marked/);
  const ot = f.closures.flatMap((c) => c.people.flatMap((p) => p.days)).filter((d) => d.approvedOt > 0).length;
  const late = f.closures.flatMap((c) => c.people.flatMap((p) => p.days)).filter((d) => d.late > 0).length;
  assert.ok(ot > 0 && late > 0);
  return `${f.closures.length} closed, OT days ${ot}, late days ${late}, open since ${open.from} (${d.date})`;
});
await step("time records: one fixed, one added, one removed; nobody overlaps", () => {
  assert.equal(shifts.filter((s) => s.edits.length).length, 1);
  assert.equal(shifts.filter((s) => s.added).length, 1);
  assert.equal(shifts.filter((s) => s.removed).length, 1);
  const live = T.liveShifts(shifts);
  for (const a of live) for (const b of live) if (a !== b && a.staff.id === b.staff.id) assert.ok(!T.overlaps(a, b));
});
await step("Dashboard and Profit & Loss have numbers, and agree", async () => {
  const p = await pl.getProfitAndLoss(dt.addDays(today, -30), today, "all");
  const net = cart.roundMoney(
    sales.filter((s) => !s.refund && day(s.createdAt) >= dt.addDays(today, -30)).reduce((n, s) => n + s.total, 0),
  );
  assert.equal(p.netSales, net);
  assert.ok(p.costOfGoods > 0);
  return `30 days: net sales ${p.netSales}, net profit ${p.netProfit}`;
});
await step("customers: 32, 3 archived with no recent orders, totals from before", () => {
  assert.equal(cust.length, 32);
  const a = cust.filter((c) => c.archived);
  assert.equal(a.length, 3);
  assert.ok(cust.filter((c) => c.prior).length >= 8);
  for (const c of a) assert.ok(!sales.some((s) => s.customer?.id === c.id && s.createdAt > c.archived.at));
});
await step("starting again: already set up = nothing changes; Reset gives exactly the same shop", async () => {
  const before = JSON.stringify(read("sales.json").map((s) => [s.receiptNo, s.createdAt, s.total]));
  assert.match((await D.seedDemoIfEmpty(now)).message, /already/);
  await sl.refundSale(1, { at: now.toISOString(), reason: "mess" }).catch(() => {});
  fs.writeFileSync(path.join(dir, "sessions.json"), "[]");
  const again = await D.resetDemo("laundry", "testData", now);
  assert.ok(again.ok, again.error);
  assert.equal(JSON.stringify(read("sales.json").map((s) => [s.receiptNo, s.createdAt, s.total])), before);
  assert.ok(!fs.existsSync(path.join(dir, "sessions.json")));
});
await step("Reset → Empty: only staff, branches, items, products; then back to Test data", async () => {
  const r = await D.resetDemo("laundry", "empty", now);
  assert.ok(r.ok, r.error);
  assert.match(r.message, /no test data/);
  for (const [n, l] of [
    ["sales", await sl.readSales()],
    ["parked", await pk.readParked()],
    ["customers", await cu.readCustomers()],
    ["shifts", await tc.readShifts()],
    ["requests", await rq.readRequests()],
  ])
    assert.equal(l.length, 0, n);
  assert.equal((await st.listActiveStaff()).length, 5);
  const i = await iv.readInventory();
  assert.equal(i.products.length, 5);
  assert.ok(i.changes.length > 0 && i.changes.every((c) => c.kind === "count" && c.at === now.toISOString()));
  const e = await dr.getDrawerView(today, today, "all");
  assert.equal(e.summary.cashInDrawer, 0);
  assert.ok((await D.resetDemo("laundry", "testData", now)).ok);
  assert.equal((await sl.readSales()).length, sales.length);
});
await step("Reset action: refused when not signed in, not a choice, or not the demo; nothing deleted", async () => {
  const A = await im("app/(dashboard)/settings/actions.ts");
  const n = (await sl.readSales()).length;
  globalThis.ME = { id: "b", name: "Boss", role: "admin" };
  assert.match((await A.resetDemoAction("laundry", "everything")).error, /Pick Test data or Empty/);
  assert.match((await A.resetDemoAction()).error, /Pick/);
  globalThis.ME = null;
  assert.equal((await A.resetDemoAction("laundry", "empty")).ok, false);
  globalThis.ME = { id: "b", name: "Boss", role: "admin" };
  process.env.DEMO_MODE = "0";
  assert.match((await A.resetDemoAction("laundry", "empty")).error, /not the demo/);
  process.env.DEMO_MODE = "1";
  assert.equal((await sl.readSales()).length, n);
});
