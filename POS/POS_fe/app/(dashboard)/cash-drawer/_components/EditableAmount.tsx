"use client";
// EditableAmount (client): the Starting Cash card. It starts as what the day
// before left in the drawer; the pencil lets anyone signed in change it,
// with a reason (e.g. money taken out overnight). The change, who made it
// and the old amount are kept and shown under Cash In Drawer.
import { useState, useTransition } from "react";
import { Pencil } from "lucide-react";
import { amountProblem, REASON_MAX, reasonProblem, tidyText } from "@/lib/cash-drawer";
import { formatPeso } from "@/lib/format";
import { setStartingCashAction } from "../actions";
import { isTouchScreen } from "@/lib/touch-keyboard";
import styles from "./cash-drawer.module.css";

type EditableAmountProps = {
  day: string;
  amount: number;
  /** "Dec 1" when more than one day is shown */
  dayLabel: string | null;
  /** The branch whose Starting Cash this is; null = can't change it here (a day not yet come, All branches, …) */
  branchId: number | null;
};

export default function EditableAmount({ day, amount, dayLabel, branchId }: EditableAmountProps) {
  const canEdit = branchId !== null;
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (!editing) {
    return (
      <div className={`${styles.card} ${styles.toneNavy}`}>
        <p className={styles.cardLabel}>Starting Cash{dayLabel ? ` (${dayLabel})` : ""}</p>
        <p className={styles.cardValue}>
          {formatPeso(amount)}
          {canEdit && (
            <button
              type="button"
              className={styles.cardPencil}
              aria-label="Change Starting Cash"
              onClick={() => {
                setValue(amount.toFixed(2));
                setReason("");
                setError(null);
                setEditing(true);
              }}
            >
              <Pencil size={16} aria-hidden="true" />
            </button>
          )}
        </p>
      </div>
    );
  }

  return (
    <form
      className={`${styles.card} ${styles.cardEditing}`}
      onSubmit={(e) => {
        e.preventDefault();
        const issue = amountProblem(value, true) ?? reasonProblem(tidyText(reason));
        if (issue) {
          setError(issue);
          return;
        }
        startTransition(async () => {
          const result = await setStartingCashAction(day, value, reason, branchId);
          if (!result.ok) {
            setError(result.error);
            return;
          }
          setEditing(false);
        });
      }}
    >
      <p className={styles.cardLabel}>Starting Cash{dayLabel ? ` (${dayLabel})` : ""}</p>
      <input
        className={styles.cardInput}
        inputMode="decimal"
        aria-label="Starting Cash in pesos"
        autoFocus={!isTouchScreen()}
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setError(null);
        }}
      />
      <input
        className={styles.cardInput}
        maxLength={REASON_MAX}
        placeholder="Reason (required)"
        aria-label="Reason for the change"
        value={reason}
        onChange={(e) => {
          setReason(e.target.value);
          setError(null);
        }}
      />
      {error && (
        <p className={styles.cardError} role="alert">
          {error}
        </p>
      )}
      <div className={styles.cardActions}>
        <button type="button" className={styles.buttonSecondary} onClick={() => setEditing(false)}>
          Cancel
        </button>
        <button type="submit" className={styles.buttonPrimary} disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </button>
      </div>
    </form>
  );
}
