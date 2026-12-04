// /transactions/hourly | daily | monthly (server): one dynamic page for
// all three tabs. Any other word in the URL (/transactions/weekly) is a 404.
//
// Hourly adds the same hour across every day in the range, like the
// Dashboard chart. Refunded sales are left out of every total.
import { notFound } from "next/navigation";
import DateRangePicker from "@/components/filters/DateRangePicker";
import { requireStaff } from "@/lib/auth";
import { getSalesInRange } from "@/lib/data/sales";
import { getShopToday } from "@/lib/date";
import { parseTransactionParams, summarizeSales } from "@/lib/transactions";
import type { SalesView } from "@/lib/types";
import SummaryTable from "../_components/SummaryTable";
import DownloadButton from "../_components/DownloadButton";
import styles from "../_components/transactions.module.css";

const PERIODS: readonly SalesView[] = ["hourly", "daily", "monthly"];

type PageProps = {
  params: Promise<{ period: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Pick<PageProps, "params">) {
  const { period } = await params;
  const name = period.charAt(0).toUpperCase() + period.slice(1);
  return { title: `${name} transactions` };
}

export default async function PeriodPage({ params, searchParams }: PageProps) {
  // Cashiers and managers; only managers get the CSV download
  const me = await requireStaff();
  const { period } = await params;
  if (!PERIODS.includes(period as SalesView)) notFound();
  const view = period as SalesView;

  const today = getShopToday();
  const { from, to } = parseTransactionParams(await searchParams, today);
  const summary = summarizeSales(await getSalesInRange(from, to), view);

  return (
    <>
      <div className={styles.toolbar}>
        <DateRangePicker from={from} to={to} max={today} />
        {me.role === "manager" && <DownloadButton tab={view} filters={{ from, to }} />}
      </div>
      <SummaryTable view={view} rows={summary.rows} total={summary.total} />
    </>
  );
}
