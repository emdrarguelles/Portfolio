"use client";
// EditTotalsDialog (client): Customers → Edit. Sets a customer's "Before
// this POS" orders and amount spent (e.g. from the old system), which are
// ADDED to this POS's own sales:
//   Before this POS   [ 50 ] orders   [ ₱12,500.00 ]
//   This POS                3 orders       ₱1,320.00   (read-only)
//   Total                  53 orders      ₱13,820.00
// Saved straight away (not part of Save Changes); records who and when.
import { useEffect, useRef, useState, useTransition } from "react";
import { checkPrior } from "@/lib/customers";
import { formatCount, formatPeso } from "@/lib/format";
import { setPriorTotalsAction } from "../actions";
import type { CustomerSheetRow } from "./CustomersSheet";
import { isTouchScreen, openDialog } from "@/lib/touch-keyboard";
import styles from "./customers.module.css";

type EditTotalsDialogProps = {
  customer: CustomerSheetRow;
  onDone: (message: string) => void;
  onClose: () => void;
};

export default function EditTotalsDialog({ customer, onDone, onClose }: EditTotalsDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [orders, setOrders] = useState(String(customer.priorOrders));
  const [spent, setSpent] = useState(customer.priorSpent ? customer.priorSpent.toFixed(2) : "0");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    openDialog(dialogRef.current);
  }, []);

  const checked = checkPrior(orders, spent);
  const totalOrders = checked.ok ? checked.orders + customer.posOrders : null;
  const totalSpent = checked.ok ? Math.round((checked.spent + customer.posSpent) * 100) / 100 : null;

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby="edit-totals-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) dialogRef.current?.close();
      }}
    >
      <form
        className={styles.dialogBody}
        onSubmit={(e) => {
          e.preventDefault();
          if (!checked.ok) {
            setError(checked.error);
            return;
          }
          startTransition(async () => {
            const result = await setPriorTotalsAction(customer.id, orders, spent);
            if (!result.ok) {
              setError(result.error);
              return;
            }
            onDone(result.message);
            dialogRef.current?.close();
          });
        }}
      >
        <h2 id="edit-totals-title" className={styles.dialogTitle}>
          {customer.name}: orders and amount spent
        </h2>
        <p className={styles.meta}>
          Enter what this customer ordered <strong>before this POS</strong> (e.g. from the old system). It&apos;s added
          to the sales made here, which keep counting by themselves.
        </p>

        <div className={styles.totalsGrid}>
          <span />
          <span className={styles.totalsHead}>Orders</span>
          <span className={styles.totalsHead}>Amount spent</span>

          <span className={styles.totalsLabel}>Before this POS</span>
          <input
            className={styles.totalsInput}
            inputMode="numeric"
            aria-label="Orders before this POS"
            autoFocus={!isTouchScreen()}
            value={orders}
            onChange={(e) => {
              setOrders(e.target.value.replace(/[^\d]/g, ""));
              setError(null);
            }}
          />
          <input
            className={styles.totalsInput}
            inputMode="decimal"
            aria-label="Amount spent before this POS, in pesos"
            value={spent}
            onChange={(e) => {
              setSpent(e.target.value);
              setError(null);
            }}
          />

          <span className={styles.totalsLabel}>This POS</span>
          <span className={styles.totalsValue}>{formatCount(customer.posOrders)}</span>
          <span className={styles.totalsValue}>{formatPeso(customer.posSpent)}</span>

          <span className={`${styles.totalsLabel} ${styles.totalsStrong}`}>Total</span>
          <span className={`${styles.totalsValue} ${styles.totalsStrong}`}>
            {totalOrders === null ? "—" : formatCount(totalOrders)}
          </span>
          <span className={`${styles.totalsValue} ${styles.totalsStrong}`}>
            {totalSpent === null ? "—" : formatPeso(totalSpent)}
          </span>
        </div>

        {customer.priorSetBy && <p className={styles.meta}>Last set {customer.priorSetBy}.</p>}

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}

        <div className={styles.dialogActions}>
          <button type="submit" className={styles.buttonPrimary} disabled={pending}>
            {pending ? "Saving…" : "Save"}
          </button>
          <button type="button" className={styles.button} onClick={() => dialogRef.current?.close()}>
            Cancel
          </button>
        </div>
      </form>
    </dialog>
  );
}
