// Manager approval — server only. Refunds and cancelling parked orders need
// a manager to pick their name and type their own PIN, even when someone
// else is signed in on the tablet. The approval records WHO said yes.
//
// Uses the same per-person PIN check and lockout as signing in.
import { checkStaffPin, getStaff } from "@/lib/data/staff";
import type { StaffRef } from "@/lib/staff-rules";

export type ApprovalResult = { ok: true; approvedBy: StaffRef } | { ok: false; error: string };

export async function approveByManager(managerId: unknown, pin: unknown): Promise<ApprovalResult> {
  if (typeof managerId !== "string" || !managerId) return { ok: false, error: "Pick the approving manager." };

  // Check the role first, so picking a cashier by mistake doesn't use up a PIN try
  const person = await getStaff(managerId);
  if (!person || !person.active || person.role !== "manager") {
    return { ok: false, error: "Pick the approving manager from the list." };
  }

  const check = await checkStaffPin(managerId, pin);
  if (!check.ok) return check;
  return { ok: true, approvedBy: { id: check.staff.id, name: check.staff.name } };
}
