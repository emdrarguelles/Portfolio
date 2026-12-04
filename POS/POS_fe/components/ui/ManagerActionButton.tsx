"use client";
// ManagerActionButton (client): a red button that opens a dialog asking for
// a reason, the approving manager's name and THEIR PIN, then runs
// `onConfirm`. Used for refunds, cancelling parked orders, and editing or
// deleting Cash Drawer entries.
//
// Optional extras (Cash Drawer edit): `children` adds fields above the
// reason (their state lives in the parent; `onOpen` resets it), `validate`
// checks them first, and `variant="plain"` makes the button not red.
//
// This dialog only collects the answers. Checking the PIN happens on the
// server (lib/approvals.ts) inside the Server Action that onConfirm calls,
// so nothing here can be skipped by someone poking at the browser.
import { useRef, useState, useTransition } from "react";
import { PIN_BOX_MAX, type StaffRef } from "@/lib/staff-rules";
import styles from "./ManagerActionButton.module.css";

export type ManagerActionResult = { ok: true } | { ok: false; error: string };

type ManagerActionButtonProps = {
  /** Text on the red button, e.g. "Refund" */
  label: string;
  title: string;
  /** What will happen, said plainly */
  description: React.ReactNode;
  reasonPlaceholder: string;
  confirmLabel: string;
  /** Active people who can approve here (Super Admins, and roles ticked for it at this branch) */
  managers: StaffRef[];
  onConfirm: (reason: string, managerId: string, pin: string) => Promise<ManagerActionResult>;
  /** Extra fields shown above the reason */
  children?: React.ReactNode;
  /** Runs when the dialog opens, e.g. to reset the extra fields */
  onOpen?: () => void;
  /** Checks the extra fields before anything is sent; return a message to stop */
  validate?: () => string | null;
  /** "danger" (default, red) or "plain" */
  variant?: "danger" | "plain";
};

const REASON_MIN = 3;
const REASON_MAX = 200;

export default function ManagerActionButton({
  label,
  title,
  description,
  reasonPlaceholder,
  confirmLabel,
  managers,
  onConfirm,
  children,
  onOpen,
  validate,
  variant = "danger",
}: ManagerActionButtonProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState("");
  const [managerId, setManagerId] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function open() {
    setReason("");
    setManagerId(managers.length === 1 ? managers[0].id : "");
    setPin("");
    setError(null);
    onOpen?.();
    dialogRef.current?.showModal();
  }

  function confirm() {
    const fieldsIssue = validate?.();
    if (fieldsIssue) {
      setError(fieldsIssue);
      return;
    }
    if (reason.trim().length < REASON_MIN) {
      setError("Write a short reason.");
      return;
    }
    if (!managerId) {
      setError("Pick who approves.");
      return;
    }
    if (!pin.trim()) {
      setError("The person approving needs to enter their PIN.");
      return;
    }
    startTransition(async () => {
      const result = await onConfirm(reason, managerId, pin);
      setPin(""); // never keep the PIN around after a try
      if (!result.ok) {
        setError(result.error);
        return;
      }
      dialogRef.current?.close(); // the page refreshes itself (revalidatePath)
    });
  }

  return (
    <>
      <button
        type="button"
        className={variant === "plain" ? `${styles.trigger} ${styles.triggerPlain}` : styles.trigger}
        onClick={open}
      >
        {label}
      </button>

      <dialog ref={dialogRef} className={styles.dialog} aria-label={title}>
        <form
          className={styles.body}
          onSubmit={(e) => {
            e.preventDefault();
            confirm();
          }}
        >
          <h2 className={styles.title}>{title}</h2>
          <p className={styles.text}>{description}</p>

          {children}

          <label>
            <span className={styles.label}>Reason (required)</span>
            <textarea
              className={styles.textarea}
              maxLength={REASON_MAX}
              placeholder={reasonPlaceholder}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setError(null);
              }}
            />
          </label>
          <label>
            <span className={styles.label}>Approved by</span>
            <select
              className={styles.pin}
              style={{ letterSpacing: 0 }}
              value={managerId}
              onChange={(e) => {
                setManagerId(e.target.value);
                setError(null);
              }}
            >
              <option value="">Pick who approves…</option>
              {managers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className={styles.label}>Their PIN</span>
            <input
              type="password"
              className={styles.pin}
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

          <div className={styles.actions}>
            <button type="button" className={styles.cancel} onClick={() => dialogRef.current?.close()}>
              Cancel
            </button>
            <button type="submit" className={styles.confirm} disabled={pending}>
              {pending ? "Checking…" : confirmLabel}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
