"use client";
// ResetDemo (client): Settings → Demo → Reset demo data. Asks once more,
// then puts the demo back to its starting data and signs everyone out.
// The server checks again: Super Admin, and the demo site only.
import { useState, useTransition } from "react";
import { resetDemoAction } from "../actions";
import styles from "./settings.module.css";

export default function ResetDemo() {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <section className={styles.card}>
      <h2 className={styles.sectionTitle}>Reset demo data</h2>
      <p className={styles.sectionHint}>
        Puts the demo back the way it started: the sample staff, branches, items and products. Everything made since
        (sales, customers, clock-ins, changes in Settings) is deleted, and everyone is signed out. Sign in again with
        the same usernames and PIN.
      </p>
      {!asking ? (
        <button type="button" className={styles.buttonDanger} onClick={() => setAsking(true)}>
          Reset demo data
        </button>
      ) : (
        <div className={styles.branchActions}>
          <p className={styles.warning}>Delete everything made in the demo and start again?</p>
          <button
            type="button"
            className={styles.buttonDanger}
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                setError(null);
                const result = await resetDemoAction();
                // On success the server sends everyone to the sign-in page
                if (result && !result.ok) setError(result.error);
              })
            }
          >
            {pending ? "Resetting…" : "Yes, reset everything"}
          </button>
          <button type="button" className={styles.button} disabled={pending} onClick={() => setAsking(false)}>
            Cancel
          </button>
        </div>
      )}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
