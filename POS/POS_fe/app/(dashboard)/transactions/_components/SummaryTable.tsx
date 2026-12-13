// SummaryTable (server): totals per hour, day or month, plus a Total row.
// Refunded sales are left out (see summarizeSales in lib/transactions.ts).
// One column per payment method in Settings → Sales & Inventory (on or
// off), headed with its name now.
import { formatPeso } from "@/lib/format";
import { methodAmount, type SummaryRow } from "@/lib/transactions";
import type { SalesView } from "@/lib/types";
import styles from "./transactions.module.css";

const FIRST_HEADING: Record<SalesView, string> = { hourly: "Hour", daily: "Day", monthly: "Month" };

type SummaryTableProps = {
  view: SalesView;
  rows: SummaryRow[];
  total: SummaryRow;
  /** Every payment method, in list order */
  methods: { id: string; name: string }[];
};

function Cells({ row, methods }: { row: SummaryRow; methods: SummaryTableProps["methods"] }) {
  return (
    <>
      <td className={styles.sTitle}>{row.label}</td>
      <td className={styles.num} data-label="Sales">
        {row.count}
      </td>
      <td className={styles.num} data-label="Discounts">
        {formatPeso(row.discounts)}
      </td>
      <td className={styles.num} data-label="Net sales">
        {formatPeso(row.net)}
      </td>
      {methods.map((m) => (
        <td key={m.id} className={styles.num} data-label={m.name}>
          {formatPeso(methodAmount(row, m.id))}
        </td>
      ))}
    </>
  );
}

export default function SummaryTable({ view, rows, total, methods }: SummaryTableProps) {
  return (
    <div className={styles.tableWrap}>
      {/* .summaryCards: on phones each period is a card (transactions.module.css) */}
      <table className={`${styles.table} ${styles.summaryCards}`}>
        <thead>
          <tr>
            <th>{FIRST_HEADING[view]}</th>
            <th className={styles.num}>Sales</th>
            <th className={styles.num}>Discounts</th>
            <th className={styles.num}>Net sales</th>
            {methods.map((m) => (
              <th key={m.id} className={styles.num}>
                {m.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={4 + methods.length} className={styles.empty}>
                No paid sales in this date range.
              </td>
            </tr>
          ) : (
            <>
              {rows.map((row) => (
                <tr key={row.key} className={styles.row}>
                  <Cells row={row} methods={methods} />
                </tr>
              ))}
              <tr className={styles.totalRow}>
                <Cells row={total} methods={methods} />
              </tr>
            </>
          )}
        </tbody>
      </table>
    </div>
  );
}
