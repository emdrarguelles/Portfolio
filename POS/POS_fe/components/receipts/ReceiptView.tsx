// ReceiptView: the slip for one saved sale, laid out like the shop's printed
// slips (developer's example, 2026-12-04): shared top (SlipTop), "***
// RECEIPT ***", time / receipt no. / cashier / customer / notes, the lines,
// SUBTOTAL / DISCOUNT / TOTAL and the payment rows, then the notice and
// message (SlipBottom). No hooks or server-only code, so it works inside
// both server and client components. "print-area" = the only part printed
// (see globals.css). `header` = Settings → Receipts + Business Details.
import { cashPart, saleMethodLabel, salePayments } from "@/lib/cart";
import { CASH_ID } from "@/lib/payment-methods";
import type { Sale } from "@/lib/data/sales";
import { formatClaimNo } from "@/lib/format";
import type { ReceiptHeader } from "@/lib/receipt-settings";
import { slipDateTime, slipMoney } from "@/lib/slip";
import { saleNotes } from "@/lib/transactions";
import { SlipBottom, SlipRow, SlipTitle, SlipTop } from "./SlipBrand";
import SlipLines from "./SlipLines";
import SlipPaper from "./SlipPaper";
import styles from "./receipt.module.css";

export default function ReceiptView({ sale, header }: { sale: Sale; header: ReceiptHeader }) {
  const notes = saleNotes(sale);
  return (
    <article className={`${styles.slip} print-area`} data-slip="" aria-label={`Receipt number ${sale.receiptNo}`}>
      {/* Prints on 58mm paper, the page as long as the slip */}
      <SlipPaper />
      <SlipTop header={header} branchId={sale.branchId} branchName={sale.branchName} />
      <SlipTitle>RECEIPT</SlipTitle>
      {sale.refund && (
        <div className={styles.mark}>
          <p>REFUNDED, {slipDateTime(sale.refund.at)}</p>
          {sale.refund.approvedBy && <p>By: {sale.refund.approvedBy.name}</p>}
          <p>Reason: {sale.refund.reason}</p>
        </div>
      )}

      <div className={styles.info}>
        <p>{slipDateTime(sale.createdAt)}</p>
        <p>Receipt No: {sale.receiptNo}</p>
        {sale.cashier && <p>Cashier: {sale.cashier.name}</p>}
        {sale.customer ? (
          <p>
            Customer: {sale.customer.name}
            {sale.walkIn && " (first sold to Walk-in)"}
          </p>
        ) : (
          // Name only: the phone number stays off the printed receipt
          sale.walkIn && <p>Customer: {sale.walkInContact ? `${sale.walkInContact.name} (Walk-in)` : "Walk-in"}</p>
        )}
        {notes && <p>Notes: {notes}</p>}
        {sale.parked && (
          <p>
            Claim: {formatClaimNo(sale.parked.claimNo)}, {sale.parked.name}, parked {slipDateTime(sale.parked.parkedAt)}
          </p>
        )}
      </div>

      <SlipLines lines={sale.lines} />

      <div className={styles.totals}>
        <SlipRow label="SUBTOTAL" value={slipMoney(sale.subtotal)} />
        {sale.discount > 0 && (
          <SlipRow
            label={`DISCOUNT${sale.discountRule?.kind === "percent" ? ` (${sale.discountRule.value}%)` : ""}`}
            value={slipMoney(-sale.discount)}
          />
        )}
        <SlipRow label="TOTAL" value={slipMoney(sale.total)} strong />
      </div>

      <div className={styles.totals}>
        {sale.method === "Split" ? (
          // Split: each part with its amount and detail, then cash received
          // and change for the Cash part
          <>
            {salePayments(sale).map((part) => (
              <div key={part.method}>
                <SlipRow label={`PAID BY ${part.name.toUpperCase()}`} value={slipMoney(part.amount)} />
                {part.paymentRef && <SlipRow label={`${part.name.toUpperCase()} REF. NO.`} value={part.paymentRef} />}
                {part.cardLast4 && <SlipRow label="CARD ENDING" value={part.cardLast4} />}
              </div>
            ))}
            {cashPart(sale) > 0 && (
              <>
                <SlipRow label="CASH RECEIVED" value={slipMoney(sale.cashReceived)} />
                <SlipRow label="CHANGE" value={slipMoney(sale.change)} />
              </>
            )}
          </>
        ) : (
          <>
            {/* The method's name as saved on the sale (a rename since doesn't change it) */}
            <SlipRow label={`PAID BY ${saleMethodLabel(sale).toUpperCase()}`} value={slipMoney(sale.cashReceived)} />
            {sale.method === CASH_ID && <SlipRow label="CHANGE" value={slipMoney(sale.change)} />}
            {sale.paymentRef && (
              <SlipRow label={`${saleMethodLabel(sale).toUpperCase()} REF. NO.`} value={sale.paymentRef} />
            )}
            {sale.cardLast4 && <SlipRow label="CARD ENDING" value={sale.cardLast4} />}
          </>
        )}
      </div>

      <SlipBottom header={header} />
    </article>
  );
}
