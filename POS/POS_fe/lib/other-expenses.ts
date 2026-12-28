// Reports → Other expenses (2026-12-13, decision 0039): costs that don't go
// through Cash Drawer (bookkeeping fee, registration, rent, rice subsidy…),
// typed in by a Super Admin. Plain rules (no files), shared by the browser,
// the server (lib/data/other-expenses.ts) and the check scripts.
// - One-off: a date (not after today), a branch or Whole business, a name,
//   an amount over ₱0.
// - Removing keeps the record, marked with who, when and why; it no longer
//   counts anywhere.
// - In the P&L: a branch's own on that branch and on All branches; Whole
//   business only on All branches.
import { roundMoney } from "./cart";
import type { BranchView } from "./branch-view";
import { isValidDateString } from "./date";
import type { StaffRef } from "./staff-rules";

export const OTHER_NAME_MAX = 60;
export const OTHER_AMOUNT_MAX = 10_000_000;
export const REMOVE_REASON_MIN = 3;
export const REMOVE_REASON_MAX = 200;

/** The Branch box's value for "Whole business" */
export const WHOLE_BUSINESS = "whole";
export const WHOLE_BUSINESS_LABEL = "Whole business";

export type Stamp = { at: string; by: StaffRef };

export type OtherExpense = {
  id: string;
  /** "YYYY-MM-DD": the day it counts on */
  date: string;
  /** null = Whole business */
  branchId: number | null;
  name: string;
  amount: number;
  added: Stamp;
  /** The last edit; null = never edited */
  edited: Stamp | null;
  removed: (Stamp & { reason: string }) | null;
  /** From an uploaded file (decision 0040): the file's tag, shown only */
  tag?: "Cash" | "Non-Cash";
  /** From an uploaded file: that upload's id (OtherImport) */
  importId?: string;
  /** Its section (ExpenseSection id); missing = Other */
  sectionId?: string;
  /** Your own order inside its section (lib/expense-order.ts); missing = never moved: oldest date first, before moved rows */
  position?: number;
};

// ---------- Sections (Reports → Expenses, decision 0041) ----------

export type ExpenseSection = { id: string; name: string };

/** "Other": always there (can be renamed, never removed); expenses without a section are in it */
export const OTHER_SECTION_ID = "other";
export const SECTION_NAME_MAX = 40;

/** The list a new shop starts with (a standard P&L list) */
export const DEFAULT_SECTIONS: ExpenseSection[] = [
  { id: "direct-labor", name: "Direct labor" },
  { id: "direct-materials", name: "Direct materials & supplies" },
  { id: "rent-utilities", name: "Rent & utilities" },
  { id: "salaries-office", name: "Salaries & benefits (office)" },
  { id: "taxes-permits", name: "Taxes, permits & registration" },
  { id: "professional-fees", name: "Professional fees (bookkeeping)" },
  { id: "repairs", name: "Repairs & maintenance" },
  { id: "transport", name: "Transport & delivery" },
  { id: OTHER_SECTION_ID, name: "Other" },
];

export const sectionOf = (e: Pick<OtherExpense, "sectionId">) => e.sectionId ?? OTHER_SECTION_ID;

/** Why a section name can't be used, or null. `exceptId`: the section being renamed. */
export function sectionNameProblem(
  raw: unknown,
  sections: readonly ExpenseSection[],
  exceptId?: string,
): string | null {
  const name = tidy(raw);
  if (!name) return "Type the section's name, e.g. Marketing.";
  if (name.length > SECTION_NAME_MAX) return `Keep the name to ${SECTION_NAME_MAX} letters or fewer.`;
  if (sections.some((x) => x.id !== exceptId && x.name.toLowerCase() === name.toLowerCase())) {
    return `There is already a section called ${name}.`;
  }
  return null;
}

/** A new section's id from its name: "Marketing & ads" → "marketing-ads" (made unique) */
export function newSectionId(name: string, sections: readonly ExpenseSection[]): string {
  const base =
    tidy(name)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "section";
  let id = base;
  for (let n = 2; sections.some((x) => x.id === id); n++) id = `${base}-${n}`;
  return id;
}

/** Why a section can't be removed, or null. `inUse`: counted expenses in it. */
export function removeSectionProblem(id: string, inUse: number): string | null {
  if (id === OTHER_SECTION_ID) return "Other can't be removed: expenses without a section go there. You can rename it.";
  if (inUse > 0)
    return `${inUse} expense${inUse === 1 ? " is" : "s are"} in this section. Move ${inUse === 1 ? "it" : "them"} to another section first.`;
  return null;
}

// ---------- Expenses sheet rows (Reports → Expenses) ----------

/** One row of the sheet as typed: every value a string */
export type SheetFields = { section: string; date: string; branch: string; name: string; amount: string; tag: string };

export type CheckedSheetRow = CheckedOtherExpense & { sectionId: string; tag: "Cash" | "Non-Cash" | null };

/** Checks one sheet row: the same rules as + Add expense, plus a section from the list and a tag (blank, Cash, Non-Cash). */
export function checkSheetRow(
  fields: Partial<SheetFields>,
  today: string,
  branchIds: readonly number[],
  sectionIds: readonly string[],
): { ok: true; value: CheckedSheetRow } | { ok: false; error: string } {
  const section = tidy(fields.section);
  if (!sectionIds.includes(section)) return { ok: false, error: "Pick a section." };
  const tagText = tidy(fields.tag);
  const tag = tagText === "" ? null : tagText === "Cash" || tagText === "Non-Cash" ? tagText : undefined;
  if (tag === undefined) return { ok: false, error: "Pick Cash, Non-Cash or leave the tag blank." };
  const checked = checkOtherExpense(
    { date: fields.date, branch: fields.branch, name: fields.name, amount: fields.amount },
    today,
    branchIds,
  );
  if (!checked.ok) return checked;
  return { ok: true, value: { ...checked.value, sectionId: section, tag } };
}

/** One uploaded file (Reports → Upload file) */
export type OtherImport = {
  id: string;
  fileName: string;
  /** null = Whole business */
  branchId: number | null;
  count: number;
  added: Stamp;
  /** "Remove this upload": all its expenses were marked removed */
  removed: (Stamp & { reason: string }) | null;
};

/** File names as shown: no folders, at most 80 letters */
export const tidyFileName = (v: unknown) =>
  (typeof v === "string" ? v.split(/[\\/]/).pop()!.trim() : "").slice(0, 80) || "upload.csv";

export type OtherExpenseInput = { date: unknown; branch: unknown; name: unknown; amount: unknown };

export type CheckedOtherExpense = { date: string; branchId: number | null; name: string; amount: number };

const tidy = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "");

/** "1,500.50" or 1500.5 → 1500.5; null if not pesos with up to 2 decimals */
function parsePesos(v: unknown): number | null {
  const text =
    typeof v === "number" ? String(v) : typeof v === "string" ? v.trim().replace(/,/g, "").replace(/^₱/, "") : "";
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  return roundMoney(Number(text));
}

/**
 * Checks a new or edited expense. `branchIds`: the branches that exist
 * (hidden ones too, so old expenses can still be edited).
 */
export function checkOtherExpense(
  input: OtherExpenseInput,
  today: string,
  branchIds: readonly number[],
): { ok: true; value: CheckedOtherExpense } | { ok: false; error: string } {
  const date = tidy(input.date);
  if (!isValidDateString(date)) return { ok: false, error: "Pick the date it was paid." };
  if (date > today) return { ok: false, error: "The date can't be after today." };

  let branchId: number | null;
  const branch = tidy(String(input.branch ?? ""));
  if (branch === WHOLE_BUSINESS) branchId = null;
  else if (/^\d+$/.test(branch) && branchIds.includes(Number(branch))) branchId = Number(branch);
  else return { ok: false, error: "Pick a branch or Whole business." };

  const name = tidy(input.name);
  if (!name) return { ok: false, error: "Type what it was for, e.g. Bookkeeping fee." };
  if (name.length > OTHER_NAME_MAX) return { ok: false, error: `Keep the name to ${OTHER_NAME_MAX} letters or fewer.` };

  const amount = parsePesos(input.amount);
  if (amount === null) return { ok: false, error: "Type the amount, e.g. 1500 or 1500.50." };
  if (amount <= 0) return { ok: false, error: "The amount must be more than ₱0." };
  if (amount > OTHER_AMOUNT_MAX) return { ok: false, error: "That amount is too large. Check the number." };

  return { ok: true, value: { date, branchId, name, amount } };
}

/** Why a removal reason can't be used, or null */
export function removeReasonProblem(reason: unknown): string | null {
  const r = tidy(reason);
  if (r.length < REMOVE_REASON_MIN) return "Type why it's being removed, e.g. Typed twice.";
  if (r.length > REMOVE_REASON_MAX) return `Keep the reason to ${REMOVE_REASON_MAX} letters or fewer.`;
  return null;
}

/**
 * Counted expenses in these dates for the Branch picker's choice: one
 * branch = its own only (Whole business left out); All = everything.
 * Newest first.
 */
export function otherExpensesFor(
  list: readonly OtherExpense[],
  from: string,
  to: string,
  view: BranchView,
): OtherExpense[] {
  return list
    .filter((e) => !e.removed && e.date >= from && e.date <= to)
    .filter((e) => view === "all" || e.branchId === view)
    .sort((a, b) => b.date.localeCompare(a.date) || b.added.at.localeCompare(a.added.at));
}

/** Whole business expenses in these dates (for the "left out" note on one branch) */
export function wholeBusinessIn(list: readonly OtherExpense[], from: string, to: string): OtherExpense[] {
  return list.filter((e) => !e.removed && e.branchId === null && e.date >= from && e.date <= to);
}

/** Names used before, A–Z, for the Name box's suggestions */
export function usedNames(list: readonly OtherExpense[]): string[] {
  const seen = new Map<string, string>();
  for (const e of list) if (!e.removed && !seen.has(e.name.toLowerCase())) seen.set(e.name.toLowerCase(), e.name);
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}
