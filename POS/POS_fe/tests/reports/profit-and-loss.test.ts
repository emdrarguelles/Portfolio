// Profit & Loss: the sums, salaries by branch, and which Cash Drawer entries count.
import { ok } from "@/tests/helpers/story";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { groupByName, isDeposit, monthSoFar, profitAndLoss, salaryLines } from "@/lib/pl";

ok(
  "deposit names",
  isDeposit("Deposit to bank") &&
    isDeposit("GCash DEPOSIT") &&
    isDeposit("gcash deposit ") &&
    !isDeposit("Water bill") &&
    !isDeposit("Rider"),
);
const g = groupByName([
  { name: "Water bill", amount: 500 },
  { name: " water  BILL", amount: 350.5 },
  { name: "Rider", amount: 100 },
  { name: "", amount: 20 },
]);
ok(
  "grouped by name, any case / spaces, first spelling kept, biggest first",
  g[0].label === "Water bill" &&
    g[0].amount === 850.5 &&
    g[0].note === "2 entries" &&
    g[1].label === "Rider" &&
    g[1].note === "1 entry" &&
    g[2].label === "(no name)",
);

const pay = [
  { staffId: "a", amount: 8500, homeBranchId: 1 },
  { staffId: "a", amount: 8600.25, homeBranchId: 1 },
  { staffId: "b", amount: 7000, homeBranchId: 2 },
  { staffId: "admin", amount: 10000, homeBranchId: null },
];
const nm = (id: number) => (id === 1 ? "RLC Tower 1" : "Branch Two");
const one = salaryLines(pay, 1, nm);
ok(
  "one branch: its people only (two cut-offs, one person)",
  one.length === 1 && one[0].label === "RLC Tower 1 staff" && one[0].amount === 17100.25 && one[0].note === "1 person",
);
ok("one branch: no Whole business", !salaryLines(pay, 2, nm).some((l) => l.label.startsWith("Whole")));
const all = salaryLines(pay, "all", nm);
ok(
  "all branches: a line per branch, then Whole business",
  all.map((l) => l.label).join("|") === "RLC Tower 1 staff|Branch Two staff|Whole business (no home branch)" &&
    all[2].amount === 10000,
);
ok("branch with nobody paid: no line", salaryLines(pay, 3, nm).length === 0);

const pl = profitAndLoss({
  sales: [
    { total: 1000, discount: 100, refunded: false },
    { total: 500.5, discount: 0, refunded: false },
    { total: 300, discount: 0, refunded: true },
  ],
  costOfGoods: 120.25,
  expenses: [
    { name: "Water bill", amount: 400 },
    { name: "Deposit to bank", amount: 5000 },
    { name: "GCash deposit", amount: 2000 },
  ],
  salaries: [{ label: "x", amount: 900 }],
  openCutoffs: 1,
});
ok(
  "sales: gross = net + discounts; refunds left out",
  pl.netSales === 1500.5 &&
    pl.discounts === 100 &&
    pl.grossSales === 1600.5 &&
    pl.refunded.count === 1 &&
    pl.refunded.amount === 300,
);
ok("gross profit = net − cost of goods", pl.grossProfit === 1380.25);
ok(
  "deposits left out of expenses, listed apart",
  pl.expensesTotal === 400 && pl.expenses.length === 1 && pl.depositsTotal === 7000 && pl.deposits.length === 2,
);
ok(
  "net profit = gross profit − expenses − salaries",
  pl.netProfit === 80.25 && pl.salariesTotal === 900 && pl.openCutoffs === 1,
);
const loss = profitAndLoss({
  sales: [],
  costOfGoods: 0,
  expenses: [{ name: "Rent", amount: 15000 }],
  salaries: [],
  openCutoffs: 0,
});
ok(
  "a loss is negative; nothing sold = zeros",
  loss.netProfit === -15000 && loss.grossSales === 0 && loss.grossProfit === 0,
);
ok(
  "default dates: 1st of the month to today",
  JSON.stringify(monthSoFar("2026-12-13")) === JSON.stringify({ from: "2026-12-01", to: "2026-12-13" }),
);

// Cash Drawer reader on a throwaway file
const D = process.env.DATA_DIR!;
const who = { id: "s1", name: "Test" };
const entry = (
  id: string,
  kind: string,
  name: string,
  amount: number,
  at: string,
  branchId: number,
  deleted = false,
) => ({
  id,
  kind,
  name,
  amount,
  paidWith: "cash",
  at,
  addedBy: who,
  branchId,
  branchName: `B${branchId}`,
  edits: [],
  deleted: deleted ? { at, by: who, reason: "test" } : null,
});
writeFileSync(
  path.join(D, "cash-drawer.json"),
  JSON.stringify({
    entries: [
      entry("1", "expense", "Water bill", 400, "2026-12-05T02:00:00Z", 1),
      entry("2", "expense", "Rider", 100, "2026-12-05T02:00:00Z", 2),
      entry("3", "cashAdded", "Change fund", 1000, "2026-12-05T02:00:00Z", 1),
      entry("4", "expense", "Deleted one", 50, "2026-12-05T02:00:00Z", 1, true),
      entry("5", "expense", "Late night", 70, "2026-11-30T17:00:00Z", 1),
      entry("6", "expense", "Before", 60, "2026-11-30T15:00:00Z", 1),
    ],
    startingCash: [],
  }),
);
const { listDrawerExpenses } = await import("@/lib/data/cash-drawer");
const b1 = await listDrawerExpenses("2026-12-01", "2026-12-13", 1);
ok(
  "drawer: branch 1 expenses only, not deleted, not cash added",
  b1
    .map((e) => e.name)
    .sort()
    .join("|") === "Late night|Water bill",
);
ok(
  "drawer: counts on the Manila day (Nov 30 17:00Z = Dec 1 1am in)",
  b1.some((e) => e.name === "Late night") && !b1.some((e) => e.name === "Before"),
);
const allB = await listDrawerExpenses("2026-12-01", "2026-12-13", "all");
ok("drawer: all branches", allB.length === 3);
