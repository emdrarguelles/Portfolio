// PIN approval — server only. Refunds, cancelling parked orders and
// changing or deleting Cash Drawer entries need someone allowed to approve
// to pick their name and type their own PIN, even when someone else is
// signed in on the tablet. The approval records WHO said yes.
//
// Who may approve (lib/permissions.ts): a Super Admin anywhere; a Branch
// Supervisor or Laundry Attendant whose role is ticked for "Approve…" in
// Settings → Access Level, only for their home branch (`branchId` = the branch of
// the sale, parked order or drawer entry).
//
// Uses the same per-person PIN check and lockout as signing in.
import { approvalProblem } from "@/lib/permissions";
import { readBranches } from "@/lib/data/branches";
import { readGrants } from "@/lib/data/permissions";
import { checkStaffPin, getStaff } from "@/lib/data/staff";
import type { StaffRef } from "@/lib/staff-rules";

export type ApprovalResult = { ok: true; approvedBy: StaffRef } | { ok: false; error: string };

export async function approveByManager(managerId: unknown, pin: unknown, branchId: number): Promise<ApprovalResult> {
  if (typeof managerId !== "string" || !managerId) return { ok: false, error: "Pick the approving person." };

  // Check who it is first, so picking the wrong person doesn't use up a PIN try
  const [person, grants, branches] = await Promise.all([getStaff(managerId), readGrants(), readBranches()]);
  const name = (id: number) => branches.find((b) => b.id === id)?.name ?? `branch ${id}`;
  const problem = approvalProblem(person, grants, branchId, name);
  if (problem) return { ok: false, error: problem };

  const check = await checkStaffPin(managerId, pin);
  if (!check.ok) return check;
  return { ok: true, approvedBy: { id: check.staff.id, name: check.staff.name } };
}
