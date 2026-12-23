"use client";
// RequestCustomerDialog (client): Customers → Request change, for staff
// whose role isn't ticked for Customers (they see the list read-only).
// They pick what should change (the details, Archive or Restore, or the
// "Before this POS" totals), fill it in, give a reason and THEIR OWN PIN.
// Nothing changes yet: an approver does it from the Requests page (the bell).
// The server checks everything again (app/(dashboard)/requests/actions.ts).
import { useEffect, useRef, useState, useTransition } from "react";
import { sendRequestAction } from "@/app/(dashboard)/requests/actions";
import { CUSTOMER_FIELD_MAX } from "@/lib/customers";
import { REQUEST_REASON_MAX } from "@/lib/requests";
import { PIN_BOX_MAX } from "@/lib/staff-rules";
import type { CustomerSheetRow } from "./CustomersSheet";
import { openDialog } from "@/lib/touch-keyboard";
import styles from "./customers.module.css";

type What = "details" | "archive" | "totals";

const DETAIL_FIELDS = [
  { key: "name", label: "Name (required)", inputMode: undefined },
  { key: "phone", label: "Phone (required)", inputMode: "tel" },
  { key: "location", label: "Location", inputMode: undefined },
  { key: "email", label: "Email", inputMode: "email" },
  { key: "notes", label: "Notes", inputMode: undefined },
] as const;

type DetailKey = (typeof DETAIL_FIELDS)[number]["key"];

export default function RequestCustomerDialog({
  customer,
  onClose,
}: {
  customer: CustomerSheetRow;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [what, setWhat] = useState<What>("details");
  const [details, setDetails] = useState<Record<DetailKey, string>>({
    name: customer.name,
    phone: customer.phone,
    location: customer.location,
    email: customer.email,
    notes: customer.notes,
  });
  const [orders, setOrders] = useState(String(customer.priorOrders));
  const [spent, setSpent] = useState(customer.priorSpent ? customer.priorSpent.toFixed(2) : "0");
  const [reason, setReason] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    openDialog(dialogRef.current);
  }, []);

  const archiveWord = customer.archived ? "Restore" : "Archive";

  function pick(next: What) {
    setWhat(next);
    setError(null);
  }

  function send() {
    if (reason.trim().length < 3) {
      setError("Write a short reason.");
      return;
    }
    if (!pin.trim()) {
      setError("Enter your PIN.");
      return;
    }
    const target =
      what === "details"
        ? { kind: "customerEdit", customerId: customer.id, details }
        : what === "archive"
          ? { kind: "customerArchive", customerId: customer.id, archive: !customer.archived }
          : { kind: "customerTotals", customerId: customer.id, prior: { orders, spent } };
    startTransition(async () => {
      const result = await sendRequestAction(target, reason, pin);
      setPin(""); // never keep the PIN around after a try
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSent(result.message);
    });
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby="request-customer-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) dialogRef.current?.close();
      }}
    >
      <form
        className={styles.dialogBody}
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <h2 id="request-customer-title" className={styles.dialogTitle}>
          Request a change: {customer.name}
        </h2>

        {sent ? (
          <>
            <p className={styles.done} role="status">
              {sent}
            </p>
            <div className={styles.dialogActions}>
              <button type="button" className={styles.button} onClick={() => dialogRef.current?.close()}>
                Close
              </button>
            </div>
          </>
        ) : (
          <>
            <p className={styles.meta}>
              Nothing changes yet. An approver sees your request under the bell and can approve it on the Requests page.
            </p>

            <fieldset className={styles.requestWhat}>
              <legend className={styles.requestLabel}>What should change?</legend>
              <label>
                <input type="radio" checked={what === "details"} onChange={() => pick("details")} /> Details (name,
                phone, location, email, notes)
              </label>
              <label>
                <input type="radio" checked={what === "archive"} onChange={() => pick("archive")} /> {archiveWord} this
                customer
              </label>
              <label>
                <input type="radio" checked={what === "totals"} onChange={() => pick("totals")} /> Orders and amount
                spent before this POS
              </label>
            </fieldset>

            {what === "details" &&
              DETAIL_FIELDS.map((f) => (
                <label key={f.key}>
                  <span className={styles.requestLabel}>{f.label}</span>
                  <input
                    className={styles.requestInput}
                    inputMode={f.inputMode}
                    maxLength={CUSTOMER_FIELD_MAX[f.key]}
                    value={details[f.key]}
                    onChange={(e) => {
                      setDetails((d) => ({ ...d, [f.key]: e.target.value }));
                      setError(null);
                    }}
                  />
                </label>
              ))}

            {what === "archive" && (
              <p className={styles.meta}>
                {customer.archived
                  ? "Restored customers can be picked at the Register again."
                  : "Archived customers don't show in the Register search or this list (Show archived shows them). Their past sales still count."}
              </p>
            )}

            {what === "totals" && (
              <div className={styles.requestPair}>
                <label>
                  <span className={styles.requestLabel}>Orders before this POS</span>
                  <input
                    className={styles.requestInput}
                    inputMode="numeric"
                    value={orders}
                    onChange={(e) => {
                      setOrders(e.target.value.replace(/[^\d]/g, ""));
                      setError(null);
                    }}
                  />
                </label>
                <label>
                  <span className={styles.requestLabel}>Amount spent before this POS (₱)</span>
                  <input
                    className={styles.requestInput}
                    inputMode="decimal"
                    value={spent}
                    onChange={(e) => {
                      setSpent(e.target.value);
                      setError(null);
                    }}
                  />
                </label>
              </div>
            )}

            <label>
              <span className={styles.requestLabel}>Reason (required)</span>
              <textarea
                className={styles.requestInput}
                rows={2}
                maxLength={REQUEST_REASON_MAX}
                placeholder="e.g. Customer gave a new phone number"
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  setError(null);
                }}
              />
            </label>
            <label>
              <span className={styles.requestLabel}>Your PIN</span>
              <input
                type="password"
                className={styles.requestInput}
                inputMode="numeric"
                autoComplete="off"
                maxLength={PIN_BOX_MAX}
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value.replace(/\D/g, ""));
                  setError(null);
                }}
              />
            </label>

            {error && (
              <p className={styles.error} role="alert">
                {error}
              </p>
            )}

            <div className={styles.dialogActions}>
              <button type="submit" className={styles.buttonPrimary} disabled={pending}>
                {pending ? "Checking…" : "Send request"}
              </button>
              <button type="button" className={styles.button} onClick={() => dialogRef.current?.close()}>
                Cancel
              </button>
            </div>
          </>
        )}
      </form>
    </dialog>
  );
}
