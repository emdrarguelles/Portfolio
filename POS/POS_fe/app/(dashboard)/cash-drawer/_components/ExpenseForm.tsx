"use client";
// ExpenseForm (client): name, amount, Cash or Non-Cash. Anyone signed in can
// add; it counts on today and records who added it. Only Cash expenses
// lower Cash In Drawer. Checked again on the server.
import { useState, useTransition } from "react";
import { Plus } from "lucide-react";
import { useShopWords } from "@/components/shop/ShopWords";
import { checkEntry, NAME_MAX, type PaidWith } from "@/lib/cash-drawer";
import { addExpenseAction } from "../actions";
import styles from "./cash-drawer.module.css";

/** branchId = the branch the expense goes to; null = can't add here, `note` says why */
export default function ExpenseForm({ branchId, note }: { branchId: number | null; note: string | null }) {
  const words = useShopWords();
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [paidWith, setPaidWith] = useState<PaidWith>("cash");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  if (branchId === null) {
    return (
      <p className={styles.formNote}>
        {note ?? "New expenses count on today. To add one, include today in the dates."}
      </p>
    );
  }

  return (
    <form
      className={styles.form}
      onSubmit={(e) => {
        e.preventDefault();
        const checked = checkEntry("expense", { amount, name, paidWith });
        if (!checked.ok) {
          setMessage({ ok: false, text: checked.error });
          return;
        }
        startTransition(async () => {
          const result = await addExpenseAction(name, amount, paidWith, branchId);
          setMessage(result.ok ? { ok: true, text: result.message } : { ok: false, text: result.error });
          if (result.ok) {
            setName("");
            setAmount("");
          }
        });
      }}
    >
      <div className={styles.formRow}>
        <label className={styles.field}>
          <span className={styles.label}>Expense Name *</span>
          <input
            className={styles.input}
            maxLength={NAME_MAX}
            placeholder={`e.g. ${words.expense}`}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setMessage(null);
            }}
          />
        </label>
        <label className={styles.field}>
          <span className={styles.label}>Expense Amount *</span>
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
      </div>
      <fieldset className={styles.radios}>
        <legend className={styles.label}>Paid with</legend>
        <label>
          <input type="radio" name="paidWith" checked={paidWith === "cash"} onChange={() => setPaidWith("cash")} /> Cash
          (from the drawer)
        </label>
        <label>
          <input
            type="radio"
            name="paidWith"
            checked={paidWith === "nonCash"}
            onChange={() => setPaidWith("nonCash")}
          />{" "}
          Non-Cash (GCash, card, the owner…)
        </label>
      </fieldset>
      {message && (
        <p className={message.ok ? styles.done : styles.error} role={message.ok ? "status" : "alert"}>
          {message.text}
        </p>
      )}
      <button type="submit" className={styles.buttonPrimary} disabled={pending || !name.trim() || !amount.trim()}>
        <Plus size={16} aria-hidden="true" /> {pending ? "Adding…" : "Add Expense"}
      </button>
    </form>
  );
}
