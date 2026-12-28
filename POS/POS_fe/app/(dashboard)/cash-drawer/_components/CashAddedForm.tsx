"use client";
// CashAddedForm (client): amount + remarks. Anyone signed in can add; it
// counts on today and records who added it. Checked again on the server.
import { useState, useTransition } from "react";
import { Plus } from "lucide-react";
import { amountProblem, REMARKS_MAX } from "@/lib/cash-drawer";
import { addCashAction } from "../actions";
import styles from "./cash-drawer.module.css";

/** branchId = the branch the entry goes to; null = can't add here, `note` says why */
export default function CashAddedForm({ branchId, note }: { branchId: number | null; note: string | null }) {
  const [amount, setAmount] = useState("");
  const [remarks, setRemarks] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  if (branchId === null) {
    return (
      <p className={styles.formNote}>
        {note ?? "New cash added counts on today. To add some, include today in the dates."}
      </p>
    );
  }

  return (
    <form
      className={styles.form}
      onSubmit={(e) => {
        e.preventDefault();
        const issue = amountProblem(amount);
        if (issue) {
          setMessage({ ok: false, text: issue });
          return;
        }
        startTransition(async () => {
          const result = await addCashAction(amount, remarks, branchId);
          setMessage(result.ok ? { ok: true, text: result.message } : { ok: false, text: result.error });
          if (result.ok) {
            setAmount("");
            setRemarks("");
          }
        });
      }}
    >
      <label className={styles.field}>
        <span className={styles.label}>Cash Amount *</span>
        <input
          className={styles.input}
          inputMode="decimal"
          value={amount}
          onChange={(e) => {
            setAmount(e.target.value);
            setMessage(null);
          }}
        />
      </label>
      <label className={styles.field}>
        <span className={styles.label}>Remarks</span>
        <input
          className={styles.input}
          maxLength={REMARKS_MAX}
          placeholder="e.g. Change fund from the owner"
          value={remarks}
          onChange={(e) => setRemarks(e.target.value)}
        />
      </label>
      {message && (
        <p className={message.ok ? styles.done : styles.error} role={message.ok ? "status" : "alert"}>
          {message.text}
        </p>
      )}
      <button type="submit" className={styles.buttonPrimary} disabled={pending || amount.trim() === ""}>
        <Plus size={16} aria-hidden="true" /> {pending ? "Adding…" : "Add Cash"}
      </button>
    </form>
  );
}
