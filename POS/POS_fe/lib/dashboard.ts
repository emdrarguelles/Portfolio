// Dashboard rules on REAL sales: the stat cards, Payment Types and the
// Sales by Date chart. Plain functions (no files), so they can be checked
// on their own.
//
// Same counting as Transactions (lib/transactions.ts, summarizeSales), so
// the two screens always show the same numbers:
// - a sale counts on the Manila day it was PAID (createdAt);
// - a refunded sale is left out of everything except Total Refunds, which
//   shows it on that same day.
// No. of Items = lines on the receipt (one per service or add-on), so kilos
// and pieces are never added together.
import { roundMoney, salePayments } from "./cart";
import { SEED_METHODS, type PayMethod } from "./payment-methods";
import type { Sale } from "./data/sales";
import { addDays, formatHour, formatMonth, formatShortDay, getShopHour, getShopToday } from "./date";
import type { DateRange, PaymentTotal, SalesPoint, SalesView, Stat } from "./types";

export type DashboardSummary = {
  stats: Stat[];
  payments: PaymentTotal[];
};

/** From Inventory (lib/inventory.ts) for the same branch and days */
export type DashboardStock = {
  /** costOfGoods(): linked products sold, at their cost when sold; refunded sales left out */
  costOfGoods: number;
  /** lowCount(): low right now, whatever the dates */
  lowStock: number;
  /** Where the Low Stock card goes, e.g. /inventory?branch=1&low=1 */
  lowStockHref: string;
};

/**
 * Totals for the stat cards and Payment Types. `sales` = paid on the chosen
 * days. Without `stock`, Cost of Goods Used is 0 and there is no Low Stock
 * card.
 */
export function summarizeDashboard(
  sales: Sale[],
  stock?: DashboardStock,
  /** Payment Types: one row per method turned on, plus any turned off that took money in these dates; with its name now */
  methods: readonly PayMethod[] = SEED_METHODS,
): DashboardSummary {
  const kept = sales.filter((s) => !s.refund);
  const refunded = sales.filter((s) => s.refund);
  const sum = (list: Sale[], pick: (s: Sale) => number) => roundMoney(list.reduce((t, s) => t + pick(s), 0));

  const netSales = sum(kept, (s) => s.total);
  const refunds = sum(refunded, (s) => s.total);
  const costOfGoods = stock?.costOfGoods ?? 0;

  const stats: Stat[] = [
    { id: "netSales", label: "Total Net Sales", value: netSales, format: "peso" },
    { id: "discounts", label: "Total Discounts", value: sum(kept, (s) => s.discount), format: "peso" },
    { id: "transactions", label: "No. of Transactions", value: kept.length, format: "count" },
    {
      id: "costOfGoods",
      label: "Cost of Goods Used",
      value: costOfGoods,
      format: "peso",
      note: "Products sold with add-ons (Inventory → Link Add-ons), at their cost when sold",
    },
    {
      id: "items",
      label: "No. of Items",
      value: kept.reduce((n, s) => n + s.lines.length, 0),
      format: "count",
      note: "One per line on the receipt",
    },
    {
      id: "profit",
      label: "Gross Profit",
      value: roundMoney(netSales - costOfGoods),
      format: "peso",
      note: "Total Net Sales − Cost of Goods Used",
    },
    {
      id: "refunds",
      label: "Total Refunds",
      value: refunds,
      format: "peso",
      note:
        refunded.length > 0
          ? `${refunded.length} refunded sale${refunded.length === 1 ? "" : "s"}, not counted in the other cards`
          : undefined,
    },
    ...(stock
      ? [
          {
            id: "lowStock" as const,
            label: "Low Stock",
            value: stock.lowStock,
            format: "count" as const,
            note: "Products low on stock right now, whatever the dates. Opens Inventory",
            href: stock.lowStockHref,
          },
        ]
      : []),
    // No online-order cards: online orders were dropped (developer, 2026-12-13)
  ];

  // Same rule as Net Sales, so the methods add up to the Net Sales card. A
  // split sale counts each part under its own method. A method turned off
  // in Settings is left out when it took ₱0 in these dates (e.g. Bank
  // Transfer); if it did take money it stays, so the rows still add up
  // (developer, 2026-12-15, decision 0048).
  const payments = methods
    .map(({ id, name, off }) => ({
      method: id,
      name,
      off: Boolean(off),
      amount: sum(kept, (s) =>
        salePayments(s)
          .filter((p) => p.method === id)
          .reduce((t, p) => t + p.amount, 0),
      ),
    }))
    .filter((p) => !p.off || p.amount !== 0)
    .map(({ method, name, amount }) => ({ method, name, amount }));

  return { stats, payments };
}

/**
 * Chart points, net of refunds: 24 hours (the same hour added up across
 * the days), or every day / month in the range, even ones with no sales,
 * so the chart doesn't skip gaps.
 */
export function groupDashboardSales(sales: Sale[], { from, to }: DateRange, view: SalesView): SalesPoint[] {
  const kept = sales.filter((s) => !s.refund);

  if (view === "hourly") {
    const totals = new Array<number>(24).fill(0);
    for (const s of kept) {
      const hour = getShopHour(new Date(s.createdAt));
      totals[hour] = roundMoney(totals[hour] + s.total);
    }
    return totals.map((amount, hour) => ({ label: formatHour(hour), sales: amount }));
  }

  const keyOf = (day: string) => (view === "daily" ? day : day.slice(0, 7));
  const totals = new Map<string, number>();
  for (let day = from; day <= to; day = addDays(day, 1)) totals.set(keyOf(day), 0);
  for (const s of kept) {
    const key = keyOf(getShopToday(new Date(s.createdAt)));
    if (totals.has(key)) totals.set(key, roundMoney((totals.get(key) ?? 0) + s.total));
  }
  return [...totals].map(([key, amount]) => ({
    label: view === "daily" ? formatShortDay(key) : formatMonth(key),
    sales: amount,
  }));
}
