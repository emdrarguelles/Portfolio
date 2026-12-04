// ClaimSlipView: the slip the customer keeps for a parked order. Same look
// as the receipt, but it says the amount is still to be paid. "print-area"
// = the only part printed (see globals.css).
import Image from "next/image";
import { formatQty } from "@/lib/cart";
import type { ParkedOrder } from "@/lib/data/parked";
import { formatDateTime } from "@/lib/date";
import { formatClaimNo, formatPeso } from "@/lib/format";
import styles from "./receipt.module.css";

export default function ClaimSlipView({ order }: { order: ParkedOrder }) {
  return (
    <article className={`${styles.slip} print-area`} aria-label={`Claim slip ${formatClaimNo(order.claimNo)}`}>
      <header className={styles.header}>
        <Image src="/logo.jpg" alt="" width={56} height={56} className={styles.logo} />
        <p className={styles.shop}>The Laundry Butler</p>
        <p className={styles.muted}>{order.branchName}</p>
        <p className={styles.claimNo}>CLAIM {formatClaimNo(order.claimNo)}</p>
        <p className={styles.muted}>
          {order.customer.name}
          {order.customer.phone && ` · ${order.customer.phone}`}
        </p>
        {order.customer.notes && <p className={styles.muted}>Notes: {order.customer.notes}</p>}
        <p className={styles.muted}>
          Parked {formatDateTime(order.parkedAt)}
          {order.parkedBy && ` · by ${order.parkedBy.name}`}
        </p>
        {order.status === "paid" && order.paid && (
          <p className={styles.paidMark}>PAID · Receipt No. {order.paid.receiptNo}</p>
        )}
        {order.status === "cancelled" && order.cancelled && (
          <p className={styles.refunded}>
            CANCELLED · {formatDateTime(order.cancelled.at)}
            {order.cancelled.approvedBy && ` · by ${order.cancelled.approvedBy.name}`}
            <br />
            <span className={styles.refundReason}>{order.cancelled.reason}</span>
          </p>
        )}
      </header>

      <ul className={styles.lines}>
        {order.lines.map((line, i) => (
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
        <span>{formatPeso(order.subtotal)}</span>
      </div>
      {order.discount > 0 && (
        <div className={styles.row}>
          <span>Discount</span>
          <span>−{formatPeso(order.discount)}</span>
        </div>
      )}
      <div className={`${styles.row} ${styles.grand}`}>
        <span>{order.status === "open" ? "To pay on pick-up" : "Total"}</span>
        <span>{formatPeso(order.total)}</span>
      </div>

      <p className={styles.thanks}>Please bring this slip when you pick up. Thank you!</p>
    </article>
  );
}
