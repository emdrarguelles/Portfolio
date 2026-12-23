// Change requests: the rules, and saving, answering and refusing them.
import { ok } from "@/tests/helpers/story";
import {
  ALREADY_WAITING,
  bellCount,
  closeProblem,
  requestReasonProblem,
  requestsFor,
  targetDetail,
  targetKey,
  tidyReason,
  waitingFor,
  requestKindLabel,
  type ChangeRequest,
} from "@/lib/requests";
import { addRequest, closeRequest, getRequest, readRequests, approverCheck } from "@/lib/data/requests";

// ---- rules
ok("reason tidy", tidyReason("  typed   wrong  ") === "typed wrong" && tidyReason(5) === "");
ok(
  "reason too short / long / fine",
  requestReasonProblem("ab") !== null &&
    requestReasonProblem("x".repeat(201)) !== null &&
    requestReasonProblem("Typed the wrong amount") === null,
);
ok(
  "keys",
  targetKey({ kind: "refund", receiptNo: 12 }) === "sale:12" &&
    targetKey({ kind: "drawerEdit", entryId: "e1", amount: 1, name: "", paidWith: "cash" }) ===
      targetKey({ kind: "drawerDelete", entryId: "e1" }),
);
ok("kind labels", requestKindLabel("cancelParked") === "Cancel parked order");
ok(
  "drawer edit detail",
  targetDetail(
    { kind: "drawerEdit", entryId: "e", amount: 150, name: "Soap", paidWith: "nonCash" },
    (n) => `₱${n.toFixed(2)}`,
  ) === 'Change to: "Soap", ₱150.00, Non-Cash' && targetDetail({ kind: "refund", receiptNo: 1 }, String) === null,
);
const mk = (o: Partial<ChangeRequest>): ChangeRequest => ({
  id: "x",
  target: { kind: "refund", receiptNo: 1 },
  summary: "",
  branchId: 1,
  branchName: "A",
  reason: "why",
  requestedBy: { id: "s1", name: "Ana" },
  at: "2026-12-13T01:00:00Z",
  status: "waiting",
  closed: null,
  ...o,
});
const L = [
  mk({ id: "a", branchId: 1, at: "2026-12-13T01:00:00Z" }),
  mk({
    id: "b",
    branchId: 2,
    at: "2026-12-13T03:00:00Z",
    requestedBy: { id: "s2", name: "Ben" },
    target: { kind: "cancelParked", claimNo: 4 },
  }),
  mk({ id: "c", branchId: 2, at: "2026-12-13T02:00:00Z", status: "done", requestedBy: { id: "s2", name: "Ben" } }),
  mk({ id: "d", branchId: 1, status: "declined" }),
];
ok(
  "one waiting per item and branch",
  waitingFor(L, { kind: "refund", receiptNo: 1 }, 1)?.id === "a" &&
    !waitingFor(L, { kind: "refund", receiptNo: 1 }, 2) &&
    !waitingFor(L, { kind: "refund", receiptNo: 9 }, 1),
);
ok(
  "parked per branch",
  waitingFor(L, { kind: "cancelParked", claimNo: 4 }, 2)?.id === "b" &&
    !waitingFor(L, { kind: "cancelParked", claimNo: 4 }, 1),
);
ok(
  "close problems",
  closeProblem(undefined) !== null &&
    closeProblem(L[2])!.includes("already completed") &&
    closeProblem(L[3])!.includes("declined") &&
    closeProblem(L[0]) === null,
);
const onlyB1 = (b: number) => b === 1;
ok(
  "approver at branch 1 sees branch 1 + own",
  requestsFor(L, "zz", onlyB1)
    .map((r) => r.id)
    .sort()
    .join() === "a,d",
);
ok(
  "staff sees only own, newest first",
  requestsFor(L, "s2", () => false)
    .map((r) => r.id)
    .join() === "b,c",
);
ok(
  "super admin sees all, newest first",
  requestsFor(L, "zz", () => true)
    .map((r) => r.id)
    .join() === "b,c,a,d",
);
ok(
  "bell counts waiting it can do",
  bellCount(L, onlyB1) === 1 && bellCount(L, () => true) === 2 && bellCount(L, () => false) === 0,
);

// ---- store (throwaway folder)
const base = {
  summary: "Receipt No. 12 · ₱240.00",
  branchId: 1,
  branchName: "Main",
  reason: "Customer cancelled",
  requestedBy: { id: "s1", name: "Ana" },
};
const r1 = await addRequest({ ...base, target: { kind: "refund", receiptNo: 12 } }, new Date("2026-12-13T02:00:00Z"));
ok(
  "added, waiting",
  r1.ok &&
    r1.request.status === "waiting" &&
    r1.request.closed === null &&
    r1.request.at === "2026-12-13T02:00:00.000Z",
);
const dup = await addRequest({ ...base, target: { kind: "refund", receiptNo: 12 } });
ok("duplicate refused", !dup.ok && dup.error === ALREADY_WAITING);
const r2 = await addRequest({
  ...base,
  target: { kind: "drawerEdit", entryId: "e1", amount: 150, name: "Soap", paidWith: "cash" },
});
const dup2 = await addRequest({ ...base, target: { kind: "drawerDelete", entryId: "e1" } });
ok("edit then delete of same entry refused", r2.ok && !dup2.ok);
ok(
  "read back",
  (await readRequests()).length === 2 &&
    r1.ok &&
    (await getRequest(r1.request.id))?.summary === base.summary &&
    (await getRequest(5)) === undefined,
);
const done = r1.ok
  ? await closeRequest(r1.request.id, "done", { id: "m1", name: "Boss" }, "", new Date("2026-12-13T03:00:00Z"))
  : null;
ok(
  "closed done with who / when",
  !!done && done.ok && done.request.status === "done" && done.request.closed?.by.name === "Boss",
);
const again = r1.ok ? await closeRequest(r1.request.id, "declined", { id: "m1", name: "Boss" }, "no") : null;
ok("can't close twice", !!again && !again.ok);
const re = await addRequest({ ...base, target: { kind: "refund", receiptNo: 12 } });
ok("new request allowed after the old one closed", re.ok);
const dec = r2.ok
  ? await closeRequest(r2.request.id, "declined", { id: "m1", name: "Boss" }, "Amount was right")
  : null;
ok("declined keeps note", !!dec && dec.ok && dec.request.closed?.note === "Amount was right");
ok("unknown id", !(await closeRequest("nope", "done", { id: "m", name: "M" }, "")).ok);
// approver check: no staff/grants files → defaults; a Super Admin approves anywhere, attendant without tick can't
const adminCheck = await approverCheck({ id: "a", name: "Admin", role: "admin", active: true, homeBranchId: null });
const attCheck = await approverCheck({ id: "t", name: "Tess", role: "attendant", active: true, homeBranchId: 1 });
ok("super admin approves any branch", adminCheck(1) && adminCheck(7));
ok("unticked attendant can't", !attCheck(1));
