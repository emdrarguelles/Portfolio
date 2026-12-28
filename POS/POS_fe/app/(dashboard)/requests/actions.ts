"use server";
// Server Actions for change requests (rules: lib/requests.ts; store:
// lib/data/requests.ts).
//
//   sendRequestAction    → staff, when no approver is around: what should
//                          happen + why + THEIR OWN PIN (the signed-in person)
//   doRequestAction      → an approver: their name + PIN, then the change is
//                          made exactly as asked, by the same stores the
//                          on-the-spot approvals use, and the request is
//                          marked Done
//   declineRequestAction → an approver: a reason + name + PIN
//   revertRequestAction  → an approver: a reason + name + PIN; puts back what
//                          a completed request changed, if nobody changed it
//                          again since (decision 0058)
//   requestCountAction   → the bell's number (polled by the bell)
//   bellListAction       → the list under the bell, read when it is opened
//
// Anyone could call these, so every value is checked here again.
// (A "use server" file may only export async functions; types are fine.)
import { revalidatePath } from "next/cache";
import { approveByManager } from "@/lib/approvals";
import { SIGNED_OUT_ERROR, staffForAction } from "@/lib/auth";
import { OLDEST_BRANCH_ID } from "@/lib/branch-view";
import { NO_BRANCH_ERROR } from "@/lib/branches";
import { toPositiveInt } from "@/lib/cart";
import { checkEntry, entryChanges, type EntryKind } from "@/lib/cash-drawer";
import { checkCustomerChanges, checkPrior } from "@/lib/customers";
import { branchForAction, readBranches, readTabletBranch } from "@/lib/data/branches";
import {
  readCustomers,
  revertCustomerChange,
  saveCustomerChanges,
  setCustomerArchived,
  setCustomerPrior,
} from "@/lib/data/customers";
import { deleteEntry, editEntry, getEntry, revertEntryDelete, revertEntryEdit } from "@/lib/data/cash-drawer";
import { returnSaleToStock, takeSaleBackOffStock } from "@/lib/data/inventory";
import { cancelParked, getParked, revertCancel } from "@/lib/data/parked";
import { addRequest, bellListFor, closeRequest, getRequest, markReverted, waitingCountFor } from "@/lib/data/requests";
import { getSale, refundSale, revertRefund } from "@/lib/data/sales";
import { checkStaffPin } from "@/lib/data/staff";
import { formatClaimNo, formatPeso } from "@/lib/format";
import {
  closeProblem,
  revertProblem,
  requestReasonProblem,
  tidyReason,
  type BellList,
  type ChangeRequest,
  type RequestBefore,
  type RequestTarget,
} from "@/lib/requests";

import type { StaffMember } from "@/lib/staff-rules";

export type RequestActionResult = { ok: true; message: string } | { ok: false; error: string };

type Checked =
  | { ok: true; target: RequestTarget; summary: string; branchId: number; branchName: string }
  | { ok: false; error: string };

const KIND_WORD: Record<EntryKind, string> = { expense: "Expense", cashAdded: "Cash added" };

/**
 * Customers are shared by every branch; a customer request goes to the
 * asker's home branch (or this tablet's, or the first branch), so a ticked
 * supervisor there can do it. Super Admins see them all anyway.
 */
async function askerBranch(me: StaffMember): Promise<number> {
  return me.homeBranchId ?? (await readTabletBranch())?.id ?? OLDEST_BRANCH_ID;
}

/** The thing a request is about: it must exist and still be changeable. Never trusts the browser's values. */
async function checkTarget(raw: unknown, me: StaffMember): Promise<Checked> {
  const t = (raw ?? {}) as Record<string, unknown>;
  const branches = await readBranches();
  const nameOf = (id: number) => branches.find((b) => b.id === id)?.name ?? `Branch ${id}`;

  if (t.kind === "refund") {
    const no = toPositiveInt(t.receiptNo);
    if (!no) return { ok: false, error: "That receipt number isn't valid." };
    const sale = await getSale(no);
    if (!sale) return { ok: false, error: `Receipt No. ${no} was not found.` };
    if (sale.refund) return { ok: false, error: `Receipt No. ${no} was already refunded.` };
    const branchId = sale.branchId ?? OLDEST_BRANCH_ID;
    return {
      ok: true,
      target: { kind: "refund", receiptNo: no },
      summary: `Receipt No. ${no} · ${formatPeso(sale.total)}`,
      branchId,
      branchName: nameOf(branchId),
    };
  }

  if (t.kind === "cancelParked") {
    const no = toPositiveInt(t.claimNo);
    if (!no) return { ok: false, error: "That claim number isn't valid." };
    // Claim numbers are counted per branch: this tablet's branch, like the on-the-spot cancel
    const branch = await branchForAction();
    if (!branch) return { ok: false, error: NO_BRANCH_ERROR };
    const order = await getParked(branch.id, no);
    if (!order) return { ok: false, error: `${formatClaimNo(no)} was not found.` };
    if (order.status !== "open")
      return { ok: false, error: `${formatClaimNo(no)} is no longer waiting in Saved Park.` };
    return {
      ok: true,
      target: { kind: "cancelParked", claimNo: no },
      summary: `${formatClaimNo(no)} · ${order.customer.name} · ${formatPeso(order.total)}`,
      branchId: branch.id,
      branchName: branch.name,
    };
  }

  if (t.kind === "drawerEdit" || t.kind === "drawerDelete") {
    const entry = await getEntry(t.entryId);
    if (!entry) return { ok: false, error: "That entry was not found. Reload the page." };
    if (entry.deleted) return { ok: false, error: "That entry was deleted, so it can't be changed." };
    const branchId = entry.branchId ?? OLDEST_BRANCH_ID;
    const summary = `${KIND_WORD[entry.kind]}${entry.name ? ` "${entry.name}"` : ""} · ${formatPeso(entry.amount)}`;
    if (t.kind === "drawerDelete") {
      return {
        ok: true,
        target: { kind: "drawerDelete", entryId: entry.id },
        summary,
        branchId,
        branchName: nameOf(branchId),
      };
    }
    const values = (t.values ?? {}) as { amount?: unknown; name?: unknown; paidWith?: unknown };
    const checked = checkEntry(entry.kind, { amount: values.amount, name: values.name, paidWith: values.paidWith });
    if (!checked.ok) return checked;
    if (entryChanges(entry, checked).length === 0)
      return { ok: false, error: "Nothing was changed. Edit a value first." };
    return {
      ok: true,
      target: {
        kind: "drawerEdit",
        entryId: entry.id,
        amount: checked.amount,
        name: checked.name,
        paidWith: checked.paidWith,
      },
      summary,
      branchId,
      branchName: nameOf(branchId),
    };
  }

  if (t.kind === "customerEdit" || t.kind === "customerArchive" || t.kind === "customerTotals") {
    const customers = await readCustomers();
    const customer = customers.find((c) => c.id === t.customerId);
    if (!customer) return { ok: false, error: "That customer was not found. Reload the page." };
    const branchId = await askerBranch(me);
    const summary = `${customer.name}${customer.phone ? ` · ${customer.phone}` : ""}`;
    const base = { summary, branchId, branchName: nameOf(branchId) };

    if (t.kind === "customerArchive") {
      if (typeof t.archive !== "boolean") return { ok: false, error: "That change could not be read." };
      if (Boolean(customer.archived) === t.archive) {
        return { ok: false, error: t.archive ? "That customer is already archived." : "That customer isn't archived." };
      }
      return { ok: true, target: { kind: "customerArchive", customerId: customer.id, archive: t.archive }, ...base };
    }
    if (t.kind === "customerTotals") {
      const prior = (t.prior ?? {}) as { orders?: unknown; spent?: unknown };
      const checked = checkPrior(prior.orders, prior.spent);
      if (!checked.ok) return checked;
      if (customer.prior && customer.prior.orders === checked.orders && customer.prior.spent === checked.spent) {
        return { ok: false, error: "Nothing was changed. Edit a value first." };
      }
      return {
        ok: true,
        target: { kind: "customerTotals", customerId: customer.id, orders: checked.orders, spent: checked.spent },
        ...base,
      };
    }
    // Details: the same checks as Save Changes on the Customers page (no duplicate phone)
    const d = (t.details ?? {}) as Record<string, unknown>;
    const checked = checkCustomerChanges(customers, [
      {
        key: customer.id,
        id: customer.id,
        fields: { name: d.name, phone: d.phone, location: d.location, email: d.email, notes: d.notes },
      },
    ]);
    if (!checked.ok) return { ok: false, error: Object.values(checked.errors)[0] ?? "Check the details." };
    const f = checked.rows[0].fields;
    const same =
      f.name === customer.name &&
      f.phone === customer.phone &&
      f.location === customer.location &&
      f.email === customer.email &&
      f.notes === customer.notes;
    if (same) return { ok: false, error: "Nothing was changed. Edit a value first." };
    return {
      ok: true,
      target: {
        kind: "customerEdit",
        customerId: customer.id,
        details: { name: f.name, phone: f.phone, location: f.location, email: f.email, notes: f.notes },
      },
      ...base,
    };
  }

  return { ok: false, error: "That request isn't valid." };
}

function refreshAll() {
  revalidatePath("/", "layout"); // the bell, the Requests page and the pages the change touched
}

export async function sendRequestAction(target: unknown, reason: unknown, pin: unknown): Promise<RequestActionResult> {
  const me = await staffForAction();
  if (!me) return { ok: false, error: SIGNED_OUT_ERROR };
  const checked = await checkTarget(target, me);
  if (!checked.ok) return checked;
  const why = tidyReason(reason);
  const issue = requestReasonProblem(why);
  if (issue) return { ok: false, error: issue };
  if (typeof pin !== "string" || !pin.trim()) return { ok: false, error: "Enter your PIN." };

  // Checked last, so a typo above doesn't use up a PIN try
  const own = await checkStaffPin(me.id, pin);
  if (!own.ok) return own;

  const result = await addRequest({
    target: checked.target,
    summary: checked.summary,
    branchId: checked.branchId,
    branchName: checked.branchName,
    reason: why,
    requestedBy: { id: me.id, name: me.name },
  });
  if (!result.ok) return result;
  refreshAll();
  return {
    ok: true,
    message: "Request sent. An approver will see it under the bell and can approve it on the Requests page.",
  };
}

/** Makes the change a request asked for, with the approver recorded (same stores as on-the-spot approvals) */
async function carryOut(
  request: ChangeRequest,
  approvedBy: { id: string; name: string },
): Promise<{ ok: true; before?: RequestBefore } | { ok: false; error: string }> {
  const t = request.target;
  const at = new Date().toISOString();
  switch (t.kind) {
    case "refund": {
      const result = await refundSale(t.receiptNo, { at, reason: request.reason, approvedBy });
      if (!result.ok) {
        return {
          ok: false,
          error:
            result.error === "already-refunded"
              ? `Receipt No. ${t.receiptNo} was already refunded.`
              : `Receipt No. ${t.receiptNo} was not found.`,
        };
      }
      // What the sale took off stock goes back (separate write; the refund stands even if this fails)
      try {
        await returnSaleToStock(t.receiptNo, at);
      } catch (error) {
        console.error(
          `doRequestAction: refund ${t.receiptNo} saved, but its products could not be put back on stock`,
          error,
        );
      }
      return { ok: true };
    }
    case "cancelParked": {
      const result = await cancelParked(request.branchId, t.claimNo, { at, reason: request.reason, approvedBy });
      if (!result.ok)
        return {
          ok: false,
          error: `${formatClaimNo(t.claimNo)} is no longer waiting in Saved Park, so it can't be cancelled.`,
        };
      return { ok: true };
    }
    case "drawerEdit": {
      const result = await editEntry(
        t.entryId,
        { amount: t.amount, name: t.name, paidWith: t.paidWith },
        request.reason,
        approvedBy,
      );
      return result.ok ? { ok: true } : result;
    }
    case "drawerDelete": {
      const result = await deleteEntry(t.entryId, request.reason, approvedBy);
      return result.ok ? { ok: true } : result;
    }
    case "customerEdit": {
      const result = await saveCustomerChanges(
        [{ key: t.customerId, id: t.customerId, fields: t.details }],
        approvedBy,
      );
      if (!result.ok) return { ok: false, error: Object.values(result.errors)[0] ?? "The details could not be saved." };
      const old = result.before[0];
      return {
        ok: true,
        before: {
          kind: "customerEdit",
          details: { name: old.name, phone: old.phone, location: old.location, email: old.email, notes: old.notes },
        },
      };
    }
    case "customerArchive": {
      const result = await setCustomerArchived(t.customerId, t.archive, approvedBy);
      return result.ok ? { ok: true } : result;
    }
    case "customerTotals": {
      const result = await setCustomerPrior(t.customerId, t.orders, t.spent, approvedBy);
      return result.ok ? { ok: true, before: { kind: "customerTotals", ...result.before } } : result;
    }
  }
}

/**
 * Takes back what a completed request changed. Each store checks, inside its
 * own write, that the item is still as the request left it: anything changed
 * after `madeBy` (when the request was completed) stays.
 */
async function putBack(
  request: ChangeRequest,
  madeBy: string,
  reason: string,
  by: { id: string; name: string },
): Promise<{ ok: true } | { ok: false; error: string }> {
  const t = request.target;
  switch (t.kind) {
    case "refund": {
      const result = await revertRefund(t.receiptNo, madeBy, by, reason);
      if (!result.ok) return result;
      // Off stock again (separate write, like the refund; the sale counts again even if this fails)
      try {
        await takeSaleBackOffStock(t.receiptNo, new Date().toISOString());
      } catch (error) {
        console.error(
          `revertRequestAction: refund ${t.receiptNo} reverted, but its products could not be taken off stock`,
          error,
        );
      }
      return { ok: true };
    }
    case "cancelParked": {
      const result = await revertCancel(request.branchId, t.claimNo, madeBy, by, reason);
      return result.ok ? { ok: true } : { ok: false, error: `${formatClaimNo(t.claimNo)} isn't cancelled any more.` };
    }
    case "drawerEdit": {
      const result = await revertEntryEdit(t.entryId, t, madeBy, reason, by);
      return result.ok ? { ok: true } : result;
    }
    case "drawerDelete": {
      const result = await revertEntryDelete(t.entryId, madeBy, reason, by);
      return result.ok ? { ok: true } : result;
    }
    case "customerArchive": {
      const customer = (await readCustomers()).find((c) => c.id === t.customerId);
      if (t.archive && customer?.archived && customer.archived.at > madeBy)
        return { ok: false, error: "That customer was archived again after this request." };
      const result = await setCustomerArchived(t.customerId, !t.archive, by);
      return result.ok ? { ok: true } : result;
    }
    case "customerEdit":
    case "customerTotals": {
      if (!request.before) return { ok: false, error: "The details from before weren't saved." };
      const asked: RequestBefore =
        t.kind === "customerEdit"
          ? { kind: t.kind, details: t.details }
          : { kind: t.kind, orders: t.orders, spent: t.spent };
      return revertCustomerChange(t.customerId, asked, request.before, by);
    }
  }
}

export async function doRequestAction(id: unknown, managerId: unknown, pin: unknown): Promise<RequestActionResult> {
  if (!(await staffForAction())) return { ok: false, error: SIGNED_OUT_ERROR };
  const request = await getRequest(id);
  const problem = closeProblem(request);
  if (problem || !request) return { ok: false, error: problem ?? "That request was not found. Reload the page." };

  const approval = await approveByManager(managerId, pin, request.branchId);
  if (!approval.ok) return approval;

  // The change first (its own store), then the request is marked Done.
  // If the item changed meanwhile, nothing happens and the request stays
  // waiting, so it can be declined.
  let made: Awaited<ReturnType<typeof carryOut>>;
  try {
    made = await carryOut(request, approval.approvedBy);
  } catch (error) {
    console.error("doRequestAction: could not make the change", error);
    return { ok: false, error: "The change could not be saved. Please try again." };
  }
  if (!made.ok) return { ok: false, error: `${made.error} Nothing was changed; you can Decline the request.` };

  const closed = await closeRequest(request.id, "done", approval.approvedBy, "", new Date(), made.before);
  refreshAll();
  if (!closed.ok) return { ok: true, message: "The change was made." };
  return { ok: true, message: "Request completed. The change was made." };
}

export async function revertRequestAction(
  id: unknown,
  reason: unknown,
  managerId: unknown,
  pin: unknown,
): Promise<RequestActionResult> {
  if (!(await staffForAction())) return { ok: false, error: SIGNED_OUT_ERROR };
  const request = await getRequest(id);
  const problem = revertProblem(request);
  if (problem || !request?.closed)
    return { ok: false, error: problem ?? "That request was not found. Reload the page." };
  const why = tidyReason(reason);
  const issue = requestReasonProblem(why);
  if (issue) return { ok: false, error: issue };

  const approval = await approveByManager(managerId, pin, request.branchId);
  if (!approval.ok) return approval;

  // The item first (its own store), then the request is marked, like Approve
  let done: { ok: true } | { ok: false; error: string };
  try {
    done = await putBack(request, request.closed.at, why, approval.approvedBy);
  } catch (error) {
    console.error("revertRequestAction: could not put the change back", error);
    return { ok: false, error: "The change could not be saved. Please try again." };
  }
  if (!done.ok) return { ok: false, error: `${done.error} Nothing was reverted.` };

  await markReverted(request.id, approval.approvedBy, why);
  refreshAll();
  return { ok: true, message: "Request reverted." };
}

export async function declineRequestAction(
  id: unknown,
  note: unknown,
  managerId: unknown,
  pin: unknown,
): Promise<RequestActionResult> {
  if (!(await staffForAction())) return { ok: false, error: SIGNED_OUT_ERROR };
  const request = await getRequest(id);
  const problem = closeProblem(request);
  if (problem || !request) return { ok: false, error: problem ?? "That request was not found. Reload the page." };
  const why = tidyReason(note);
  const issue = requestReasonProblem(why);
  if (issue) return { ok: false, error: issue };

  const approval = await approveByManager(managerId, pin, request.branchId);
  if (!approval.ok) return approval;

  const closed = await closeRequest(request.id, "declined", approval.approvedBy, why);
  if (!closed.ok) return closed;
  refreshAll();
  return { ok: true, message: "Request declined." };
}

/** The bell's number for the signed-in person (0 for people who can't approve) */
export async function requestCountAction(): Promise<number> {
  const me = await staffForAction();
  return me ? waitingCountFor(me) : 0;
}

/** The list under the bell: only what the signed-in person may see */
export async function bellListAction(): Promise<{ ok: true; list: BellList } | { ok: false; error: string }> {
  const me = await staffForAction();
  return me ? { ok: true, list: await bellListFor(me) } : { ok: false, error: SIGNED_OUT_ERROR };
}
