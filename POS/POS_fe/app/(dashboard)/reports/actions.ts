"use server";
// Server Actions for Reports → Other expenses. Super Admins only; every
// field is checked again on the server (lib/data/other-expenses.ts).
// (A "use server" file may only export async functions; types are fine.)
import { revalidatePath } from "next/cache";
import { ADMIN_ONLY_ERROR, SIGNED_OUT_ERROR, getCurrentStaff } from "@/lib/auth";
import {
  addOtherExpense,
  editOtherExpense,
  importOtherExpenses,
  removeOtherExpense,
  removeOtherImport,
  addSection,
  removeSection,
  renameSection,
  saveExpenseSheet,
} from "@/lib/data/other-expenses";
import { formatPeso } from "@/lib/format";
import type { OtherExpenseInput } from "@/lib/other-expenses";

export type OtherActionResult = { ok: true; message: string } | { ok: false; error: string };

async function admin() {
  const me = await getCurrentStaff();
  if (!me) return { ok: false as const, error: SIGNED_OUT_ERROR };
  if (me.role !== "admin") return { ok: false as const, error: ADMIN_ONLY_ERROR };
  return { ok: true as const, by: { id: me.id, name: me.name } };
}

const done = (message: string): OtherActionResult => {
  revalidatePath("/reports");
  revalidatePath("/reports/expenses");
  return { ok: true, message };
};

export async function addOtherExpenseAction(input: OtherExpenseInput): Promise<OtherActionResult> {
  const who = await admin();
  if (!who.ok) return who;
  const r = await addOtherExpense(input, who.by);
  return r.ok ? done(`Added: ${r.expense.name}, ${formatPeso(r.expense.amount)}.`) : r;
}

export async function editOtherExpenseAction(id: unknown, input: OtherExpenseInput): Promise<OtherActionResult> {
  const who = await admin();
  if (!who.ok) return who;
  const r = await editOtherExpense(id, input, who.by);
  return r.ok ? done(`Saved: ${r.expense.name}, ${formatPeso(r.expense.amount)}.`) : r;
}

export async function removeOtherExpenseAction(id: unknown, reason: unknown): Promise<OtherActionResult> {
  const who = await admin();
  if (!who.ok) return who;
  const r = await removeOtherExpense(id, reason, who.by);
  return r.ok ? done(`Removed: ${r.expense.name}. It no longer counts in the P&L.`) : r;
}

/** Upload file: the ticked rows ({ date, name, amount, tag }) for one branch or Whole business */
export async function importOtherExpensesAction(
  fileName: unknown,
  branch: unknown,
  rows: unknown,
  section?: unknown,
): Promise<OtherActionResult> {
  const who = await admin();
  if (!who.ok) return who;
  const r = await importOtherExpenses(fileName, branch, rows, who.by, new Date(), section);
  return r.ok
    ? done(`Added ${r.upload.count} expense${r.upload.count === 1 ? "" : "s"} from ${r.upload.fileName}.`)
    : r;
}

export async function removeOtherImportAction(id: unknown, reason: unknown): Promise<OtherActionResult> {
  const who = await admin();
  if (!who.ok) return who;
  const r = await removeOtherImport(id, reason, who.by);
  return r.ok
    ? done(
        `Removed the upload ${r.upload.fileName}: ${r.removedCount ?? 0} expense${r.removedCount === 1 ? "" : "s"} no longer count.`,
      )
    : r;
}

export type SheetActionResult =
  { ok: true; message: string } | { ok: false; error: string; rowErrors?: Record<string, string> };

/** Reports → Expenses: Save Changes (all or nothing) */
export async function saveExpenseSheetAction(changes: unknown, order?: unknown): Promise<SheetActionResult> {
  const who = await admin();
  if (!who.ok) return who;
  const r = await saveExpenseSheet(changes, who.by, new Date(), order);
  if (!r.ok) return r;
  const parts = [
    r.added && `${r.added} added`,
    r.changed && `${r.changed} changed`,
    r.reordered && `the order of ${r.reordered} section${r.reordered === 1 ? "" : "s"}`,
  ]
    .filter(Boolean)
    .join(", ");
  return done(`Saved: ${parts}.`);
}

export async function addSectionAction(name: unknown): Promise<OtherActionResult> {
  const who = await admin();
  if (!who.ok) return who;
  const r = await addSection(name);
  return r.ok ? done(`Section added: ${r.section.name}.`) : r;
}

export async function renameSectionAction(id: unknown, name: unknown): Promise<OtherActionResult> {
  const who = await admin();
  if (!who.ok) return who;
  const r = await renameSection(id, name);
  return r.ok ? done(`Section renamed: ${r.section.name}.`) : r;
}

export async function removeSectionAction(id: unknown): Promise<OtherActionResult> {
  const who = await admin();
  if (!who.ok) return who;
  const r = await removeSection(id);
  return r.ok ? done(`Section removed: ${r.section.name}.`) : r;
}
