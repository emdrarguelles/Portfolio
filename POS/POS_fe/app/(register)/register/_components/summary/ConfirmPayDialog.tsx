"use client";
// ConfirmPayDialog (client): "Charge ₱871.00 by GCash?" before any payment
// other than Cash is saved, so a mis-tap doesn't complete a sale.
// It also asks for the payment detail, required before Proceed works (the
// server checks again, lib/cart.ts):
//   "Needs a reference number" ticked → the reference number
//   Card → the last 4 digits of the card (never the full number)
// Proceed (green, left) pays; Cancel (red, right), Esc or tapping outside
// goes back with nothing saved. The detail box has the focus, so Enter on
// an empty box can't pay.
import { useEffect, useRef, useState } from "react";
import { cardLast4Problem, PAYMENT_REF_MAX, paymentRefProblem, tidyCardLast4, tidyPaymentRef } from "@/lib/cart";
import { formatPeso } from "@/lib/format";
import { methodDetail, type PayMethod } from "@/lib/payment-methods";
import { isTouchScreen, openDialog } from "@/lib/touch-keyboard";
import styles from "../register.module.css";

/** What the prompt collected, tidied; only the one for this method is set */
export type PaymentDetail = { paymentRef?: string; cardLast4?: string };

type ConfirmPayDialogProps = {
  method: PayMethod;
  total: number;
  lineCount: number;
  customerName: string | null;
  onProceed: (detail: PaymentDetail) => void;
  onCancel: () => void;
};

export default function ConfirmPayDialog({
  method: payMethod,
  total,
  lineCount,
  customerName,
  onProceed,
  onCancel,
}: ConfirmPayDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const method = payMethod.name;
  const isCard = methodDetail(payMethod) === "card";
  const needsRef = methodDetail(payMethod) === "ref";
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    openDialog(dialogRef.current);
  }, []);

  const tidied = isCard ? tidyCardLast4(value) : tidyPaymentRef(value);
  const ready = isCard ? tidied.length === 4 : !needsRef || tidied.length > 0;

  function proceed() {
    const problem = isCard ? cardLast4Problem(tidied) : needsRef ? paymentRefProblem(tidied, method) : null;
    if (problem) {
      setError(problem);
      return;
    }
    onProceed(isCard ? { cardLast4: tidied } : needsRef ? { paymentRef: tidied } : {});
    dialogRef.current?.close();
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby="confirm-pay-title"
      onClose={onCancel}
      onClick={(e) => {
        if (e.target === dialogRef.current) dialogRef.current?.close(); // tap on the dimmed area
      }}
    >
      <form
        className={styles.dialogBody}
        onSubmit={(e) => {
          e.preventDefault();
          proceed();
        }}
      >
        <h2 id="confirm-pay-title" className={styles.dialogTitle}>
          Charge {formatPeso(total)} by {method}?
        </h2>
        <p className={styles.panelNote} style={{ margin: 0 }}>
          {lineCount} {lineCount === 1 ? "line" : "lines"}
          {customerName && ` · ${customerName}`}. Check that the {method} payment went through before you proceed. The
          sale is saved and the receipt shows.
        </p>

        {(needsRef || isCard) && (
          <label>
            <span className={styles.fieldLabel}>
              {isCard ? "Last 4 digits of the card (required)" : `${method} reference number (required)`}
            </span>
            <input
              className={styles.amountInput}
              style={{ width: "100%" }}
              inputMode={isCard ? "numeric" : undefined}
              maxLength={isCard ? 4 : PAYMENT_REF_MAX + 10}
              autoComplete="off"
              autoCapitalize={isCard ? undefined : "characters"}
              autoFocus={!isTouchScreen()}
              placeholder={isCard ? "e.g. 1234" : "As shown on the payment screen"}
              value={value}
              onChange={(e) => {
                setValue(isCard ? e.target.value.replace(/\D/g, "").slice(0, 4) : e.target.value);
                setError(null);
              }}
            />
          </label>
        )}

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}

        {/* Proceed on the left, Cancel on the right (developer's choice) */}
        <div className={styles.confirmActions}>
          <button type="submit" className={styles.buttonProceed} disabled={!ready}>
            Proceed
          </button>
          <button type="button" className={styles.buttonCancel} onClick={() => dialogRef.current?.close()}>
            Cancel
          </button>
        </div>
      </form>
    </dialog>
  );
}
