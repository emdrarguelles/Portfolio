// /cash-drawer (server): what should be in the drawer, for cashiers and
// managers. Layout: From/To dates, a big Cash In
// Drawer card, five small cards, then Cash Added and Expense panels.
//   ?from=…&to=… (default today)   ?tab=all|cash|nonCash (expense list)
//   ?branch=<id>|all (managers; lib/branch-view.ts): each branch has its own
//   drawer; "all" adds them up, look only. Cashiers: this tablet's branch.
// Rules and adding up: lib/cash-drawer.ts. Data: lib/data/cash-drawer.ts.
import { approversFor, can } from "@/lib/permissions";
import { readGrants } from "@/lib/data/permissions";
import PageTitle from "@/components/header/PageTitle";
import BranchPicker from "@/components/filters/BranchPicker";
import DateRangePicker from "@/components/filters/DateRangePicker";
import NoBranchNotice from "@/components/branch/NoBranchNotice";
import { requireStaff } from "@/lib/auth";
import { branchViewLabel, branchViewOptions, OLDEST_BRANCH_ID, picksBranch } from "@/lib/branch-view";
import { readBranchView } from "@/lib/data/branches";
import { ENTRY_FIELD_LABEL, PAID_WITH_LABEL, type DrawerEntry, type EntryChange } from "@/lib/cash-drawer";
import { getDrawerView, startingCashHistory } from "@/lib/data/cash-drawer";
import { listActiveStaff } from "@/lib/data/staff";
import { readPaymentMethods } from "@/lib/data/payment-methods";
import { currentName, inListOrder } from "@/lib/payment-methods";
import { formatDateTime, formatShortDay, getShopToday } from "@/lib/date";
import { firstParam, parseDateRange, type RawSearchParams } from "@/lib/date-range";
import { formatPeso } from "@/lib/format";
import CashAddedPanel from "./_components/CashAddedPanel";
import CashInDrawer from "./_components/CashInDrawer";
import type { EntryRow } from "./_components/EntryList";
import ExpensePanel, { type ExpenseTab } from "./_components/ExpensePanel";
import SummaryCards from "./_components/SummaryCards";
import styles from "./_components/cash-drawer.module.css";

export const metadata = { title: "Cash Drawer" };

type PageProps = { searchParams: Promise<RawSearchParams> };

function changeText(c: EntryChange): string {
  const show = (v: string | number) =>
    c.field === "amount"
      ? formatPeso(Number(v))
      : c.field === "paidWith"
        ? PAID_WITH_LABEL[v as "cash"]
        : `"${v || "(empty)"}"`;
  return `${ENTRY_FIELD_LABEL[c.field]} from ${show(c.from)} to ${show(c.to)}`;
}

function toRow(e: DrawerEntry): EntryRow {
  return {
    id: e.id,
    kind: e.kind,
    time: formatDateTime(e.at),
    amount: e.amount,
    amountText: formatPeso(e.amount),
    name: e.name,
    paidWith: e.paidWith,
    addedBy: e.addedBy.name,
    deleted: e.deleted
      ? `Deleted ${formatDateTime(e.deleted.at)}, approved by ${e.deleted.by.name}. Reason: ${e.deleted.reason}`
      : null,
    history: e.edits.map(
      (edit) =>
        `${formatDateTime(edit.at)}: changed ${edit.changes.map(changeText).join(", and ")}, approved by ${edit.by.name}. Reason: ${edit.reason}`,
    ),
  };
}

export default async function CashDrawerPage({ searchParams }: PageProps) {
  const me = await requireStaff();
  const today = getShopToday();
  const raw = await searchParams;
  const { from, to } = parseDateRange(raw, today);
  const rawTab = firstParam(raw.tab);
  const tab: ExpenseTab = rawTab === "cash" || rawTab === "nonCash" ? rawTab : "all";

  const shown = await readBranchView(raw.branch, me);
  const grants = await readGrants();
  const csvAllowed = can(me, grants, "drawerCsv");
  if (shown.view === null) {
    // A cashier on a tablet with no branch: nothing to show yet
    return (
      <>
        <PageTitle title="Cash Drawer" />
        <NoBranchNotice isAdmin={false} what="The Cash Drawer and adding cash and expenses" />
      </>
    );
  }
  const branch = shown.view;
  const tabletBranchId = shown.tabletBranchId;
  const viewed = branch === "all" ? undefined : shown.branches.find((b) => b.id === branch);

  const [{ summary, entries }, startHistory, staff, methods] = await Promise.all([
    getDrawerView(from, to, branch, shown.branches),
    startingCashHistory(from, branch),
    listActiveStaff(),
    readPaymentMethods(),
  ]);
  // Who can approve changing or deleting an entry here (the server checks each entry's branch again)
  const managers = approversFor(staff, grants, branch === "all" ? null : branch).map(({ id, name }) => ({ id, name }));
  const rows = entries.map(toRow);

  // Where new cash, expenses and Starting Cash changes go (the branch shown), or why not here
  let addTo: number | null = null;
  let addNote: string | null = null;
  if (tabletBranchId === null) addNote = "Pick this tablet's branch first (Settings → Branches).";
  else if (me.role !== "admin" && branch !== tabletBranchId)
    addNote = "This tablet is another branch's. Add cash and expenses on a tablet of your branch.";
  else if (branch === "all") addNote = "Pick one branch to add cash or expenses.";
  else if (viewed?.hidden)
    addNote = `${viewed.name} is hidden. Show it again in Settings → Branches to add to its drawer.`;
  else addTo = branch;
  // New entries always count on today, so the forms only make sense when today is shown
  const formsTo = from <= today && today <= to ? addTo : null;
  const startBranchId = from <= today ? addTo : null;
  const range = `from=${from}&to=${to}&branch=${branch}`;
  const branchName = (id: number | undefined) => branchViewLabel(id ?? OLDEST_BRANCH_ID, shown.branches);

  // Plain-language notes under the big card (only when they apply)
  const notes: string[] = [
    ...(branch === "all"
      ? [
          "All branches: every branch's drawer added up, each with its own Starting Cash. Look only; pick one branch to add or change anything.",
        ]
      : []),
    ...startHistory.map(
      (s) =>
        `${branch === "all" ? `${branchName(s.branchId)}: ` : ""}Starting Cash for ${formatShortDay(s.day)} was changed from ${formatPeso(s.previous)} to ${formatPeso(s.amount)} by ${s.by.name} (${formatDateTime(s.at)}). Reason: ${s.reason}`,
    ),
    ...summary.laterStartChanges.map(
      (c) =>
        `Includes a Starting Cash change on ${formatShortDay(c.day)}: ${c.change < 0 ? "" : "+"}${formatPeso(c.change)} compared with what the day before left in the drawer.`,
    ),
  ];

  return (
    <>
      <PageTitle title="Cash Drawer" />
      {tabletBranchId === null && <NoBranchNotice isAdmin={me.role === "admin"} what="Adding cash and expenses" />}
      <div className={styles.toolbar}>
        {picksBranch(me) && (
          <BranchPicker value={String(branch)} options={branchViewOptions(shown.branches, tabletBranchId)} />
        )}
        <DateRangePicker from={from} to={to} max={today} />
      </div>

      <CashInDrawer
        amount={formatPeso(summary.cashInDrawer)}
        notes={notes}
        nonCash={inListOrder(summary.nonCashSales, methods).map((x) => ({
          method: currentName(methods, x.method),
          amount: formatPeso(x.amount),
        }))}
      />

      <SummaryCards
        summary={summary}
        startDay={from}
        startDayLabel={from === to ? null : formatShortDay(from)}
        startBranchId={startBranchId}
        range={range}
      />

      <div className={styles.panels}>
        <CashAddedPanel
          rows={rows.filter((r) => r.kind === "cashAdded")}
          addTo={formsTo}
          addNote={addNote}
          downloadHref={csvAllowed ? `/cash-drawer/export?type=cash-added&${range}` : null}
          managers={managers}
        />
        <ExpensePanel
          rows={rows.filter((r) => r.kind === "expense" && (tab === "all" || r.paidWith === tab))}
          tab={tab}
          range={range}
          addTo={formsTo}
          addNote={addNote}
          downloadHref={csvAllowed ? `/cash-drawer/export?type=expenses&tab=${tab}&${range}` : null}
          managers={managers}
        />
      </div>
    </>
  );
}
