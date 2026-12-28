// Saving sales and parked orders: receipt and claim numbers, and paying once.
import { beforeEach, expect, test } from "vitest";
import { rm } from "node:fs/promises";
import { cancelParked, getParked, listOpenParked, parkOrder, type ParkDraft } from "@/lib/data/parked";
import { getSalesInRange, payParkedOrder, readSales, refundSale, saveSale } from "@/lib/data/sales";
import { dataFile } from "@/lib/data/store";

const at = "2026-12-20T02:00:00.000Z";
const money = { lines: [], subtotal: 100, discount: 0, total: 100, discountRule: null };
const sale = {
  ...money,
  method: "Cash",
  cashReceived: 100,
  change: 0,
  createdAt: at,
  branchId: 1,
  branchName: "North",
};
const parked = (branchId = 1): ParkDraft => ({
  ...money,
  branchId,
  branchName: "North",
  customer: { name: "Ana Sample", phone: "09000000101" },
});

beforeEach(async () => {
  await rm(dataFile("sales.json"), { force: true });
  await rm(dataFile("parked.json"), { force: true });
});

test("receipts count 1, 2, 3, also when three tablets charge at the same moment", async () => {
  const saved = await Promise.all([saveSale(sale), saveSale(sale), saveSale(sale)]);
  expect(saved.map((s) => s.receiptNo)).toEqual([1, 2, 3]);
  expect(await readSales()).toHaveLength(3);
});

test("a sale counts on the Manila day: 1 AM there is still the day before in UTC", async () => {
  await saveSale({ ...sale, createdAt: "2026-12-19T17:00:00.000Z" });
  expect(await getSalesInRange("2026-12-20", "2026-12-20")).toHaveLength(1);
  expect(await getSalesInRange("2026-12-19", "2026-12-19")).toHaveLength(0);
});

test("claim numbers count per branch", async () => {
  await parkOrder(parked(1), at);
  await parkOrder(parked(1), at);
  await parkOrder(parked(2), at);
  expect((await getParked(1, 2))?.status).toBe("open");
  expect((await getParked(2, 1))?.status).toBe("open");
  expect(await getParked(2, 2)).toBeUndefined();
});

test("paying a parked order makes one sale and closes the order", async () => {
  await parkOrder(parked(), at);
  const paid = await payParkedOrder(1, sale);
  expect(paid.ok && paid.sale.parked?.claimNo).toBe(1);
  expect(await getParked(1, 1)).toMatchObject({ status: "paid", paid: { receiptNo: 1 } });
  expect(await listOpenParked()).toHaveLength(0);
});

test("two tablets paying the same parked order: only one sale is made", async () => {
  await parkOrder(parked(), at);
  const both = await Promise.all([payParkedOrder(1, sale), payParkedOrder(1, sale)]);
  expect(both.map((r) => r.ok)).toEqual([true, false]);
  expect(await readSales()).toHaveLength(1);
});

test("another branch can't take payment for it", async () => {
  await parkOrder(parked(1), at);
  expect((await payParkedOrder(1, { ...sale, branchId: 2, branchName: "South" })).ok).toBe(false);
  expect(await readSales()).toHaveLength(0);
});

test("a cancelled order can't be paid or changed", async () => {
  await parkOrder(parked(), at);
  await cancelParked(1, 1, { at, reason: "Customer left" });
  expect(await payParkedOrder(1, sale)).toEqual({ ok: false, error: "not-open" });
  expect(await parkOrder(parked(), at, 1)).toEqual({ ok: false, error: "not-open" });
});

test("a refund: once only, and never for a receipt that doesn't exist", async () => {
  await saveSale(sale);
  expect((await refundSale(1, { at, reason: "Wrong item" })).ok).toBe(true);
  expect(await refundSale(1, { at, reason: "Again" })).toEqual({ ok: false, error: "already-refunded" });
  expect(await refundSale(9, { at, reason: "Nope" })).toEqual({ ok: false, error: "not-found" });
});
