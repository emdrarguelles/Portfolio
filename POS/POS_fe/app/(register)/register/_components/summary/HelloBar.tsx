"use client";
// HelloBar (client): the top row of the Register's right panel while someone
// is signed in: "Hello, Ana", Switch and Sign out.
//
//   Switch   → opens the names + PIN (SummaryPanel shows them). Ana stays
//              signed in until the next person's PIN is right.
//   Sign out → for end of day. Asks first, then ends Ana's session; the
//              panel shows the sign-in.
import { useTransition } from "react";
import { LogOut, RefreshCw } from "lucide-react";
import { signOutAction } from "@/app/(auth)/login/actions";
import styles from "../register.module.css";

export default function HelloBar({ name, onSwitch }: { name: string; onSwitch: () => void }) {
  const [pending, startTransition] = useTransition();

  return (
    <div className={styles.helloBar}>
      <p className={styles.hello}>Hello, {name}</p>
      <button type="button" className={styles.headerButton} onClick={onSwitch}>
        <RefreshCw size={16} aria-hidden="true" />
        Switch
      </button>
      <button
        type="button"
        className={styles.headerButton}
        disabled={pending}
        onClick={() => {
          if (window.confirm(`Sign out ${name}? The till will show the sign-in.`)) {
            startTransition(() => signOutAction());
          }
        }}
      >
        <LogOut size={16} aria-hidden="true" />
        Sign out
      </button>
    </div>
  );
}
