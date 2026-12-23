"use client";
// SplitPayDialog (client): one transaction paid two ways, e.g. ₱40 Cash +
// ₱400 GCash. Laid out as a sum, top to bottom (no − / = signs):
//   Total
//   Payment 1 (method + amount)
//   Payment 2 (method + amount)
//   Amount to cover (₱0.00 when the parts add up; "Over the total" if more)
//   Cash received / Change   (only with a Cash part)
// The two methods must differ; both amounts are typed and must add up to
// the total exactly. Only methods that are on are offered. A part whose
// method needs a reference number asks for it, a Card part for its last 4
// digits. Change is worked out on the Cash part only. Cash
// received fills in with the Cash part's amount and follows it, until
// someone types their own (e.g. ₱100 handed over for ₱40).
// Proceed (green, left) turns on only when the SAME check the server runs
// (buildSplit in lib/cart.ts) passes; when the sum is right but something
// else is missing, a line says what. Cancel (red, right), Esc or tapping
// outside: nothing saved.
import { useEffect, useRef, useState } from "react";
import { buildSplit, PAYMENT_REF_MAX, roundMoney } from "@/lib/cart";
import { formatPeso } from "@/lib/format";
import { CASH_ID, currentName, methodById, methodDetail, type PayMethod } from "@/lib/payment-methods";
import type { PaymentMethod } from "@/lib/types";
import { isTouchScreen, openDialog } from "@/lib/touch-keyboard";
import styles from "../register.module.css";

export type SplitPartInput = { method: PaymentMethod; amount: string; paymentRef: string; cardLast4: string };
export type SplitPayment = { parts: SplitPartInput[]; cashReceived: string };

type SplitPayDialogProps = {
  total: number;
  lineCount: number;
  customerName: string | null;
  /** The payment methods that are on (at least two) */
  methods: PayMethod[];
  onProceed: (split: SplitPayment) => void;
  onCancel: () => void;
};

const blankPart = (method: PaymentMethod): SplitPartInput => ({ method, amount: "", paymentRef: "", cardLast4: "" });
const money = (text: string) => {
  const n = Number(text.replace(/,/g, ""));
  return text.trim() && Number.isFinite(n) ? roundMoney(n) : 0;
};

export default function SplitPayDialog({
  total,
  lineCount,
  customerName,
  methods,
  onProceed,
  onCancel,
}: SplitPayDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  // Starts as Cash + the first other method that is on
  const [parts, setParts] = useState<SplitPartInput[]>(() => [
    blankPart(CASH_ID),
    blankPart(methods.find((m) => m.id !== CASH_ID)?.id ?? CASH_ID),
  ]);
  // null = not typed yet: follow the Cash part's amount
  const [typedCash, setTypedCash] = useState<string | null>(null);

  useEffect(() => {
    openDialog(dialogRef.current);
  }, []);

  const setPart = (i: number, changes: Partial<SplitPartInput>) =>
    setParts((prev) => prev.map((p, j) => (j === i ? { ...p, ...changes } : p)));

  const covered = roundMoney(money(parts[0].amount) + money(parts[1].amount));
  const left = roundMoney(total - covered);
  const cashPartInput = parts.find((p) => p.method === CASH_ID);
  const hasCash = cashPartInput !== undefined;
  const cashPartAmount = hasCash ? money(cashPartInput.amount) : 0;
  const cashReceived = typedCash ?? cashPartInput?.amount ?? "";
  const change =
    hasCash && money(cashReceived) >= cashPartAmount ? roundMoney(money(cashReceived) - cashPartAmount) : null;

  // The same check the server runs
  const check = buildSplit(parts, total, cashReceived, methods);

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby="split-pay-title"
      onClose={onCancel}
      onClick={(e) => {
        if (e.target === dialogRef.current) dialogRef.current?.close(); // tap on the dimmed area
      }}
    >
      <form
        className={styles.dialogBody}
        onSubmit={(e) => {
          e.preventDefault();
          if (!check.ok) return;
          onProceed({ parts, cashReceived });
          dialogRef.current?.close();
        }}
      >
        <h2 id="split-pay-title" className={styles.dialogTitle}>
          Split payment
        </h2>
        <p className={styles.panelNote} style={{ margin: 0 }}>
          {lineCount} {lineCount === 1 ? "line" : "lines"}
          {customerName && ` · ${customerName}`}. One transaction, two payment methods. Check each payment went through
          before you proceed.
        </p>

        {/* Laid out as a sum, top to bottom */}
        <div className={styles.ledger}>
          <div className={styles.ledgerRow}>
            <span className={styles.ledgerLabel}>Total</span>
            <span className={styles.ledgerValue}>{formatPeso(total)}</span>
          </div>

          {parts.map((part, i) => {
            const other = parts[1 - i].method;
            const picked = methodById(methods, part.method);
            const detail = picked ? methodDetail(picked) : "none";
            const name = currentName(methods, part.method);
            return (
              <div key={i} className={styles.ledgerRow}>
                <span className={styles.ledgerLabel}>Payment {i + 1}</span>
                <div className={styles.ledgerControls}>
                  <div className={styles.splitRow}>
                    <select
                      className={styles.amountInput}
                      aria-label={`Payment ${i + 1} method`}
                      value={part.method}
                      onChange={(e) =>
                        setPart(i, { method: e.target.value as PaymentMethod, paymentRef: "", cardLast4: "" })
                      }
                    >
                      {methods.map((m) => (
                        <option key={m.id} value={m.id} disabled={m.id === other}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                    <input
                      className={`${styles.amountInput} ${styles.ledgerAmount}`}
                      inputMode="decimal"
                      aria-label={`Payment ${i + 1} amount`}
                      placeholder="0.00"
                      autoFocus={i === 0 && !isTouchScreen()}
                      value={part.amount}
                      onChange={(e) => setPart(i, { amount: e.target.value })}
                    />
                  </div>
                  {detail === "ref" && (
                    <input
                      className={styles.amountInput}
                      style={{ width: "100%" }}
                      maxLength={PAYMENT_REF_MAX + 10}
                      autoComplete="off"
                      autoCapitalize="characters"
                      aria-label={`${name} reference number`}
                      placeholder={`${name} reference number (required)`}
                      value={part.paymentRef}
                      onChange={(e) => setPart(i, { paymentRef: e.target.value })}
                    />
                  )}
                  {detail === "card" && (
                    <input
                      className={styles.amountInput}
                      style={{ width: "100%" }}
                      inputMode="numeric"
                      maxLength={4}
                      autoComplete="off"
                      aria-label="Last 4 digits of the card"
                      placeholder="Last 4 digits of the card (required)"
                      value={part.cardLast4}
                      onChange={(e) => setPart(i, { cardLast4: e.target.value.replace(/\D/g, "").slice(0, 4) })}
                    />
                  )}
                </div>
              </div>
            );
          })}

          <div
            className={`${styles.ledgerRow} ${styles.ledgerResult} ${left === 0 ? styles.ledgerZero : styles.ledgerOpen}`}
            role="status"
          >
            <span className={styles.ledgerLabel}>{left < 0 ? "Over the total" : "Amount to cover"}</span>
            <span className={styles.ledgerValue}>{formatPeso(Math.abs(left))}</span>
          </div>

          {hasCash && (
            <>
              <div className={styles.ledgerRow}>
                <span className={styles.ledgerLabel}>Cash received</span>
                <input
                  className={`${styles.amountInput} ${styles.ledgerAmount}`}
                  inputMode="decimal"
                  aria-label="Cash received for the Cash part"
                  value={cashReceived}
                  onChange={(e) => setTypedCash(e.target.value)}
                />
              </div>
              <div className={styles.ledgerRow}>
                <span className={styles.ledgerLabel}>Change</span>
                <span className={styles.ledgerValue}>{change === null ? "—" : formatPeso(change)}</span>
              </div>
            </>
          )}
        </div>

        {/* The sum is right, but something else is missing (a reference number, the card digits, cash short) */}
        {left === 0 && !check.ok && (
          <p className={styles.splitLeft} role="alert">
            {check.error}
          </p>
        )}

        {/* Proceed on the left, Cancel on the right (same as the other prompts) */}
        <div className={styles.confirmActions}>
          <button type="submit" className={styles.buttonProceed} disabled={!check.ok}>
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
