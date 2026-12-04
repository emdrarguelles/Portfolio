// /cash-drawer (server): what should be in the drawer, for cashiers and
// managers. Layout: From/To dates, a big Cash In
// Drawer card, five small cards, then Cash Added and Expense panels.
//   ?from=…&to=… (default today)   ?tab=all|cash|nonCash (expense list)
// Rules and adding up: lib/cash-drawer.ts. Data: lib/data/cash-drawer.ts.
import PageTitle from "@/components/header/PageTitle";
import DateRangePicker from "@/components/filters/DateRangePicker";
import NoBranchNotice from "@/components/branch/NoBranchNotice";
import { requireStaff } from "@/lib/auth";
import { readTabletBranch } from "@/lib/data/branches";
import { ENTRY_FIELD_LABEL, PAID_WITH_LABEL, type DrawerEntry, type EntryChange } from "@/lib/cash-drawer";
import { getDrawerView, startingCashHistory } from "@/lib/data/cash-drawer";
import { listActiveStaff } from "@/lib/data/staff";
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
    c.field === "amount" ? formatPeso(Number(v)) : c.field === "paidWith" ? PAID_WITH_LABEL[v as "cash"] : `"${v || "(empty)"}"`;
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
    deleted: e.deleted ? `Deleted ${formatDateTime(e.deleted.at)}, approved by ${e.deleted.by.name}. Reason: ${e.deleted.reason}` : null,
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

  const [{ summary, entries }, startHistory, staff, branch] = await Promise.all([
    getDrawerView(from, to),
    startingCashHistory(from),
    listActiveStaff(),
    readTabletBranch(),
  ]);
  const managers = staff.filter((s) => s.role === "manager").map(({ id, name }) => ({ id, name }));
  const rows = entries.map(toRow);
  const isManager = me.role === "manager";
  // New entries always count on today, so the forms only make sense when today is shown
  // (and only on a tablet with a branch: entries are saved under it)
  const canAdd = from <= today && today <= to && branch !== null;
  const range = `from=${from}&to=${to}`;

  // Plain-language notes under the big card (only when they apply)
  const notes: string[] = [
    ...startHistory.map(
      (s) =>
        `Starting Cash for ${formatShortDay(s.day)} was changed from ${formatPeso(s.previous)} to ${formatPeso(s.amount)} by ${s.by.name} (${formatDateTime(s.at)}). Reason: ${s.reason}`,
    ),
    ...summary.laterStartChanges.map(
      (c) =>
        `Includes a Starting Cash change on ${formatShortDay(c.day)}: ${c.change < 0 ? "" : "+"}${formatPeso(c.change)} compared with what the day before left in the drawer.`,
    ),
  ];

  return (
    <>
      <PageTitle title="Cash Drawer" />
      {!branch && <NoBranchNotice isManager={isManager} what="Adding cash and expenses" />}
      <div className={styles.toolbar}>
        <DateRangePicker from={from} to={to} max={today} />
      </div>

      <CashInDrawer
        amount={formatPeso(summary.cashInDrawer)}
        notes={notes}
        nonCash={summary.nonCashSales.map((x) => ({ method: x.method, amount: formatPeso(x.amount) }))}
      />

      <SummaryCards
        summary={summary}
        startDay={from}
        startDayLabel={from === to ? null : formatShortDay(from)}
        canSetStart={from <= today}
        range={range}
      />

      <div className={styles.panels}>
        <CashAddedPanel
          rows={rows.filter((r) => r.kind === "cashAdded")}
          canAdd={canAdd}
          downloadHref={isManager ? `/cash-drawer/export?type=cash-added&${range}` : null}
          managers={managers}
        />
        <ExpensePanel
          rows={rows.filter((r) => r.kind === "expense" && (tab === "all" || r.paidWith === tab))}
          tab={tab}
          range={range}
          canAdd={canAdd}
          downloadHref={isManager ? `/cash-drawer/export?type=expenses&tab=${tab}&${range}` : null}
          managers={managers}
        />
      </div>
    </>
  );
}
