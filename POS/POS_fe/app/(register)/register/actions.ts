"use server";
// Server Actions for /register.
//
// The browser calls these like normal async functions; Next.js turns each
// call into a request behind the scenes. Because anyone could send that
// request, every input is checked and re-priced on the server
// (lib/cart.ts) against the saved catalog (readSellableCatalog: hidden items, options
// and steps can't be sold) before anything
// is saved.
//
// They return the saved sale or parked order, so the Register can show the
// receipt or claim slip in its right panel without loading another page.
// revalidatePath("/register") refreshes what the page read from the server
// (last receipt number, Saved Park list); the cart and panel stay as they are.
//
// Every action first checks who is signed in (staffForAction), and records
// them: the cashier on sales and parked orders, the approving manager on
// cancels. "Handled by" is checked against the active staff list.
//
// (A "use server" file may only export async functions; types are fine.)
import { revalidatePath } from "next/cache";
import {
  buildCustomer,
  buildOrder,
  buildSale,
  buildWalkIn,
  CUSTOMER_REQUIRED,
  toPositiveInt,
  type WalkInContact,
} from "@/lib/cart";
import { cancelParked, parkOrder, type ParkedFail, type ParkedOrder } from "@/lib/data/parked";
import { getSale, payParkedOrder, saveSale, type Sale } from "@/lib/data/sales";
import { branchForAction } from "@/lib/data/branches";
import { applySaleToStock } from "@/lib/data/inventory";
import { NO_BRANCH_ERROR } from "@/lib/branches";
import { approveByManager } from "@/lib/approvals";
import { SIGNED_OUT_ERROR, staffForAction } from "@/lib/auth";
import { listActiveStaff } from "@/lib/data/staff";
import { readSellableCatalog } from "@/lib/data/items";
import { readPaymentMethods } from "@/lib/data/payment-methods";
import { addCustomer, addMissingPhone, getCustomer, searchCustomers } from "@/lib/data/customers";
import {
  customerRef,
  type Customer,
  type CustomerFields,
  type CustomerRef,
  type CustomerWithStats,
} from "@/lib/customers";
import { formatClaimNo } from "@/lib/format";
import { otherBranchMessage } from "@/lib/parked-claims";

const activeStaffNames = async () => (await listActiveStaff()).map((s) => s.name);

const CUSTOMER_GONE = "That customer was not found. Pick them again with the Customer button, or remove them.";

type OrderWho =
  | { ok: true; customer: CustomerRef; walkIn?: undefined }
  | { ok: true; customer?: undefined; walkIn: WalkInContact }
  | { ok: false; error: string };

/**
 * Who the order is for, with a phone number: REQUIRED on every sale and
 * parked order (decision 0050). Either a saved customer (only the id comes
 * from the browser; name and phone are read from the saved customer) or a
 * walk-in (`walkIn`: the name and phone typed at the Register).
 */
async function orderWho(input: unknown): Promise<OrderWho> {
  const raw = input as { customerId?: unknown; walkIn?: unknown };
  const id = raw.customerId;
  if (id !== undefined && id !== null && id !== "") {
    const customer = await getCustomer(id);
    if (!customer) return { ok: false, error: CUSTOMER_GONE };
    if (!customer.phone) {
      return { ok: false, error: `${customer.name} has no phone number yet. Tap their name beside Order and add it.` };
    }
    return { ok: true, customer: customerRef(customer) };
  }
  if (raw.walkIn) {
    const checked = buildWalkIn(raw.walkIn);
    return checked.ok ? { ok: true, walkIn: checked.contact } : { ok: false, error: `Walk-in: ${checked.error}` };
  }
  return { ok: false, error: CUSTOMER_REQUIRED };
}

export type CheckoutResult = { ok: true; sale: Sale } | { ok: false; error: string };
export type ParkActionResult = { ok: true; order: ParkedOrder } | { ok: false; error: string };
export type CancelParkedResult = { ok: true } | { ok: false; error: string };
export type ReceiptLookupResult = { ok: true; sale: Sale } | { ok: false; error: string };

const NOT_OPEN = (claimNo: number) =>
  `${formatClaimNo(claimNo)} is already paid or cancelled. Open Saved Park to see the open orders.`;
const NOT_FOUND = (claimNo: number) => `${formatClaimNo(claimNo)} was not found.`;

/** The words for a parked order that couldn't be paid, changed or cancelled */
const parkedError = (fail: ParkedFail, claimNo: number) =>
  fail.error === "other-branch"
    ? otherBranchMessage(claimNo, fail.branchName)
    : fail.error === "not-open"
      ? NOT_OPEN(claimNo)
      : NOT_FOUND(claimNo);

/**
 * After a sale is saved: its linked products come off that branch's stock
 * (Link Add-ons), at today's cost each. A separate write after the sale; if it fails the
 * sale still stands (logged), so the till never stops.
 */
async function takeFromStock(sale: Sale) {
  try {
    if (await applySaleToStock(sale)) revalidatePath("/inventory", "layout");
  } catch (error) {
    console.error(`checkout: sale ${sale.receiptNo} saved, but its products could not be taken off stock`, error);
  }
}

/**
 * Pays with a method from Settings → Sales & Inventory (checked against the
 * saved list: one turned off since the page loaded is refused), or Split.
 * With `claimNo` it pays that parked order.
 */
export async function checkout(input: unknown): Promise<CheckoutResult> {
  const cashier = await staffForAction();
  if (!cashier) return { ok: false, error: SIGNED_OUT_ERROR };
  const checked = buildSale(input, await readSellableCatalog(), await activeStaffNames(), await readPaymentMethods());
  if (!checked.ok) return checked;
  const who = await orderWho(input);
  if (!who.ok) return who;
  const branch = await branchForAction();
  if (!branch) return { ok: false, error: NO_BRANCH_ERROR };

  const draft = {
    ...checked.sale,
    createdAt: new Date().toISOString(), // paid today = counts today
    branchId: branch.id,
    branchName: branch.name,
    cashier: { id: cashier.id, name: cashier.name },
    ...(who.customer ? { customer: who.customer } : { walkIn: true, walkInContact: who.walkIn }),
  };
  const rawClaim = (input as { claimNo?: unknown }).claimNo;

  try {
    let sale: Sale;
    if (rawClaim === undefined || rawClaim === null) {
      sale = await saveSale(draft);
    } else {
      const claimNo = toPositiveInt(rawClaim);
      if (!claimNo) return { ok: false, error: "That claim number isn't valid." };
      const result = await payParkedOrder(claimNo, draft);
      if (!result.ok) return { ok: false, error: parkedError(result, claimNo) };
      sale = result.sale;
    }
    revalidatePath("/register");
    await takeFromStock(sale);
    return { ok: true, sale };
  } catch (error) {
    console.error("checkout: could not save the sale", error);
    return { ok: false, error: "The sale could not be saved. Nothing was charged; please try again." };
  }
}

/** Saves the order unpaid. With `claimNo` it updates that open parked order. */
export async function parkOrderAction(input: unknown): Promise<ParkActionResult> {
  const cashier = await staffForAction();
  if (!cashier) return { ok: false, error: SIGNED_OUT_ERROR };
  const order = buildOrder(input, await readSellableCatalog(), await activeStaffNames());
  if (!order.ok) return order;
  const customer = buildCustomer((input as { customer?: unknown }).customer);
  if (!customer.ok) return customer;
  const who = await orderWho(input);
  if (!who.ok) return who;

  const rawClaim = (input as { claimNo?: unknown }).claimNo;
  const claimNo = rawClaim === undefined || rawClaim === null ? undefined : toPositiveInt(rawClaim);
  if (claimNo === null) return { ok: false, error: "That claim number isn't valid." };

  const branch = await branchForAction();
  if (!branch) return { ok: false, error: NO_BRANCH_ERROR };
  try {
    const result = await parkOrder(
      {
        ...order.order,
        customer: customer.customer,
        branchId: branch.id,
        branchName: branch.name,
        parkedBy: { id: cashier.id, name: cashier.name },
        linkedCustomer: who.customer,
        walkIn: who.walkIn ? true : undefined, // their name and phone are in `customer` above
      },
      new Date().toISOString(),
      claimNo,
    );
    if (!result.ok) return { ok: false, error: parkedError(result, claimNo as number) };
    revalidatePath("/register");
    return { ok: true, order: result.order };
  } catch (error) {
    console.error("parkOrderAction: could not save the parked order", error);
    return { ok: false, error: "The order could not be parked. Please try again." };
  }
}

/** Cancels an unpaid parked order. A manager approves it with their own name and PIN. */
export async function cancelParkedAction(
  claimNo: unknown,
  reason: unknown,
  managerId: unknown,
  pin: unknown,
): Promise<CancelParkedResult> {
  if (!(await staffForAction())) return { ok: false, error: SIGNED_OUT_ERROR };
  const no = toPositiveInt(claimNo);
  if (!no) return { ok: false, error: "That claim number isn't valid." };
  // Only this tablet's branch's orders (claim numbers are counted per branch)
  const branch = await branchForAction();
  if (!branch) return { ok: false, error: NO_BRANCH_ERROR };
  const why = typeof reason === "string" ? reason.trim() : "";
  if (why.length < 3) return { ok: false, error: "Write a short reason for cancelling." };
  if (why.length > 200) return { ok: false, error: "Keep the reason under 200 characters." };

  // Checked after the reason, so a typo in the reason doesn't use up a PIN try
  const approval = await approveByManager(managerId, pin, branch.id);
  if (!approval.ok) return approval;

  try {
    const result = await cancelParked(branch.id, no, {
      at: new Date().toISOString(),
      reason: why,
      approvedBy: approval.approvedBy,
    });
    if (!result.ok) return { ok: false, error: parkedError(result, no) };
  } catch (error) {
    console.error("cancelParkedAction: could not save", error);
    return { ok: false, error: "The cancel could not be saved. Please try again." };
  }
  revalidatePath("/register"); // refreshes the Saved Park list
  return { ok: true };
}

/** Finds a saved receipt to show again (Print tab → reprint). Read-only. */
export async function getReceiptAction(receiptNo: unknown): Promise<ReceiptLookupResult> {
  if (!(await staffForAction())) return { ok: false, error: SIGNED_OUT_ERROR };
  const no = toPositiveInt(receiptNo);
  if (!no) return { ok: false, error: "Enter a receipt number, like 12." };
  const sale = await getSale(no);
  return sale ? { ok: true, sale } : { ok: false, error: `Receipt No. ${no} was not found.` };
}

export type CustomerSearchResult = { ok: true; customers: CustomerWithStats[] } | { ok: false; error: string };
export type AddCustomerActionResult =
  { ok: true; customer: Customer } | { ok: false; error: string; field?: keyof CustomerFields };

/** Customer button: search by name or phone (empty = most recently added). Read-only. */
export async function searchCustomersAction(query: unknown): Promise<CustomerSearchResult> {
  if (!(await staffForAction())) return { ok: false, error: SIGNED_OUT_ERROR };
  const q = typeof query === "string" ? query.slice(0, 60) : "";
  return { ok: true, customers: await searchCustomers(q) };
}

/**
 * Customer panel: a customer saved without a phone number gets one before
 * the order. Anyone signed in; it only fills an empty phone.
 */
export async function addMissingPhoneAction(customerId: unknown, phone: unknown): Promise<AddCustomerActionResult> {
  const me = await staffForAction();
  if (!me) return { ok: false, error: SIGNED_OUT_ERROR };
  const result = await addMissingPhone(customerId, phone, { id: me.id, name: me.name });
  if (result.ok) revalidatePath("/customers");
  return result;
}

/** Customer button → New customer. Cashiers and managers can add. */
export async function addCustomerAction(input: unknown): Promise<AddCustomerActionResult> {
  const me = await staffForAction();
  if (!me) return { ok: false, error: SIGNED_OUT_ERROR };
  const raw = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>;
  return addCustomer(
    { name: raw.name, phone: raw.phone, location: raw.location, email: raw.email, notes: raw.notes },
    { id: me.id, name: me.name },
  );
}
