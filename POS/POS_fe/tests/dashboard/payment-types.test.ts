// Dashboard → Payment Types: methods that are off and took no money are left out.
import { ok } from "@/tests/helpers/story";
import { summarizeDashboard } from "@/lib/dashboard";
import { SEED_METHODS } from "@/lib/payment-methods";

const sale = (method: string, total: number, refund = false) =>
  ({
    id: method + total,
    total,
    discount: 0,
    lines: [],
    payments: [{ method, amount: total }],
    method,
    createdAt: "2026-12-15T02:00:00Z",
    ...(refund ? { refund: { at: "x" } } : {}),
  }) as never;
const names = (m: typeof SEED_METHODS, sales: never[]) =>
  summarizeDashboard(sales, undefined, m)
    .payments.map((p) => `${p.method}:${p.amount}`)
    .join();
ok(
  "no sales: Bank Transfer (off) hidden, on methods shown at 0",
  names(SEED_METHODS, []) === "Cash:0,GCash:0,Maya:0,Card:0",
);
const offMaya = SEED_METHODS.map((m) => (m.id === "Maya" ? { ...m, off: true } : m));
ok("off method that took money still shows", names(offMaya, [sale("Maya", 150)]) === "Cash:0,GCash:0,Maya:150,Card:0");
ok(
  "off method whose only sale was refunded: hidden",
  names(offMaya, [sale("Maya", 150, true)]) === "Cash:0,GCash:0,Card:0",
);
const s = summarizeDashboard([sale("Cash", 100), sale("BankTransfer", 50)], undefined, SEED_METHODS);
const net = s.stats.find((x) => x.id === "netSales")!.value;
ok(
  "rows still add up to Total Net Sales",
  s.payments.reduce((t, p) => t + p.amount, 0) === net && s.payments.some((p) => p.method === "BankTransfer"),
);
ok("rows carry only method, name, amount", Object.keys(s.payments[0]).join() === "method,name,amount");
