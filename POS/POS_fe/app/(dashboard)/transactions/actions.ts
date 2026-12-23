"use server";
// Server Actions for /transactions.
//
// refundSaleAction marks a whole sale refunded. Any signed-in staff member
// (cashier or manager) can start it, but a manager must approve it by
// picking their name and typing their own PIN (recorded on the refund).
// revertRefundAction takes that back the same way (reason + PIN), however the
// refund was made. The two can follow each other any number of times; every
// step stays in the sale's history (decision 0059). Anyone could send these
// requests, so every value is checked here before anything changes.
//
// (A "use server" file may only export async functions; types are fine.)
import { revalidatePath } from "next/cache";
import { approveByManager } from "@/lib/approvals";
import { NOT_TICKED_ERROR, SIGNED_OUT_ERROR, staffForAction, staffWithPermission } from "@/lib/auth";
import { toPositiveInt } from "@/lib/cart";
import { customerRef, type CustomerRef } from "@/lib/customers";
import { addCustomer, getCustomer } from "@/lib/data/customers";
import { OLDEST_BRANCH_ID } from "@/lib/branch-view";
import { returnSaleToStock, takeSaleBackOffStock } from "@/lib/data/inventory";
import { markReverted, refundRequestOf } from "@/lib/data/requests";
import {
  getSale,
  linkWalkInSales,
  readSales,
  refundSale,
  revertRefund,
  unlinkWalkInSale,
  walkInLinkProblem,
} from "@/lib/data/sales";
import { REFUND_REASON_MAX, REFUND_REASON_MIN } from "@/lib/transactions";

export type RefundActionResult = { ok: true } | { ok: false; error: string };

/** `refundAt` = the refund the person saw, so an old page can't take back a newer one */
export async function revertRefundAction(
  receiptNo: unknown,
  refundAt: unknown,
  reason: unknown,
  managerId: unknown,
  pin: unknown,
): Promise<RefundActionResult> {
  if (!(await staffForAction())) return { ok: false, error: SIGNED_OUT_ERROR };

  const no = toPositiveInt(receiptNo);
  if (!no || typeof refundAt !== "string") return { ok: false, error: "That receipt number isn't valid." };

  const why = typeof reason === "string" ? reason.trim() : "";
  if (why.length < REFUND_REASON_MIN) return { ok: false, error: "Write a short reason for the revert." };
  if (why.length > REFUND_REASON_MAX) {
    return { ok: false, error: `Keep the reason under ${REFUND_REASON_MAX} characters.` };
  }

  const sale = await getSale(no);
  if (!sale) return { ok: false, error: `Receipt No. ${no} was not found.` };

  const approval = await approveByManager(managerId, pin, sale.branchId ?? OLDEST_BRANCH_ID);
  if (!approval.ok) return approval;

  try {
    const result = await revertRefund(no, refundAt, approval.approvedBy, why);
    if (!result.ok) return result;
  } catch (error) {
    console.error("revertRefundAction: could not save the revert", error);
    return { ok: false, error: "The revert could not be saved. Please try again." };
  }

  // Separate writes; the sale counts again even if one of these fails
  try {
    await takeSaleBackOffStock(no, new Date().toISOString());
  } catch (error) {
    console.error(`revertRefundAction: refund ${no} reverted, but its products could not be taken off stock`, error);
  }
  try {
    const request = await refundRequestOf(no, refundAt);
    if (request) await markReverted(request.id, approval.approvedBy, why);
  } catch (error) {
    console.error(`revertRefundAction: refund ${no} reverted, but its request could not be marked`, error);
  }

  revalidatePath("/", "layout"); // Transactions, stock, totals, the bell and the Requests page
  return { ok: true };
}

export async function refundSaleAction(
  receiptNo: unknown,
  reason: unknown,
  managerId: unknown,
  pin: unknown,
): Promise<RefundActionResult> {
  if (!(await staffForAction())) return { ok: false, error: SIGNED_OUT_ERROR };

  const no = toPositiveInt(receiptNo);
  if (!no) return { ok: false, error: "That receipt number isn't valid." };

  const why = typeof reason === "string" ? reason.trim() : "";
  if (why.length < REFUND_REASON_MIN) return { ok: false, error: "Write a short reason for the refund." };
  if (why.length > REFUND_REASON_MAX) {
    return { ok: false, error: `Keep the reason under ${REFUND_REASON_MAX} characters.` };
  }

  const sale = await getSale(no);
  if (!sale) return { ok: false, error: `Receipt No. ${no} was not found.` };

  // Checked after the reason, so a typo in the reason doesn't use up a PIN try
  const approval = await approveByManager(managerId, pin, sale.branchId ?? OLDEST_BRANCH_ID);
  if (!approval.ok) return approval;

  try {
    const result = await refundSale(no, {
      at: new Date().toISOString(),
      reason: why,
      approvedBy: approval.approvedBy,
    });
    if (!result.ok) {
      return {
        ok: false,
        error:
          result.error === "already-refunded"
            ? `Receipt No. ${no} was already refunded.`
            : `Receipt No. ${no} was not found.`,
      };
    }
  } catch (error) {
    console.error("refundSaleAction: could not save the refund", error);
    return { ok: false, error: "The refund could not be saved. Please try again." };
  }

  // What the sale took off stock goes back (a separate write; the refund stands even if this fails)
  try {
    if (await returnSaleToStock(no, new Date().toISOString())) revalidatePath("/inventory", "layout");
  } catch (error) {
    console.error(`refundSaleAction: refund ${no} saved, but its products could not be put back on stock`, error);
  }

  // Show the change on every Transactions tab right away (the receipt
  // overlay reads the same refreshed sale, so it shows REFUNDED too)
  revalidatePath("/transactions", "layout");
  return { ok: true };
}

// ---------- Walk-in → customer (managers) ----------

export type LinkActionResult = { ok: true; message: string } | { ok: false; error: string };

const MAX_LINK = 200;

/**
 * Transactions → Make customer: link the ticked Walk-in sales to a customer,
 * an existing one (`customerId`) or a new one (`newCustomer` fields). The
 * sales are checked BEFORE a new customer is created, so a bad selection
 * never leaves an unused customer behind. All or nothing.
 */
export async function linkWalkInsAction(receiptNos: unknown, target: unknown): Promise<LinkActionResult> {
  const me = await staffWithPermission("linkWalkIns");
  if (!me) return { ok: false, error: NOT_TICKED_ERROR };
  if (!Array.isArray(receiptNos) || receiptNos.length > MAX_LINK) {
    return { ok: false, error: "Tick between 1 and 200 Walk-in sales." };
  }
  const nos = receiptNos.map(toPositiveInt);
  if (nos.some((n) => n === null)) return { ok: false, error: "A receipt number isn't valid. Reload the page." };
  const list = nos as number[];

  const precheck = walkInLinkProblem(await readSales(), [...new Set(list)]);
  if (precheck) return { ok: false, error: precheck };

  const t = (typeof target === "object" && target !== null ? target : {}) as Record<string, unknown>;
  const by = { id: me.id, name: me.name };
  let ref: CustomerRef;
  if (typeof t.customerId === "string" && t.customerId) {
    const customer = await getCustomer(t.customerId);
    if (!customer) return { ok: false, error: "That customer was not found. Pick them again." };
    ref = customerRef(customer);
  } else {
    const f = (typeof t.newCustomer === "object" && t.newCustomer !== null ? t.newCustomer : {}) as Record<
      string,
      unknown
    >;
    const added = await addCustomer(
      { name: f.name, phone: f.phone, location: f.location, email: f.email, notes: f.notes },
      by,
    );
    if (!added.ok) return added;
    ref = customerRef(added.customer);
  }

  const result = await linkWalkInSales(list, ref, by);
  if (!result.ok) return result;
  revalidatePath("/transactions");
  revalidatePath("/customers");
  const n = result.sales.length;
  return { ok: true, message: `${n} Walk-in sale${n === 1 ? " was" : "s were"} linked to ${ref.name}.` };
}

/** Undo a later link: the sale goes back to Walk-in (recorded). Managers only. */
export async function unlinkWalkInAction(receiptNo: unknown): Promise<LinkActionResult> {
  const me = await staffWithPermission("linkWalkIns");
  if (!me) return { ok: false, error: NOT_TICKED_ERROR };
  const no = toPositiveInt(receiptNo);
  if (!no) return { ok: false, error: "That receipt number isn't valid." };
  const result = await unlinkWalkInSale(no, { id: me.id, name: me.name });
  if (!result.ok) return result;
  revalidatePath("/transactions");
  revalidatePath("/customers");
  return { ok: true, message: `Receipt No. ${no} is back to Walk-in.` };
}
