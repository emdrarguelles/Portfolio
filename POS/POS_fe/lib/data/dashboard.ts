// Dashboard data — REAL SALES from data/sales.json (via lib/data/sales.ts).
//
// Server only. The adding up lives in lib/dashboard.ts (same counting as
// Transactions). In Phase 9 getSalesInRange becomes a backend call; the
// pages that call these functions don't change.
//
// (Until 2026-12-03 this file made up sample sales with fake delays.)
import { cache } from "react";
import { branchIdsFor, inBranchView, type BranchView } from "@/lib/branch-view";
import { groupDashboardSales, summarizeDashboard, type DashboardSummary } from "@/lib/dashboard";
import { costOfGoods, lowCount } from "@/lib/inventory";
import type { SalesPoint, SalesView } from "@/lib/types";
import { readBranches } from "./branches";
import { readInventory } from "./inventory";
import { readPaymentMethods } from "./payment-methods";
import { getSalesInRange } from "./sales";

export type { DashboardSummary };

// cache(): StatsGrid and PaymentTypes both ask for the summary. Within one
// page request, the second call gets the first one's answer.
// `branch` = the branch shown (lib/branch-view.ts), or "all".
// Cost of Goods Used and Low Stock come from Inventory, for the same branch
// (all branches: every branch) and days.
export const getDashboardSummary = cache(async (from: string, to: string, branch: BranchView): Promise<DashboardSummary> => {
  const [sales, inventory, branches, methods] = await Promise.all([
    getSalesInRange(from, to),
    readInventory(),
    readBranches(),
    readPaymentMethods(),
  ]);
  return summarizeDashboard(sales.filter(inBranchView(branch)), {
    costOfGoods: costOfGoods(inventory.changes, branch === "all" ? "all" : [branch], from, to),
    lowStock: lowCount(inventory, branchIdsFor(branch, branches, [])),
    lowStockHref: `/inventory?${new URLSearchParams({ branch: String(branch), low: "1" })}`,
  }, methods);
});

export async function getSalesByDate(from: string, to: string, view: SalesView, branch: BranchView): Promise<SalesPoint[]> {
  return groupDashboardSales((await getSalesInRange(from, to)).filter(inBranchView(branch)), { from, to }, view);
}
