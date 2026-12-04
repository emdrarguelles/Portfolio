// ReceiptView: the slip for one saved sale. No hooks or server-only code, so
// it works inside both server and client components. "print-area" = the
// only part printed (see globals.css).
import Image from "next/image";
import { cashPart, formatQty, salePayments } from "@/lib/cart";
import type { Sale } from "@/lib/data/sales";
import { formatDateTime } from "@/lib/date";
import { formatClaimNo, formatPeso } from "@/lib/format";
import { saleNotes } from "@/lib/transactions";
import styles from "./receipt.module.css";

export default function ReceiptView({ sale }: { sale: Sale }) {
  return (
    <article className={`${styles.slip} print-area`} aria-label={`Receipt number ${sale.receiptNo}`}>
      <header className={styles.header}>
        <Image src="/logo.jpg" alt="" width={56} height={56} className={styles.logo} />
        <p className={styles.shop}>The Laundry Butler</p>
        <p className={styles.muted}>{sale.branchName}</p>
        <p className={styles.muted}>
          Receipt No. {sale.receiptNo} · {formatDateTime(sale.createdAt)}
        </p>
        {sale.cashier && <p className={styles.muted}>Cashier: {sale.cashier.name}</p>}
        {sale.customer ? (
          <p className={styles.muted}>
            Customer: {sale.customer.name}
            {sale.walkIn && " (first sold to Walk-in)"}
          </p>
        ) : (
          sale.walkIn && <p className={styles.muted}>Customer: Walk-in</p>
        )}
        {saleNotes(sale) && <p className={styles.muted}>Notes: {saleNotes(sale)}</p>}
        {sale.parked && (
          <p className={styles.muted}>
            Claim {formatClaimNo(sale.parked.claimNo)} · {sale.parked.name} · parked{" "}
            {formatDateTime(sale.parked.parkedAt)}
          </p>
        )}
        {sale.refund && (
          <p className={styles.refunded}>
            REFUNDED · {formatDateTime(sale.refund.at)}
            {sale.refund.approvedBy && ` · by ${sale.refund.approvedBy.name}`}
            <br />
            <span className={styles.refundReason}>{sale.refund.reason}</span>
          </p>
        )}
      </header>

      <ul className={styles.lines}>
        {sale.lines.map((line, i) => (
          <li key={i} className={styles.line}>
            <span>
              {line.name}
              {line.optionLabel !== "Regular" && ` · ${line.optionLabel}`}
              <br />
              <span className={styles.muted}>
                {formatQty(line.qty, line.unit)} × {formatPeso(line.unitPrice)}
                {line.staff && ` · ${line.staff}`}
              </span>
            </span>
            <span>{formatPeso(line.total)}</span>
          </li>
        ))}
      </ul>

      <div className={styles.row}>
        <span>Subtotal</span>
        <span>{formatPeso(sale.subtotal)}</span>
      </div>
      {sale.discount > 0 && (
        <div className={styles.row}>
          <span>
            Discount
            {sale.discountRule?.kind === "percent" && ` (${sale.discountRule.value}%)`}
          </span>
          <span>−{formatPeso(sale.discount)}</span>
        </div>
      )}
      <div className={`${styles.row} ${styles.grand}`}>
        <span>Total</span>
        <span>{formatPeso(sale.total)}</span>
      </div>
      {sale.method === "Split" ? (
        // Split: each part with its amount and detail, then cash received and
        // change for the Cash part
        <>
          {salePayments(sale).map((part) => (
            <div key={part.method}>
              <div className={styles.row}>
                <span>Paid by {part.method}</span>
                <span>{formatPeso(part.amount)}</span>
              </div>
              {part.paymentRef && (
                <div className={styles.row}>
                  <span>{part.method} ref. no.</span>
                  <span>{part.paymentRef}</span>
                </div>
              )}
              {part.cardLast4 && (
                <div className={styles.row}>
                  <span>Card ending</span>
                  <span>{part.cardLast4}</span>
                </div>
              )}
            </div>
          ))}
          {cashPart(sale) > 0 && (
            <>
              <div className={styles.row}>
                <span>Cash received</span>
                <span>{formatPeso(sale.cashReceived)}</span>
              </div>
              <div className={styles.row}>
                <span>Change</span>
                <span>{formatPeso(sale.change)}</span>
              </div>
            </>
          )}
        </>
      ) : (
        <>
          <div className={styles.row}>
            <span>Paid by {sale.method}</span>
            <span>{formatPeso(sale.cashReceived)}</span>
          </div>
          {sale.method === "Cash" && (
            <div className={styles.row}>
              <span>Change</span>
              <span>{formatPeso(sale.change)}</span>
            </div>
          )}
          {sale.paymentRef && (
            <div className={styles.row}>
              <span>{sale.method} ref. no.</span>
              <span>{sale.paymentRef}</span>
            </div>
          )}
          {sale.cardLast4 && (
            <div className={styles.row}>
              <span>Card ending</span>
              <span>{sale.cardLast4}</span>
            </div>
          )}
        </>
      )}

      <p className={styles.thanks}>Thank you!</p>
    </article>
  );
}
