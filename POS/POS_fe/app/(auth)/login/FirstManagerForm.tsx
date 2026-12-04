"use client";
// FirstManagerForm (client): shown only while there are no staff at all.
// The first person becomes a manager; everyone else is added by a manager
// under Settings → Password & PIN Codes.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { pinProblem, STAFF_NAME_MAX, tidyUsername, USERNAME_MAX, usernameProblem } from "@/lib/staff-rules";
import { createFirstManagerAction } from "./actions";
import styles from "./login.module.css";

export default function FirstManagerForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [pin, setPin] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const digits = (v: string) => v.replace(/\D/g, "");

  return (
    <form
      className={styles.form}
      onSubmit={(e) => {
        e.preventDefault();
        const issue =
          usernameProblem(tidyUsername(username)) ??
          pinProblem(pin) ??
          (pin !== confirm ? "The two PINs don't match." : null);
        if (issue) {
          setError(issue);
          return;
        }
        startTransition(async () => {
          const result = await createFirstManagerAction(name, username, pin, confirm);
          if (!result.ok) {
            setError(result.error);
            return;
          }
          router.replace(result.home);
        });
      }}
    >
      <h1 className={styles.title}>Create the first Super Admin</h1>
      <p className={styles.hint}>
        This shows only once. A Super Admin can open everything and adds the rest of the staff
        under Settings.
      </p>
      <label>
        <span className={styles.label}>Your name</span>
        <input
          className={styles.input}
          maxLength={STAFF_NAME_MAX}
          autoComplete="off"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }}
        />
      </label>
      <label>
        <span className={styles.label}>Username (what you&apos;ll type to sign in, like &quot;maria.r&quot;)</span>
        <input
          className={styles.input}
          maxLength={USERNAME_MAX}
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={username}
          onChange={(e) => {
            setUsername(e.target.value);
            setError(null);
          }}
        />
      </label>
      <label>
        <span className={styles.label}>PIN (4 digits, can&apos;t start with 0)</span>
        <input
          type="password"
          className={`${styles.input} ${styles.pin}`}
          inputMode="numeric"
          autoComplete="off"
          maxLength={4}
          value={pin}
          onChange={(e) => {
            setPin(digits(e.target.value));
            setError(null);
          }}
        />
      </label>
      <label>
        <span className={styles.label}>Type the PIN again</span>
        <input
          type="password"
          className={`${styles.input} ${styles.pin}`}
          inputMode="numeric"
          autoComplete="off"
          maxLength={4}
          value={confirm}
          onChange={(e) => {
            setConfirm(digits(e.target.value));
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
        <button type="submit" className={styles.primary} disabled={pending}>
          {pending ? "Creating…" : "Create and sign in"}
        </button>
      </div>
    </form>
  );
}
