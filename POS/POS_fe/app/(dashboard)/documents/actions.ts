"use server";
// Server Actions for Documents (13th Month, Last Payslip). Managers only: each
// action checks the signed-in person first. Saving a final pay also changes
// Payroll → Cut-off (that cut-off's payslip stops printing), so both refresh.
//
// (A "use server" file may only export async functions; types are fine.)
import { revalidatePath } from "next/cache";
import { MANAGERS_ONLY_ERROR, staffForAction } from "@/lib/auth";
import { saveFinalPay, saveThirteenth } from "@/lib/data/documents";

export type DocumentActionResult = { ok: true; message: string } | { ok: false; error: string };

function refresh() {
  revalidatePath("/documents", "layout");
  revalidatePath("/payroll", "layout");
}

export async function saveThirteenthAction(staffId: unknown, year: unknown, raw: unknown): Promise<DocumentActionResult> {
  const manager = await staffForAction("manager");
  if (!manager) return { ok: false, error: MANAGERS_ONLY_ERROR };
  const result = await saveThirteenth(staffId, year, raw, { id: manager.id, name: manager.name });
  if (result.ok) refresh();
  return result;
}

export async function saveFinalPayAction(staffId: unknown, raw: unknown): Promise<DocumentActionResult> {
  const manager = await staffForAction("manager");
  if (!manager) return { ok: false, error: MANAGERS_ONLY_ERROR };
  const result = await saveFinalPay(staffId, raw, { id: manager.id, name: manager.name });
  if (result.ok) refresh();
  return result;
}
