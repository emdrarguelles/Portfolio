"use client";
// MarkDay (client): on a "Not marked" day (a past working day with no
// clock-in), an orange "Not marked" button; tapping it opens a small pop-up
// over it with Absent (red) and On Leave (green). Picking one, tapping
// elsewhere or Esc closes it. A marked day shows the mark (who / when in a
// Tip) with Clear beside it. Everything stays on one line so the day table
// fits a full screen (developer, 2026-12-03). Each click saves at once
// (markDayAction checks it all again).
import { useEffect, useRef, useState, useTransition } from "react";
import { markDayAction } from "../actions";
import Tip from "./Tip";
import styles from "./cutoff.module.css";

type MarkDayProps = {
  staffId: string;
  date: string;
  value: "absent" | "leave" | null;
  /** "Marked by Mia, Dec 3, 2026, 9:00 AM" or null */
  stamp: string | null;
};

export default function MarkDay({ staffId, date, value, stamp }: MarkDayProps) {
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const box = useRef<HTMLSpanElement>(null);

  // Close the pop-up on a tap outside it, or Esc
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const save = (next: "absent" | "leave" | null) => {
    setError(null);
    setOpen(false);
    startTransition(async () => {
      const result = await markDayAction(staffId, date, next);
      if (!result.ok) setError(result.error);
    });
  };

  return (
    <>
      {value === null ? (
        <span className={styles.markBox} ref={box}>
          <button
            type="button"
            className={`${styles.badge} ${styles.att_not_marked} ${styles.markToggle}`}
            aria-expanded={open}
            disabled={pending}
            onClick={() => setOpen((o) => !o)}
          >
            {pending ? "Saving…" : "Not marked"}
          </button>
          {open && (
            <span className={styles.markPop} role="group" aria-label="Mark this day">
              <button type="button" className={styles.markAbsent} onClick={() => save("absent")}>
                Absent
              </button>
              <button type="button" className={styles.markLeave} onClick={() => save("leave")}>
                On Leave
              </button>
            </span>
          )}
        </span>
      ) : (
        <span className={styles.markLine}>
          <Tip tip={stamp}>
            <span className={`${styles.badge} ${styles[`att_${value}`]}`}>
              {value === "absent" ? "Absent" : "On Leave"}
            </span>
          </Tip>
          <button type="button" className={styles.clearButton} disabled={pending} onClick={() => save(null)}>
            Clear
          </button>
        </span>
      )}
      {error && (
        <span className={styles.cellError} role="alert">
          {error}
        </span>
      )}
    </>
  );
}
