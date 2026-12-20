"use client";
// SignInForm (client): username + PIN (the screen never says how long a PIN is). On success you go to your
// home: managers → Dashboard, cashiers → Staff. Checked on the server
// (signInAction → checkUsernamePin); a wrong username and a wrong PIN get
// the same message, and 5 wrong PINs lock that person for 5 minutes.
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { USERNAME_MAX, PIN_BOX_MAX } from "@/lib/staff-rules";
import { isTouchScreen } from "@/lib/touch-keyboard";
import { signInAction } from "./actions";
import styles from "./login.module.css";

export default function SignInForm() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const usernameRef = useRef<HTMLInputElement>(null);

  // Not autoFocus: the server draws this page and can't know it's a tablet,
  // where the keyboard opens only when a box is tapped
  useEffect(() => {
    if (!isTouchScreen()) usernameRef.current?.focus();
  }, []);

  return (
    <form
      className={styles.form}
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        startTransition(async () => {
          const result = await signInAction(username, pin);
          setPin(""); // never keep a PIN around after a try
          if (!result.ok) {
            setError(result.error);
            return;
          }
          router.replace(result.home);
        });
      }}
    >
      <h1 className={styles.title}>Sign in</h1>
      <p className={styles.hint}>Enter your username and PIN.</p>
      <label>
        <span className={styles.label}>Username</span>
        <input
          className={styles.input}
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={USERNAME_MAX}
          ref={usernameRef}
          value={username}
          onChange={(e) => {
            setUsername(e.target.value);
            setError(null);
          }}
        />
      </label>
      <label>
        <span className={styles.label}>PIN</span>
        <input
          type="password"
          className={`${styles.input} ${styles.pin}`}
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
        <button
          type="submit"
          className={styles.primary}
          disabled={pending || username.trim() === "" || pin === ""}
        >
          {pending ? "Checking…" : "Sign in"}
        </button>
      </div>
    </form>
  );
}
