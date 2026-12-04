"use client";
// TotalsBlock (client): Subtotal, Discount, Total, Cash Received, Change.
// When the cash is not enough yet, it says how much is missing instead of
// showing a negative change.
import { formatPeso } from "@/lib/format";
import { roundMoney } from "@/lib/cart";
import { useCart } from "../CartProvider";
import styles from "../register.module.css";

export default function TotalsBlock() {
  const { state, totals } = useCart();
  const cash = state.cashReceived;
  const short = roundMoney(totals.total - cash);

  return (
    <dl className={styles.totals}>
      <dt className={styles.totalsMuted}>Subtotal</dt>
      <dd>{formatPeso(totals.subtotal)}</dd>

      {totals.discount > 0 && (
        <>
          <dt className={styles.totalsMuted}>Discount</dt>
          <dd>−{formatPeso(totals.discount)}</dd>
        </>
      )}

      <dt className={styles.totalsGrand}>Total</dt>
      <dd className={styles.totalsGrand}>
        {formatPeso(totals.total)}
      </dd>

      <dt className={styles.totalsMuted}>Cash received</dt>
      <dd>{formatPeso(cash)}</dd>

      {cash > 0 && short > 0 ? (
        <>
          <dt className={styles.totalsShort}>Still needed</dt>
          <dd className={styles.totalsShort}>
            {formatPeso(short)}
          </dd>
        </>
      ) : (
        <>
          <dt className={styles.totalsMuted}>Change</dt>
          <dd>{formatPeso(cash > 0 ? -short : 0)}</dd>
        </>
      )}
    </dl>
  );
}
