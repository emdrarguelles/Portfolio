"use client";
// QuickCashButtons (client), above the amount box in the Change tab:
//   Exact Amount → Cash Received = the order total (customer paid the exact amount)
//   ₱500 / ₱1000 → each tap ADDS that bill (₱1000 + ₱500 = ₱1,500)
// Anything else is typed in the box below. The bin next to it clears it.
// (Kept to these three on purpose, 2026-12-03: staff type most amounts.)
import { formatPeso } from "@/lib/format";
import { useCart } from "../CartProvider";
import styles from "../register.module.css";

const BILLS = [500, 1000];

export default function QuickCashButtons() {
  const { dispatch, totals } = useCart();

  return (
    <div className={styles.quickCash}>
      <button
        type="button"
        className={styles.quickCashButton}
        disabled={totals.total <= 0}
        onClick={() => dispatch({ type: "setCash", amount: totals.total })}
      >
        Exact Amount
      </button>
      {BILLS.map((bill) => (
        <button
          key={bill}
          type="button"
          className={styles.quickCashButton}
          onClick={() => dispatch({ type: "addCash", amount: bill })}
        >
          {formatPeso(bill).replace(".00", "")}
        </button>
      ))}
    </div>
  );
}
