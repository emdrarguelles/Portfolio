// Parked orders — TEMPORARY STORE: data/parked.json (see lib/data/store.ts).
//
// A parked order is an order saved WITHOUT payment, e.g. laundry dropped
// off today and paid on pick-up. It gets a claim number (P-1, P-2, …,
// counted per branch: lib/parked-claims.ts) and stays "open" until it is
// paid (it then becomes a normal sale) or cancelled by a manager. An order
// is found by its branch + claim number; only the branch that parked it
// can change it. Nothing is ever deleted.
import type { Discount, SaleLine, Totals } from "@/lib/cart";
import type { CustomerRef } from "@/lib/customers";
import { findClaim, nextClaimNo } from "@/lib/parked-claims";
import { matchesParkedSearch } from "@/lib/parked-search";
import type { StaffRef } from "@/lib/staff-rules";
import { dataFile, readJson, runExclusive, writeJson } from "./store";

export type ParkedCustomer = {
  name: string;
  /** Phone number; may be empty */
  phone: string;
  /** Free text, e.g. "Tower 2 unit 12B". Missing on orders parked before
      notes had their own box (their phone may hold a note instead). */
  notes?: string;
};

export type ParkedOrder = Totals & {
  claimNo: number;
  status: "open" | "paid" | "cancelled";
  customer: ParkedCustomer;
  lines: SaleLine[];
  discountRule: Discount | null;
  /** ISO time it was first parked */
  parkedAt: string;
  /** ISO time of the last change */
  updatedAt: string;
  branchId: number;
  branchName: string;
  /** Who parked it, or last saved changes to it */
  parkedBy?: StaffRef;
  /** The customer linked at the Register, if any (a copy of who it was then) */
  linkedCustomer?: CustomerRef;
  /** Parked as Walk-in (no saved customer): `customer` has their name and phone */
  walkIn?: boolean;
  paid?: { at: string; receiptNo: number };
  cancelled?: ParkedCancel;
  /** Cancels that were taken back (Requests → Revert, decision 0058) */
  revertedCancels?: { cancelled: ParkedCancel; at: string; by: StaffRef; reason: string }[];
};

export type ParkedCancel = {
  at: string;
  reason: string;
  /** The manager who approved it (missing on cancels made before sign-in existed) */
  approvedBy?: StaffRef;
};

const PARKED_FILE = dataFile("parked.json");

export function readParked(): Promise<ParkedOrder[]> {
  return readJson<ParkedOrder[]>(PARKED_FILE, []);
}

/** Only for code already inside runExclusive (see payParkedOrder in sales.ts) */
export function writeParked(orders: ParkedOrder[]): Promise<void> {
  return writeJson(PARKED_FILE, orders);
}

export async function getParked(branchId: number, claimNo: number): Promise<ParkedOrder | undefined> {
  return (await readParked()).find((o) => o.branchId === branchId && o.claimNo === claimNo);
}

/**
 * Unpaid orders, newest first, optionally matching a search (rule in
 * lib/parked-search.ts). `branchIds` = the branches to list (null = all).
 */
export async function listOpenParked(search = "", branchIds: readonly number[] | null = null): Promise<ParkedOrder[]> {
  return (await readParked())
    .filter((o) => o.status === "open" && (branchIds === null || branchIds.includes(o.branchId)) && matchesParkedSearch(o, search))
    .sort((a, b) => b.parkedAt.localeCompare(a.parkedAt) || b.claimNo - a.claimNo);
}

export type ParkDraft = Totals & {
  customer: ParkedCustomer;
  lines: SaleLine[];
  discountRule: Discount | null;
  branchId: number;
  branchName: string;
  parkedBy?: StaffRef;
  /** The customer linked at the Register, if any */
  linkedCustomer?: CustomerRef;
  /** Parked as Walk-in */
  walkIn?: boolean;
};

/** Why a parked order couldn't be changed: gone, already paid / cancelled, or another branch's */
export type ParkedFail =
  | { ok: false; error: "not-found" | "not-open" }
  | { ok: false; error: "other-branch"; branchName: string };

export type ParkResult = { ok: true; order: ParkedOrder } | ParkedFail;

/**
 * Parks an order. Without `claimNo` it is a new order with its branch's
 * next claim number; with one, that branch's open order is replaced by the
 * new items (prices as they are now). Paid or cancelled orders, and other
 * branches' orders, can't be changed.
 */
export function parkOrder(draft: ParkDraft, now: string, claimNo?: number): Promise<ParkResult> {
  return runExclusive<ParkResult>(async () => {
    const orders = await readParked();

    if (claimNo === undefined) {
      const next = nextClaimNo(orders, draft.branchId);
      const order: ParkedOrder = { ...draft, claimNo: next, status: "open", parkedAt: now, updatedAt: now };
      await writeParked([...orders, order]);
      return { ok: true, order };
    }

    const found = findClaim(orders, draft.branchId, claimNo);
    if (!found.ok) return found;
    const index = found.index;
    if (orders[index].status !== "open") return { ok: false, error: "not-open" };
    // linkedCustomer is set from the draft even when empty, so removing the
    // customer before parking again really removes the link
    const order: ParkedOrder = {
      ...orders[index],
      ...draft,
      linkedCustomer: draft.linkedCustomer,
      walkIn: draft.walkIn,
      updatedAt: now,
    };
    const next = orders.slice();
    next[index] = order;
    await writeParked(next);
    return { ok: true, order };
  });
}

/** Cancels this branch's open order with that claim number. */
export function cancelParked(branchId: number, claimNo: number, cancelled: ParkedCancel): Promise<ParkResult> {
  return runExclusive<ParkResult>(async () => {
    const orders = await readParked();
    const found = findClaim(orders, branchId, claimNo);
    if (!found.ok) return found;
    const index = found.index;
    if (orders[index].status !== "open") return { ok: false, error: "not-open" };
    const order: ParkedOrder = { ...orders[index], status: "cancelled", cancelled, updatedAt: cancelled.at };
    const next = orders.slice();
    next[index] = order;
    await writeParked(next);
    return { ok: true, order };
  });
}

/** Puts an order a request cancelled back in Saved Park. `madeBy` = when that request was completed */
export function revertCancel(branchId: number, claimNo: number, madeBy: string, by: StaffRef, reason: string, now: Date = new Date()): Promise<{ ok: true } | { ok: false }> {
  return runExclusive<{ ok: true } | { ok: false }>(async () => {
    const orders = await readParked();
    const found = findClaim(orders, branchId, claimNo);
    if (!found.ok) return { ok: false };
    const { cancelled, ...order } = orders[found.index];
    if (order.status !== "cancelled" || !cancelled || cancelled.at > madeBy) return { ok: false };
    const at = now.toISOString();
    const next = orders.slice();
    next[found.index] = { ...order, status: "open", updatedAt: at, revertedCancels: [...(order.revertedCancels ?? []), { cancelled, at, by, reason }] };
    await writeParked(next);
    return { ok: true };
  });
}
