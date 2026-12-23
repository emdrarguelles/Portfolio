// @ts-nocheck: written as plain JavaScript before the test suite existed (moved 2026-12-23)
// Requests → Revert: every kind goes back to how it was, or is refused.
import { step } from "@/tests/helpers/story";
import "@/tests/helpers/signed-in";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
const A = await import("@/app/(dashboard)/requests/actions"),
  R = await import("@/lib/requests"),
  I = await import("@/lib/inventory");
const rq = await import("@/lib/data/requests"),
  sl = await import("@/lib/data/sales"),
  iv = await import("@/lib/data/inventory"),
  pk = await import("@/lib/data/parked"),
  dr = await import("@/lib/data/cash-drawer"),
  cu = await import("@/lib/data/customers");
const dir = process.env.DATA_DIR;
const put = (f, v) => fs.writeFileSync(path.join(dir, f), JSON.stringify(v));

const ana = { id: "a", name: "Ana" },
  zed = { id: "z", name: "Zed" };
globalThis.ME = { id: "b", name: "Boss", role: "admin" };
const tick = () => new Promise((r) => setTimeout(r, 4));
const day = "2026-12-18T02:00:00.000Z";
const ask = async (target) => {
  const r = await rq.addRequest({
    target,
    summary: "s",
    branchId: 1,
    branchName: "N",
    reason: "please",
    requestedBy: ana,
  });
  assert.ok(r.ok, r.error);
  return r.request.id;
};
const approve = async (id) => {
  const r = await A.doRequestAction(id, "b", "ok");
  assert.ok(r.ok, r.error);
  await tick();
};
const made = async (target) => {
  const id = await ask(target);
  await approve(id);
  return id;
};
const revert = (id, o = {}) => A.revertRequestAction(id, o.reason ?? "by mistake", "b", o.pin ?? "ok");
const good = async (id) => {
  const r = await revert(id);
  assert.ok(r.ok, r.error);
  await tick();
};
const bad = async (id, re, o) => {
  const r = await revert(id, o);
  assert.equal(r.ok, false);
  assert.match(r.error, re);
};
const line = { itemId: "soap", optionId: "o", qty: 2 };
put(
  "sales.json",
  [1, 2].map((receiptNo) => ({
    receiptNo,
    createdAt: day,
    branchId: 1,
    branchName: "N",
    lines: [line],
    total: 240,
    discount: 0,
    customer: { id: "c1", name: "Cy", phone: "0917" },
  })),
);
put("inventory.json", {
  products: [{ id: "p", name: "Soap", cost: 10, lowAt: {} }],
  links: [{ itemId: "soap", optionId: "o", uses: [{ productId: "p", pieces: 1 }] }],
  changes: [],
});
put(
  "customers.json",
  [
    ["c1", "Cy", "09171234567"],
    ["c2", "Di", "09181234567"],
  ].map(([id, name, phone]) => ({
    id,
    name,
    phone,
    location: "",
    email: "",
    notes: "",
    createdAt: day,
    createdBy: zed,
    updatedAt: day,
  })),
);
for (const s of await sl.readSales()) await iv.applySaleToStock(s);
const stock = async () => (await iv.readInventory()).changes.reduce((n, c) => n + c.change, 0),
  cogs = async () => I.costOfGoods((await iv.readInventory()).changes, "all", "2026-12-18", "2026-12-18");
const sale = async (n) => (await sl.readSales()).find((s) => s.receiptNo === n),
  cust = async (id) => (await cu.readCustomers()).find((c) => c.id === id);
let refundId;
await step("refund → revert: counts again, stock and cost back as sold, refund kept", async () => {
  assert.deepEqual([await stock(), await cogs()], [-4, 40]);
  refundId = await made({ kind: "refund", receiptNo: 1 });
  assert.ok((await sale(1)).refund);
  assert.deepEqual([await stock(), await cogs()], [-2, 20]);
  await good(refundId);
  const s = await sale(1);
  assert.equal(s.refund, undefined);
  assert.equal(s.revertedRefunds[0].refund.reason, "please");
  assert.equal(s.createdAt, day);
  assert.deepEqual([await stock(), await cogs()], [-4, 40]);
});
await step("request stays completed, with who, when and why", async () => {
  const r = await rq.getRequest(refundId);
  assert.equal(r.status, "done");
  assert.equal(r.closed.by.name, "Boss");
  assert.equal(r.reverted.reason, "by mistake");
});
await step("refused: twice", () => bad(refundId, /already reverted/));
await step("refund again after a revert: stock goes back once more, and can be reverted", async () => {
  const id = await made({ kind: "refund", receiptNo: 1 });
  assert.deepEqual([await stock(), await cogs()], [-2, 20]);
  assert.equal(await iv.returnSaleToStock(1, day), 0);
  await good(id);
  assert.deepEqual([await stock(), await cogs()], [-4, 40]);
  assert.equal((await sale(1)).revertedRefunds.length, 2);
});
await step("other sale untouched", async () => assert.equal((await sale(2)).refund, undefined));
await step("refused: wrong PIN, no reason, still pending, declined, unknown, signed out", async () => {
  const id = await ask({ kind: "refund", receiptNo: 2 });
  await bad(id, /Only a completed/);
  await approve(id);
  await bad(id, /Wrong PIN/, { pin: "no" });
  await bad(id, /short reason/, { reason: " " });
  await bad("nope", /not found/);
  const me = ME;
  globalThis.ME = null;
  await bad(id, /signed out/);
  globalThis.ME = me;
  assert.ok((await sale(2)).refund);
  assert.equal((await rq.getRequest(id)).reverted, undefined);
  await good(id);
  const d = await ask({ kind: "refund", receiptNo: 2 });
  assert.ok((await A.declineRequestAction(d, "nope no", "b", "ok")).ok);
  await bad(d, /Only a completed/);
});
await step("two reverts at the same moment: only one works, stock moves once", async () => {
  const id = await made({ kind: "refund", receiptNo: 2 });
  const r = await Promise.all([revert(id), revert(id)]);
  assert.equal(r.filter((x) => x.ok).length, 1);
  assert.equal(await stock(), -4);
});
const order = (claimNo) => ({
  claimNo,
  status: "open",
  customer: { name: "Cy", phone: "1" },
  lines: [line],
  discountRule: null,
  parkedAt: day,
  updatedAt: day,
  branchId: 1,
  branchName: "N",
  total: 100,
});
await step("cancelled order → back in Saved Park; refused if not cancelled any more", async () => {
  put("parked.json", [order(1), { ...order(1), branchId: 2 }]);
  const id = await made({ kind: "cancelParked", claimNo: 1 });
  assert.equal((await pk.getParked(1, 1)).status, "cancelled");
  await good(id);
  const o = await pk.getParked(1, 1);
  assert.equal(o.status, "open");
  assert.equal(o.cancelled, undefined);
  assert.equal(o.revertedCancels.length, 1);
  assert.equal((await pk.getParked(2, 1)).status, "open");
  const id2 = await made({ kind: "cancelParked", claimNo: 1 });
  const all = await pk.readParked();
  put(
    "parked.json",
    all.map((x) => (x.branchId === 1 ? order(1) : x)),
  );
  await bad(id2, /isn't cancelled any more.*Nothing was reverted/);
});
const add = async (o = {}) =>
    (await dr.addEntry("expense", { amount: "150", name: "Soap", paidWith: "cash", ...o }, ana, { id: 1, name: "N" }))
      .entry.id,
  entry = (id) => dr.getEntry(id);
await step("drawer change → old values back, history shows both", async () => {
  const e = await add();
  const id = await made({ kind: "drawerEdit", entryId: e, amount: 200, name: "Bleach", paidWith: "nonCash" });
  assert.equal((await entry(e)).amount, 200);
  await good(id);
  const x = await entry(e);
  assert.deepEqual([x.amount, x.name, x.paidWith, x.edits.length], [150, "Soap", "cash", 2]);
  assert.equal(x.edits[1].reason, "by mistake");
});
await step("refused: drawer entry changed or deleted since", async () => {
  const e = await add();
  const id = await made({ kind: "drawerEdit", entryId: e, amount: 200, name: "Soap", paidWith: "cash" });
  assert.ok((await dr.editEntry(e, { amount: "210", name: "Soap", paidWith: "cash" }, "newer one", zed)).ok);
  await bad(id, /changed again/);
  assert.equal((await entry(e)).amount, 210);
  await dr.editEntry(e, { amount: "200", name: "Soap", paidWith: "cash" }, "newer two", zed);
  await bad(id, /changed again/);
  await dr.deleteEntry(e, "gone now", zed);
  await bad(id, /deleted after/);
});
await step("drawer delete → comes back; refused if deleted again by someone else", async () => {
  const e = await add();
  const id = await made({ kind: "drawerDelete", entryId: e });
  assert.ok((await entry(e)).deleted);
  await good(id);
  assert.equal((await entry(e)).deleted, null);
  assert.equal((await entry(e)).revertedDeletes.length, 1);
  await dr.deleteEntry(e, "really gone", zed);
  await bad(id, /already reverted/);
  assert.ok((await entry(e)).deleted);
});
const details = (o) => ({ name: "Cy", phone: "09171234567", location: "", email: "", notes: "", ...o });
await step("customer details → old ones back", async () => {
  const id = await made({ kind: "customerEdit", customerId: "c1", details: details({ name: "Cyrus", notes: "x" }) });
  assert.equal((await cust("c1")).name, "Cyrus");
  await good(id);
  const c = await cust("c1");
  assert.deepEqual([c.name, c.notes, c.phone], ["Cy", "", "09171234567"]);
});
await step("refused: customer changed since; old phone taken by someone else", async () => {
  let id = await made({ kind: "customerEdit", customerId: "c1", details: details({ notes: "x" }) });
  await cu.saveCustomerChanges([{ key: "c1", id: "c1", fields: details({ notes: "newer" }) }], zed);
  await bad(id, /changed again/);
  assert.equal((await cust("c1")).notes, "newer");
  await cu.saveCustomerChanges([{ key: "c1", id: "c1", fields: details() }], zed);
  id = await made({ kind: "customerEdit", customerId: "c1", details: details({ phone: "09991112222" }) });
  await cu.saveCustomerChanges([{ key: "c2", id: "c2", fields: details({ name: "Di" }) }], zed);
  await bad(id, /already used by Di/);
  assert.equal((await cust("c1")).phone, "09991112222");
});
await step("Before this POS totals → back, also when there were none; refused if changed since", async () => {
  let id = await made({ kind: "customerTotals", customerId: "c1", orders: 5, spent: 500 });
  await good(id);
  assert.deepEqual([(await cust("c1")).prior.orders, (await cust("c1")).prior.spent], [0, 0]);
  id = await made({ kind: "customerTotals", customerId: "c1", orders: 6, spent: 600 });
  await cu.setCustomerPrior("c1", 7, 700, zed);
  await bad(id, /changed again/);
  assert.equal((await cust("c1")).prior.orders, 7);
});
await step("archive and restore → switched back; refused if archived again since", async () => {
  let id = await made({ kind: "customerArchive", customerId: "c2", archive: true });
  await good(id);
  assert.ok(!(await cust("c2")).archived);
  id = await made({ kind: "customerArchive", customerId: "c2", archive: true });
  await cu.setCustomerArchived("c2", false, zed);
  await cu.setCustomerArchived("c2", true, zed);
  await bad(id, /archived again/);
  id = await made({ kind: "customerArchive", customerId: "c2", archive: false });
  await good(id);
  assert.ok((await cust("c2")).archived);
});
await step("refused: customer request completed before this was built", async () => {
  const id = await made({ kind: "customerTotals", customerId: "c1", orders: 9, spent: 900 });
  const f = JSON.parse(fs.readFileSync(rq.REQUESTS_FILE));
  delete f.requests.find((r) => r.id === id).before;
  put("requests.json", f);
  await bad(id, /weren't saved/);
  assert.equal((await cust("c1")).prior.orders, 9);
});
await step("bell: the person who asked sees one row, Reverted, with the reason", async () => {
  const list = [await rq.getRequest(refundId)];
  const b = R.bellList(list, "a", () => false, new Date());
  assert.equal(b.answered.length, 1);
  assert.deepEqual(
    [b.answered[0].reverted, b.answered[0].by, b.answered[0].note, b.answered[0].status],
    [true, "Boss", "by mistake", "done"],
  );
});
await step("a reverted item can be requested again", async () =>
  assert.ok(await ask({ kind: "refund", receiptNo: 1 })),
);
