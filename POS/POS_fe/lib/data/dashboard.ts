// Dashboard data — REAL SALES from data/sales.json (via lib/data/sales.ts).
//
// Server only. The adding up lives in lib/dashboard.ts (same counting as
// Transactions). In Phase 9 getSalesInRange becomes a backend call; the
// pages that call these functions don't change.
//
// (Until 2026-12-03 this file made up sample sales with fake delays.)
import { cache } from "react";
import { groupDashboardSales, summarizeDashboard, type DashboardSummary } from "@/lib/dashboard";
import type { SalesPoint, SalesView } from "@/lib/types";
import { getSalesInRange } from "./sales";

export type { DashboardSummary };

// cache(): StatsGrid and PaymentTypes both ask for the summary. Within one
// page request, the second call gets the first one's answer.
export const getDashboardSummary = cache(async (from: string, to: string): Promise<DashboardSummary> => {
  return summarizeDashboard(await getSalesInRange(from, to));
});

export async function getSalesByDate(from: string, to: string, view: SalesView): Promise<SalesPoint[]> {
  return groupDashboardSales(await getSalesInRange(from, to), { from, to }, view);
}
