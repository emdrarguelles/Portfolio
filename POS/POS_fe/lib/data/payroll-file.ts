// data/payroll.json — TEMPORARY STORE (see lib/data/store.ts). Server only.
// Kept apart from lib/data/payroll.ts so the time clock can check for closed
// cut-offs without importing the payroll loader (which imports the time clock).
//   marks    — approved OT and Absent / Leave per person per day
//   closures — every close (with its saved copy) and reopen, never deleted
//   extras   — the four amounts typed on a payslip, per person per cut-off (P5c)
import type { ClosedCutoff, DayMark, Stamp } from "@/lib/payroll";
import type { PayExtras } from "@/lib/payslip";
import { closedCutoffOn } from "@/lib/payroll";
import { formatShortDay } from "@/lib/date";
import { dataFile, readJson } from "./store";

/** Typed payslip amounts for one person and one cut-off (`from` = its first day) */
export type PayExtrasRow = PayExtras & Stamp & { staffId: string; from: string };

export type PayrollFile = { marks: DayMark[]; closures: ClosedCutoff[]; extras?: PayExtrasRow[] };

export const PAYROLL_FILE = dataFile("payroll.json");

export const readPayroll = () => readJson<PayrollFile>(PAYROLL_FILE, { marks: [], closures: [], extras: [] });

/** For the time clock: "That day is in a closed cut-off…" or null. */
export async function closedDayProblem(dates: (string | null)[]): Promise<string | null> {
  const { closures } = await readPayroll();
  for (const date of dates) {
    if (!date) continue;
    const closed = closedCutoffOn(closures, date);
    if (closed) {
      return `The pay period ${formatShortDay(closed.from)} – ${formatShortDay(closed.to)}, ${closed.to.slice(0, 4)} is closed in Payroll. A manager must reopen it there before changing time records on those days.`;
    }
  }
  return null;
}
