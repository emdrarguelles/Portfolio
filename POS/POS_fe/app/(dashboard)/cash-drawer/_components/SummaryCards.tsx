// SummaryCards (server): Starting Cash (editable), Cash Added, Cash Sales,
// Cash Expenses, Non-Cash Expenses. The pencil on Cash Added and the expense
// cards jumps to that list (expenses: with the matching tab picked).
import Link from "next/link";
import { Pencil } from "lucide-react";
import type { DrawerSummary } from "@/lib/cash-drawer";
import { formatPeso } from "@/lib/format";
import EditableAmount from "./EditableAmount";
import styles from "./cash-drawer.module.css";

type SummaryCardsProps = {
  summary: DrawerSummary;
  /** The From day, whose Starting Cash the first card shows */
  startDay: string;
  /** "Dec 1" when more than one day is shown, else null */
  startDayLabel: string | null;
  /** The branch whose Starting Cash can be changed here; null = none */
  startBranchId: number | null;
  /** "from=…&to=…" */
  range: string;
};

function JumpPencil({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className={styles.cardPencil} aria-label={label} scroll>
      <Pencil size={16} aria-hidden="true" />
    </Link>
  );
}

export default function SummaryCards({ summary, startDay, startDayLabel, startBranchId, range }: SummaryCardsProps) {
  return (
    <div className={styles.cards}>
      <EditableAmount
        day={startDay}
        amount={summary.startingCash}
        dayLabel={startDayLabel}
        branchId={startBranchId}
      />

      <div className={`${styles.card} ${styles.toneRoyal}`}>
        <p className={styles.cardLabel}>Cash Added</p>
        <p className={styles.cardValue}>
          {formatPeso(summary.cashAdded)}
          <JumpPencil href={`?${range}#cash-added`} label="Go to the Cash Added list" />
        </p>
      </div>

      <div className={`${styles.card} ${styles.toneSky}`}>
        <p className={styles.cardLabel}>Cash Sales</p>
        <p className={styles.cardValue}>{formatPeso(summary.cashSales)}</p>
        {summary.cashRefunds > 0 && (
          <p className={styles.cardSub}>after {formatPeso(summary.cashRefunds)} in cash refunds</p>
        )}
      </div>

      <div className={`${styles.card} ${styles.toneGrey}`}>
        <p className={styles.cardLabel}>Cash Expenses</p>
        <p className={styles.cardValue}>
          {formatPeso(summary.cashExpenses)}
          <JumpPencil href={`?${range}&tab=cash#expenses`} label="Go to the Cash expenses list" />
        </p>
      </div>

      <div className={`${styles.card} ${styles.toneLight}`}>
        <p className={styles.cardLabel}>Non-Cash Expenses</p>
        <p className={styles.cardValue}>
          {formatPeso(summary.nonCashExpenses)}
          <JumpPencil href={`?${range}&tab=nonCash#expenses`} label="Go to the Non-Cash expenses list" />
        </p>
        <p className={styles.cardSub}>not taken from the drawer</p>
      </div>
    </div>
  );
}
