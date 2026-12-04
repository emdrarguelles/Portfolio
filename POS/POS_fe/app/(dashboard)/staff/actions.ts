"use server";
// Server Actions for Staff: clocking in/out (anyone signed in on this
// tablet, but each person needs their OWN PIN, and clocks in only at their
// home branch) and, for Super Admins or roles ticked for Time Records,
// fixing, adding and removing time records.
//
// (A "use server" file may only export async functions; types are fine.)
import { revalidatePath } from "next/cache";
import { NOT_TICKED_ERROR, SIGNED_OUT_ERROR, staffForAction, staffWithPermission } from "@/lib/auth";
import { formatTime } from "@/lib/date";
import { NO_BRANCH_ERROR } from "@/lib/branches";
import { branchForAction, readBranches } from "@/lib/data/branches";
import { addShift, clockInOut, correctShift, removeShift } from "@/lib/data/timeclock";

export type StaffActionResult = { ok: true; message: string } | { ok: false; error: string };

// Every page under Staff (cards + day strip, Time Records) reads
// the time clock, so all of them are refreshed after any change.
function refresh() {
  revalidatePath("/staff", "layout");
}

export async function clockAction(staffId: unknown, direction: unknown, pin: unknown): Promise<StaffActionResult> {
  if (!(await staffForAction())) return { ok: false, error: SIGNED_OUT_ERROR };
  const branch = await branchForAction();
  if (!branch) return { ok: false, error: NO_BRANCH_ERROR };
  const branches = await readBranches();
  const name = (id: number) => branches.find((b) => b.id === id)?.name ?? `branch ${id}`;
  const result = await clockInOut(staffId, direction, pin, branch, new Date(), name);
  if (!result.ok) return result;
  refresh();
  return {
    ok: true,
    message: `${result.staff.name} clocked ${result.direction === "in" ? "in" : "out"} at ${formatTime(result.at)}.`,
  };
}

export async function correctShiftAction(
  shiftId: unknown,
  clockIn: unknown,
  clockOut: unknown,
  reason: unknown,
): Promise<StaffActionResult> {
  const manager = await staffWithPermission("timeRecords");
  if (!manager) return { ok: false, error: NOT_TICKED_ERROR };
  const result = await correctShift(shiftId, clockIn, clockOut, reason, { id: manager.id, name: manager.name });
  if (!result.ok) return result;
  refresh();
  return { ok: true, message: `${result.shift.staff.name}'s shift was updated.` };
}

export async function addShiftAction(
  staffId: unknown,
  clockIn: unknown,
  clockOut: unknown,
  reason: unknown,
): Promise<StaffActionResult> {
  const manager = await staffWithPermission("timeRecords");
  if (!manager) return { ok: false, error: NOT_TICKED_ERROR };
  const branch = await branchForAction();
  if (!branch) return { ok: false, error: NO_BRANCH_ERROR };
  const result = await addShift(staffId, clockIn, clockOut, reason, { id: manager.id, name: manager.name }, branch);
  if (!result.ok) return result;
  refresh();
  return { ok: true, message: `A time record was added for ${result.shift.staff.name}.` };
}

export async function removeShiftAction(shiftId: unknown, reason: unknown): Promise<StaffActionResult> {
  const manager = await staffWithPermission("timeRecords");
  if (!manager) return { ok: false, error: NOT_TICKED_ERROR };
  const result = await removeShift(shiftId, reason, { id: manager.id, name: manager.name });
  if (!result.ok) return result;
  refresh();
  return { ok: true, message: `${result.shift.staff.name}'s record was removed. Its hours no longer count.` };
}
