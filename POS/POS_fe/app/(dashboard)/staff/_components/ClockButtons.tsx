"use client";
// ClockButtons (client): the PIN face of a staff card (it fills the card,
// it doesn't open anywhere else). The person types their OWN PIN (not
// whoever is signed in on the tablet); clockAction checks it on the server.
// 5 wrong PINs lock that person for 5 minutes, the same lock as signing in.
// Esc, Cancel, or tapping anywhere outside the card turns the card back
// (except while a PIN is being checked).
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ClockDirection } from "@/lib/timeclock";
import { clockAction } from "../actions";
import type { StaffCardData } from "./StaffGrid";
import { isTouchScreen } from "@/lib/touch-keyboard";
import styles from "./staff.module.css";
import { PIN_BOX_MAX } from "@/lib/staff-rules";

type ClockButtonsProps = {
  card: StaffCardData;
  direction: ClockDirection;
  onCancel: () => void;
  onDone: (message: string) => void;
};

export default function ClockButtons({ card, direction, onCancel, onDone }: ClockButtonsProps) {
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);

  // A tap outside this card closes it. pointerdown (not click) so tapping
  // another card closes this one first, then opens that one.
  useEffect(() => {
    if (pending) return; // don't close mid-check
    function closeIfOutside(e: PointerEvent) {
      if (formRef.current && !formRef.current.contains(e.target as Node)) onCancel();
    }
    document.addEventListener("pointerdown", closeIfOutside);
    return () => document.removeEventListener("pointerdown", closeIfOutside);
  }, [pending, onCancel]);

  return (
    <form
      ref={formRef}
      className={styles.cardForm}
      onKeyDown={(e) => {
        if (e.key === "Escape") onCancel();
      }}
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        startTransition(async () => {
          const result = await clockAction(card.id, direction, pin);
          setPin(""); // never keep a PIN around after a try
          if (!result.ok) {
            setError(result.error);
            router.refresh(); // the card may be out of date (e.g. clocked out on another tablet)
            return;
          }
          onDone(result.message);
          router.refresh();
        });
      }}
    >
      <span className={styles.cardName}>{card.name}</span>
      <span className={styles.cardRole}>
        {direction === "in" ? "Clock in: enter your PIN" : "Clock out: enter your PIN"}
      </span>
      <input
        type="password"
        className={styles.pin}
        inputMode="numeric"
        autoComplete="off"
        maxLength={PIN_BOX_MAX}
        aria-label={`${card.name}'s PIN`}
        autoFocus={!isTouchScreen()}
        value={pin}
        onChange={(e) => {
          setPin(e.target.value.replace(/\D/g, ""));
          setError(null);
        }}
      />
      {error && (
        <p className={styles.cardError} role="alert">
          {error}
        </p>
      )}
      <div className={styles.cardActions}>
        <button type="button" className={styles.buttonSecondary} onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className={styles.buttonPrimary} disabled={pending || pin === ""}>
          {pending ? "Checking…" : direction === "in" ? "Clock in" : "Clock out"}
        </button>
      </div>
    </form>
  );
}
