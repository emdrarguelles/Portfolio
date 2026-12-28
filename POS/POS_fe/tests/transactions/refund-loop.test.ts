// @ts-nocheck: written as plain JavaScript before the test suite existed (moved 2026-12-23)
// Transactions: refund, revert, refund again. Stock and cost stay right at every step.
import { step } from "@/tests/helpers/story";
import "@/tests/helpers/signed-in";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
const T = await import("@/app/(dashboard)/transactions/actions"),
  Q = await import("@/app/(dashboard)/requests/actions"),
  L = await import("@/lib/transactions"),
  I = await import("@/lib/inventory");
const rq = await import("@/lib/data/requests"),
  sl = await import("@/lib/data/sales"),
  iv = await import("@/lib/data/inventory");
const dir = process.env.DATA_DIR;
const put = (f, v) => fs.writeFileSync(path.join(dir, f), JSON.stringify(v));

globalThis.ME = { id: "b", name: "Boss", role: "admin" };
const day = "2026-12-18T02:00:00.000Z",
  tick = () => new Promise((r) => setTimeout(r, 4));
put(
  "sales.json",
  [1, 2].map((receiptNo) => ({
    receiptNo,
    createdAt: day,
    branchId: 1,
    branchName: "N",
    lines: [{ itemId: "soap", optionId: "o", qty: 2 }],
    total: 240,
    discount: 0,
  })),
);
put("inventory.json", {
  products: [{ id: "p", name: "Soap", cost: 10, lowAt: {} }],
  links: [{ itemId: "soap", optionId: "o", uses: [{ productId: "p", pieces: 1 }] }],
  changes: [],
});
for (const s of await sl.readSales()) await iv.applySaleToStock(s);
const sale = async (n = 1) => (await sl.readSales()).find((s) => s.receiptNo === n),
  state = async () => {
    const c = (await iv.readInventory()).changes;
    return [c.reduce((n, x) => n + x.change, 0), I.costOfGoods(c, "all", "2026-12-18", "2026-12-18")];
  };
const refund = async (why = "mistake") => {
  const r = await T.refundSaleAction(1, why, "b", "ok");
  await tick();
  return r;
};
const revert = async (o = {}) => {
  const r = await T.revertRefundAction(
    o.no ?? 1,
    o.at ?? (await sale()).refund?.at,
    o.why ?? "was right",
    "b",
    o.pin ?? "ok",
  );
  await tick();
  return r;
};
const PAID = [-4, 40],
  BACK = [-2, 20];
await step("open loop: 5 rounds of refund and revert, stock and cost right at every step", async () => {
  for (let i = 1; i <= 5; i++) {
    assert.ok((await refund("r" + i.toString().repeat(3))).ok);
    assert.deepEqual(await state(), BACK);
    const r = await revert({ why: "v" + i.toString().repeat(3) });
    assert.ok(r.ok, r.error);
    assert.deepEqual(await state(), PAID);
    assert.equal((await sale()).refund, undefined);
  }
});
await step("history: all 10 steps, in order, with who and why", async () => {
  const h = L.refundHistory(await sale());
  assert.deepEqual(
    h.map((x) => x.reason),
    ["r111", "v111", "r222", "v222", "r333", "v333", "r444", "v444", "r555", "v555"],
  );
  assert.ok(
    h.every((x, i) => x.by === "Boss" && x.kind === (i % 2 ? "reverted" : "refunded") && (!i || x.at >= h[i - 1].at)),
  );
});
await step("the sale keeps its own day and total", async () => {
  const s = await sale();
  assert.equal(s.createdAt, day);
  assert.equal(s.total, 240);
});
await step("refused: revert when it isn't refunded, refund when it already is", async () => {
  const r = await revert({ at: new Date().toISOString() });
  assert.match(r.error, /isn't refunded/);
  assert.ok((await refund()).ok);
  assert.match((await refund()).error, /already refunded/);
});
await step("refused: no reason, wrong PIN, unknown receipt, signed out; nothing changes", async () => {
  const n = L.refundHistory(await sale()).length;
  assert.match((await revert({ why: " " })).error, /short reason/);
  assert.match((await revert({ pin: "x" })).error, /Wrong PIN/);
  assert.match((await revert({ no: 99 })).error, /not found/);
  const me = ME;
  globalThis.ME = null;
  assert.match((await revert()).error, /signed out/);
  globalThis.ME = me;
  assert.equal(L.refundHistory(await sale()).length, n);
  assert.deepEqual(await state(), BACK);
});
await step("refused: an old page can't take back a newer refund", async () => {
  const old = (await sale()).refund.at;
  assert.ok((await revert()).ok);
  assert.ok((await refund()).ok);
  assert.match((await revert({ at: old })).error, /refunded again since/);
  assert.ok((await sale()).refund);
  assert.ok((await revert()).ok);
});
const viaRequest = async () => {
  const r = await rq.addRequest({
    target: { kind: "refund", receiptNo: 1 },
    summary: "s",
    branchId: 1,
    branchName: "N",
    reason: "please",
    requestedBy: { id: "a", name: "Ana" },
  });
  assert.ok((await Q.doRequestAction(r.request.id, "b", "ok")).ok);
  await tick();
  return r.request.id;
};
await step("refunded by request, reverted in Transactions: the request says so too", async () => {
  const id = await viaRequest();
  assert.ok((await revert({ why: "was fine" })).ok);
  const r = await rq.getRequest(id);
  assert.deepEqual([r.status, r.reverted.reason], ["done", "was fine"]);
  assert.match((await Q.revertRequestAction(id, "again", "b", "ok")).error, /already reverted/);
  assert.deepEqual(await state(), PAID);
});
await step("both ways mixed: request, on the spot, request; only the matching request is marked", async () => {
  const a = await viaRequest();
  assert.ok((await Q.revertRequestAction(a, "one", "b", "ok")).ok);
  await tick();
  assert.ok((await refund()).ok);
  assert.ok((await revert()).ok);
  const b = await viaRequest();
  assert.equal((await rq.getRequest(b)).reverted, undefined);
  assert.ok((await revert({ why: "three" })).ok);
  assert.equal((await rq.getRequest(a)).reverted.reason, "one");
  assert.equal((await rq.getRequest(b)).reverted.reason, "three");
  assert.deepEqual(await state(), PAID);
});
await step("pressed twice at once: one revert, one history line, stock moves once", async () => {
  assert.ok((await refund()).ok);
  const at = (await sale()).refund.at,
    n = L.refundHistory(await sale()).length;
  const r = await Promise.all([revert({ at }), revert({ at })]);
  assert.equal(r.filter((x) => x.ok).length, 1);
  assert.equal(L.refundHistory(await sale()).length, n + 1);
  assert.deepEqual(await state(), PAID);
});
await step("the other sale was never touched; a sale without refunds has no history", async () => {
  assert.deepEqual(L.refundHistory(await sale(2)), []);
});
await step("old refunds without an approver still show", () =>
  assert.deepEqual(L.refundHistory({ refund: { at: day, reason: "x" } }), [
    { kind: "refunded", at: day, by: null, reason: "x" },
  ]),
);
