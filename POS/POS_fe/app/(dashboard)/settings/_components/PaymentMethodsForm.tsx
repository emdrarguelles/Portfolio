"use client";
// PaymentMethodsForm (client): Settings → Sales & Inventory → Payment
// Methods. The list is saved in one go: name, On, "Needs a reference
// number". Cash is always on and keeps its name; Card always asks for the
// last 4 digits. Methods are never deleted (turn them off); new, unsaved
// ones can be removed. New ones go at the end. Checked again on the server
// (lib/payment-methods.ts). History (n), newest first.
import { useState, useTransition } from "react";
import {
  CARD_ID,
  CASH_ID,
  METHOD_NAME_MAX,
  METHODS_MAX,
  type MethodDraft,
  type PayMethod,
} from "@/lib/payment-methods";
import { savePaymentMethodsAction } from "../actions";
import styles from "./settings.module.css";

type Row = MethodDraft & { key: string };

const toRows = (methods: PayMethod[]): Row[] =>
  methods.map((m) => ({ key: `m-${m.id}`, id: m.id, name: m.name, on: !m.off, needsRef: m.needsRef }));

const sameRows = (a: Row[], b: Row[]) =>
  JSON.stringify(a.map(({ key: _k, ...r }) => r)) === JSON.stringify(b.map(({ key: _k, ...r }) => r));

let nextKey = 1;

type PaymentMethodsFormProps = {
  methods: PayMethod[];
  /** Ready-made lines, newest first */
  history: string[];
};

type Message = { ok: boolean; text: string } | null;

export default function PaymentMethodsForm({ methods, history }: PaymentMethodsFormProps) {
  const [pending, startTransition] = useTransition();
  const saved = toRows(methods);
  const [rows, setRows] = useState<Row[]>(saved);
  const [message, setMessage] = useState<Message>(null);
  const [showHistory, setShowHistory] = useState(false);
  // After a save the page sends the saved list (new methods now have ids): start from it
  const [lastMethods, setLastMethods] = useState(methods);
  if (lastMethods !== methods) {
    setLastMethods(methods);
    setRows(toRows(methods));
  }
  const changed = !sameRows(rows, saved);
  const update = (i: number, change: Partial<Row>) =>
    setRows((r) => r.map((row, j) => (j === i ? { ...row, ...change } : row)));

  function save() {
    setMessage(null);
    startTransition(async () => {
      const result = await savePaymentMethodsAction(
        rows.map(({ id, name, on, needsRef }) => ({ id, name, on, needsRef })),
      );
      setMessage(result.ok ? { ok: true, text: result.message } : { ok: false, text: result.error });
    });
  }

  return (
    <section className={styles.section}>
      <h2 className={styles.sectionTitle}>Sales &amp; Inventory</h2>

      <div className={styles.card}>
        <h3 className={styles.formGroup}>Payment Methods</h3>
        <p className={styles.cardHint}>
          The ways customers can pay, for every branch. Each method that is on gets a button on the Register, in this
          order. Turn one off to take it off the Register; its past sales still show in Transactions, the Cash Drawer
          and the Dashboard. Methods are never deleted. Renaming a method changes new sales only; older receipts and
          Transactions keep the name they were paid under. With &quot;Needs a reference number&quot; ticked, the
          Register asks for the number from the payment screen before the sale is saved. Nothing changes until you press
          Save payment methods.
        </p>

        <ol className={styles.branchList}>
          {rows.map((row, i) => {
            const isCash = row.id === CASH_ID;
            const isCard = row.id === CARD_ID;
            return (
              <li key={row.key} className={row.on ? styles.methodRow : `${styles.methodRow} ${styles.methodOff}`}>
                {isCash ? (
                  <p className={styles.readOnly}>
                    <strong>Cash</strong>
                  </p>
                ) : (
                  <input
                    className={styles.input}
                    aria-label={`Payment method ${i + 1} name`}
                    maxLength={METHOD_NAME_MAX}
                    placeholder="e.g. ShopeePay"
                    disabled={pending}
                    value={row.name}
                    onChange={(e) => update(i, { name: e.target.value })}
                  />
                )}

                {isCash ? (
                  <span className={styles.methodFixed}>Always on</span>
                ) : (
                  <label className={styles.checkLabel}>
                    <input
                      type="checkbox"
                      disabled={pending || row.id === null}
                      checked={row.on}
                      onChange={(e) => update(i, { on: e.target.checked })}
                    />
                    On
                  </label>
                )}

                {isCash ? (
                  <span className={styles.methodFixed}>Change is worked out on the Register</span>
                ) : isCard ? (
                  <span className={styles.methodFixed}>Asks for the last 4 digits of the card</span>
                ) : (
                  <label className={styles.checkLabel}>
                    <input
                      type="checkbox"
                      disabled={pending}
                      checked={row.needsRef}
                      onChange={(e) => update(i, { needsRef: e.target.checked })}
                    />
                    Needs a reference number
                  </label>
                )}

                <div>
                  {row.id === null && (
                    <button
                      type="button"
                      className={styles.linkButton}
                      disabled={pending}
                      onClick={() => setRows((r) => r.filter((_, j) => j !== i))}
                    >
                      Remove
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ol>

        <div className={styles.branchActions}>
          <button
            type="button"
            className={styles.linkButton}
            disabled={pending || rows.length >= METHODS_MAX}
            onClick={() =>
              setRows((r) => [...r, { key: `new-${nextKey++}`, id: null, name: "", on: true, needsRef: false }])
            }
          >
            + Add payment method{rows.length >= METHODS_MAX ? ` (${METHODS_MAX} is the most)` : ""}
          </button>
          <button type="button" className={styles.buttonPrimary} disabled={pending || !changed} onClick={save}>
            {pending ? "Saving…" : "Save payment methods"}
          </button>
        </div>
        {message && (
          <p className={message.ok ? styles.done : styles.error} role={message.ok ? "status" : "alert"}>
            {message.text}
          </p>
        )}
      </div>

      {history.length > 0 && (
        <>
          <button
            type="button"
            className={styles.linkButton}
            aria-expanded={showHistory}
            onClick={() => setShowHistory((v) => !v)}
          >
            History ({history.length})
          </button>
          {showHistory && (
            <ul className={styles.history}>
              {history.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
