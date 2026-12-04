// /transactions — Details tab (server): one row per sale for the chosen
// dates, with search boxes and pages. Everything comes from the URL:
//   ?from=2026-12-01&to=2026-12-01&receipt=12&method=Cash&staff=Ana&item=press&page=2&size=25
import DateRangePicker from "@/components/filters/DateRangePicker";
import { requireStaff } from "@/lib/auth";
import { getSalesInRange } from "@/lib/data/sales";
import { readReceiptHeader } from "@/lib/data/receipt-settings";
import { listStaff } from "@/lib/data/staff";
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
  // Cashiers and managers; only managers get the CSV download
  const me = await requireStaff();
  const today = getShopToday();
  const filters = parseTransactionParams(await searchParams, today);
  const matches = filterSales(await getSalesInRange(filters.from, filters.to), filters);
  const page = paginate(matches, filters.page, filters.size);
  const [staff, receiptHeader] = await Promise.all([listStaff(), readReceiptHeader()]);
  const managers = staff.filter((s) => s.active && s.role === "manager").map(({ id, name }) => ({ id, name }));

  return (
    <>
      <div className={styles.toolbar}>
        <DateRangePicker from={filters.from} to={filters.to} max={today} />
        {me.role === "manager" && <DownloadButton tab="details" filters={filters} />}
      </div>
      {/* Receipts opened from a row use the current receipt header */}
      <ReceiptHeaderProvider header={receiptHeader}>
        <TransactionsTable
          rows={page.rows}
          filters={filters}
          staffNames={staff.map((s) => s.name)}
          managers={managers}
          canLink={me.role === "manager"}
        />
      </ReceiptHeaderProvider>
      <TableControls page={page.page} pageCount={page.pageCount} total={page.total} size={filters.size} />
    </>
  );
}
