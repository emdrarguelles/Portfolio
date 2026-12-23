// Other expenses: the checks, what counts for a branch, adding, editing, removing.
import { ok } from "@/tests/helpers/story";
import {
  checkOtherExpense,
  otherExpensesFor,
  removeReasonProblem,
  usedNames,
  wholeBusinessIn,
  WHOLE_BUSINESS,
  type OtherExpense,
} from "@/lib/other-expenses";
import { profitAndLoss } from "@/lib/pl";

const T = "2026-12-13";
const chk = (i: Partial<Record<"date" | "branch" | "name" | "amount", unknown>>) =>
  checkOtherExpense({ date: T, branch: "1", name: "Rent", amount: "15000", ...i }, T, [1, 2]);
const err = (r: ReturnType<typeof chk>) => (r.ok ? "" : r.error);
ok(
  "good one, tidied",
  (() => {
    const r = chk({ name: "  Bookkeeping   fee ", amount: "1,500.50" });
    return r.ok && r.value.name === "Bookkeeping fee" && r.value.amount === 1500.5 && r.value.branchId === 1;
  })(),
);
ok(
  "Whole business → null branch",
  (() => {
    const r = chk({ branch: WHOLE_BUSINESS });
    return r.ok && r.value.branchId === null;
  })(),
);
ok(
  "date missing / bad",
  err(chk({ date: "" })) === "Pick the date it was paid." &&
    err(chk({ date: "2026-02-30" })) === "Pick the date it was paid.",
);
ok("date after today", err(chk({ date: "2026-12-14" })) === "The date can't be after today.");
ok(
  "unknown branch",
  err(chk({ branch: "9" })) === "Pick a branch or Whole business." &&
    err(chk({ branch: "" })) === "Pick a branch or Whole business.",
);
ok(
  "name missing / too long",
  err(chk({ name: " " })).startsWith("Type what it was for") &&
    err(chk({ name: "x".repeat(61) })).startsWith("Keep the name"),
);
ok(
  "amount bad / zero / 3 decimals",
  err(chk({ amount: "abc" })).startsWith("Type the amount") &&
    err(chk({ amount: "0" })) === "The amount must be more than ₱0." &&
    err(chk({ amount: "1.234" })).startsWith("Type the amount"),
);
ok("remove reason", removeReasonProblem("ab") !== null && removeReasonProblem("Typed twice") === null);

const who = { id: "s1", name: "Ed" };
const mk = (
  id: string,
  date: string,
  branchId: number | null,
  name: string,
  amount: number,
  removed = false,
): OtherExpense => ({
  id,
  date,
  branchId,
  name,
  amount,
  added: { at: `${date}T01:00:00Z`, by: who },
  edited: null,
  removed: removed ? { at: `${date}T02:00:00Z`, by: who, reason: "test" } : null,
});
const list = [
  mk("a", "2026-12-01", 1, "Rent", 15000),
  mk("b", "2026-12-05", null, "Bookkeeping fee", 3000),
  mk("c", "2026-12-06", 2, "Rent", 12000),
  mk("d", "2026-12-07", 1, "Gone", 99, true),
  mk("e", "2026-11-30", 1, "Old", 10),
];
ok(
  "one branch: its own, not Whole business, not removed, in dates",
  otherExpensesFor(list, "2026-12-01", T, 1)
    .map((e) => e.id)
    .join() === "a",
);
ok(
  "all branches: everything counted, newest first",
  otherExpensesFor(list, "2026-12-01", T, "all")
    .map((e) => e.id)
    .join() === "c,b,a",
);
ok(
  "Whole business in the dates",
  wholeBusinessIn(list, "2026-12-01", T)
    .map((e) => e.id)
    .join() === "b",
);
ok("used names A–Z, removed left out", usedNames(list).join("|") === "Bookkeeping fee|Old|Rent");

const pl = profitAndLoss({
  sales: [{ total: 50000, discount: 0, refunded: false }],
  costOfGoods: 0,
  expenses: [
    { name: "Water bill", amount: 400 },
    { name: "Deposit to bank", amount: 9000 },
  ],
  other: [
    { name: "Rent", amount: 15000 },
    { name: "Bookkeeping fee", amount: 3000, whole: true },
    { name: "Deposit fee", amount: 100 },
  ],
  salaries: [{ label: "x", amount: 20000 }],
  openCutoffs: 0,
});
ok(
  "P&L: Cash Drawer and Other totals, Total = both",
  pl.cashDrawerTotal === 400 && pl.otherTotal === 18100 && pl.expensesTotal === 18500,
);
ok(
  "P&L: Whole business labelled; no deposit rule on other expenses",
  pl.otherExpenses.some((l) => l.label === "Bookkeeping fee (Whole business)") &&
    pl.otherExpenses.some((l) => l.label === "Deposit fee"),
);
ok("P&L: net profit uses both", pl.netProfit === 50000 - 18500 - 20000);

// Store on a throwaway folder
const { addOtherExpense, editOtherExpense, removeOtherExpense, readOtherExpenses } =
  await import("@/lib/data/other-expenses");
const { readBranches } = await import("@/lib/data/branches");
const ids = (await readBranches()).map((b) => b.id);
const now = new Date("2026-12-13T04:00:00Z");
const a = await addOtherExpense(
  { date: "2026-12-10", branch: String(ids[0]), name: "Rent", amount: "15000" },
  who,
  now,
);
ok("store: add", a.ok && a.expense.amount === 15000 && a.expense.edited === null);
const bad = await addOtherExpense({ date: "2026-12-14", branch: "whole", name: "x", amount: "1" }, who, now);
ok("store: checks again (future date refused, nothing saved)", !bad.ok && (await readOtherExpenses()).length === 1);
const id = a.ok ? a.expense.id : "";
const e = await editOtherExpense(
  id,
  { date: "2026-12-10", branch: "whole", name: "Rent (main)", amount: "16000" },
  { id: "s2", name: "Ana" },
  now,
);
ok(
  "store: edit keeps added, sets edited",
  e.ok && e.expense.branchId === null && e.expense.added.by.name === "Ed" && e.expense.edited?.by.name === "Ana",
);
const r0 = await removeOtherExpense(id, "x", who, now);
ok("store: remove needs a reason", !r0.ok);
const r = await removeOtherExpense(id, "Typed twice", who, now);
const all = await readOtherExpenses();
ok("store: removed is kept, marked", r.ok && all.length === 1 && all[0].removed?.reason === "Typed twice");
ok(
  "store: removed can't be edited / removed again",
  !(await editOtherExpense(id, { date: "2026-12-10", branch: "whole", name: "x", amount: "1" }, who, now)).ok &&
    !(await removeOtherExpense(id, "again", who, now)).ok,
);
