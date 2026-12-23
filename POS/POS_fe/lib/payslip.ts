// Payslip numbers (P5b, locked 2026-12-03): one person's earnings,
// deductions and Total Pay for one cut-off, from their payroll days
// (lib/payroll.ts) and pay info (lib/pay-info.ts). Pure: no files, no dates
// of its own. Formulas are the developer's "Payroll Template" sheet plus
// the rest-day rates they gave:
//
// - daily = monthly × 12 ÷ 313 (exact, not the rounded figure on Pay info);
//   hourly = daily ÷ 8
// - Bi-Monthly Basic Pay = monthly ÷ 2; a monthly cut-off (2026-12-04,
//   Edit Cut-off): "Monthly Basic Pay" = the monthly rate (`perMonth`)
// - Overtime (APPROVED hours only) = hourly × rate × hours, rate by day kind:
//   normal 1.25 · regular 2 × 1.3 · special 1.3 × 1.3 · rest 1.3 × 1.3 ·
//   rest + special 1.5 × 1.3 · rest + regular 2 × 1.3 × 1.3
// - Holiday Pay, holidays WORKED that aren't rest days:
//   Regular = daily × days · Special = daily × 0.3 × days
// - Rest Day Pay (its own line), rest days worked, only the EXTRA part
//   (the basic is taken to cover 100%): rest 0.3 · rest + special 0.5 ·
//   rest + regular 1.6 × daily. Those days get no Holiday Pay on top.
// - SSS / PhilHealth / Pag-IBIG = half the monthly amount each cut-off
//   (monthly cut-off: the whole amount)
// - Absences = daily × Absent days (On Leave is paid: not deducted)
// - Tardiness = monthly × 12 ÷ 313 ÷ 480 × late minutes
// - Each line is rounded to centavos; totals add the rounded lines;
//   Total Pay = total earnings − total deductions
//
// P5c (payslip, sample_payslip2): Rest Day Pay prints INSIDE Overtime
// (`overtimeWithRest`); the manager types four amounts per person per
// cut-off (Other Earnings: Allowance, Incentives, Misc.; Deductions: Misc.),
// which count in the totals. The pay date comes with the cut-off
// (lib/cutoff-settings.ts; the shop's: 15th for 26–10, 30th for 11–25).
import { readMoney, WORK_DAYS_A_YEAR, type PayFields } from "./pay-info";
import type { DayKind, PayrollDay } from "./payroll";

/** The four amounts typed on a payslip (Other Earnings + deduction Misc.) */
export type PayExtras = {
  allowance: number;
  incentives: number;
  miscEarning: number;
  miscDeduction: number;
};

export const NO_EXTRAS: PayExtras = { allowance: 0, incentives: 0, miscEarning: 0, miscDeduction: 0 };

export const EXTRA_FIELDS = ["allowance", "incentives", "miscEarning", "miscDeduction"] as const;

export const EXTRA_LABEL: Record<keyof PayExtras, string> = {
  allowance: "Allowance",
  incentives: "Incentives",
  miscEarning: "Misc. (earnings)",
  miscDeduction: "Misc. (deductions)",
};

/** Checks one typed amount: "" = 0; digits and one dot, up to ₱1,000,000. */
export function checkExtraAmount(
  field: unknown,
  raw: unknown,
): { ok: true; field: keyof PayExtras; amount: number } | { ok: false; error: string } {
  if (!EXTRA_FIELDS.includes(field as keyof PayExtras)) return { ok: false, error: "Reload the page and try again." };
  const text = typeof raw === "string" ? raw.trim() : raw;
  const amount = text === "" ? 0 : readMoney(text);
  if (amount === null) {
    return {
      ok: false,
      error: `${EXTRA_LABEL[field as keyof PayExtras]}: type an amount in pesos, like 500 or 500.50 (up to ₱1,000,000).`,
    };
  }
  return { ok: true, field: field as keyof PayExtras, amount: centavos(amount) };
}

/** The payslip's Basic pay line: "Bi-Monthly Basic Pay" or "Monthly Basic Pay" */
export const basicPayLabel = (perMonth: 1 | 2 | undefined) =>
  perMonth === 1 ? "Monthly Basic Pay" : "Bi-Monthly Basic Pay";

export const OT_RATE: Record<DayKind, number> = {
  normal: 1.25,
  regular: 2 * 1.3,
  special: 1.3 * 1.3,
  rest: 1.3 * 1.3,
  rest_special: 1.5 * 1.3,
  rest_regular: 2 * 1.3 * 1.3,
};

export type RestKind = "rest" | "rest_special" | "rest_regular";

/** Extra share of the daily rate for a rest day worked */
export const REST_EXTRA: Record<RestKind, number> = { rest: 0.3, rest_special: 0.5, rest_regular: 1.6 };

/** Extra share of the daily rate for a holiday worked (not a rest day) */
export const HOLIDAY_EXTRA = { regular: 1, special: 0.3 } as const;

/** Minutes in a work day, for Tardiness */
const DAY_MINUTES = 480;

/** Round to centavos, half up (avoids 1.005 → 1.00 from binary floats) */
export function centavos(amount: number): number {
  return Math.round(Number((amount * 100).toPrecision(12))) / 100;
}

const sum = (values: number[]) => centavos(values.reduce((t, v) => t + v, 0));

export type PayslipNumbers = {
  /** Cut-offs a month (2 = Bi-Monthly Basic Pay) */
  perMonth: 1 | 2;
  monthly: number;
  /** Exact (not rounded): used in every formula */
  daily: number;
  hourly: number;

  basic: number;
  /** Approved OT hours by day kind (only kinds with any) */
  otHours: Partial<Record<DayKind, number>>;
  overtime: number;
  holidayRegularDays: number;
  holidayRegular: number;
  holidaySpecialDays: number;
  holidaySpecial: number;
  /** Rest days worked by kind (only kinds with any) */
  restDays: Partial<Record<RestKind, number>>;
  restDayPay: number;
  /** The payslip's Overtime line: overtime + Rest Day Pay */
  overtimeWithRest: number;
  extras: PayExtras;
  totalEarnings: number;

  sss: number;
  philhealth: number;
  pagibig: number;
  absentDays: number;
  absences: number;
  lateMinutes: number;
  tardiness: number;
  totalDeductions: number;

  totalPay: number;
};

const isRest = (k: DayKind): k is RestKind => k === "rest" || k === "rest_special" || k === "rest_regular";

export function payslipNumbers(
  days: PayrollDay[],
  pay: PayFields,
  extras: PayExtras = NO_EXTRAS,
  /** Cut-offs a month: 2 = twice a month (÷ 2), 1 = monthly */
  perMonth: 1 | 2 = 2,
): PayslipNumbers {
  const monthly = pay.monthlyRate;
  const daily = (monthly * 12) / WORK_DAYS_A_YEAR;
  const hourly = daily / 8;

  const otHours: Partial<Record<DayKind, number>> = {};
  const restDays: Partial<Record<RestKind, number>> = {};
  let holidayRegularDays = 0;
  let holidaySpecialDays = 0;
  let absentDays = 0;
  let lateMinutes = 0;

  for (const d of days) {
    if (d.approvedOt > 0) otHours[d.kind] = (otHours[d.kind] ?? 0) + d.approvedOt;
    if (d.attendance === "absent") absentDays++;
    if (d.attendance !== "present") continue;
    lateMinutes += d.late ?? 0;
    if (isRest(d.kind)) restDays[d.kind] = (restDays[d.kind] ?? 0) + 1;
    else if (d.kind === "regular") holidayRegularDays++;
    else if (d.kind === "special") holidaySpecialDays++;
  }

  const basic = centavos(monthly / perMonth);
  const overtime = centavos(
    (Object.entries(otHours) as [DayKind, number][]).reduce((t, [kind, h]) => t + hourly * OT_RATE[kind] * h, 0),
  );
  const holidayRegular = centavos(daily * HOLIDAY_EXTRA.regular * holidayRegularDays);
  const holidaySpecial = centavos(daily * HOLIDAY_EXTRA.special * holidaySpecialDays);
  const restDayPay = centavos(
    (Object.entries(restDays) as [RestKind, number][]).reduce((t, [kind, n]) => t + daily * REST_EXTRA[kind] * n, 0),
  );
  const totalEarnings = sum([
    basic,
    overtime,
    holidayRegular,
    holidaySpecial,
    restDayPay,
    extras.allowance,
    extras.incentives,
    extras.miscEarning,
  ]);

  const sss = centavos(pay.sss / perMonth);
  const philhealth = centavos(pay.philhealth / perMonth);
  const pagibig = centavos(pay.pagibig / perMonth);
  const absences = centavos(daily * absentDays);
  const tardiness = centavos(((monthly * 12) / WORK_DAYS_A_YEAR / DAY_MINUTES) * lateMinutes);
  const totalDeductions = sum([sss, philhealth, pagibig, absences, tardiness, extras.miscDeduction]);

  return {
    perMonth,
    monthly,
    daily,
    hourly,
    basic,
    otHours,
    overtime,
    holidayRegularDays,
    holidayRegular,
    holidaySpecialDays,
    holidaySpecial,
    restDays,
    restDayPay,
    overtimeWithRest: centavos(overtime + restDayPay),
    extras,
    totalEarnings,
    sss,
    philhealth,
    pagibig,
    absentDays,
    absences,
    lateMinutes,
    tardiness,
    totalDeductions,
    totalPay: centavos(totalEarnings - totalDeductions),
  };
}
