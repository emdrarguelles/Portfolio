"use client";
// CashInDrawer (client): the big card. Under the amount, one small box per
// non-cash method that had sales in these dates (GCash, Maya, Card, any
// method added in Settings → Sales & Inventory; names now), with an
// (i) label on hover: for reference only, they are not in the drawer.
// The (i) beside the title shows how Cash In Drawer is worked out. Notes
// (a Starting Cash change, …) show only when they apply.
import { useState } from "react";
import { Info } from "lucide-react";
import HoverTip from "@/components/ui/HoverTip";
import styles from "./cash-drawer.module.css";

type CashInDrawerProps = {
  amount: string;
  notes: string[];
  /** Sales by each non-cash method in these dates (only methods with any, list order), already formatted */
  nonCash: { method: string; amount: string }[];
};

export default function CashInDrawer({ amount, notes, nonCash }: CashInDrawerProps) {
  const [showHow, setShowHow] = useState(false);
  return (
    <section className={styles.bigCard} aria-label="Cash In Drawer">
      <h2 className={styles.bigTitle}>
        Cash In Drawer
        <button
          type="button"
          className={styles.infoButton}
          aria-expanded={showHow}
          aria-label="How Cash In Drawer is worked out"
          onClick={() => setShowHow((v) => !v)}
        >
          <Info size={18} aria-hidden="true" />
        </button>
      </h2>
      <p className={styles.bigValue}>{amount}</p>
      {nonCash.length > 0 && (
        // Paid without cash: shown for reference, NOT part of Cash In Drawer
        <div className={styles.nonCashRow}>
          {nonCash.map((x) => (
            <div key={x.method} className={styles.nonCashBox}>
              <p className={styles.nonCashLabel}>
                {x.method} Sales
                <HoverTip
                  tip={`${x.method} payments on these dates, after ${x.method} refunds.
Not in the drawer; not counted in Cash In Drawer.`}
                >
                  <span className={styles.nonCashInfo} tabIndex={0} aria-label={`About ${x.method} Sales`}>
                    <Info size={15} aria-hidden="true" />
                  </span>
                </HoverTip>
              </p>
              <p className={styles.nonCashValue}>{x.amount}</p>
            </div>
          ))}
        </div>
      )}
      {showHow && (
        <p className={styles.bigNote}>
          Starting Cash + Cash Added + Cash Sales − Cash Expenses. Cash Sales already have cash refunds taken off.
          Non-Cash Expenses are listed but don&apos;t change the drawer. Deleted entries aren&apos;t counted.
        </p>
      )}
      {notes.map((note) => (
        <p key={note} className={styles.bigNote}>
          {note}
        </p>
      ))}
    </section>
  );
}
