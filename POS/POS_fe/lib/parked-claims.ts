// Claim numbers per branch (shared rules, no file access). Each branch
// counts its own run (P-1, P-2, …; decided 2026-12-04), so a parked order
// is known by its branch AND claim number. Paying, parking changes again
// and cancelling work only on the branch that parked it. Receipt numbers
// stay one run for the whole shop. Used by lib/data/parked.ts and
// lib/data/sales.ts (payParkedOrder).
import { formatClaimNo } from "./format";

type Claimed = { branchId: number; branchName: string; claimNo: number; status: string };

/** The next claim number for a branch: its highest so far + 1 */
export function nextClaimNo(orders: readonly Claimed[], branchId: number): number {
  return orders.reduce((max, o) => (o.branchId === branchId && o.claimNo > max ? o.claimNo : max), 0) + 1;
}

export type ClaimLookup =
  | { ok: true; index: number }
  | { ok: false; error: "not-found" }
  | { ok: false; error: "other-branch"; branchName: string };

/** This branch's order with that claim number; else whether another branch has one (an open one first) */
export function findClaim(orders: readonly Claimed[], branchId: number, claimNo: number): ClaimLookup {
  const index = orders.findIndex((o) => o.branchId === branchId && o.claimNo === claimNo);
  if (index !== -1) return { ok: true, index };
  const elsewhere = orders.filter((o) => o.claimNo === claimNo);
  const other = elsewhere.find((o) => o.status === "open") ?? elsewhere[0];
  return other ? { ok: false, error: "other-branch", branchName: other.branchName } : { ok: false, error: "not-found" };
}

/** "P-12 was parked at Yellow City Tower 1. Open it on that branch's tablet." */
export const otherBranchMessage = (claimNo: number, branchName: string) =>
  `${formatClaimNo(claimNo)} was parked at ${branchName}. Open it on that branch's tablet.`;
