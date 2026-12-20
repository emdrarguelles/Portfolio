// data/requests.json (server only): change requests (rules:
// lib/requests.ts). Adding one checks there isn't already a waiting request
// for the same item; closing one (done / declined) checks it's still
// waiting. Both inside the write queue. The change itself (refund, cancel,
// drawer edit / delete) is made by its own store BEFORE the request is
// closed, never inside this queue call (the queue can't be nested).
import { randomBytes } from "node:crypto";
import { approvalProblem } from "@/lib/permissions";
import {
  ALREADY_WAITING,
  bellCount,
  bellList,
  closeProblem,
  revertProblem,
  waitingFor,
  type BellList,
  type ChangeRequest,
  type RequestBefore,
  type RequestTarget,
} from "@/lib/requests";
import type { StaffMember, StaffRef } from "@/lib/staff-rules";
import { readBranches } from "./branches";
import { readGrants } from "./permissions";
import { dataFile, readJson, runExclusive, writeJson } from "./store";

export const REQUESTS_FILE = dataFile("requests.json");

const listOf = (raw: unknown): ChangeRequest[] => {
  const list = (raw as { requests?: unknown } | null)?.requests;
  return Array.isArray(list) ? (list as ChangeRequest[]) : [];
};

/** Every request, oldest first */
export async function readRequests(): Promise<ChangeRequest[]> {
  return listOf(await readJson<unknown>(REQUESTS_FILE, null));
}

/** Whether `me` may carry out requests made at a branch (the same rule as on-the-spot approvals) */
export async function approverCheck(me: StaffMember): Promise<(branchId: number) => boolean> {
  const [grants, branches] = await Promise.all([readGrants(), readBranches()]);
  const nameOf = (id: number) => branches.find((b) => b.id === id)?.name ?? `Branch ${id}`;
  return (branchId) => approvalProblem(me, grants, branchId, nameOf) === null;
}

/** The bell's number for `me`: waiting requests they can carry out (0 for people who can't approve) */
export async function waitingCountFor(me: StaffMember): Promise<number> {
  const [list, canApproveAt] = await Promise.all([readRequests(), approverCheck(me)]);
  return bellCount(list, canApproveAt);
}

/** The list under the bell for `me` (rules: bellList) */
export async function bellListFor(me: StaffMember, now: Date = new Date()): Promise<BellList> {
  const [list, canApproveAt] = await Promise.all([readRequests(), approverCheck(me)]);
  return bellList(list, me.id, canApproveAt, now);
}

export async function getRequest(id: unknown): Promise<ChangeRequest | undefined> {
  return typeof id === "string" ? (await readRequests()).find((r) => r.id === id) : undefined;
}

export type NewRequest = {
  target: RequestTarget;
  summary: string;
  branchId: number;
  branchName: string;
  /** Already checked (lib/requests.ts requestReasonProblem) */
  reason: string;
  requestedBy: StaffRef;
};

export type RequestResult = { ok: true; request: ChangeRequest } | { ok: false; error: string };

export function addRequest(input: NewRequest, now: Date = new Date()): Promise<RequestResult> {
  return runExclusive<RequestResult>(async () => {
    const list = await readRequests();
    if (waitingFor(list, input.target, input.branchId)) return { ok: false, error: ALREADY_WAITING };
    const request: ChangeRequest = {
      id: randomBytes(8).toString("hex"),
      ...input,
      at: now.toISOString(),
      status: "waiting",
      closed: null,
    };
    await writeJson(REQUESTS_FILE, { requests: [...list, request] });
    return { ok: true, request };
  });
}

export function closeRequest(
  id: unknown,
  status: "done" | "declined",
  by: StaffRef,
  note: string,
  now: Date = new Date(),
  /** Done customer changes: what they replaced, for Revert */
  before?: RequestBefore,
): Promise<RequestResult> {
  return runExclusive<RequestResult>(async () => {
    const list = await readRequests();
    const index = list.findIndex((r) => r.id === id);
    const problem = closeProblem(list[index]);
    if (problem) return { ok: false, error: problem };
    const updated: ChangeRequest = { ...list[index], status, closed: { at: now.toISOString(), by, note }, ...(before && { before }) };
    const next = list.slice();
    next[index] = updated;
    await writeJson(REQUESTS_FILE, { requests: next });
    return { ok: true, request: updated };
  });
}

/** The completed request that made this refund, if one did (refunds approved on the spot have none) */
export async function refundRequestOf(receiptNo: number, refundAt: string): Promise<ChangeRequest | undefined> {
  return (await readRequests()).find(
    (r) => r.target.kind === "refund" && r.target.receiptNo === receiptNo && revertProblem(r) === null && r.closed !== null && r.closed.at >= refundAt,
  );
}

/** Marks a done request as reverted, AFTER its item was put back (its own store, like closeRequest) */
export function markReverted(id: unknown, by: StaffRef, reason: string, now: Date = new Date()): Promise<RequestResult> {
  return runExclusive<RequestResult>(async () => {
    const list = await readRequests();
    const index = list.findIndex((r) => r.id === id);
    const problem = revertProblem(list[index]);
    if (problem) return { ok: false, error: problem };
    const updated: ChangeRequest = { ...list[index], reverted: { at: now.toISOString(), by, reason } };
    const next = list.slice();
    next[index] = updated;
    await writeJson(REQUESTS_FILE, { requests: next });
    return { ok: true, request: updated };
  });
}
