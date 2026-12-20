// Saved sales — TEMPORARY STORE: data/sales.json (see lib/data/store.ts).
//
// Server only. Used by the Register (checkout, receipts) and Transactions
// (list, refunds, CSV). In Phase 9 these functions become database
// queries; the callers don't change.
import type { SaleDraft, WalkInContact } from "@/lib/cart";
import type { CustomerRef } from "@/lib/customers";
import { getShopToday } from "@/lib/date";
import type { StaffRef } from "@/lib/staff-rules";
import { findClaim } from "@/lib/parked-claims";
import { readParked, writeParked, type ParkedFail } from "./parked";
import { dataFile, readJson, runExclusive, writeJson } from "./store";

export type Refund = {
  /** ISO time of the refund */
  at: string;
  reason: string;
  /** The manager who approved it (missing on refunds made before sign-in existed) */
  approvedBy?: StaffRef;
};

/** A refund that was taken back (Revert refund in Transactions, or Requests → Revert; decisions 0058, 0059) */
export type RevertedRefund = { refund: Refund; at: string; by: StaffRef; reason: string };

/** Set when the sale was a parked order paid later */
export type SaleParkedInfo = {
  claimNo: number;
  name: string;
  phone: string;
  notes?: string;
  /** ISO time it was first parked */
  parkedAt: string;
};

export type Sale = SaleDraft & {
  receiptNo: number;
  /** ISO time the sale was paid and saved (the date it counts on) */
  createdAt: string;
  branchId: number;
  branchName: string;
  /** Who rang it up and took payment (missing on sales made before sign-in existed) */
  cashier?: StaffRef;
  /** Set once the whole sale is refunded; a revert takes it back (then it moves to revertedRefunds) and the sale can be refunded again, any number of times */
  refund?: Refund;
  revertedRefunds?: RevertedRefund[];
  parked?: SaleParkedInfo;
  /** The customer linked at the Register (a copy of who it was then) */
  customer?: CustomerRef;
  /**
   * Sold as Walk-in (no saved customer). Older sales have neither. It stays
   * true after a manager links the sale to a customer later (Transactions →
   * Make customer): then `customer` is set too, and customerLinks says when.
   */
  walkIn?: boolean;
  /** The walk-in's name and phone, to call them (missing on walk-in sales before decision 0050) */
  walkInContact?: WalkInContact;
  /** Walk-in sales linked to / unlinked from a customer later, oldest first */
  customerLinks?: CustomerLink[];
};

export type CustomerLink = {
  action: "linked" | "unlinked";
  customer: CustomerRef;
  at: string;
  /** The manager who did it */
  by: StaffRef;
};

const SALES_FILE = dataFile("sales.json");

export function readSales(): Promise<Sale[]> {
  return readJson<Sale[]>(SALES_FILE, []);
}

export async function getSale(receiptNo: number): Promise<Sale | undefined> {
  return (await readSales()).find((sale) => sale.receiptNo === receiptNo);
}

export async function getLastReceiptNo(): Promise<number | null> {
  const sales = await readSales();
  return sales.length ? sales[sales.length - 1].receiptNo : null;
}

/** Sales made on Manila dates from `from` to `to` (inclusive). */
export async function getSalesInRange(from: string, to: string): Promise<Sale[]> {
  return (await readSales()).filter((sale) => {
    const day = getShopToday(new Date(sale.createdAt));
    return day >= from && day <= to;
  });
}

const nextReceiptNo = (sales: Sale[]) => (sales.length ? sales[sales.length - 1].receiptNo : 0) + 1;

/** Saves the sale with the next receipt number (1, 2, 3, …) and returns it. */
export function saveSale(draft: Omit<Sale, "receiptNo">): Promise<Sale> {
  return runExclusive(async () => {
    const sales = await readSales();
    const sale: Sale = { receiptNo: nextReceiptNo(sales), ...draft };
    await writeJson(SALES_FILE, [...sales, sale]);
    return sale;
  });
}

export type PayParkedResult = { ok: true; sale: Sale } | ParkedFail;

/**
 * Pays a parked order: saves the sale AND marks the order paid, as one
 * step. Fails if the order was already paid or cancelled, so the same
 * parked order can never be paid twice (e.g. from two tablets).
 */
export function payParkedOrder(
  claimNo: number,
  draft: Omit<Sale, "receiptNo" | "parked">,
): Promise<PayParkedResult> {
  return runExclusive<PayParkedResult>(async () => {
    const parked = await readParked();
    // Only the branch that parked it (the sale's branch = this tablet's) can take payment
    const found = findClaim(parked, draft.branchId, claimNo);
    if (!found.ok) return found;
    const index = found.index;
    const order = parked[index];
    if (order.status !== "open") return { ok: false, error: "not-open" };

    const sales = await readSales();
    const sale: Sale = {
      receiptNo: nextReceiptNo(sales),
      ...draft,
      parked: {
        claimNo,
        name: order.customer.name,
        phone: order.customer.phone,
        notes: order.customer.notes ?? "",
        parkedAt: order.parkedAt,
      },
    };
    // Sale first: if the second write failed, the money is still on record
    // (and the order still shows as unpaid, to be sorted out by hand).
    await writeJson(SALES_FILE, [...sales, sale]);
    const next = parked.slice();
    next[index] = { ...order, status: "paid", paid: { at: draft.createdAt, receiptNo: sale.receiptNo } };
    await writeParked(next);
    return { ok: true, sale };
  });
}

export type RefundResult =
  | { ok: true; sale: Sale }
  | { ok: false; error: "not-found" | "already-refunded" };

/** Marks the whole sale refunded. A sale can only be refunded once. */
export function refundSale(receiptNo: number, refund: Refund): Promise<RefundResult> {
  return runExclusive<RefundResult>(async () => {
    const sales = await readSales();
    const index = sales.findIndex((sale) => sale.receiptNo === receiptNo);
    if (index === -1) return { ok: false, error: "not-found" };
    if (sales[index].refund) return { ok: false, error: "already-refunded" };

    const updated: Sale = { ...sales[index], refund };
    const next = sales.slice();
    next[index] = updated;
    await writeJson(SALES_FILE, next);
    return { ok: true, sale: updated };
  });
}

/**
 * Takes back a refund, so the sale counts again; the refund is kept in
 * `revertedRefunds`. `madeBy` = when the refund was made, or its request
 * completed: a refund made after that is another one and stays.
 */
export function revertRefund(receiptNo: number, madeBy: string, by: StaffRef, reason: string, now: Date = new Date()): Promise<{ ok: true } | { ok: false; error: string }> {
  return runExclusive<{ ok: true } | { ok: false; error: string }>(async () => {
    const sales = await readSales();
    const index = sales.findIndex((sale) => sale.receiptNo === receiptNo);
    if (index === -1) return { ok: false, error: `Receipt No. ${receiptNo} was not found.` };
    const { refund, ...sale } = sales[index];
    if (!refund) return { ok: false, error: `Receipt No. ${receiptNo} isn't refunded any more.` };
    if (refund.at > madeBy) return { ok: false, error: `Receipt No. ${receiptNo} was refunded again since. Reload the page.` };
    const next = sales.slice();
    next[index] = { ...sale, revertedRefunds: [...(sale.revertedRefunds ?? []), { refund, at: now.toISOString(), by, reason }] };
    await writeJson(SALES_FILE, next);
    return { ok: true };
  });
}

export type LinkResult = { ok: true; sales: Sale[] } | { ok: false; error: string };

/** Why these sales can't be linked to a customer, or null (checked before and while saving). */
export function walkInLinkProblem(sales: Sale[], receiptNos: number[]): string | null {
  if (receiptNos.length === 0) return "Tick at least one Walk-in sale.";
  for (const no of receiptNos) {
    const sale = sales.find((x) => x.receiptNo === no);
    if (!sale) return `Receipt No. ${no} was not found. Reload the page.`;
    if (!sale.walkIn) return `Receipt No. ${no} wasn't sold to Walk-in.`;
    if (sale.customer) return `Receipt No. ${no} is already linked to ${sale.customer.name}.`;
  }
  return null;
}

/**
 * Transactions → Make customer: link Walk-in sales to a customer, all or
 * nothing. Each sale stays marked as first sold to Walk-in, and records
 * who linked it and when. Their totals then count for the customer.
 */
export function linkWalkInSales(receiptNos: number[], customer: CustomerRef, by: StaffRef, now: Date = new Date()): Promise<LinkResult> {
  return runExclusive<LinkResult>(async () => {
    const sales = await readSales();
    const unique = [...new Set(receiptNos)];
    const problem = walkInLinkProblem(sales, unique);
    if (problem) return { ok: false, error: problem };
    const at = now.toISOString();
    const linked: Sale[] = [];
    const next = sales.map((sale) => {
      if (!unique.includes(sale.receiptNo)) return sale;
      const updated: Sale = {
        ...sale,
        customer,
        customerLinks: [...(sale.customerLinks ?? []), { action: "linked", customer, at, by }],
      };
      linked.push(updated);
      return updated;
    });
    await writeJson(SALES_FILE, next);
    return { ok: true, sales: linked };
  });
}

/** Undo: a sale that was linked later goes back to Walk-in (recorded too). */
export function unlinkWalkInSale(receiptNo: number, by: StaffRef, now: Date = new Date()): Promise<LinkResult> {
  return runExclusive<LinkResult>(async () => {
    const sales = await readSales();
    const index = sales.findIndex((x) => x.receiptNo === receiptNo);
    if (index === -1) return { ok: false, error: `Receipt No. ${receiptNo} was not found.` };
    const sale = sales[index];
    if (!sale.walkIn || !sale.customer) return { ok: false, error: "Only a Walk-in sale that was linked later can be unlinked." };
    const { customer, ...rest } = sale;
    const updated: Sale = {
      ...rest,
      customerLinks: [...(sale.customerLinks ?? []), { action: "unlinked", customer, at: now.toISOString(), by }],
    };
    const next = sales.slice();
    next[index] = updated;
    await writeJson(SALES_FILE, next);
    return { ok: true, sales: [updated] };
  });
}
