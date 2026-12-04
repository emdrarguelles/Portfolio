// SummaryTable (server): totals per hour, day or month, plus a Total row.
// Refunded sales are left out (see summarizeSales in lib/transactions.ts).
import { formatPeso } from "@/lib/format";
import type { SummaryRow } from "@/lib/transactions";
import type { SalesView } from "@/lib/types";
import styles from "./transactions.module.css";

const FIRST_HEADING: Record<SalesView, string> = { hourly: "Hour", daily: "Day", monthly: "Month" };
const METHODS = ["Cash", "GCash", "Maya", "Card"] as const;

type SummaryTableProps = {
  view: SalesView;
  rows: SummaryRow[];
  total: SummaryRow;
};

function Cells({ row }: { row: SummaryRow }) {
  return (
    <>
      <td>{row.label}</td>
      <td className={styles.num}>{row.count}</td>
      <td className={styles.num}>{formatPeso(row.discounts)}</td>
      <td className={styles.num}>{formatPeso(row.net)}</td>
      {METHODS.map((m) => (
        <td key={m} className={styles.num}>
          {formatPeso(row.byMethod[m])}
        </td>
      ))}
    </>
  );
}

export default function SummaryTable({ view, rows, total }: SummaryTableProps) {
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>{FIRST_HEADING[view]}</th>
            <th className={styles.num}>Sales</th>
            <th className={styles.num}>Discounts</th>
            <th className={styles.num}>Net sales</th>
            {METHODS.map((m) => (
              <th key={m} className={styles.num}>
                {m}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={4 + METHODS.length} className={styles.empty}>
                No paid sales in this date range.
              </td>
            </tr>
          ) : (
            <>
              {rows.map((row) => (
                <tr key={row.key} className={styles.row}>
                  <Cells row={row} />
                </tr>
              ))}
              <tr className={styles.totalRow}>
                <Cells row={total} />
              </tr>
            </>
          )}
        </tbody>
      </table>
    </div>
  );
}
