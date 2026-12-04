"use client";
// CloseCutoff (client): the bar under the cut-off picker.
// - Open cut-off: "Close cut-off" (asks to confirm). Disabled, with the
//   reason shown, until the cut-off has ended and no day is Not marked.
// - Closed cut-off: who closed it and when, and "Reopen" (needs a reason).
// The server checks everything again (closeCutoffAction / reopenCutoffAction).
import { useState, useTransition } from "react";
import { REOPEN_REASON_MAX } from "@/lib/payroll";
import { closeCutoffAction, reopenCutoffAction } from "../actions";
import styles from "./cutoff.module.css";

type CloseCutoffProps = {
  from: string;
  /** "Closed Dec 11, 2026, 9:00 AM by Mia"; null = open */
  closedLine: string | null;
  /** Why it can't be closed yet; null = it can */
  closeBlocked: string | null;
  /** Earlier closes and reopens of this cut-off, oldest first */
  history: string[];
};

export default function CloseCutoff({ from, closedLine, closeBlocked, history }: CloseCutoffProps) {
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const run = (action: () => ReturnType<typeof closeCutoffAction>) => {
    setMessage(null);
    startTransition(async () => {
      const result = await action();
      setMessage(result.ok ? { ok: true, text: result.message } : { ok: false, text: result.error });
      if (result.ok) {
        setAsking(false);
        setReason("");
      }
    });
  };

  return (
    <div className={closedLine ? `${styles.closeBar} ${styles.closeBarClosed}` : styles.closeBar}>
      {closedLine ? (
        <>
          <p className={styles.closeText}>
            <strong>{closedLine}.</strong> These are the numbers saved when it was closed. Nothing here, and no time
            record on these days, can change until it is reopened.
          </p>
          {!asking ? (
            <button type="button" className={styles.buttonSecondary} onClick={() => setAsking(true)}>
              Reopen cut-off
            </button>
          ) : (
            <form
              className={styles.closeForm}
              onSubmit={(e) => {
                e.preventDefault();
                run(() => reopenCutoffAction(from, reason));
              }}
            >
              <label className={styles.grow}>
                <span className={styles.label}>Reason for reopening (kept)</span>
                <input
                  className={styles.input}
                  required
                  maxLength={REOPEN_REASON_MAX}
                  placeholder="e.g. Missing clock-out for Dec 3"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </label>
              <button type="submit" className={styles.buttonPrimary} disabled={pending}>
                {pending ? "Reopening…" : "Reopen"}
              </button>
              <button type="button" className={styles.buttonSecondary} onClick={() => setAsking(false)}>
                Cancel
              </button>
            </form>
          )}
        </>
      ) : (
        <>
          <p className={styles.closeText}>
            {closeBlocked ?? "Every day is marked. Closing saves these numbers so they can't change by accident."}
          </p>
          {!asking ? (
            <button
              type="button"
              className={styles.buttonPrimary}
              disabled={closeBlocked !== null}
              onClick={() => setAsking(true)}
            >
              Close cut-off
            </button>
          ) : (
            <span className={styles.closeForm}>
              <span className={styles.closeText}>
                Close it? The numbers are saved, and time records on these days can&apos;t be changed until it is
                reopened.
              </span>
              <button
                type="button"
                className={styles.buttonPrimary}
                disabled={pending}
                onClick={() => run(() => closeCutoffAction(from))}
              >
                {pending ? "Closing…" : "Yes, close it"}
              </button>
              <button type="button" className={styles.buttonSecondary} onClick={() => setAsking(false)}>
                Cancel
              </button>
            </span>
          )}
        </>
      )}
      {message && (
        <p className={message.ok ? styles.done : styles.errorBox} role={message.ok ? "status" : "alert"}>
          {message.text}
        </p>
      )}
      {history.length > 0 && (
        <ul className={styles.closeHistory}>
          {history.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
