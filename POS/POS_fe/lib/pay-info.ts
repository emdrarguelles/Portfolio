// Pay info (P5a): what a payslip needs about each person. Rules only (no
// file access), so the browser form and the server use the same checks.
// Managers only (Payroll). Salaries are sensitive: they live only in
// data/pay-info.json (git-ignored) and show only under Payroll.
//
// - Full name is what the payslip prints; the POS name (sign-in, cards,
//   receipts) doesn't change.
// - Money is monthly, in pesos, up to 2 decimals. SSS, PhilHealth and
//   Pag-IBIG are the monthly amounts from the developer's sheet; how they
//   split per cut-off is decided in P5b.
// - Every save keeps who, when and what changed (old → new). Nothing is
//   deleted.
import { SHOP_WORDS, type ShopWords } from "./shop-words";
import { formatPeso } from "./format";
import type { StaffRef } from "./staff-rules";

export const FULL_NAME_MAX = 80;
export const POSITION_MAX = 60;
export const MONEY_MAX = 1_000_000;
/** Working days a year in the developer's sheet: daily = monthly × 12 ÷ 313 */
export const WORK_DAYS_A_YEAR = 313;

export type PayFields = {
  fullName: string;
  position: string;
  monthlyRate: number;
  sss: number;
  philhealth: number;
  pagibig: number;
};

export type PayField = keyof PayFields;

export const PAY_FIELD_LABEL: Record<PayField, string> = {
  fullName: "Full name",
  position: "Position",
  monthlyRate: "Monthly rate",
  sss: "SSS",
  philhealth: "PhilHealth",
  pagibig: "Pag-IBIG",
};

export const MONEY_FIELDS: PayField[] = ["monthlyRate", "sss", "philhealth", "pagibig"];

export type PayChange = { field: PayField; from: string | number | null; to: string | number };

export type PayEdit = { at: string; by: StaffRef; changes: PayChange[] };

export type PayInfo = PayFields & {
  staffId: string;
  /** Oldest first; the first entry is when it was first set */
  history: PayEdit[];
};

/**
 * What an amount box keeps while typing: digits and one dot, at most 2
 * decimals and 7 whole digits. Anything else (letters, signs, a second dot)
 * is dropped as it's typed or pasted. "15,000.505" → "15000.50".
 */
export function moneyTyping(value: string): string {
  const cleaned = value.replace(/[^\d.]/g, "");
  const dot = cleaned.indexOf(".");
  const whole = (dot === -1 ? cleaned : cleaned.slice(0, dot)).slice(0, 7);
  return dot === -1
    ? whole
    : `${whole}.${cleaned
        .slice(dot + 1)
        .replace(/\./g, "")
        .slice(0, 2)}`;
}

/** Daily rate for checking: monthly × 12 ÷ 313, to centavos */
export function dailyRate(monthly: number): number {
  return Math.round(((monthly * 12) / WORK_DAYS_A_YEAR) * 100) / 100;
}

const tidy = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "");

/**
 * "12,500.50" / "12500.5" / 12500.5 → 12500.5; "12." → 12; ".5" → 0.5
 * (both can be left in the box while typing); null if not a valid amount.
 */
export function readMoney(v: unknown): number | null {
  const text = typeof v === "number" ? String(v) : typeof v === "string" ? v.replace(/[,\s₱]/g, "") : "";
  if (!/^(\d+(\.\d{0,2})?|\.\d{1,2})$/.test(text)) return null;
  const n = Number(text);
  return n <= MONEY_MAX ? n : null;
}

/** Checks a form's values. Monthly rate must be above 0; deductions may be 0. */
export function checkPayFields(
  raw: unknown,
  words: ShopWords = SHOP_WORDS.laundry,
): { ok: true; fields: PayFields } | { ok: false; error: string } {
  const r = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  const fullName = tidy(r.fullName);
  if (fullName.length < 2) return { ok: false, error: "Type the full name as it should print on the payslip." };
  if (fullName.length > FULL_NAME_MAX)
    return { ok: false, error: `Keep the full name under ${FULL_NAME_MAX} characters.` };
  const position = tidy(r.position);
  if (position.length < 2) return { ok: false, error: `Type the position (e.g. ${words.position}).` };
  if (position.length > POSITION_MAX)
    return { ok: false, error: `Keep the position under ${POSITION_MAX} characters.` };

  const money: Partial<PayFields> = {};
  for (const field of MONEY_FIELDS) {
    const n = readMoney(r[field]);
    if (n === null) {
      return {
        ok: false,
        error: `${PAY_FIELD_LABEL[field]}: type an amount in pesos, e.g. 12500 or 12500.50 (0 if none).`,
      };
    }
    (money as Record<string, number>)[field] = n;
  }
  if (money.monthlyRate! <= 0) return { ok: false, error: "Monthly rate must be more than ₱0." };
  return { ok: true, fields: { fullName, position, ...(money as Omit<PayFields, "fullName" | "position">) } };
}

/** What a save changes, field by field (empty = nothing). `before` null = first time. */
export function payChanges(before: PayFields | null, next: PayFields): PayChange[] {
  const fields = Object.keys(PAY_FIELD_LABEL) as PayField[];
  return fields
    .filter((f) => !before || before[f] !== next[f])
    .map((f) => ({ field: f, from: before ? before[f] : null, to: next[f] }));
}

/** "Monthly rate ₱15,000.00 → ₱16,000.00" (money formatted, text quoted) */
export function payChangeText(c: PayChange): string {
  const show = (v: string | number | null) =>
    v === null ? "(not set)" : MONEY_FIELDS.includes(c.field) ? formatPeso(Number(v)) : `"${v}"`;
  return c.from === null
    ? `${PAY_FIELD_LABEL[c.field]} ${show(c.to)}`
    : `${PAY_FIELD_LABEL[c.field]} ${show(c.from)} → ${show(c.to)}`;
}
