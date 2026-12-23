"use client";
// TransactionRow (client): one sale, plus its details when expanded.
//
// The open/closed state has to show or hide a second table row, and only a
// Client Component can hold that state, so the row is client.
//
// Expanded, the CUSTOMER comes first (above the order lines):
//   "Customer: Ana (Walk-in) · 0917…  [Make customer]"  (managers, Walk-in sale)
//   "Customer: Bianca Cruz · 0917…  First sold to Walk-in; linked … [Unlink]"
// then the notes, then the lines and the side column (receipt, cashier,
// payment, parked info, then every refund and revert, oldest first, with
// the next step's button: Refund or Revert refund). Make customer links THIS sale to an
// existing or new customer (MakeCustomerDialog); one sale at a time.
//
// "Open receipt" shows the receipt in a panel over the right side of the
// screen (ReceiptDrawer), so back office never leaves Transactions.
import { useState, useTransition } from "react";
import { UserPlus } from "lucide-react";
import ReceiptDrawer from "@/components/receipts/ReceiptDrawer";
import { formatQty, saleMethodLabel, salePayments } from "@/lib/cart";
import type { Sale } from "@/lib/data/sales";
import { formatDateTime } from "@/lib/date";
import { formatClaimNo, formatPeso } from "@/lib/format";
import type { StaffRef } from "@/lib/staff-rules";
import { refundHistory, saleNotes, saleStaff } from "@/lib/transactions";
import RowExpandButton from "./RowExpandButton";
import RefundButton, { RevertRefundButton } from "./RefundButton";
import MakeCustomerDialog from "./MakeCustomerDialog";
import { unlinkWalkInAction } from "../actions";
import { COLUMN_COUNT } from "./columns";
import styles from "./transactions.module.css";

type TransactionRowProps = {
  sale: Sale;
  managers: StaffRef[];
  /** Managers: Make customer / Unlink on Walk-in sales */
  canLink: boolean;
  /** All branches: the sale's branch in a last column */
  showBranch?: boolean;
};

export default function TransactionRow({ sale, managers, canLink, showBranch = false }: TransactionRowProps) {
  const [open, setOpen] = useState(false);
  const [showReceipt, setShowReceipt] = useState(false);
  const [making, setMaking] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [unlinking, startUnlink] = useTransition();
  const refunded = !!sale.refund;
  const lastLink = sale.customerLinks?.[sale.customerLinks.length - 1];
  const notes = saleNotes(sale);

  // Clicking anywhere on the row opens it, except on the arrow button
  // (which toggles by itself) or other controls. Keyboard users use the
  // arrow button.
  function toggleFromRow(event: React.MouseEvent<HTMLTableRowElement>) {
    if ((event.target as HTMLElement).closest("a, button, input, select, textarea")) return;
    setOpen((o) => !o);
  }

  function unlink() {
    if (!window.confirm(`Unlink receipt ${sale.receiptNo} from ${sale.customer!.name}? It goes back to Walk-in.`))
      return;
    startUnlink(async () => {
      const result = await unlinkWalkInAction(sale.receiptNo);
      setMessage(result.ok ? { ok: true, text: result.message } : { ok: false, text: result.error });
    });
  }

  return (
    <>
      <tr className={`${styles.row} ${styles.clickable} ${refunded ? styles.refundedRow : ""}`} onClick={toggleFromRow}>
        {/* data-label + c… classes: on phones the row is a card (transactions.module.css) */}
        <td className={styles.cExpand}>
          <RowExpandButton open={open} onToggle={() => setOpen((o) => !o)} receiptNo={sale.receiptNo} />
        </td>
        <td className={styles.cReceipt}>{sale.receiptNo}</td>
        <td className={styles.cDate}>{formatDateTime(sale.createdAt)}</td>
        <td className={`${styles.ellipsis} ${styles.cLine}`} data-label="Customer">
          {sale.customer ? (
            sale.customer.name
          ) : sale.walkIn ? (
            <>
              {sale.walkInContact && `${sale.walkInContact.name} `}
              <span className={styles.muted}>{sale.walkInContact ? "(Walk-in)" : "Walk-in"}</span>
            </>
          ) : (
            "—"
          )}
        </td>
        <td className={styles.cLine} data-label="Items">
          {sale.lines.length}
        </td>
        <td className={`${styles.num} ${styles.cTotal}`}>{formatPeso(sale.total)}</td>
        <td className={`${styles.ellipsis} ${styles.cLine}`} data-label="Method">
          {saleMethodLabel(sale)}
        </td>
        <td className={`${styles.ellipsis} ${styles.cLine}`} data-label="Staff">
          {saleStaff(sale).join(", ") || "—"}
        </td>
        <td className={styles.cStatus}>
          <span className={`${styles.badge} ${refunded ? styles.badgeRefunded : styles.badgePaid}`}>
            {refunded ? "Refunded" : "Paid"}
          </span>
        </td>
        {showBranch && (
          <td className={`${styles.ellipsis} ${styles.cLine}`} data-label="Branch">
            {sale.branchName}
          </td>
        )}
      </tr>

      {open && (
        <tr>
          <td colSpan={COLUMN_COUNT + (showBranch ? 1 : 0)} className={styles.detailCell}>
            {/* Customer first, before the order breakdown */}
            <div className={styles.detailCustomer}>
              {sale.customer ? (
                <>
                  <span>
                    <strong>Customer: {sale.customer.name}</strong>
                    {sale.customer.phone && ` · ${sale.customer.phone}`}
                    {sale.customer.location && ` · ${sale.customer.location}`}
                  </span>
                  {sale.walkIn && (
                    <span className={styles.muted}>
                      First sold to Walk-in
                      {sale.walkInContact && ` (${sale.walkInContact.name} · ${sale.walkInContact.phone})`}
                      {lastLink?.action === "linked" &&
                        `; linked ${formatDateTime(lastLink.at)} by ${lastLink.by.name}`}
                    </span>
                  )}
                  {sale.walkIn && canLink && (
                    <button type="button" className={styles.unlinkButton} disabled={unlinking} onClick={unlink}>
                      Unlink
                    </button>
                  )}
                </>
              ) : sale.walkIn ? (
                <>
                  <span>
                    <strong>Customer: {sale.walkInContact ? `${sale.walkInContact.name} (Walk-in)` : "Walk-in"}</strong>
                    {sale.walkInContact && ` · ${sale.walkInContact.phone}`}
                  </span>
                  {canLink && (
                    <button
                      type="button"
                      className={styles.makeCustomerButton}
                      onClick={() => {
                        setMessage(null);
                        setMaking(true);
                      }}
                    >
                      <UserPlus size={15} aria-hidden="true" /> Make customer
                    </button>
                  )}
                  {lastLink?.action === "unlinked" && (
                    <span className={styles.muted}>
                      (unlinked from {lastLink.customer.name} {formatDateTime(lastLink.at)} by {lastLink.by.name})
                    </span>
                  )}
                </>
              ) : (
                <span className={styles.muted}>Customer: not recorded (sold before customers were required)</span>
              )}
              {message && (
                <span
                  className={message.ok ? styles.linkDone : styles.linkError}
                  role={message.ok ? "status" : "alert"}
                >
                  {message.text}
                </span>
              )}
            </div>
            {notes && <p className={styles.detailNotes}>Notes: {notes}</p>}

            <div className={styles.detail}>
              <ul className={styles.detailLines}>
                {sale.lines.map((line, i) => (
                  <li key={i}>
                    <span>
                      {line.name}
                      {line.optionLabel !== "Regular" && ` · ${line.optionLabel}`}{" "}
                      <span className={styles.muted}>
                        {formatQty(line.qty, line.unit)} × {formatPeso(line.unitPrice)}
                        {line.staff && ` · ${line.staff}`}
                      </span>
                    </span>
                    <span>{formatPeso(line.total)}</span>
                  </li>
                ))}
                {sale.discount > 0 && (
                  <li>
                    <span className={styles.muted}>Discount</span>
                    <span>−{formatPeso(sale.discount)}</span>
                  </li>
                )}
              </ul>

              <div className={styles.detailSide}>
                <button type="button" className={styles.link} onClick={() => setShowReceipt(true)}>
                  Open receipt
                </button>
                {showReceipt && <ReceiptDrawer sale={sale} onClose={() => setShowReceipt(false)} />}
                <p className={styles.parkedNote}>Cashier: {sale.cashier?.name ?? "— (before sign-in)"}</p>
                {/* Each payment part (one for a normal sale, two for a split) with its detail */}
                {salePayments(sale)
                  .filter((part) => sale.method === "Split" || part.paymentRef || part.cardLast4)
                  .map((part) => (
                    <p key={part.method} className={styles.parkedNote}>
                      {sale.method === "Split" ? `${part.name}: ${formatPeso(part.amount)}` : part.name}
                      {part.paymentRef && ` · ref. no. ${part.paymentRef}`}
                      {part.cardLast4 && ` · card ending ${part.cardLast4}`}
                    </p>
                  ))}
                {sale.parked && (
                  <p className={styles.parkedNote}>
                    Parked order {formatClaimNo(sale.parked.claimNo)} · {sale.parked.name}
                    {sale.parked.phone && ` · ${sale.parked.phone}`}
                    <br />
                    Parked {formatDateTime(sale.parked.parkedAt)}, paid {formatDateTime(sale.createdAt)}
                  </p>
                )}
                {refundHistory(sale).map((step) => (
                  <p
                    key={`${step.kind} ${step.at}`}
                    className={step.kind === "refunded" ? styles.refundNote : styles.revertNote}
                  >
                    {step.kind === "refunded" ? "Refunded" : "Refund reverted"} {formatDateTime(step.at)}
                    {step.by && ` · approved by ${step.by}`}: {step.reason}
                  </p>
                ))}
                {sale.refund ? (
                  <RevertRefundButton receiptNo={sale.receiptNo} refundAt={sale.refund.at} managers={managers} />
                ) : (
                  <RefundButton receiptNo={sale.receiptNo} total={sale.total} managers={managers} />
                )}
              </div>
            </div>

            {making && (
              <MakeCustomerDialog
                sales={[{ receiptNo: sale.receiptNo, total: sale.total, notes, contact: sale.walkInContact }]}
                onDone={(text) => setMessage({ ok: true, text })}
                onClose={() => setMaking(false)}
              />
            )}
          </td>
        </tr>
      )}
    </>
  );
}
