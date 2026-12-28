"use client";
// MakeCustomerDialog (client): link a Walk-in sale (Transactions → expanded
// sale → Make customer, beside "Walk-in") to a customer.
//   Existing customer → search by name or phone, tap one.
//   New customer      → name, phone, location (Tower picker: RLC Tower 1–3
//                       + unit, or Other), email, notes. Name and phone
//                       are required and start as the walk-in's (older
//                       sales have none: the name starts as the notes).
// Proceed (green, left) links the sale; Cancel
// (red, right). Each sale stays marked as first sold to Walk-in, with who
// linked it and when. Checked again on the server (linkWalkInsAction).
import { useEffect, useRef, useState, useTransition } from "react";
import LocationPicker from "@/components/customers/LocationPicker";
import type { WalkInContact } from "@/lib/cart";
import { checkCustomer, CUSTOMER_FIELD_MAX, type CustomerWithStats } from "@/lib/customers";
import { formatCount, formatPeso } from "@/lib/format";
import { searchCustomersAction } from "@/app/(register)/register/actions";
import { linkWalkInsAction } from "../actions";
import { isTouchScreen, openDialog } from "@/lib/touch-keyboard";
import styles from "./transactions.module.css";

/** The Walk-in sale(s) to link */
export type LinkableSale = { receiptNo: number; total: number; notes: string; contact?: WalkInContact };

type MakeCustomerDialogProps = {
  sales: LinkableSale[];
  onDone: (message: string) => void;
  onClose: () => void;
};

type Mode = "existing" | "new";

export default function MakeCustomerDialog({ sales, onDone, onClose }: MakeCustomerDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<Mode>("existing");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CustomerWithStats[] | null>(null);
  const [picked, setPicked] = useState<CustomerWithStats | null>(null);
  const firstNotes = sales.find((s) => s.notes)?.notes ?? "";
  const contact = sales.find((s) => s.contact)?.contact;
  const [form, setForm] = useState({
    name: contact?.name ?? firstNotes.slice(0, CUSTOMER_FIELD_MAX.name),
    phone: contact?.phone ?? "",
    location: "",
    email: "",
    notes: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    openDialog(dialogRef.current);
  }, []);

  // Existing customer search, a moment after typing stops
  useEffect(() => {
    if (mode !== "existing") return;
    let current = true;
    const timer = setTimeout(async () => {
      const result = await searchCustomersAction(query);
      if (current && result.ok) setResults(result.customers);
    }, 250);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [query, mode]);

  const total = sales.reduce((t, s) => t + s.total, 0);
  // New customer: Proceed stays on, and says what is missing when pressed
  const ready = mode === "new" || picked !== null;

  function proceed() {
    if (mode === "new") {
      const checked = checkCustomer(form);
      if (!checked.ok) {
        setError(checked.error);
        return;
      }
    }
    if (mode === "existing" && !picked) {
      setError("Pick the customer.");
      return;
    }
    startTransition(async () => {
      const result = await linkWalkInsAction(
        sales.map((s) => s.receiptNo),
        mode === "existing" ? { customerId: picked!.id } : { newCustomer: form },
      );
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onDone(result.message);
      dialogRef.current?.close();
    });
  }

  const field = (
    key: "name" | "phone" | "email" | "notes",
    label: string,
    extra: Partial<React.InputHTMLAttributes<HTMLInputElement>> = {},
  ) => (
    <label className={styles.dialogField}>
      <span className={styles.dialogLabel}>{label}</span>
      <input
        className={styles.dialogInput}
        maxLength={CUSTOMER_FIELD_MAX[key]}
        autoComplete="off"
        value={form[key]}
        onChange={(e) => {
          setForm({ ...form, [key]: e.target.value });
          setError(null);
        }}
        {...extra}
      />
    </label>
  );

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby="make-customer-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) dialogRef.current?.close();
      }}
    >
      <form
        className={styles.dialogBody}
        onSubmit={(e) => {
          e.preventDefault();
          proceed();
        }}
      >
        <h2 id="make-customer-title" className={styles.dialogTitle}>
          Make customer
        </h2>
        <p className={styles.dialogNote}>
          Link {sales.length} Walk-in sale{sales.length === 1 ? "" : "s"} ({formatPeso(total)}): receipt{" "}
          {sales.map((s) => `No. ${s.receiptNo}`).join(", ")}. They stay marked as first sold to Walk-in, and count for
          the customer from now on.
        </p>

        <div className={styles.modeTabs} role="tablist">
          {(["existing", "new"] as Mode[]).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              className={mode === m ? `${styles.modeTab} ${styles.modeTabActive}` : styles.modeTab}
              onClick={() => {
                setMode(m);
                setError(null);
              }}
            >
              {m === "existing" ? "Existing customer" : "New customer"}
            </button>
          ))}
        </div>

        {mode === "existing" ? (
          <>
            <input
              type="search"
              className={styles.dialogInput}
              placeholder="Search name or phone"
              aria-label="Search customers"
              autoFocus={!isTouchScreen()}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <ul className={styles.pickList}>
              {results === null ? (
                <li className={styles.muted}>Loading…</li>
              ) : results.length === 0 ? (
                <li className={styles.muted}>No customer matches. Use New customer.</li>
              ) : (
                results.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      className={picked?.id === c.id ? `${styles.pickItem} ${styles.pickItemOn}` : styles.pickItem}
                      onClick={() => {
                        setPicked(c);
                        setError(null);
                      }}
                    >
                      <span>
                        <strong>{c.name}</strong>
                        <span className={styles.muted}> {[c.phone, c.location].filter(Boolean).join(" · ")}</span>
                      </span>
                      <span className={styles.muted}>
                        {formatCount(c.orders)} orders · {formatPeso(c.spent)}
                      </span>
                    </button>
                  </li>
                ))
              )}
            </ul>
          </>
        ) : (
          <div className={styles.dialogFields}>
            {field("name", "Name (required)", { autoFocus: !isTouchScreen() })}
            {field("phone", "Phone (required)", { type: "tel", inputMode: "tel", placeholder: "e.g. 0917 123 4567" })}
            <div className={styles.dialogField}>
              <span className={styles.dialogLabel}>Location (optional)</span>
              <LocationPicker
                value={form.location}
                inputClassName={styles.dialogInput}
                onChange={(location) => {
                  setForm({ ...form, location });
                  setError(null);
                }}
              />
            </div>
            {field("email", "Email (optional)", { type: "email", inputMode: "email" })}
            {field("notes", "Notes (optional)")}
          </div>
        )}

        {error && (
          <p className={styles.dialogError} role="alert">
            {error}
          </p>
        )}

        <div className={styles.confirmActions}>
          <button type="submit" className={styles.buttonProceed} disabled={pending || !ready}>
            {pending ? "Linking…" : "Proceed"}
          </button>
          <button type="button" className={styles.buttonCancel} onClick={() => dialogRef.current?.close()}>
            Cancel
          </button>
        </div>
      </form>
    </dialog>
  );
}
