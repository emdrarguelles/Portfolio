"use client";
// StaffGrid (client): the cards. Tapping a card turns THAT card into the
// PIN form (no panel opens elsewhere), so nothing on the page moves. Only
// one card asks for a PIN at a time; tapping another card closes the first.
// After a clock in/out the card shows the result for a moment, and the page
// is read again so every card shows the saved times, not a guess.
// On an earlier day (readOnly) the cards can't be tapped.
import { useEffect, useState } from "react";
import type { Role } from "@/lib/staff-rules";
import StaffCard from "./StaffCard";
import styles from "./staff.module.css";

export type StaffCardData = {
  id: string;
  name: string;
  role: Role;
  /** Branch Supervisor / Laundry Attendant without a home branch yet (shown on every branch) */
  noHome: boolean;
  /** "8:02 AM" (or with the date if it was an earlier day); null = clocked out */
  inSince: string | null;
  /** Today's latest shift (or the open one), "Dec 3, 8:02 AM": null = not yet */
  timeIn: string | null;
  timeOut: string | null;
  /** Hours worked on the chosen day, "9 hrs 8 mins" */
  hours: string;
  /** Still clocked in on a shift that started that day (hours keep counting) */
  stillIn: boolean;
};

const DONE_MS = 2500;

type StaffGridProps = {
  cards: StaffCardData[];
  /** An earlier day: cards are for looking only (no clocking in or out) */
  readOnly?: boolean;
};

export default function StaffGrid({ cards, readOnly = false }: StaffGridProps) {
  const [asking, setAsking] = useState<string | null>(null);
  const [done, setDone] = useState<{ id: string; message: string } | null>(null);

  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => setDone(null), DONE_MS);
    return () => clearTimeout(timer);
  }, [done]);

  if (cards.length === 0) {
    return (
      <p className={styles.empty}>
        There are no staff yet. A Super Admin adds them under Settings → Password &amp; PIN Codes.
      </p>
    );
  }

  return (
    <>
      <p className={styles.hint}>
        {readOnly
          ? "An earlier day, for looking only. To clock in or out, pick Today."
          : "Tap your name to clock in or out. You'll be asked for your own PIN."}
      </p>
      <div className={styles.grid}>
        {cards.map((card) => (
          <StaffCard
            key={card.id}
            card={card}
            readOnly={readOnly}
            mode={done?.id === card.id ? "done" : asking === card.id ? "pin" : "view"}
            doneMessage={done?.id === card.id ? done.message : null}
            onPick={() => {
              setDone(null);
              setAsking(card.id);
            }}
            onCancel={() => setAsking(null)}
            onDone={(message) => {
              setAsking(null);
              setDone({ id: card.id, message });
            }}
          />
        ))}
      </div>
    </>
  );
}
