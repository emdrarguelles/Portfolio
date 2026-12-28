"use client";
// EntryRowActions (client): Edit and Delete for one cash added / expense.
// Both open the manager dialog (reason + manager name + THEIR PIN, like
// refunds); the PIN is checked on the server (approveByManager). Edit adds
// the entry's fields to the dialog. Deleting keeps the entry, marked.
import { useState } from "react";
import ManagerActionButton from "@/components/ui/ManagerActionButton";
import { checkEntry, NAME_MAX, REMARKS_MAX, type PaidWith } from "@/lib/cash-drawer";
import type { StaffRef } from "@/lib/staff-rules";
import { deleteEntryAction, editEntryAction } from "../actions";
import { sendRequestAction } from "@/app/(dashboard)/requests/actions";
import type { EntryRow } from "./EntryList";
import styles from "./cash-drawer.module.css";

export default function EntryRowActions({ row, managers }: { row: EntryRow; managers: StaffRef[] }) {
  const [amount, setAmount] = useState("");
  const [name, setName] = useState("");
  const [paidWith, setPaidWith] = useState<PaidWith>("cash");
  const isExpense = row.kind === "expense";
  const what = isExpense ? `the expense "${row.name}" (${row.amountText})` : `the cash added of ${row.amountText}`;

  return (
    <div className={styles.rowActions}>
      <ManagerActionButton
        variant="plain"
        label="Edit"
        title={isExpense ? "Edit expense" : "Edit cash added"}
        description={
          <>Change {what}. Someone allowed to approve enters their PIN; the old values and the reason are kept.</>
        }
        reasonPlaceholder="e.g. Typed the wrong amount"
        confirmLabel="Save change"
        managers={managers}
        onOpen={() => {
          setAmount(row.amount.toFixed(2));
          setName(row.name);
          setPaidWith(row.paidWith);
        }}
        validate={() => {
          const checked = checkEntry(row.kind, { amount, name, paidWith });
          return checked.ok ? null : checked.error;
        }}
        onConfirm={async (reason, managerId, pin) => {
          const result = await editEntryAction(row.id, { amount, name, paidWith }, reason, managerId, pin);
          return result.ok ? { ok: true } : result;
        }}
        onRequest={(reason, pin) =>
          sendRequestAction({ kind: "drawerEdit", entryId: row.id, values: { amount, name, paidWith } }, reason, pin)
        }
      >
        <label className={styles.dialogField}>
          <span className={styles.label}>{isExpense ? "Expense name" : "Remarks"}</span>
          <input
            className={styles.input}
            maxLength={isExpense ? NAME_MAX : REMARKS_MAX}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label className={styles.dialogField}>
          <span className={styles.label}>Amount</span>
          <input
            className={styles.input}
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </label>
        {isExpense && (
          <fieldset className={styles.radios}>
            <legend className={styles.label}>Paid with</legend>
            <label>
              <input type="radio" checked={paidWith === "cash"} onChange={() => setPaidWith("cash")} /> Cash
            </label>
            <label>
              <input type="radio" checked={paidWith === "nonCash"} onChange={() => setPaidWith("nonCash")} /> Non-Cash
            </label>
          </fieldset>
        )}
      </ManagerActionButton>

      <ManagerActionButton
        label="Delete"
        title={isExpense ? "Delete expense" : "Delete cash added"}
        description={
          <>
            Delete {what}? It stays in the list marked Deleted, with the reason, and stops counting in Cash In Drawer.
          </>
        }
        reasonPlaceholder="e.g. Added twice by mistake"
        confirmLabel="Delete"
        managers={managers}
        onConfirm={async (reason, managerId, pin) => {
          const result = await deleteEntryAction(row.id, reason, managerId, pin);
          return result.ok ? { ok: true } : result;
        }}
        onRequest={(reason, pin) => sendRequestAction({ kind: "drawerDelete", entryId: row.id }, reason, pin)}
      />
    </div>
  );
}
