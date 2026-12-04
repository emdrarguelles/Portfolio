// Reads the dashboard's URL (?from=…&to=…&view=…) into safe values.
// Not a route file, so Next.js ignores it; page.tsx imports it.
//
// The date rules (fallbacks, swap, 366-day cap) live in lib/date-range.ts,
// shared with Transactions. An unknown view falls back to hourly.
import { firstParam, parseDateRange, type RawSearchParams } from "@/lib/date-range";
import { getShopToday } from "@/lib/date";
import type { SalesView } from "@/lib/types";

export { MAX_RANGE_DAYS } from "@/lib/date-range";

export const VIEWS: readonly SalesView[] = ["hourly", "daily", "monthly"];

export type DashboardParams = {
  from: string;
  to: string;
  view: SalesView;
};

export function parseDashboardParams(
  raw: RawSearchParams,
  today: string = getShopToday(),
): DashboardParams {
  const { from, to } = parseDateRange(raw, today);
  const rawView = firstParam(raw.view);
  const view: SalesView = VIEWS.includes(rawView as SalesView) ? (rawView as SalesView) : "hourly";
  return { from, to, view };
}
