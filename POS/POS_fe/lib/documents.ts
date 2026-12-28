// Documents (managers): 13th-month and final-pay payslips (locked
// 2026-12-03). Pure rules: no files. Layout = the developer's
// reference/sample_payslip.pdf (final pay).
//
// - Pro-rated 13th month: lines typed as monthly rate × months; each line =
//   rate × months ÷ 12 (centavos); months up to 2 decimals, all lines ≤ 12.
// - 13th-month payslip: only those lines (under Other Earnings), everything
//   else ₱0.00. One per person per year.
// - Final pay: optionally the last CLOSED cut-off's payslip numbers copied
//   in (Basic, Overtime incl. Rest Day Pay, Holiday Pay, Allowance,
//   Incentives, Misc., SSS / PAGIBIG / PHILHEALTH, Absences, Tardiness,
//   Misc. deduction), plus typed 13th-month lines, plus Unused SIL = days ×
//   daily rate (monthly × 12 ÷ 313, of the picked cut-off's saved rate, else
//   the current Pay info), plus a typed Misc. deduction added to the
//   cut-off's. One per person. That cut-off's own payslip is then blocked
//   from printing (no double pay).
import { isValidDateString } from "./date";
import { readMoney, WORK_DAYS_A_YEAR } from "./pay-info";
import type { PayFields } from "./pay-info";
import { activeClosure, type ClosedCutoff, type Stamp } from "./payroll";
import { centavos, NO_EXTRAS, payslipNumbers, type PayExtras, type PayslipNumbers } from "./payslip";

export type ThirteenthLine = { rate: number; months: number };

export type DocStamps = { created: Stamp; updated: Stamp };

export type ThirteenthDoc = DocStamps & {
  staffId: string;
  year: number;
  /** "YYYY-MM-DD" */
  releaseDate: string;
  lines: ThirteenthLine[];
};

export type FinalPayDoc = DocStamps & {
  staffId: string;
  releaseDate: string;
  /** First day of the last cut-off included, or null = none */
  cutoffFrom: string | null;
  lines: ThirteenthLine[];
  silDays: number;
  miscDeduction: number;
};

export const MONTHS_MAX = 12;
export const SIL_DAYS_MAX = 60;
export const LINES_MAX = 6;

/** One pro-rated 13th-month line: rate × months ÷ 12 */
export const thirteenthAmount = (line: ThirteenthLine) => centavos((line.rate * line.months) / 12);

/** Label on the payslip, like the sample: "Pro-rated 13mth @ ₱15,000" (centavos kept when not whole) */
export function thirteenthLabel(line: ThirteenthLine, peso: (n: number) => string): string {
  return `Pro-rated 13mth @ ${peso(line.rate).replace(/\.00$/, "")}`;
}

/** The daily rate for Unused SIL (exact) */
export const silDaily = (monthly: number) => (monthly * 12) / WORK_DAYS_A_YEAR;

export const silAmount = (days: number, monthly: number) => centavos(days * silDaily(monthly));

type Checked<T> = { ok: true; value: T } | { ok: false; error: string };

/** "2026-12-20" */
export function checkReleaseDate(raw: unknown): Checked<string> {
  return isValidDateString(raw) ? { ok: true, value: raw } : { ok: false, error: "Pick the release date." };
}

/** A number with up to 2 decimals, from min to max */
function readSmall(raw: unknown, max: number): number | null {
  const text = typeof raw === "number" ? String(raw) : typeof raw === "string" ? raw.trim() : "";
  if (!/^(\d+(\.\d{0,2})?|\.\d{1,2})$/.test(text)) return null;
  const n = Number(text);
  return n <= max ? n : null;
}

/** Typed 13th-month lines. `needOne`: the 13th-month payslip needs at least one line. */
export function checkThirteenthLines(raw: unknown, needOne: boolean): Checked<ThirteenthLine[]> {
  if (!Array.isArray(raw)) return { ok: false, error: "Reload the page and try again." };
  // Fully blank rows are ignored
  const rows = raw.filter(
    (r) =>
      r &&
      typeof r === "object" &&
      (String((r as { rate?: unknown }).rate ?? "").trim() !== "" ||
        String((r as { months?: unknown }).months ?? "").trim() !== ""),
  ) as { rate: unknown; months: unknown }[];
  if (rows.length > LINES_MAX) return { ok: false, error: `Use at most ${LINES_MAX} lines.` };
  if (needOne && rows.length === 0) return { ok: false, error: "Add at least one line: monthly rate and months." };
  const lines: ThirteenthLine[] = [];
  for (const [i, r] of rows.entries()) {
    const rate = readMoney(r.rate);
    if (rate === null || rate <= 0) return { ok: false, error: `Line ${i + 1}: type the monthly rate, like 15000.` };
    const months = readSmall(r.months, MONTHS_MAX);
    if (months === null || months <= 0) {
      return { ok: false, error: `Line ${i + 1}: type the months at that rate, from 0.01 to ${MONTHS_MAX}.` };
    }
    lines.push({ rate, months });
  }
  const total = lines.reduce((t, l) => t + l.months, 0);
  if (total > MONTHS_MAX + 1e-9) {
    return { ok: false, error: `The months add up to ${Math.round(total * 100) / 100}; a year has ${MONTHS_MAX}.` };
  }
  return { ok: true, value: lines };
}

export function checkSilDays(raw: unknown): Checked<number> {
  const text = typeof raw === "string" ? raw.trim() : raw;
  if (text === "" || text === undefined) return { ok: true, value: 0 };
  const days = readSmall(text, SIL_DAYS_MAX);
  return days === null
    ? { ok: false, error: `Unused SIL: type the days, from 0 to ${SIL_DAYS_MAX} (like 5 or 2.5).` }
    : { ok: true, value: days };
}

export function checkMoneyOrZero(raw: unknown, label: string): Checked<number> {
  const text = typeof raw === "string" ? raw.trim() : raw;
  if (text === "" || text === undefined) return { ok: true, value: 0 };
  const n = readMoney(text);
  return n === null
    ? { ok: false, error: `${label}: type an amount in pesos, like 500 or 500.50.` }
    : { ok: true, value: centavos(n) };
}

// ---------- Numbers for the shared payslip layout ----------

export type OtherLine = { label: string; amount: number };

/** Everything the shared payslip sheet prints */
export type DocPayslipNumbers = {
  /** Cut-offs a month of the copied cut-off (labels Basic pay); missing = 2 */
  perMonth?: 1 | 2;
  basic: number;
  overtime: number;
  holidayRegular: number;
  holidaySpecial: number;
  other: OtherLine[];
  sss: number;
  pagibig: number;
  philhealth: number;
  absences: number;
  tardiness: number;
  miscDeduction: number;
  totalEarnings: number;
  totalDeductions: number;
  /** Total Pay = earnings − deductions */
  totalPay: number;
};

const sum = (values: number[]) => centavos(values.reduce((t, v) => t + v, 0));

function finish(n: Omit<DocPayslipNumbers, "totalEarnings" | "totalDeductions" | "totalPay">): DocPayslipNumbers {
  const totalEarnings = sum([n.basic, n.overtime, n.holidayRegular, n.holidaySpecial, ...n.other.map((o) => o.amount)]);
  const totalDeductions = sum([n.sss, n.pagibig, n.philhealth, n.absences, n.tardiness, n.miscDeduction]);
  return { ...n, totalEarnings, totalDeductions, totalPay: centavos(totalEarnings - totalDeductions) };
}

const ZERO = {
  basic: 0,
  overtime: 0,
  holidayRegular: 0,
  holidaySpecial: 0,
  sss: 0,
  pagibig: 0,
  philhealth: 0,
  absences: 0,
  tardiness: 0,
  miscDeduction: 0,
};

export function thirteenthNumbers(lines: ThirteenthLine[], peso: (n: number) => string): DocPayslipNumbers {
  return finish({
    ...ZERO,
    other: lines.map((l) => ({ label: thirteenthLabel(l, peso), amount: thirteenthAmount(l) })),
  });
}

/**
 * Final pay. `cutoff` = the picked closed cut-off's payslip numbers (null =
 * none). `silMonthly` = the monthly rate for Unused SIL.
 */
export function finalPayNumbers(
  doc: Pick<FinalPayDoc, "lines" | "silDays" | "miscDeduction">,
  cutoff: PayslipNumbers | null,
  silMonthly: number,
  peso: (n: number) => string,
): DocPayslipNumbers {
  const other: OtherLine[] = [];
  if (cutoff) {
    other.push(
      { label: "Allowance", amount: cutoff.extras.allowance },
      { label: "Incentives", amount: cutoff.extras.incentives },
      { label: "Misc.", amount: cutoff.extras.miscEarning },
    );
  }
  for (const l of doc.lines) other.push({ label: thirteenthLabel(l, peso), amount: thirteenthAmount(l) });
  if (doc.silDays > 0) {
    other.push({
      label: `${doc.silDays} ${doc.silDays === 1 ? "day" : "days"} SIL`,
      amount: silAmount(doc.silDays, silMonthly),
    });
  }
  return finish({
    perMonth: cutoff?.perMonth,
    basic: cutoff?.basic ?? 0,
    overtime: cutoff?.overtimeWithRest ?? 0,
    holidayRegular: cutoff?.holidayRegular ?? 0,
    holidaySpecial: cutoff?.holidaySpecial ?? 0,
    other,
    sss: cutoff?.sss ?? 0,
    pagibig: cutoff?.pagibig ?? 0,
    philhealth: cutoff?.philhealth ?? 0,
    absences: cutoff?.absences ?? 0,
    tardiness: cutoff?.tardiness ?? 0,
    miscDeduction: centavos((cutoff?.extras.miscDeduction ?? 0) + doc.miscDeduction),
  });
}

/** Staff ids whose final pay includes this cut-off (their cut-off payslip must not print) */
export function paidInFinalPay(docs: FinalPayDoc[], cutoffFrom: string): Set<string> {
  return new Set(docs.filter((d) => d.cutoffFrom === cutoffFrom).map((d) => d.staffId));
}

// ---------- Picking ----------

/**
 * The Documents page's "Document type" list, in dropdown order. Only types
 * that are built (COE, Employment Contract come later). Keys go in ?type=.
 */
export const DOC_TYPES = [
  { key: "13th-month", label: "13th Month" },
  { key: "last-payslip", label: "Last Payslip" },
] as const;

export type DocType = (typeof DOC_TYPES)[number]["key"];

/** ?type=… → a known type; anything else → the first (13th Month) */
export function pickDocType(raw: unknown): DocType {
  return DOC_TYPES.find((t) => t.key === raw)?.key ?? DOC_TYPES[0].key;
}

export const YEAR_MIN = 2020;

/** ?year=2026 → 2026; anything else (or before 2020 / after next year) → this year */
export function pickYear(raw: unknown, today: string): number {
  const thisYear = Number(today.slice(0, 4));
  const n = typeof raw === "string" && /^\d{4}$/.test(raw) ? Number(raw) : NaN;
  return n >= YEAR_MIN && n <= thisYear + 1 ? n : thisYear;
}

/** A year for saving: whole number, 2020 to next year */
export function checkYear(raw: unknown, today: string): Checked<number> {
  const thisYear = Number(today.slice(0, 4));
  return typeof raw === "number" && Number.isInteger(raw) && raw >= YEAR_MIN && raw <= thisYear + 1
    ? { ok: true, value: raw }
    : { ok: false, error: "Reload the page and try again." };
}

/** This person's cut-offs that are closed now (reopened ones left out), latest first */
export function closedCutoffsFor(closures: ClosedCutoff[], staffId: string): ClosedCutoff[] {
  return [...new Set(closures.map((c) => c.from))]
    .map((from) => activeClosure(closures, from))
    .filter((c): c is ClosedCutoff => c !== null && c.people.some((p) => p.id === staffId))
    .sort((a, b) => b.from.localeCompare(a.from));
}

/**
 * One person's payslip numbers from a closed cut-off's saved copy, exactly
 * as its own payslip shows them: its saved pay info (else `currentPay`) and
 * typed amounts (else `liveExtras`, for cut-offs closed before those were
 * saved). null = not in that cut-off, or no pay info at all.
 */
export function cutoffSlip(
  closure: ClosedCutoff,
  staffId: string,
  currentPay: PayFields | undefined,
  liveExtras: PayExtras | undefined,
): { numbers: PayslipNumbers; pay: PayFields } | null {
  const person = closure.people.find((p) => p.id === staffId);
  const pay = closure.pay?.[staffId] ?? currentPay;
  if (!person || !pay) return null;
  const extras = closure.extras ? (closure.extras[staffId] ?? NO_EXTRAS) : (liveExtras ?? NO_EXTRAS);
  return { numbers: payslipNumbers(person.days, pay, extras, closure.perMonth ?? 2), pay };
}
