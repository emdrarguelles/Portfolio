// @ts-nocheck: written as plain JavaScript before the test suite existed (moved 2026-12-23)
// The bell: who sees which requests, and their answers.
import { step } from "@/tests/helpers/story";
import "@/tests/helpers/signed-in";
import assert from "node:assert/strict";
import fs from "node:fs";
const r = await import("@/lib/requests"),
  d = await import("@/lib/data/requests");

const now = new Date("2026-12-20T10:00:00.000Z"),
  ago = (days) => new Date(now - days * 864e5).toISOString();
const A = { id: "a", name: "Ana" },
  B = { id: "b", name: "Ben" };
const req = (id, o = {}) => ({
  id,
  target: { kind: "refund", receiptNo: 1 },
  summary: "S" + id,
  branchId: 1,
  branchName: "North",
  reason: "why",
  requestedBy: A,
  at: ago(1),
  status: "waiting",
  closed: null,
  ...o,
});
const closed = (id, status, days, by = B, o = {}) =>
  req(id, { status, closed: { at: ago(days), by, note: status === "declined" ? "Wrong one" : "" }, ...o });
const at1 = (b) => b === 1,
  none = () => false,
  all = () => true;
await step("approver: newest first, at most 5, count is all", () => {
  const l = [1, 2, 3, 4, 5, 6, 7].map((n) => req("w" + n, { at: ago(8 - n) }));
  const x = r.bellList(l, "b", at1, now);
  assert.deepEqual(
    x.waiting.map((i) => i.id),
    ["w7", "w6", "w5", "w4", "w3"],
  );
  assert.equal(x.waitingCount, 7);
  assert.equal(x.waitingCount, r.bellCount(l, at1));
  assert.equal(x.waiting[0].by, "Ana");
});
await step("refused: another branch's requests aren't shown", () => {
  const x = r.bellList([req("x", { branchId: 2 })], "b", at1, now);
  assert.deepEqual(x, { waitingCount: 0, waiting: [], answered: [] });
});
await step("refused: staff who can't approve see no waiting ones, nor others' answers", () => {
  const x = r.bellList([req("x"), closed("y", "done", 1)], "c", none, now);
  assert.deepEqual(x, { waitingCount: 0, waiting: [], answered: [] });
});
await step("staff see their own done and declined, with who and why", () => {
  const x = r.bellList([closed("y", "done", 2), closed("z", "declined", 1)], "a", none, now);
  assert.deepEqual(
    x.answered.map((i) => [i.id, i.by, i.note]),
    [
      ["z", "Ben", "Wrong one"],
      ["y", "Ben", ""],
    ],
  );
});
await step("answers older than 7 days drop off; day 7 still shows", () => {
  const x = r.bellList([closed("old", "done", 7.1), closed("edge", "done", 7)], "a", none, now);
  assert.deepEqual(
    x.answered.map((i) => i.id),
    ["edge"],
  );
});
await step("a request someone answered themselves isn't news", () =>
  assert.equal(r.bellList([closed("me", "done", 1, A)], "a", all, now).answered.length, 0),
);
await step("a waiting own request isn't an answer", () =>
  assert.equal(r.bellList([req("w")], "a", none, now).answered.length, 0),
);
await step("the saved list isn't reordered", () => {
  const l = [req("1", { at: ago(3) }), req("2", { at: ago(1) })];
  r.bellList(l, "b", all, now);
  assert.deepEqual(
    l.map((i) => i.id),
    ["1", "2"],
  );
});
await step("rows lead to the right tab", () =>
  assert.deepEqual(["waiting", "done", "declined"].map(r.requestsTabHref), [
    "/requests",
    "/requests?tab=done",
    "/requests?tab=declined",
  ]),
);
await step("tabs read Pending, Completed, Declined; saved words unchanged", () => {
  assert.deepEqual(
    r.REQUEST_TABS.map((x) => x.label),
    ["Pending", "Completed", "Declined"],
  );
  assert.deepEqual(
    r.REQUEST_TABS.map((x) => x.status),
    ["waiting", "done", "declined"],
  );
  assert.match(r.closeProblem(closed("q", "done", 1)), /already completed/);
});
await step("only what a row needs is sent: no target, no reason", () =>
  assert.deepEqual(Object.keys(r.bellList([req("1")], "b", all, now).waiting[0]).sort(), [
    "at",
    "branchName",
    "by",
    "id",
    "label",
    "note",
    "reverted",
    "status",
    "summary",
  ]),
);
const person = (id, role, branchId = 1) => ({ id, name: id, role, branchId, homeBranchId: branchId, active: true });
await step("store: no file yet gives an empty list", async () =>
  assert.deepEqual(await d.bellListFor(person("z", "admin"), now), { waitingCount: 0, waiting: [], answered: [] }),
);
fs.writeFileSync(
  d.REQUESTS_FILE,
  JSON.stringify({ requests: [req("1"), req("2", { branchId: 2 }), closed("3", "declined", 1)] }),
);
await step("store: Super Admin sees every branch, number and list agree", async () => {
  const me = person("z", "admin");
  const x = await d.bellListFor(me, now);
  assert.equal(x.waitingCount, 2);
  assert.equal(await d.waitingCountFor(me), 2);
});
await step("store: the attendant who asked sees the answer only", async () => {
  const x = await d.bellListFor(person("a", "attendant"), now);
  assert.deepEqual([x.waitingCount, x.waiting.length, x.answered.map((i) => i.id)], [0, 0, ["3"]]);
});
