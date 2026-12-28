// Reports → Profit & Loss (P&L) rules (2026-12-13, decision 0038). Plain
// functions (no files) so the browser, the server and the check scripts
// share them; the data comes from lib/data/pl.ts.
//
//   Gross sales − Discounts = Net sales
//   Net sales − Cost of Goods Used = Gross profit
//   Gross profit − Expenses − Salaries = Net profit
//
// - Sales: same counting as the Dashboard (lib/dashboard.ts): a sale counts
//   on the Manila day it was paid; refunded sales are left out (listed as a
//   note). Gross sales = Net sales + Discounts.
// - Expenses: Cash Drawer expenses (cash and non-cash) in the dates,
//   grouped by name. Names with "deposit" (any case: "Deposit to bank",
//   "GCash deposit") are money moved to the bank, not costs: left out and
//   listed apart ("Moved to the bank").
// - Other expenses (lib/other-expenses.ts, typed on Reports): grouped by
//   name; Whole business ones labelled "(Whole business)" and counted on
//   All branches only. No deposit rule: they're typed on purpose.
//   Grouped by section (decision 0043): sections in the section list's
//   order, empty ones left out, each with its lines (by name) and a
//   subtotal; unknown / missing section = Other.
//   Total expenses = Cash Drawer + Other expenses.
// - Salaries: closed cut-offs whose pay date is in the dates, each
//   person's total earnings (before SSS etc.), under their home branch;
//   no home branch (Super Admins) = "Whole business", shown on All
//   branches only. Employer shares aren't recorded, so not counted.
import { roundMoney } from "./cart";
import type { BranchView } from "./branch-view";

/** "Deposit to bank", "GCash deposit": money moved, not an expense */
export const isDeposit = (name: string) => /deposit/i.test(name);

export type PlExpense = { name: string; amount: number };

export type PlLine = {
  label: string;
  amount: number;
  /** e.g. "3 entries", "4 people" */
  note?: string;
};

/** One paid person from a closed cut-off */
export type PlPay = {
  staffId: string;
  /** Total earnings on the payslip (before deductions) */
  amount: number;
  /** null = no home branch (Super Admin): Whole business */
  homeBranchId: number | null;
};

export type ProfitAndLoss = {
  grossSales: number;
  discounts: number;
  netSales: number;
  costOfGoods: number;
  grossProfit: number;
  /** Refunded sales left out: how many and how much */
  refunded: { count: number; amount: number };
  /** Cash Drawer expenses by name (deposits left out) */
  expenses: PlLine[];
  cashDrawerTotal: number;
  /** Other expenses by name */
  otherExpenses: PlLine[];
  /** Other expenses by section (decision 0043) */
  otherBySection: PlSection[];
  otherTotal: number;
  /** One branch: Whole business expenses in the dates, not counted here */
  wholeLeftOut: { count: number; amount: number };
  /** Cash Drawer + Other expenses */
  expensesTotal: number;
  /** Deposits left out of Expenses */
  deposits: PlLine[];
  depositsTotal: number;
  salaries: PlLine[];
  salariesTotal: number;
  /** Cut-offs paid in the dates that are still open (not counted) */
  openCutoffs: number;
  netProfit: number;
};

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/**
 * Expenses grouped by name (spaces tidied, any case: "water bill" and
 * "Water Bill" are one line, shown as first written), biggest first.
 */
export function groupByName(list: readonly PlExpense[]): PlLine[] {
  const groups = new Map<string, { label: string; amount: number; count: number }>();
  for (const e of list) {
    const label = e.name.trim().replace(/\s+/g, " ") || "(no name)";
    const key = label.toLowerCase();
    const g = groups.get(key) ?? { label, amount: 0, count: 0 };
    g.amount += e.amount;
    g.count += 1;
    groups.set(key, g);
  }
  return [...groups.values()]
    .map((g) => ({ label: g.label, amount: roundMoney(g.amount), note: plural(g.count, "entry", "entries") }))
    .sort((a, b) => b.amount - a.amount || a.label.localeCompare(b.label));
}

/**
 * Salary lines for the Branch picker's choice. One branch: one line for
 * its people. All branches: a line per branch, then Whole business.
 */
export function salaryLines(pay: readonly PlPay[], branch: BranchView, branchName: (id: number) => string): PlLine[] {
  const line = (label: string, list: readonly PlPay[]): PlLine => ({
    label,
    amount: roundMoney(list.reduce((t, p) => t + p.amount, 0)),
    note: plural(new Set(list.map((p) => p.staffId)).size, "person", "people"),
  });
  if (branch !== "all") {
    const mine = pay.filter((p) => p.homeBranchId === branch);
    return mine.length ? [line(`${branchName(branch)} staff`, mine)] : [];
  }
  const ids = [...new Set(pay.map((p) => p.homeBranchId).filter((id): id is number => id !== null))].sort(
    (a, b) => a - b,
  );
  const lines = ids.map((id) =>
    line(
      `${branchName(id)} staff`,
      pay.filter((p) => p.homeBranchId === id),
    ),
  );
  const whole = pay.filter((p) => p.homeBranchId === null);
  if (whole.length) lines.push(line("Whole business (no home branch)", whole));
  return lines;
}

/** One section of Other expenses: its lines by name and a subtotal */
export type PlSection = { id: string; name: string; lines: PlLine[]; total: number };

type PlOther = PlExpense & { whole?: boolean; section?: string };

/**
 * Other expenses by section, in the order of `sections`; a section with
 * nothing in it is left out; a missing or unknown section counts as
 * `otherId` (Other). Whole business ones are labelled "(Whole business)".
 */
export function groupBySection(
  list: readonly PlOther[],
  sections: readonly { id: string; name: string }[],
  otherId = "other",
): PlSection[] {
  const known = new Set(sections.map((x) => x.id));
  const label = (e: PlOther) => ({ name: e.whole ? `${e.name.trim()} (Whole business)` : e.name, amount: e.amount });
  return sections
    .map((x) => {
      const mine = list.filter((e) => {
        const s = e.section && known.has(e.section) ? e.section : otherId;
        return s === x.id;
      });
      const lines = groupByName(mine.map(label));
      return { id: x.id, name: x.name, lines, total: roundMoney(lines.reduce((t, l) => t + l.amount, 0)) };
    })
    .filter((g) => g.lines.length > 0);
}

export type PlSale = { total: number; discount: number; refunded: boolean };

/** The whole P&L. `sales`, `expenses`, `pay` already cut to the dates and branch (pay: see salaryLines). */
export function profitAndLoss(input: {
  sales: readonly PlSale[];
  costOfGoods: number;
  expenses: readonly PlExpense[];
  /** Other expenses already cut to the branch view; whole = Whole business */
  other?: readonly PlOther[];
  /** The section list (Manage sections); missing = one "Other" section */
  sections?: readonly { id: string; name: string }[];
  wholeLeftOut?: { count: number; amount: number };
  salaries: PlLine[];
  openCutoffs: number;
}): ProfitAndLoss {
  const kept = input.sales.filter((s) => !s.refunded);
  const refunded = input.sales.filter((s) => s.refunded);
  const sum = (list: readonly { amount: number }[]) => roundMoney(list.reduce((t, x) => t + x.amount, 0));

  const netSales = roundMoney(kept.reduce((t, s) => t + s.total, 0));
  const discounts = roundMoney(kept.reduce((t, s) => t + s.discount, 0));
  const grossProfit = roundMoney(netSales - input.costOfGoods);

  const expenses = groupByName(input.expenses.filter((e) => !isDeposit(e.name)));
  const deposits = groupByName(input.expenses.filter((e) => isDeposit(e.name)));
  const cashDrawerTotal = sum(expenses);
  const otherExpenses = groupByName(
    (input.other ?? []).map((e) => ({
      name: e.whole ? `${e.name.trim()} (Whole business)` : e.name,
      amount: e.amount,
    })),
  );
  const otherTotal = sum(otherExpenses);
  const otherBySection = groupBySection(input.other ?? [], input.sections ?? [{ id: "other", name: "Other" }]);
  const expensesTotal = roundMoney(cashDrawerTotal + otherTotal);
  const salariesTotal = sum(input.salaries);

  return {
    grossSales: roundMoney(netSales + discounts),
    discounts,
    netSales,
    costOfGoods: roundMoney(input.costOfGoods),
    grossProfit,
    refunded: { count: refunded.length, amount: roundMoney(refunded.reduce((t, s) => t + s.total, 0)) },
    expenses,
    cashDrawerTotal,
    otherExpenses,
    otherBySection,
    otherTotal,
    wholeLeftOut: input.wholeLeftOut ?? { count: 0, amount: 0 },
    expensesTotal,
    deposits,
    depositsTotal: sum(deposits),
    salaries: input.salaries,
    salariesTotal,
    openCutoffs: input.openCutoffs,
    netProfit: roundMoney(grossProfit - expensesTotal - salariesTotal),
  };
}

/** The P&L's default dates: the 1st of this month to today */
export function monthSoFar(today: string): { from: string; to: string } {
  return { from: `${today.slice(0, 8)}01`, to: today };
}
