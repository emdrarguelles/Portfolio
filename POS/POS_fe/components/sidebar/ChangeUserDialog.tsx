"use client";
// ChangeUserDialog (client): Sidebar → Sign out → Change user. The next
// person taps their name and types their PIN, like the Register's
// Switch, and the same server check runs (switchCashierAction): the current
// person stays signed in until the PIN is right; 5 wrong PINs lock that
// person for 5 minutes.
//
// After the change the page re-reads as the new person: it stays if they
// may see it; otherwise the page itself sends them home (requirePermission
// / requireAdmin go to Staff, which is home for Supervisors and Attendants;
// a Super Admin may see every page).
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useShopWords } from "@/components/shop/ShopWords";
import { switchCashierAction } from "@/app/(auth)/login/actions";
import { type StaffMember, PIN_BOX_MAX } from "@/lib/staff-rules";
import { isTouchScreen, openDialog } from "@/lib/touch-keyboard";
import styles from "./change-user.module.css";

type Props = {
  /** The other active staff */
  others: StaffMember[];
  onClose: () => void;
};

export default function ChangeUserDialog({ others, onClose }: Props) {
  const { roleLabel } = useShopWords();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [picked, setPicked] = useState<StaffMember | null>(null);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    openDialog(dialogRef.current);
  }, []);

  const close = () => dialogRef.current?.close();

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby="change-user-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current && !pending) close();
      }}
    >
      <div className={styles.body}>
        <h2 id="change-user-title" className={styles.title}>
          {picked ? `Hi, ${picked.name}` : "Change user"}
        </h2>

        {!picked ? (
          others.length === 0 ? (
            <p className={styles.note}>
              There&apos;s nobody else to change to. Add staff under Settings → Password &amp; PIN Codes.
            </p>
          ) : (
            <>
              <p className={styles.note}>Next person: tap your name.</p>
              <div className={styles.names}>
                {others.map((person) => (
                  <button key={person.id} type="button" className={styles.name} onClick={() => setPicked(person)}>
                    {person.name}
                    <span className={styles.role}>{roleLabel[person.role]}</span>
                  </button>
                ))}
              </div>
            </>
          )
        ) : (
          <form
            className={styles.form}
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
                close();
                router.refresh();
              });
            }}
          >
            <p className={styles.note}>Enter your PIN.</p>
            <input
              type="password"
              className={styles.pin}
              inputMode="numeric"
              autoComplete="off"
              maxLength={PIN_BOX_MAX}
              aria-label="PIN"
              autoFocus={!isTouchScreen()}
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
            <div className={styles.actions}>
              <button
                type="button"
                className={styles.secondary}
                disabled={pending}
                onClick={() => {
                  setPicked(null);
                  setPin("");
                  setError(null);
                }}
              >
                Not me
              </button>
              <button type="submit" className={styles.primary} disabled={pending || pin === ""}>
                {pending ? "Checking…" : "Take over"}
              </button>
            </div>
          </form>
        )}

        {!picked && (
          <div className={styles.actions}>
            <button type="button" className={styles.secondary} onClick={close}>
              Cancel
            </button>
          </div>
        )}
      </div>
    </dialog>
  );
}
