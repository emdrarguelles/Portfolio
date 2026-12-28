// ClaimSlipView: the slip the customer keeps for a parked order, laid out
// like the shop's printed slips (developer's example, 2026-12-04): shared
// top (SlipTop), "*** BILL REQUEST ***", time / claim no. / cashier / name
// and phone / notes, the lines, SUBTOTAL / DISCOUNT / TOTAL, then the
// notice, "Please bring this slip…" and the message (SlipBottom).
// "print-area" = the only part printed (see globals.css). `header` =
// Settings → Receipts + Business Details.
import type { ParkedOrder } from "@/lib/data/parked";
import { formatClaimNo } from "@/lib/format";
import type { ReceiptHeader } from "@/lib/receipt-settings";
import { slipDateTime, slipMoney } from "@/lib/slip";
import { SlipBottom, SlipRow, SlipTitle, SlipTop } from "./SlipBrand";
import SlipLines from "./SlipLines";
import SlipPaper from "./SlipPaper";
import styles from "./receipt.module.css";

export default function ClaimSlipView({ order, header }: { order: ParkedOrder; header: ReceiptHeader }) {
  return (
    <article
      className={`${styles.slip} print-area`}
      data-slip=""
      aria-label={`Claim slip ${formatClaimNo(order.claimNo)}`}
    >
      {/* Prints on 58mm paper, the page as long as the slip */}
      <SlipPaper />
      <SlipTop header={header} branchId={order.branchId} branchName={order.branchName} />
      <SlipTitle>BILL REQUEST</SlipTitle>
      {order.status === "paid" && order.paid && (
        <div className={styles.mark}>
          <p>PAID, Receipt No: {order.paid.receiptNo}</p>
        </div>
      )}
      {order.status === "cancelled" && order.cancelled && (
        <div className={styles.mark}>
          <p>CANCELLED, {slipDateTime(order.cancelled.at)}</p>
          {order.cancelled.approvedBy && <p>By: {order.cancelled.approvedBy.name}</p>}
          <p>Reason: {order.cancelled.reason}</p>
        </div>
      )}

      <div className={styles.info}>
        <p>{slipDateTime(order.parkedAt)}</p>
        <p className={styles.claimNo}>Claim: {formatClaimNo(order.claimNo)}</p>
        {order.parkedBy && <p>Cashier: {order.parkedBy.name}</p>}
        <p>
          Name: {order.customer.name}
          {order.customer.phone && `, ${order.customer.phone}`}
        </p>
        {order.customer.notes && <p>Notes: {order.customer.notes}</p>}
      </div>

      <SlipLines lines={order.lines} />

      <div className={styles.totals}>
        <SlipRow label="SUBTOTAL" value={slipMoney(order.subtotal)} />
        {order.discount > 0 && (
          <SlipRow
            label={`DISCOUNT${order.discountRule?.kind === "percent" ? ` (${order.discountRule.value}%)` : ""}`}
            value={slipMoney(-order.discount)}
          />
        )}
        <SlipRow label="TOTAL" value={slipMoney(order.total)} strong />
      </div>

      <SlipBottom header={header} before="Please bring this slip when you pick up." />
    </article>
  );
}
