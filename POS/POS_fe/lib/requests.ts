// Change requests (plain rules, no file access; the store is
// lib/data/requests.ts). When no approver is around, staff send a request
// instead of getting a PIN on the spot: what should happen, why, and their
// own PIN. An approver (Super Admin anywhere, ticked roles at their home
// branch, lib/permissions.ts) later opens the Requests page and either
// does it (their name + PIN, then the change happens exactly as asked) or
// declines it with a reason.
//
// Kinds: refund a sale, cancel a parked order, change or delete a Cash
// Drawer entry; customers (everyone can see them, only ticked roles edit):
// change details, archive / restore, "Before this POS" totals. More kinds
// come later, one at a time.
import type { StaffRef } from "./staff-rules";

export type RequestKind =
  | "refund"
  | "cancelParked"
  | "drawerEdit"
  | "drawerDelete"
  | "customerEdit"
  | "customerArchive"
  | "customerTotals";

/** A customer's details as asked for (all five, checked like the Customers page) */
export type CustomerDetails = { name: string; phone: string; location: string; email: string; notes: string };

/** What the request is about, and what to change */
export type RequestTarget =
  | { kind: "refund"; receiptNo: number }
  | { kind: "cancelParked"; claimNo: number }
  | { kind: "drawerEdit"; entryId: string; amount: number; name: string; paidWith: "cash" | "nonCash" }
  | { kind: "drawerDelete"; entryId: string }
  | { kind: "customerEdit"; customerId: string; details: CustomerDetails }
  | { kind: "customerArchive"; customerId: string; archive: boolean }
  | { kind: "customerTotals"; customerId: string; orders: number; spent: number };

/** Saved words; on screen: Pending, Completed, Declined (REQUEST_STATUS_LABEL) */
export type RequestStatus = "waiting" | "done" | "declined";

export type ChangeRequest = {
  id: string;
  target: RequestTarget;
  /** What the person saw when asking, e.g. "Receipt No. 12 · ₱240.00" */
  summary: string;
  branchId: number;
  branchName: string;
  reason: string;
  requestedBy: StaffRef;
  at: string;
  status: RequestStatus;
  /** Done or declined: who, when, and (declined) why */
  closed: { at: string; by: StaffRef; note: string } | null;
};

export const REQUEST_REASON_MIN = 3;
export const REQUEST_REASON_MAX = 200;

export const REQUEST_STATUS_LABEL: Record<RequestStatus, string> = { waiting: "Pending", done: "Completed", declined: "Declined" };

/** The tabs on the Requests page, in order */
export const REQUEST_TABS: { status: RequestStatus; label: string }[] = [
  { status: "waiting", label: REQUEST_STATUS_LABEL.waiting },
  { status: "done", label: REQUEST_STATUS_LABEL.done },
  { status: "declined", label: REQUEST_STATUS_LABEL.declined },
];

const KIND_LABEL: Record<RequestKind, string> = {
  refund: "Refund",
  cancelParked: "Cancel parked order",
  drawerEdit: "Change Cash Drawer entry",
  drawerDelete: "Delete Cash Drawer entry",
  customerEdit: "Change customer details",
  customerArchive: "Archive customer",
  customerTotals: "Change customer's Before this POS totals",
};

/** "Refund", "Cancel parked order", … (screen words) */
export const requestKindLabel = (kind: RequestKind): string => KIND_LABEL[kind];

/** The heading of a request: like requestKindLabel, but says Restore for a restore */
export const requestLabel = (target: RequestTarget): string =>
  target.kind === "customerArchive" && !target.archive ? "Restore customer" : KIND_LABEL[target.kind];

export function tidyReason(value: unknown): string {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

/** A request's or a decline's reason; null = fine */
export function requestReasonProblem(reason: string): string | null {
  if (reason.length < REQUEST_REASON_MIN) return "Write a short reason.";
  if (reason.length > REQUEST_REASON_MAX) return `Keep the reason under ${REQUEST_REASON_MAX} characters.`;
  return null;
}

/** The item a request is about: two requests with the same key are for the same thing */
export function targetKey(target: RequestTarget): string {
  switch (target.kind) {
    case "refund":
      return `sale:${target.receiptNo}`;
    case "cancelParked":
      return `parked:${target.claimNo}`;
    case "drawerEdit":
    case "drawerDelete":
      return `drawer:${target.entryId}`;
    case "customerEdit":
    case "customerArchive":
    case "customerTotals":
      return `customer:${target.customerId}`;
  }
}

/** Customers are shared by every branch, so one waiting request per customer whatever the branch */
const SHARED_KEY = /^customer:/;

/**
 * One waiting request per item (a refund and a cancel can't both wait for
 * the same thing; a drawer entry can't have an edit and a delete waiting).
 * Parked claim numbers are counted per branch, so the branch is part of it.
 */
export function waitingFor(list: readonly ChangeRequest[], target: RequestTarget, branchId: number): ChangeRequest | undefined {
  const key = targetKey(target);
  return list.find(
    (r) => r.status === "waiting" && (r.branchId === branchId || SHARED_KEY.test(key)) && targetKey(r.target) === key,
  );
}

export const ALREADY_WAITING = "A request for this is already pending. An approver will look at it on the Requests page.";

/** Only a waiting request can be done or declined */
export function closeProblem(request: ChangeRequest | undefined): string | null {
  if (!request) return "That request was not found. Reload the page.";
  if (request.status === "done") return "That request was already completed.";
  if (request.status === "declined") return "That request was already declined.";
  return null;
}

/**
 * What someone sees on the Requests page: approvers see every request at the
 * branches they approve for (`canApproveAt`); everyone also sees their own.
 * Newest first.
 */
export function requestsFor(
  list: readonly ChangeRequest[],
  viewerId: string,
  canApproveAt: (branchId: number) => boolean,
): ChangeRequest[] {
  return list
    .filter((r) => r.requestedBy.id === viewerId || canApproveAt(r.branchId))
    .slice()
    .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
}

/** The red number on the bell: waiting requests this person can carry out */
export function bellCount(list: readonly ChangeRequest[], canApproveAt: (branchId: number) => boolean): number {
  return list.filter((r) => r.status === "waiting" && canApproveAt(r.branchId)).length;
}

/** A tab of the Requests page */
export const requestsTabHref = (status: RequestStatus): string => (status === "waiting" ? "/requests" : `/requests?tab=${status}`);

/** The bell's list shows this many per group; the rest is on the Requests page */
export const BELL_LIST_MAX = 5;
/** How long an answer to someone's own request stays in their bell's list */
export const BELL_ANSWER_DAYS = 7;

/** One row of the bell's list */
export type BellItem = {
  id: string;
  status: RequestStatus;
  label: string;
  summary: string;
  branchName: string;
  /** Waiting: who asked and when. Done / declined: who answered and when */
  by: string;
  at: string;
  /** Why it was declined */
  note: string;
};

export type BellList = { waitingCount: number; waiting: BellItem[]; answered: BellItem[] };

/**
 * The list under the bell: the newest waiting requests this person can
 * approve (waitingCount is all of them, the red number), and their own
 * requests someone else did or declined in the last BELL_ANSWER_DAYS.
 */
export function bellList(
  list: readonly ChangeRequest[],
  viewerId: string,
  canApproveAt: (branchId: number) => boolean,
  now: Date,
): BellList {
  const since = new Date(now.getTime() - BELL_ANSWER_DAYS * 86_400_000).toISOString();
  const newest = (items: BellItem[]) => items.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0)).slice(0, BELL_LIST_MAX);
  const item = (r: ChangeRequest): BellItem => ({
    id: r.id,
    status: r.status,
    label: requestLabel(r.target),
    summary: r.summary,
    branchName: r.branchName,
    by: r.closed ? r.closed.by.name : r.requestedBy.name,
    at: r.closed ? r.closed.at : r.at,
    note: r.status === "declined" && r.closed ? r.closed.note : "",
  });
  return {
    waitingCount: bellCount(list, canApproveAt),
    waiting: newest(list.filter((r) => r.status === "waiting" && canApproveAt(r.branchId)).map(item)),
    answered: newest(
      list
        .filter((r) => r.requestedBy.id === viewerId && r.closed !== null && r.closed.by.id !== viewerId && r.closed.at >= since)
        .map(item),
    ),
  };
}

/** What the change will be, in screen words, e.g. "New amount ₱150.00, name "Soap"" */
export function targetDetail(target: RequestTarget, peso: (n: number) => string): string | null {
  switch (target.kind) {
    case "drawerEdit":
      return `Change to: ${target.name ? `"${target.name}", ` : ""}${peso(target.amount)}${target.paidWith === "nonCash" ? ", Non-Cash" : ""}`;
    case "customerEdit": {
      const d = target.details;
      const parts = [
        `Name "${d.name}"`,
        `Phone ${d.phone ? `"${d.phone}"` : "(none)"}`,
        `Location ${d.location ? `"${d.location}"` : "(none)"}`,
        `Email ${d.email ? `"${d.email}"` : "(none)"}`,
        `Notes ${d.notes ? `"${d.notes}"` : "(none)"}`,
      ];
      return `Change to: ${parts.join(", ")}`;
    }
    case "customerTotals":
      return `Before this POS: ${target.orders} order${target.orders === 1 ? "" : "s"}, ${peso(target.spent)}`;
    default:
      return null;
  }
}
