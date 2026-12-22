"use client";
// SwitchPanel (client): hand the till to the next person, in the Register's
// right panel. Tap your name, type your PIN.
//
// The current person stays signed in until the PIN is right
// (switchCashierAction checks it on the server, then swaps the sessions).
// Cancel, a wrong PIN, or walking away all leave them signed in. 5 wrong
// PINs lock that person for 5 minutes.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useShopWords } from "@/components/shop/ShopWords";
import { type StaffMember, PIN_BOX_MAX } from "@/lib/staff-rules";
import { switchCashierAction } from "@/app/(auth)/login/actions";
import { isTouchScreen } from "@/lib/touch-keyboard";
import styles from "../register.module.css";

type SwitchPanelProps = {
  /** The other active staff */
  staff: StaffMember[];
  onCancel: () => void;
  onDone: () => void;
};

export default function SwitchPanel({ staff, onCancel, onDone }: SwitchPanelProps) {
  const { roleLabel } = useShopWords();
  const router = useRouter();
  const [picked, setPicked] = useState<StaffMember | null>(null);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <>
      <div className={styles.summaryHeader}>
        <h2 className={styles.summaryTitle}>{picked ? `Hi, ${picked.name}` : "Switch to…"}</h2>
        <button type="button" className={styles.headerButton} onClick={onCancel}>
          Cancel
        </button>
      </div>

      <div className={styles.signIn}>
        {!picked ? (
          staff.length === 0 ? (
            <p className={styles.panelNote}>
              There&apos;s nobody else to switch to. Add staff under Settings → Password &amp; PIN Codes.
            </p>
          ) : (
            <>
              <p className={styles.panelNote}>Next person: tap your name.</p>
              <div className={styles.signInNames}>
                {staff.map((person) => (
                  <button key={person.id} type="button" className={styles.signInName} onClick={() => setPicked(person)}>
                    {person.name}
                    <span className={styles.signInRole}>{roleLabel[person.role]}</span>
                  </button>
                ))}
              </div>
            </>
          )
        ) : (
          <form
            className={styles.signInForm}
            onSubmit={(e) => {
              e.preventDefault();
              setError(null);
              startTransition(async () => {
                const result = await switchCashierAction(picked.id, pin);
                setPin(""); // never keep a PIN around after a try
                if (!result.ok) {
                  setError(result.error);
                  return;
                }
                onDone();
                // Stay on the Register; re-reading the page shows the new person
                router.refresh();
              });
            }}
          >
            <p className={styles.panelNote}>Enter your PIN.</p>
            <input
              type="password"
              className={styles.signInPin}
              inputMode="numeric"
              autoComplete="off"
              maxLength={PIN_BOX_MAX}
              aria-label="PIN"
              autoFocus={!isTouchScreen()} // tablet: the keyboard opens when the box is tapped
              value={pin}
              onChange={(e) => {
                setPin(e.target.value.replace(/\D/g, ""));
                setError(null);
              }}
            />
            {error && (
              <p className={styles.error} role="alert">
                {error}
              </p>
            )}
            <div className={styles.dialogActions}>
              <button
                type="button"
                className={styles.buttonSecondary}
                onClick={() => {
                  setPicked(null);
                  setPin("");
                  setError(null);
                }}
              >
                Not me
              </button>
              <button type="submit" className={styles.buttonPrimary} disabled={pending || pin === ""}>
                {pending ? "Checking…" : "Take over"}
              </button>
            </div>
          </form>
        )}
      </div>
    </>
  );
}
