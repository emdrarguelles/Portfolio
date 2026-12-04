// SalesByDate (server): fetches the chart points and passes them down to
// SalesChart (client) as props. The fetching stays on the server; only the
// drawing happens in the browser.
import type { BranchView } from "@/lib/branch-view";
import { getSalesByDate } from "@/lib/data/dashboard";
import { formatRangeLabel } from "@/lib/date";
import type { SalesView } from "@/lib/types";
import SalesChart from "./SalesChart";
import ViewTabs from "./ViewTabs";
import styles from "./dashboard.module.css";

type SalesByDateProps = {
  from: string;
  to: string;
  view: SalesView;
  branch: BranchView;
};

export default async function SalesByDate({ from, to, view, branch }: SalesByDateProps) {
  const points = await getSalesByDate(from, to, view, branch);
  const hasSales = points.some((p) => p.sales > 0);

  return (
    <section className={styles.panel} aria-labelledby="sales-by-date-title">
      <div className={styles.panelHeader}>
        <div>
          <h2 id="sales-by-date-title" className={styles.panelTitle}>
            Sales by Date
          </h2>
          <p className={styles.panelSubtitle}>{formatRangeLabel(from, to)}</p>
        </div>
        <ViewTabs from={from} to={to} view={view} branch={branch} />
      </div>

      {hasSales ? (
        <SalesChart points={points} view={view} />
      ) : (
        <p className={styles.empty}>No sales in this date range.</p>
      )}
    </section>
  );
}
