// Payment Methods: the list itself, paying with each kind, splits, totals by method, saving the list.
import { ok, same as eq } from "@/tests/helpers/story";
import { readFileSync, existsSync, rmSync } from "node:fs";
import path from "node:path";
import * as PM from "@/lib/payment-methods";
import { buildSale, buildSplit, salePayments, saleMethodLabel, cashPart } from "@/lib/cart";
import {
  summarizeSales,
  summaryToCsv,
  parseTransactionParams,
  filterSales,
  methodAmount,
  salesToCsv,
} from "@/lib/transactions";
import { summarizeDashboard } from "@/lib/dashboard";
import { summarizeDrawer, addDrawers } from "@/lib/cash-drawer";
import { SEED_CATALOG } from "@/lib/items-seed";

const seed = PM.SEED_METHODS;
const rowsOf = (list: PM.PayMethod[]) =>
  list.map((m) => ({ id: m.id, name: m.name, on: !m.off, needsRef: m.needsRef }));

// ---------- Seed ----------
eq(
  "seed ids",
  seed.map((m) => m.id),
  ["Cash", "GCash", "Maya", "Card", "BankTransfer"],
);
eq(
  "seed on",
  PM.onMethods(seed).map((m) => m.id),
  ["Cash", "GCash", "Maya", "Card"],
);
eq(
  "seed refs",
  seed.filter((m) => m.needsRef).map((m) => m.id),
  ["GCash", "Maya", "BankTransfer"],
);
eq("Bank Transfer name", PM.methodById(seed, "BankTransfer")?.name, "Bank Transfer");
eq("detail kinds", seed.map(PM.methodDetail), ["cash", "ref", "ref", "card", "ref"]);
eq("currentName unknown id", PM.currentName(seed, "zzz"), "zzz");

// ---------- checkMethodsDraft ----------
const add = (name: string, extra: Partial<PM.MethodDraft> = {}) => [
  ...rowsOf(seed),
  { id: null, name, on: true, needsRef: false, ...extra },
];
let r = PM.checkMethodsDraft(add("ShopeePay", { needsRef: true }), seed);
ok("add own method", r.ok);
if (r.ok) {
  eq("new id m6", r.methods[5].id, "m6");
  eq("new needsRef", r.methods[5].needsRef, true);
  eq("history add", PM.methodsChanges(seed, r.methods), ["Added ShopeePay (needs a reference number)"]);
  const r2 = PM.checkMethodsDraft(
    [...rowsOf(r.methods), { id: null, name: "Coins.ph", on: true, needsRef: false }],
    r.methods,
  );
  ok("second new id m7", r2.ok && r2.methods[6].id === "m7");
}
ok("new can't start off", !PM.checkMethodsDraft(add("X Pay", { on: false }), seed).ok);
ok("name too short", !PM.checkMethodsDraft(add("X"), seed).ok);
ok("name too long", !PM.checkMethodsDraft(add("A".repeat(21)), seed).ok);
ok("20 chars ok", PM.checkMethodsDraft(add("A".repeat(20)), seed).ok);
ok("duplicate name any case", !PM.checkMethodsDraft(add("gcash"), seed).ok);
ok("'Split' refused", !PM.checkMethodsDraft(add("split"), seed).ok);
ok("missing saved method", !PM.checkMethodsDraft(rowsOf(seed).slice(0, 4), seed).ok);
ok("reorder refused", !PM.checkMethodsDraft([rowsOf(seed)[1], rowsOf(seed)[0], ...rowsOf(seed).slice(2)], seed).ok);
ok(
  "new row before saved refused",
  !PM.checkMethodsDraft([{ id: null, name: "First", on: true, needsRef: false }, ...rowsOf(seed)], seed).ok,
);
ok("not an array", !PM.checkMethodsDraft("x", seed).ok);
ok(
  "bad on type",
  !PM.checkMethodsDraft(
    rowsOf(seed).map((x, i) => (i === 1 ? { ...x, on: "yes" } : x)),
    seed,
  ).ok,
);
const tooMany = [
  ...rowsOf(seed),
  ...[1, 2, 3, 4, 5, 6].map((n) => ({ id: null, name: `Pay ${n}`, on: true, needsRef: false })),
];
ok("11 methods refused", !PM.checkMethodsDraft(tooMany, seed).ok);
ok("10 methods ok", PM.checkMethodsDraft(tooMany.slice(0, 10), seed).ok);
// Cash fixed
r = PM.checkMethodsDraft(
  rowsOf(seed).map((x) => (x.id === "Cash" ? { ...x, name: "Money", on: false, needsRef: true } : x)),
  seed,
);
ok("Cash stays Cash, on, no ref", r.ok && r.methods[0].name === "Cash" && !r.methods[0].off && !r.methods[0].needsRef);
ok("Cash change = nothing changed", r.ok && PM.methodsChanges(seed, r.methods).length === 0);
// Card: no ref tick
r = PM.checkMethodsDraft(
  rowsOf(seed).map((x) => (x.id === "Card" ? { ...x, needsRef: true } : x)),
  seed,
);
ok("Card never needs ref", r.ok && r.methods[3].needsRef === false);
// rename / off / on / ref tick
r = PM.checkMethodsDraft(
  rowsOf(seed).map((x) =>
    x.id === "Card"
      ? { ...x, name: "Card (BDO)" }
      : x.id === "GCash"
        ? { ...x, on: false }
        : x.id === "BankTransfer"
          ? { ...x, on: true }
          : x.id === "Maya"
            ? { ...x, needsRef: false }
            : x,
  ),
  seed,
);
ok("edit ok", r.ok);
if (r.ok)
  eq("history words", PM.methodsChanges(seed, r.methods), [
    "GCash turned off",
    "Maya no longer needs a reference number",
    "Card renamed to Card (BDO)",
    "Bank Transfer turned on",
  ]);
// methodsFromFile
eq("fromFile null", PM.methodsFromFile(null), null);
const ff = PM.methodsFromFile({
  methods: [
    { id: "Cash", name: "Kash", needsRef: true, off: true },
    { id: "m6", name: "ShopeePay", needsRef: true },
  ],
});
ok("fromFile fixes Cash", ff?.[0].name === "Cash" && !ff?.[0].off);
eq(
  "fromFile adds missing built-ins after",
  ff?.map((m) => m.id),
  ["Cash", "m6", "GCash", "Maya", "Card", "BankTransfer"],
);
eq(
  "inListOrder",
  PM.inListOrder(
    [{ method: "m6" }, { method: "zz" }, { method: "Maya" }, { method: "GCash" }],
    seed.concat([{ id: "m6", name: "S", needsRef: false }]),
  ).map((x) => x.method),
  ["GCash", "Maya", "m6", "zz"],
);

// ---------- Sales ----------
const lines = [{ itemId: "wash", optionId: "per-load", qty: 2, staff: null }];
const own: PM.PayMethod[] = [
  ...seed,
  { id: "m6", name: "ShopeePay", needsRef: true },
  { id: "m7", name: "Coins", needsRef: false },
];
const needsStaff = SEED_CATALOG.find((i) => i.id === "wash")?.needsStaff;
const ln = needsStaff ? [{ ...lines[0], staff: "Ana" }] : lines;
let s = buildSale(
  { lines: ln, discount: null, method: "m6", paymentRef: "ab 12-34", cashReceived: 0 },
  SEED_CATALOG,
  ["Ana"],
  own,
);
ok("own method with ref", s.ok);
if (s.ok) {
  eq("saved id + name", [s.sale.method, s.sale.methodName, s.sale.paymentRef], ["m6", "ShopeePay", "AB12-34"]);
  eq("exact total, no change", [s.sale.cashReceived, s.sale.change], [s.sale.total, 0]);
}
s = buildSale({ lines: ln, discount: null, method: "m6", cashReceived: 0 }, SEED_CATALOG, ["Ana"], own);
ok("own method missing ref refused", !s.ok && /ShopeePay reference number/.test(s.error));
s = buildSale({ lines: ln, discount: null, method: "m7", cashReceived: 0 }, SEED_CATALOG, ["Ana"], own);
ok("own method no ref", s.ok && !s.sale.paymentRef && s.sale.methodName === "Coins");
s = buildSale(
  { lines: ln, discount: null, method: "BankTransfer", paymentRef: "123456", cashReceived: 0 },
  SEED_CATALOG,
  ["Ana"],
  own,
);
ok("off method refused", !s.ok && s.error === "Bank Transfer was turned off. Pick another way to pay.");
s = buildSale({ lines: ln, discount: null, method: "nope", cashReceived: 0 }, SEED_CATALOG, ["Ana"], own);
ok("unknown method refused", !s.ok && s.error === "Pick a payment method.");
s = buildSale({ lines: ln, discount: null, method: 5, cashReceived: 0 }, SEED_CATALOG, ["Ana"], own);
ok("non-string method refused", !s.ok);
const offMaya = own.map((m) => (m.id === "Maya" ? { ...m, needsRef: false } : m));
s = buildSale({ lines: ln, discount: null, method: "Maya", cashReceived: 0 }, SEED_CATALOG, ["Ana"], offMaya);
ok("ref tick off: Maya without ref ok", s.ok);
s = buildSale(
  { lines: ln, discount: null, method: "Card", cardLast4: "1234", cashReceived: 0 },
  SEED_CATALOG,
  ["Ana"],
  own.map((m) => (m.id === "Card" ? { ...m, name: "Card (BDO)" } : m)),
);
ok("renamed Card still asks last 4", s.ok && s.sale.cardLast4 === "1234" && s.sale.methodName === "Card (BDO)");
s = buildSale({ lines: ln, discount: null, method: "Card", cashReceived: 0 }, SEED_CATALOG, ["Ana"], own);
ok("Card missing digits refused", !s.ok);
s = buildSale({ lines: ln, discount: null, method: "Cash", cashReceived: 1000 }, SEED_CATALOG, ["Ana"], own);
ok("cash with change", s.ok && s.sale.change === 1000 - s.sale.total && s.sale.methodName === "Cash");
s = buildSale({ lines: ln, discount: null, method: "Cash", cashReceived: 1 }, SEED_CATALOG, ["Ana"], own);
ok("cash short refused", !s.ok);
s = buildSale({ lines: ln, discount: null, method: "GCash", paymentRef: "1234567", cashReceived: 0 }, SEED_CATALOG, [
  "Ana",
]);
ok("default list still works (GCash)", s.ok && s.sale.methodName === "GCash");

// Split
let sp = buildSplit(
  [
    { method: "Cash", amount: 50 },
    { method: "m6", amount: 150, paymentRef: "XY99" },
  ],
  200,
  100,
  own,
);
ok("split cash + own", sp.ok && sp.change === 50);
if (sp.ok)
  eq(
    "split parts named",
    sp.parts.map((p) => [p.method, p.name]),
    [
      ["Cash", "Cash"],
      ["m6", "ShopeePay"],
    ],
  );
sp = buildSplit(
  [
    { method: "Cash", amount: 50 },
    { method: "BankTransfer", amount: 150, paymentRef: "XY99" },
  ],
  200,
  100,
  own,
);
ok("split with off method refused", !sp.ok && /turned off/.test(sp.error));
sp = buildSplit(
  [
    { method: "m7", amount: 50 },
    { method: "m6", amount: 150 },
  ],
  200,
  0,
  own,
);
ok("split own part missing ref refused", !sp.ok && /ShopeePay reference/.test(sp.error));
sp = buildSplit(
  [
    { method: "m7", amount: 50 },
    { method: "m7", amount: 150 },
  ],
  200,
  0,
  own,
);
ok("split same method refused", !sp.ok);
sp = buildSplit(
  [
    { method: "x", amount: 50 },
    { method: "m7", amount: 150 },
  ],
  200,
  0,
  own,
);
ok("split unknown refused", !sp.ok && sp.error === "Pick a payment method for each part.");

// salePayments / labels: name at time of sale
const oldSale = { method: "GCash", total: 100, paymentRef: "R1" };
eq("old sale name = id", salePayments(oldSale)[0].name, "GCash");
const renamedSale = { method: "Card", methodName: "Card", total: 100, cardLast4: "1111" };
eq("name kept at sale time", saleMethodLabel(renamedSale), "Card");
const oldSplit = {
  method: "Split" as const,
  total: 300,
  parts: [
    { method: "Cash", amount: 100 },
    { method: "GCash", amount: 200 },
  ],
};
eq("old split label", saleMethodLabel(oldSplit), "Cash + GCash");
const newSplit = {
  method: "Split" as const,
  total: 300,
  parts: [
    { method: "Cash", name: "Cash", amount: 100 },
    { method: "m6", name: "ShopeePay", amount: 200 },
  ],
};
eq("new split label", saleMethodLabel(newSplit), "Cash + ShopeePay");
eq("cashPart split", cashPart(newSplit), 100);

// ---------- Transactions / Dashboard / Drawer ----------
const base = {
  lines: [],
  subtotal: 0,
  discount: 0,
  discountRule: null,
  cashReceived: 0,
  change: 0,
  branchId: 1,
  branchName: "B",
};
const T = "2026-12-10T03:00:00.000Z";
const sales: any[] = [
  { ...base, receiptNo: 1, createdAt: T, method: "Cash", total: 100 },
  { ...base, receiptNo: 2, createdAt: T, method: "GCash", total: 200 },
  { ...base, receiptNo: 3, createdAt: T, method: "m6", methodName: "ShopeePay", total: 300 },
  {
    ...base,
    receiptNo: 4,
    createdAt: T,
    method: "Split",
    total: 400,
    parts: [
      { method: "Cash", name: "Cash", amount: 150 },
      { method: "m6", name: "Shopee", amount: 250 },
    ],
  },
  { ...base, receiptNo: 5, createdAt: T, method: "BankTransfer", methodName: "Bank Transfer", total: 50 },
  {
    ...base,
    receiptNo: 6,
    createdAt: T,
    method: "m6",
    methodName: "ShopeePay",
    total: 999,
    refund: { at: T, reason: "x" },
  },
];
const ownAll: PM.PayMethod[] = [...seed, { id: "m6", name: "ShopeePay Now", needsRef: true }];
const sum = summarizeSales(sales, "daily");
eq(
  "by method totals",
  ["Cash", "GCash", "Maya", "Card", "BankTransfer", "m6"].map((id) => methodAmount(sum.total, id)),
  [250, 200, 0, 0, 50, 550],
);
eq("net", sum.total.net, 1050);
const csv = summaryToCsv(sum, "daily", ownAll).split("\r\n");
eq(
  "csv header every method, names now",
  csv[0],
  "Day,Sales,Discounts,Net Sales,Cash,GCash,Maya,Card,Bank Transfer,ShopeePay Now",
);
ok("csv total row", csv[2].endsWith(",5,0,1050,250,200,0,0,50,550"));
const details = salesToCsv(sales);
ok("details csv keeps name at sale time", details.includes("Cash + Shopee") && details.includes("Shopee 250.00"));
const f = parseTransactionParams({ method: "m6", from: "2026-12-10", to: "2026-12-10" }, "2026-12-13", ownAll);
eq("filter accepts own id", f.method, "m6");
eq(
  "filter matches split part",
  filterSales(sales, f).map((x) => x.receiptNo),
  [6, 4, 3],
);
eq(
  "filter BankTransfer (12 chars)",
  parseTransactionParams({ method: "BankTransfer" }, "2026-12-13", ownAll).method,
  "BankTransfer",
);
eq("filter unknown dropped", parseTransactionParams({ method: "m9" }, "2026-12-13", ownAll).method, "");
const dash = summarizeDashboard(sales, undefined, ownAll);
eq(
  "dashboard every method",
  dash.payments.map((p) => [p.method, p.name, p.amount]),
  [
    ["Cash", "Cash", 250],
    ["GCash", "GCash", 200],
    ["Maya", "Maya", 0],
    ["Card", "Card", 0],
    ["BankTransfer", "Bank Transfer", 50],
    ["m6", "ShopeePay Now", 550],
  ],
);
ok(
  "dashboard methods add to net",
  dash.payments.reduce((t, p) => t + p.amount, 0) === dash.stats.find((x) => x.id === "netSales")?.value,
);
// Drawer
const ds: any[] = [
  { cash: 0, nonCash: { m6: 300 }, createdAt: T },
  { cash: 150, nonCash: { m6: 250 }, createdAt: T },
  { cash: 0, nonCash: { GCash: 200 }, createdAt: T },
  { cash: 0, nonCash: { m6: 999 }, createdAt: T, refundAt: "2026-12-11T03:00:00.000Z" },
];
const d1 = summarizeDrawer([], ds, [], "2026-12-10", "2026-12-10");
eq("drawer non-cash day 1", d1.nonCashSales, [
  { method: "m6", amount: 1549 },
  { method: "GCash", amount: 200 },
]);
eq("drawer cash sales", d1.cashSales, 150);
const d2 = summarizeDrawer([], ds, [], "2026-12-10", "2026-12-11");
eq("drawer refund taken off on refund day", d2.nonCashSales, [
  { method: "m6", amount: 550 },
  { method: "GCash", amount: 200 },
]);
eq("drawer cash unaffected by non-cash", d2.cashInDrawer, 150);
const both = addDrawers([
  d2,
  summarizeDrawer([], [{ cash: 0, nonCash: { m6: 10, Maya: 5 }, createdAt: T }], [], "2026-12-10", "2026-12-11"),
]);
eq("all branches add up", PM.inListOrder(both.nonCashSales, ownAll), [
  { method: "GCash", amount: 200 },
  { method: "Maya", amount: 5 },
  { method: "m6", amount: 560 },
]);

// ---------- Store (throwaway DATA_DIR) ----------
const dir = process.env.DATA_DIR!;
rmSync(dir, { recursive: true, force: true });
const store = await import("@/lib/data/payment-methods");
const first = await store.readPaymentMethodsFile();
eq(
  "store seed before save",
  first.methods.map((m) => m.id),
  seed.map((m) => m.id),
);
eq("store no history", first.history.length, 0);
const by = { id: "1", name: "Alex" };
let res = await store.savePaymentMethods(rowsOf(seed), by);
ok("nothing changed refused", !res.ok && res.error === "Nothing was changed.");
ok("no file written", !existsSync(path.join(dir, "payment-methods.json")));
res = await store.savePaymentMethods(add("ShopeePay", { needsRef: true }), by, new Date("2026-12-13T01:00:00Z"));
ok("save ok", res.ok);
const after = await store.readPaymentMethodsFile();
eq(
  "saved list",
  after.methods.map((m) => m.id),
  [...seed.map((m) => m.id), "m6"],
);
eq("history saved", after.history, [
  { at: "2026-12-13T01:00:00.000Z", by, changes: ["Added ShopeePay (needs a reference number)"] },
]);
res = await store.savePaymentMethods(rowsOf(seed), by);
ok("dropping a saved method refused", !res.ok);
res = await store.savePaymentMethods(
  rowsOf(after.methods).map((x) => (x.id === "m6" ? { ...x, name: "ShopeePay 2", on: false } : x)),
  by,
);
ok("rename + off saved", res.ok);
const after2 = await store.readPaymentMethodsFile();
ok("m6 off + renamed", after2.methods[5].off === true && after2.methods[5].name === "ShopeePay 2");
eq("history 2 entries", after2.history.length, 2);
const raw = JSON.parse(readFileSync(path.join(dir, "payment-methods.json"), "utf8"));
ok("file shape", Array.isArray(raw.methods) && Array.isArray(raw.history));
