"use client";
// StaffCard (client): one person's card, always the same size so the grid
// never moves. Three faces:
//   view → name, role, hours worked today, today's Time In / Time Out
//          (latest shift today, or the open one) and Clocked in / Clocked
//          out. Tap to clock in/out.
// On an earlier day (readOnly) it only shows that day's hours, first In and
// last Out; it can't be tapped.
//   pin  → the same card asks for that person's PIN (ClockButtons).
//   done → the same card shows the result for a moment.
import { useShopWords } from "@/components/shop/ShopWords";
import ClockButtons from "./ClockButtons";
import type { StaffCardData } from "./StaffGrid";
import styles from "./staff.module.css";

type StaffCardProps = {
  card: StaffCardData;
  mode: "view" | "pin" | "done";
  readOnly: boolean;
  doneMessage: string | null;
  onPick: () => void;
  onCancel: () => void;
  onDone: (message: string) => void;
};

export default function StaffCard({ card, mode, readOnly, doneMessage, onPick, onCancel, onDone }: StaffCardProps) {
  const { roleLabel } = useShopWords();
  const isIn = card.inSince !== null;
  const facts = (
    <>
      <span className={styles.cardName}>{card.name}</span>
      <span className={styles.cardRole}>
        {roleLabel[card.role]}
        {card.noHome && " · No home branch yet"}
      </span>
      <span className={styles.cardHours}>
        {card.hours}
        {card.stillIn && <span className={styles.cardHoursNote}> so far</span>}
      </span>
      <span className={styles.cardTimes}>
        <span>
          Time In: <strong>{card.timeIn ?? "—"}</strong>
        </span>
        <span>
          Time Out: <strong>{card.timeOut ?? "—"}</strong>
        </span>
      </span>
    </>
  );

  if (readOnly) {
    return (
      <div className={styles.card}>
        <div className={styles.cardFace}>{facts}</div>
      </div>
    );
  }

  return (
    <div className={`${styles.card} ${isIn ? styles.cardIn : ""} ${mode !== "view" ? styles.cardActive : ""}`}>
      {mode === "pin" ? (
        <ClockButtons card={card} direction={isIn ? "out" : "in"} onCancel={onCancel} onDone={onDone} />
      ) : mode === "done" ? (
        <div className={styles.cardDone} role="status">
          <span className={styles.cardName}>{card.name}</span>
          <span>{doneMessage}</span>
        </div>
      ) : (
        <button type="button" className={styles.cardFace} onClick={onPick}>
          {facts}
          <span className={`${styles.status} ${isIn ? styles.statusIn : styles.statusOut}`}>
            {isIn ? "Clocked in" : "Clocked out"}
          </span>
        </button>
      )}
    </div>
  );
}
