"use server";
// Server Actions for the Cash Drawer. Anyone signed in may add cash added or
// an expense, and change a day's Starting Cash (with a reason). Editing or
// deleting an entry needs a manager's name + PIN (like refunds) and a reason.
//
// (A "use server" file may only export async functions; types are fine.)
import { revalidatePath } from "next/cache";
import { approveByManager } from "@/lib/approvals";
import { SIGNED_OUT_ERROR, staffForAction } from "@/lib/auth";
import type { EntryKind } from "@/lib/cash-drawer";
import { drawerBranchFor } from "@/lib/data/branches";
import { addEntry, deleteEntry, editEntry, setStartingCash, entryBranchId } from "@/lib/data/cash-drawer";
import { formatPeso } from "@/lib/format";

export type DrawerActionResult = { ok: true; message: string } | { ok: false; error: string };

const done = (message: string): DrawerActionResult => {
  revalidatePath("/cash-drawer");
  return { ok: true, message };
};

const KIND_LABEL: Record<EntryKind, string> = { cashAdded: "Cash added", expense: "Expense" };

// branchId = the branch the page shows (drawerBranchFor checks it: Super
// Admins any shown branch, never "all"; others only this tablet's branch)
export async function addCashAction(amount: unknown, remarks: unknown, branchId: unknown): Promise<DrawerActionResult> {
  const me = await staffForAction();
  if (!me) return { ok: false, error: SIGNED_OUT_ERROR };
  const to = await drawerBranchFor(branchId, me);
  if (!to.ok) return to;
  const result = await addEntry(
    "cashAdded",
    { amount, name: remarks, paidWith: "cash" },
    { id: me.id, name: me.name },
    to.branch,
  );
  return result.ok ? done(`Cash added: ${formatPeso(result.entry.amount)}.`) : result;
}

export async function addExpenseAction(
  name: unknown,
  amount: unknown,
  paidWith: unknown,
  branchId: unknown,
): Promise<DrawerActionResult> {
  const me = await staffForAction();
  if (!me) return { ok: false, error: SIGNED_OUT_ERROR };
  const to = await drawerBranchFor(branchId, me);
  if (!to.ok) return to;
  const result = await addEntry("expense", { amount, name, paidWith }, { id: me.id, name: me.name }, to.branch);
  return result.ok ? done(`Expense added: ${result.entry.name}, ${formatPeso(result.entry.amount)}.`) : result;
}

export async function editEntryAction(
  id: unknown,
  values: { amount: unknown; name: unknown; paidWith: unknown },
  reason: unknown,
  managerId: unknown,
  pin: unknown,
): Promise<DrawerActionResult> {
  if (!(await staffForAction())) return { ok: false, error: SIGNED_OUT_ERROR };
  const entryBranch = await entryBranchId(id);
  if (entryBranch === null) return { ok: false, error: "That entry was not found. Reload the page." };
  const approval = await approveByManager(managerId, pin, entryBranch);
  if (!approval.ok) return approval;
  const result = await editEntry(id, values, reason, approval.approvedBy);
  return result.ok ? done(`${KIND_LABEL[result.entry.kind]} was changed.`) : result;
}

export async function deleteEntryAction(
  id: unknown,
  reason: unknown,
  managerId: unknown,
  pin: unknown,
): Promise<DrawerActionResult> {
  if (!(await staffForAction())) return { ok: false, error: SIGNED_OUT_ERROR };
  const entryBranch = await entryBranchId(id);
  if (entryBranch === null) return { ok: false, error: "That entry was not found. Reload the page." };
  const approval = await approveByManager(managerId, pin, entryBranch);
  if (!approval.ok) return approval;
  const result = await deleteEntry(id, reason, approval.approvedBy);
  return result.ok
    ? done(`${KIND_LABEL[result.entry.kind]} was deleted. It stays in the list, marked Deleted.`)
    : result;
}

export async function setStartingCashAction(
  day: unknown,
  amount: unknown,
  reason: unknown,
  branchId: unknown,
): Promise<DrawerActionResult> {
  const me = await staffForAction();
  if (!me) return { ok: false, error: SIGNED_OUT_ERROR };
  const to = await drawerBranchFor(branchId, me);
  if (!to.ok) return to;
  const result = await setStartingCash(day, amount, reason, { id: me.id, name: me.name }, to.branch.id);
  return result.ok ? done(`Starting Cash changed to ${formatPeso(result.set.amount)}.`) : result;
}
