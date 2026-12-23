// /transactions — Details tab (server): one row per sale for the chosen
// dates, with search boxes and pages. Everything comes from the URL:
//   ?from=2026-12-01&to=2026-12-01&receipt=12&method=Cash&staff=Ana&item=press&page=2&size=25&branch=1
// branch: managers pick one branch or "all" (Branch column then);
// cashiers always see this tablet's branch (lib/branch-view.ts).
import { approversFor, can } from "@/lib/permissions";
import { readGrants } from "@/lib/data/permissions";
import BranchPicker from "@/components/filters/BranchPicker";
import DateRangePicker from "@/components/filters/DateRangePicker";
import NoBranchNotice from "@/components/branch/NoBranchNotice";
import { branchViewOptions, inBranchView, picksBranch } from "@/lib/branch-view";
import { readBranchView } from "@/lib/data/branches";
import { requireStaff } from "@/lib/auth";
import { getSalesInRange } from "@/lib/data/sales";
import { readReceiptHeader } from "@/lib/data/receipt-settings";
import { listStaff } from "@/lib/data/staff";
import { readPaymentMethods } from "@/lib/data/payment-methods";
import ReceiptHeaderProvider from "@/components/receipts/ReceiptHeaderProvider";
import { getShopToday } from "@/lib/date";
import { filterSales, paginate, parseTransactionParams } from "@/lib/transactions";
import TransactionsTable from "./_components/TransactionsTable";
import TableControls from "./_components/TableControls";
import DownloadButton from "./_components/DownloadButton";
import styles from "./_components/transactions.module.css";

export const metadata = { title: "Transactions" };

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function TransactionsPage({ searchParams }: PageProps) {
  // Everyone signed in; the CSV and linking Walk-ins need their tick (Settings → Access Level)
  const me = await requireStaff();
  const today = getShopToday();
  const raw = await searchParams;
  const methods = await readPaymentMethods();
  const filters = parseTransactionParams(raw, today, methods);
  const shown = await readBranchView(raw.branch, me);
  const grants = await readGrants();
  if (shown.view === null) return <NoBranchNotice isAdmin={false} what="Transactions" />;
  const branch = shown.view;
  const matches = filterSales((await getSalesInRange(filters.from, filters.to)).filter(inBranchView(branch)), filters);
  const page = paginate(matches, filters.page, filters.size);
  const [staff, receiptHeader] = await Promise.all([listStaff(), readReceiptHeader()]);
  // Who can approve a refund here (the server checks the sale's branch again)
  const managers = approversFor(staff, grants, branch === "all" ? null : branch).map(({ id, name }) => ({ id, name }));

  return (
    <>
      <div className={styles.toolbar}>
        <div className={styles.filters}>
          {picksBranch(me) && (
            <BranchPicker value={String(branch)} options={branchViewOptions(shown.branches, shown.tabletBranchId)} />
          )}
          <DateRangePicker from={filters.from} to={filters.to} max={today} />
        </div>
        {can(me, grants, "transactionsCsv") && (
          <DownloadButton tab="details" branch={String(branch)} filters={filters} />
        )}
      </div>
      {/* Receipts opened from a row use the current receipt header */}
      <ReceiptHeaderProvider header={receiptHeader}>
        <TransactionsTable
          rows={page.rows}
          filters={filters}
          staffNames={staff.map((s) => s.name)}
          methods={methods.map(({ id, name }) => ({ id, name }))}
          managers={managers}
          canLink={can(me, grants, "linkWalkIns")}
          showBranch={branch === "all"}
        />
      </ReceiptHeaderProvider>
      <TableControls page={page.page} pageCount={page.pageCount} total={page.total} size={filters.size} />
    </>
  );
}
