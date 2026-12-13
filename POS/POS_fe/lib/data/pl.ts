// Reports → Profit & Loss (server only): gathers what lib/pl.ts adds up,
// for the chosen dates and branch view. Same sales and Cost of Goods Used
// as the Dashboard (lib/data/dashboard.ts).
import { inBranchView, type BranchView } from "@/lib/branch-view";
import { costOfGoods } from "@/lib/inventory";
import { otherExpensesFor, sectionOf, wholeBusinessIn } from "@/lib/other-expenses";
import { profitAndLoss, salaryLines, type ProfitAndLoss } from "@/lib/pl";
import { readBranches } from "./branches";
import { listDrawerExpenses } from "./cash-drawer";
import { readInventory } from "./inventory";
import { readOtherExpenses, readSections } from "./other-expenses";
import { salariesPaidBetween } from "./payroll";
import { getSalesInRange } from "./sales";

export async function getProfitAndLoss(from: string, to: string, branch: BranchView): Promise<ProfitAndLoss> {
  const [sales, inventory, expenses, paid, branches, other, sections] = await Promise.all([
    getSalesInRange(from, to),
    readInventory(),
    listDrawerExpenses(from, to, branch),
    salariesPaidBetween(from, to),
    readBranches(),
    readOtherExpenses(),
    readSections(),
  ]);
  const whole = branch === "all" ? [] : wholeBusinessIn(other, from, to);
  const name = (id: number) => branches.find((b) => b.id === id)?.name ?? `Branch ${id}`;
  return profitAndLoss({
    sales: sales.filter(inBranchView(branch)).map((s) => ({ total: s.total, discount: s.discount, refunded: Boolean(s.refund) })),
    costOfGoods: costOfGoods(inventory.changes, branch === "all" ? "all" : [branch], from, to),
    expenses,
    other: otherExpensesFor(other, from, to, branch).map((e) => ({
      name: e.name,
      amount: e.amount,
      whole: e.branchId === null,
      section: sectionOf(e),
    })),
    sections,
    wholeLeftOut: { count: whole.length, amount: whole.reduce((t, e) => t + e.amount, 0) },
    salaries: salaryLines(paid.pay, branch, name),
    openCutoffs: paid.open,
  });
}
