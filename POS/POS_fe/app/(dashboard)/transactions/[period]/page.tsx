// /transactions/hourly | daily | monthly (server): one dynamic page for
// all three tabs. Any other word in the URL (/transactions/weekly) is a 404.
//
// Hourly adds the same hour across every day in the range, like the
// Dashboard chart. Refunded sales are left out of every total.
import { can } from "@/lib/permissions";
import { readGrants } from "@/lib/data/permissions";
import { notFound } from "next/navigation";
import BranchPicker from "@/components/filters/BranchPicker";
import DateRangePicker from "@/components/filters/DateRangePicker";
import NoBranchNotice from "@/components/branch/NoBranchNotice";
import { branchViewOptions, inBranchView, picksBranch } from "@/lib/branch-view";
import { readBranchView } from "@/lib/data/branches";
import { requireStaff } from "@/lib/auth";
import { getSalesInRange } from "@/lib/data/sales";
import { readPaymentMethods } from "@/lib/data/payment-methods";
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
  const raw = await searchParams;
  const methods = await readPaymentMethods();
  const { from, to } = parseTransactionParams(raw, today, methods);
  // One branch, or "all" (Super Admin); Branch Supervisor: home branch; others: this tablet's branch
  const shown = await readBranchView(raw.branch, me);
  if (shown.view === null) return <NoBranchNotice isAdmin={false} what="Transactions" />;
  const branch = shown.view;
  const summary = summarizeSales((await getSalesInRange(from, to)).filter(inBranchView(branch)), view);

  return (
    <>
      <div className={styles.toolbar}>
        <div className={styles.filters}>
          {picksBranch(me) && (
            <BranchPicker value={String(branch)} options={branchViewOptions(shown.branches, shown.tabletBranchId)} />
          )}
          <DateRangePicker from={from} to={to} max={today} />
        </div>
        {can(me, await readGrants(), "transactionsCsv") && (
          <DownloadButton tab={view} branch={String(branch)} filters={{ from, to }} />
        )}
      </div>
      <SummaryTable
        view={view}
        rows={summary.rows}
        total={summary.total}
        methods={methods.map(({ id, name }) => ({ id, name }))}
      />
    </>
  );
}
