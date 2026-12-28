// /reports (server): Reports → Profit & Loss (decision 0038). Anyone with
// the Reports tick (Super Admins always). The Branch picker (Super Admin)
// and date range only change the address (?branch=…&from=…&to=…); this
// page reads it and adds up (lib/data/pl.ts, rules in lib/pl.ts).
// Default dates: the 1st of this month to today; default branch for a
// Super Admin: All branches (decision 0046). Under it, the Other
// expenses panel (decision 0039): Super Admins add / edit / remove.
import BranchPicker from "@/components/filters/BranchPicker";
import DateRangePicker from "@/components/filters/DateRangePicker";
import NoBranchNotice from "@/components/branch/NoBranchNotice";
import { requirePermission } from "@/lib/auth";
import { branchViewLabel, branchViewOptions, picksBranch, reportsBranchParam } from "@/lib/branch-view";
import { readBranchView } from "@/lib/data/branches";
import { getProfitAndLoss } from "@/lib/data/pl";
import { readOtherExpenses, readOtherImports } from "@/lib/data/other-expenses";
import { duplicateKey } from "@/lib/expense-import";
import { otherExpensesFor, usedNames, WHOLE_BUSINESS, WHOLE_BUSINESS_LABEL } from "@/lib/other-expenses";
import { formatLongDay, formatShortDateTime } from "@/lib/date";
import { parseDateRange } from "@/lib/date-range";
import { getShopToday } from "@/lib/date";
import OtherExpenses, { type OtherRow } from "./_components/OtherExpenses";
import { monthSoFar } from "@/lib/pl";
import PlStatement from "./_components/PlStatement";
import styles from "./_components/reports.module.css";

export const metadata = { title: "Reports" };

type ReportsPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ReportsPage({ searchParams }: ReportsPageProps) {
  const me = await requirePermission("reports");
  const today = getShopToday();
  const raw = await searchParams;
  const { from, to } = raw.from || raw.to ? parseDateRange(raw, today) : monthSoFar(today);
  const shown = await readBranchView(reportsBranchParam(raw.branch, me), me);
  if (shown.view === null) return <NoBranchNotice isAdmin={false} what="Reports" />;
  const branch = shown.view;
  const [pl, other, imports] = await Promise.all([
    getProfitAndLoss(from, to, branch),
    readOtherExpenses(),
    readOtherImports(),
  ]);
  const fileOf = new Map(imports.map((u) => [u.id, u.fileName]));
  const branchName = (id: number | null) => (id === null ? WHOLE_BUSINESS_LABEL : branchViewLabel(id, shown.branches));
  const otherRows: OtherRow[] = otherExpensesFor(other, from, to, branch).map((e) => ({
    id: e.id,
    date: e.date,
    dateLabel: formatLongDay(e.date),
    branch: e.branchId === null ? WHOLE_BUSINESS : String(e.branchId),
    branchLabel: branchName(e.branchId),
    name: e.name,
    amount: e.amount,
    tag: e.tag,
    history:
      (e.importId ? `Imported from ${fileOf.get(e.importId) ?? "a file"} by` : "Added by") +
      ` ${e.added.by.name}, ${formatShortDateTime(e.added.at)}` +
      (e.edited ? ` · edited by ${e.edited.by.name}, ${formatShortDateTime(e.edited.at)}` : ""),
  }));

  return (
    <>
      <div className={styles.toolbar}>
        {picksBranch(me) && (
          <BranchPicker value={String(branch)} options={branchViewOptions(shown.branches, shown.tabletBranchId)} />
        )}
        <DateRangePicker from={from} to={to} max={today} />
      </div>
      <PlStatement pl={pl} from={from} to={to} branchLabel={branchViewLabel(branch, shown.branches)} />
      <OtherExpenses
        rows={otherRows}
        canEdit={me.role === "admin"}
        branches={shown.branches.map((b) => ({ value: String(b.id), label: branchViewLabel(b.id, shown.branches) }))}
        defaultBranch={branch === "all" ? WHOLE_BUSINESS : String(branch)}
        today={today}
        names={usedNames(other)}
        existingKeys={other.filter((e) => !e.removed).map((e) => duplicateKey(e.date, e.name, e.amount, e.branchId))}
        uploads={[...imports]
          .sort((a, b) => b.added.at.localeCompare(a.added.at))
          .map((u) => ({
            id: u.id,
            fileName: u.fileName,
            summary: `${u.count} expense${u.count === 1 ? "" : "s"} to ${branchName(u.branchId)} · ${formatShortDateTime(u.added.at)} by ${u.added.by.name}`,
            removed: u.removed
              ? `Removed by ${u.removed.by.name}, ${formatShortDateTime(u.removed.at)}: ${u.removed.reason}`
              : null,
          }))}
      />
    </>
  );
}
