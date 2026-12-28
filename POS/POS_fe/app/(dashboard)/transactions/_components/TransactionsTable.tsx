// TransactionsTable (server): headings, search row, and one TransactionRow
// per sale on this page. Fixed column widths (<colgroup>) so each heading
// lines up with its search box or drop-down underneath:
//   Receipt No. ← receipt search · Customer ← notes/customer search ·
//   Items ← item search · Method ← method · Staff ← staff
import type { Sale } from "@/lib/data/sales";
import type { StaffRef } from "@/lib/staff-rules";
import type { TransactionFilters } from "@/lib/transactions";
import ColumnSearchRow from "./ColumnSearchRow";
import TransactionRow from "./TransactionRow";
import { COLUMN_COUNT } from "./columns";
import styles from "./transactions.module.css";

type TransactionsTableProps = {
  rows: Sale[];
  filters: TransactionFilters;
  /** Everyone, for the staff search box */
  staffNames: string[];
  /** Every payment method (on or off, names now), for the Method drop-down */
  methods: { id: string; name: string }[];
  /** Active managers, for approving refunds */
  managers: StaffRef[];
  /** Managers: tick Walk-in sales and make them a customer */
  canLink: boolean;
  /** All branches: a Branch column at the end */
  showBranch?: boolean;
};

export default function TransactionsTable({
  rows,
  filters,
  staffNames,
  methods,
  managers,
  canLink,
  showBranch = false,
}: TransactionsTableProps) {
  const columns = COLUMN_COUNT + (showBranch ? 1 : 0);
  const searching = !!(filters.receipt || filters.method || filters.staff || filters.item || filters.notes);

  return (
    <div className={styles.tableWrap}>
      {/* .cards: on phones each sale is a card (transactions.module.css) */}
      <table className={`${styles.table} ${styles.cards}`}>
        {/* Fixed widths: each heading and its search box / drop-down share the same edges */}
        <colgroup>
          <col style={{ width: 52 }} />
          <col style={{ width: 120 }} />
          <col style={{ width: 190 }} />
          <col style={{ width: 200 }} />
          <col style={{ width: 160 }} />
          <col style={{ width: 120 }} />
          <col style={{ width: 150 }} />
          <col style={{ width: 160 }} />
          <col style={{ width: 110 }} />
          {showBranch && <col style={{ width: 170 }} />}
        </colgroup>
        <thead>
          <tr>
            <th aria-label="Expand" />
            <th>Receipt No.</th>
            <th>Date &amp; time</th>
            <th>Customer</th>
            <th>Items</th>
            <th className={styles.num}>Total</th>
            <th>Method</th>
            <th>Staff</th>
            <th>Status</th>
            {showBranch && <th>Branch</th>}
          </tr>
          <ColumnSearchRow
            staffNames={staffNames}
            methods={methods}
            extraColumn={showBranch}
            values={{
              receipt: filters.receipt,
              method: filters.method,
              staff: filters.staff,
              item: filters.item,
              notes: filters.notes,
            }}
          />
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns} className={styles.empty}>
                {searching ? "No sales match these searches in this date range." : "No sales in this date range."}
              </td>
            </tr>
          ) : (
            rows.map((sale) => (
              <TransactionRow
                key={sale.receiptNo}
                sale={sale}
                managers={managers}
                canLink={canLink}
                showBranch={showBranch}
              />
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
