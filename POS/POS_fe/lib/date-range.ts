// Reads ?from=…&to=… from a page's URL into a safe date range.
// Shared by the Dashboard and Transactions so both treat bad URLs the same:
//   - missing or not a real date  → today (Manila); a bad `to` → same as `from`
//   - `from` after `to`           → the two are swapped
//   - more than 366 days          → `to` is cut to 366 days from `from`
import { addDays, daysBetween, getShopToday, isValidDateString } from "./date";
import type { DateRange } from "./types";

export const MAX_RANGE_DAYS = 366;

export type RawSearchParams = Record<string, string | string[] | undefined>;

/** ?a=1&a=2 arrives as an array; use the first one. */
export function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function parseDateRange(raw: RawSearchParams, today: string = getShopToday()): DateRange {
  const rawFrom = firstParam(raw.from);
  const rawTo = firstParam(raw.to);

  let from = isValidDateString(rawFrom) ? rawFrom : today;
  let to = isValidDateString(rawTo) ? rawTo : from;

  if (from > to) [from, to] = [to, from]; // YYYY-MM-DD strings sort like dates

  if (daysBetween(from, to) + 1 > MAX_RANGE_DAYS) {
    to = addDays(from, MAX_RANGE_DAYS - 1);
  }
  return { from, to };
}
