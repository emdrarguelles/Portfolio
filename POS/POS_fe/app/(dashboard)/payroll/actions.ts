"use server";
// Server Actions for Payroll → Cut-off (approve OT, mark Absent / Leave,
// close / reopen), Schedules and Holidays. Managers only: each
// action checks the signed-in person first.
//
// (A "use server" file may only export async functions; types are fine.)
import { revalidatePath } from "next/cache";
import { MANAGERS_ONLY_ERROR, staffForAction } from "@/lib/auth";
import { saveCutoffSetting } from "@/lib/data/cutoff-settings";
import { savePayInfo } from "@/lib/data/pay-info";
import { approveOt, closeCutoff, markDay, reopenCutoff, saveExtra } from "@/lib/data/payroll";
import { addHoliday, addHolidays, removeDayChange, removeHoliday, saveUsualWeek, setDayChange } from "@/lib/data/schedule";

export type PayrollActionResult = { ok: true; message: string } | { ok: false; error: string };

function refresh() {
  revalidatePath("/payroll", "layout"); // Cut-off, Schedules and Holidays all read these
}

export async function saveUsualWeekAction(staffId: unknown, days: unknown): Promise<PayrollActionResult> {
  const manager = await staffForAction("manager");
  if (!manager) return { ok: false, error: MANAGERS_ONLY_ERROR };
  const result = await saveUsualWeek(staffId, days, { id: manager.id, name: manager.name });
  if (!result.ok) return result;
  refresh();
  return { ok: true, message: "Usual week saved." };
}

export async function setDayChangeAction(staffId: unknown, date: unknown, plan: unknown, note: unknown): Promise<PayrollActionResult> {
  const manager = await staffForAction("manager");
  if (!manager) return { ok: false, error: MANAGERS_ONLY_ERROR };
  const result = await setDayChange(staffId, date, plan, note, { id: manager.id, name: manager.name });
  if (!result.ok) return result;
  refresh();
  return { ok: true, message: "Day changed." };
}

export async function removeDayChangeAction(id: unknown): Promise<PayrollActionResult> {
  if (!(await staffForAction("manager"))) return { ok: false, error: MANAGERS_ONLY_ERROR };
  const result = await removeDayChange(id);
  if (!result.ok) return result;
  refresh();
  return { ok: true, message: "Change removed; the usual week applies again." };
}

export async function addHolidayAction(date: unknown, name: unknown, type: unknown): Promise<PayrollActionResult> {
  const manager = await staffForAction("manager");
  if (!manager) return { ok: false, error: MANAGERS_ONLY_ERROR };
  const result = await addHoliday(date, name, type, { id: manager.id, name: manager.name });
  if (!result.ok) return result;
  refresh();
  return { ok: true, message: "Holiday added." };
}

export async function removeHolidayAction(date: unknown): Promise<PayrollActionResult> {
  if (!(await staffForAction("manager"))) return { ok: false, error: MANAGERS_ONLY_ERROR };
  const result = await removeHoliday(date);
  if (!result.ok) return result;
  refresh();
  return { ok: true, message: "Holiday removed." };
}

/** Paste holidays → Add: the ticked rows, all checked first; listed dates skipped. */
export async function addHolidaysAction(rows: unknown): Promise<PayrollActionResult> {
  const manager = await staffForAction("manager");
  if (!manager) return { ok: false, error: MANAGERS_ONLY_ERROR };
  const result = await addHolidays(rows, { id: manager.id, name: manager.name });
  if (!result.ok) return result;
  refresh();
  const skipped = result.skipped.length ? ` ${result.skipped.length} already listed, left as they were.` : "";
  return { ok: true, message: `${result.added} holiday${result.added === 1 ? "" : "s"} added.${skipped}` };
}

const me = async () => {
  const manager = await staffForAction("manager");
  return manager ? { id: manager.id, name: manager.name } : null;
};

export async function approveOtAction(staffId: unknown, date: unknown, hours: unknown): Promise<PayrollActionResult> {
  const by = await me();
  if (!by) return { ok: false, error: MANAGERS_ONLY_ERROR };
  const result = await approveOt(staffId, date, hours, by);
  if (result.ok) refresh();
  return result;
}

export async function markDayAction(staffId: unknown, date: unknown, value: unknown): Promise<PayrollActionResult> {
  const by = await me();
  if (!by) return { ok: false, error: MANAGERS_ONLY_ERROR };
  const result = await markDay(staffId, date, value, by);
  if (result.ok) refresh();
  return result;
}

export async function closeCutoffAction(from: unknown): Promise<PayrollActionResult> {
  const by = await me();
  if (!by) return { ok: false, error: MANAGERS_ONLY_ERROR };
  const result = await closeCutoff(from, by);
  if (result.ok) {
    refresh();
    revalidatePath("/staff", "layout"); // Time Records now refuses those days
  }
  return result;
}

export async function reopenCutoffAction(from: unknown, reason: unknown): Promise<PayrollActionResult> {
  const by = await me();
  if (!by) return { ok: false, error: MANAGERS_ONLY_ERROR };
  const result = await reopenCutoff(from, reason, by);
  if (result.ok) {
    refresh();
    revalidatePath("/staff", "layout");
  }
  return result;
}

export async function savePayInfoAction(staffId: unknown, fields: unknown): Promise<PayrollActionResult> {
  const by = await me();
  if (!by) return { ok: false, error: MANAGERS_ONLY_ERROR };
  const result = await savePayInfo(staffId, fields, by);
  if (result.ok) refresh();
  return result;
}

/** Payslip: one typed amount (Allowance, Incentives, Misc.), saved at once (P5c). */
export async function saveExtraAction(staffId: unknown, from: unknown, field: unknown, raw: unknown): Promise<PayrollActionResult> {
  const manager = await staffForAction("manager");
  if (!manager) return { ok: false, error: MANAGERS_ONLY_ERROR };
  const result = await saveExtra(staffId, from, field, raw, { id: manager.id, name: manager.name });
  if (result.ok) refresh();
  return result;
}

/** Edit Cut-off: a new cut-off pattern from a start date (2026-12-04). */
export async function saveCutoffAction(draft: unknown): Promise<PayrollActionResult> {
  const by = await me();
  if (!by) return { ok: false, error: MANAGERS_ONLY_ERROR };
  const result = await saveCutoffSetting(draft, by);
  if (result.ok) refresh();
  return result;
}
