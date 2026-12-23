// /reports/expenses (server): Reports → Expenses (decision 0041). The
// other expenses (typed and uploaded) for the dates and branch, as a sheet
// (ExpensesSheet): Super Admins type into it, add rows, remove, upload a
// file and manage the sections; everyone else with the Reports tick reads
// it. Same dates (default: this month so far) and branch rule as the P&L:
// one branch shows its own, All shows everything incl. Whole business.
// Rows come in your own order (decision 0042).
// A Super Admin opens it on All branches (decision 0046).
import BranchPicker from "@/components/filters/BranchPicker";
import DateRangePicker from "@/components/filters/DateRangePicker";
import NoBranchNotice from "@/components/branch/NoBranchNotice";
import { requirePermission } from "@/lib/auth";
import { branchViewLabel, branchViewOptions, picksBranch, reportsBranchParam } from "@/lib/branch-view";
import { readBranchView } from "@/lib/data/branches";
import { readOtherExpenses, readOtherImports, readSections } from "@/lib/data/other-expenses";
import { getShopToday, formatShortDateTime } from "@/lib/date";
import { parseDateRange } from "@/lib/date-range";
import { duplicateKey } from "@/lib/expense-import";
import { otherExpensesFor, sectionOf, WHOLE_BUSINESS, WHOLE_BUSINESS_LABEL } from "@/lib/other-expenses";
import { orderExpenses } from "@/lib/expense-order";
import { monthSoFar } from "@/lib/pl";
import ExpensesSheet, { type ExpenseSheetRow } from "../_components/ExpensesSheet";
import styles from "../_components/reports.module.css";

export const metadata = { title: "Expenses" };

type ExpensesPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ExpensesPage({ searchParams }: ExpensesPageProps) {
  const me = await requirePermission("reports");
  const today = getShopToday();
  const raw = await searchParams;
  const { from, to } = raw.from || raw.to ? parseDateRange(raw, today) : monthSoFar(today);
  const shown = await readBranchView(reportsBranchParam(raw.branch, me), me);
  if (shown.view === null) return <NoBranchNotice isAdmin={false} what="Reports" />;
  const branch = shown.view;
  const [all, imports, sections] = await Promise.all([readOtherExpenses(), readOtherImports(), readSections()]);
  const fileOf = new Map(imports.map((u) => [u.id, u.fileName]));
  const branchName = (id: number | null) => (id === null ? WHOLE_BUSINESS_LABEL : branchViewLabel(id, shown.branches));

  // In your own order: by section, then your order inside it (decision 0042)
  const rows: ExpenseSheetRow[] = orderExpenses(otherExpensesFor(all, from, to, branch), sections).map((e) => ({
    id: e.id,
    section: sectionOf(e),
    date: e.date,
    branch: e.branchId === null ? WHOLE_BUSINESS : String(e.branchId),
    name: e.name,
    amount: e.amount.toFixed(2),
    tag: e.tag ?? "",
    by:
      (e.importId ? `Imported (${fileOf.get(e.importId) ?? "a file"}) by` : "Added by") +
      ` ${e.added.by.name}, ${formatShortDateTime(e.added.at)}` +
      (e.edited ? ` · edited by ${e.edited.by.name}, ${formatShortDateTime(e.edited.at)}` : ""),
  }));
  const inUse = Object.fromEntries(
    sections.map((x) => [x.id, all.filter((e) => !e.removed && sectionOf(e) === x.id).length]),
  );

  return (
    <>
      <div className={styles.toolbar}>
        {picksBranch(me) && (
          <BranchPicker value={String(branch)} options={branchViewOptions(shown.branches, shown.tabletBranchId)} />
        )}
        <DateRangePicker from={from} to={to} max={today} />
      </div>
      <ExpensesSheet
        rows={rows}
        canEdit={me.role === "admin"}
        sections={sections}
        inUse={inUse}
        branches={shown.branches.map((b) => ({ value: String(b.id), label: branchName(b.id) }))}
        defaultBranch={branch === "all" ? WHOLE_BUSINESS : String(branch)}
        today={today}
        existingKeys={all.filter((e) => !e.removed).map((e) => duplicateKey(e.date, e.name, e.amount, e.branchId))}
        shownLabel={`${branchViewLabel(branch, shown.branches)}`}
      />
    </>
  );
}
