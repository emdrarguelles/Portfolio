// EntryList (server): cash added or expenses on the chosen dates, newest
// first. Each row: time, name/remarks, amount, who added it; "Changed" with
// the history of manager-approved changes; deleted rows stay, marked
// Deleted, and aren't counted. Edit / Delete need a manager (EntryRowActions).
import { PAID_WITH_LABEL, type EntryKind, type PaidWith } from "@/lib/cash-drawer";
import type { StaffRef } from "@/lib/staff-rules";
import EntryRowActions from "./EntryRowActions";
import styles from "./cash-drawer.module.css";

export type EntryRow = {
  id: string;
  kind: EntryKind;
  /** "Dec 3, 2026, 9:10 AM" */
  time: string;
  amount: number;
  amountText: string;
  name: string;
  paidWith: PaidWith;
  addedBy: string;
  /** One line about the delete, or null */
  deleted: string | null;
  /** One line per change, oldest first */
  history: string[];
};

export default function EntryList({
  rows,
  managers,
  empty,
}: {
  rows: EntryRow[];
  managers: StaffRef[];
  empty: string;
}) {
  if (rows.length === 0) return <p className={styles.formNote}>{empty}</p>;

  return (
    <ul className={styles.entries}>
      {rows.map((row) => (
        <li key={row.id} className={`${styles.entry} ${row.deleted ? styles.entryDeleted : ""}`}>
          <div className={styles.entryMain}>
            <span className={styles.entryName}>
              {row.name || (row.kind === "cashAdded" ? "Cash added" : "")}
              {row.kind === "expense" && <span className={styles.tag}>{PAID_WITH_LABEL[row.paidWith]}</span>}
              {row.deleted && <span className={`${styles.tag} ${styles.tagDeleted}`}>Deleted</span>}
              {!row.deleted && row.history.length > 0 && <span className={styles.tag}>Changed</span>}
            </span>
            <span className={styles.entryAmount}>{row.amountText}</span>
          </div>
          <p className={styles.entryMeta}>
            {row.time} · added by {row.addedBy}
          </p>
          {(row.deleted || row.history.length > 0) && (
            <ul className={styles.history}>
              {row.history.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
              {row.deleted && <li>{row.deleted}</li>}
            </ul>
          )}
          {!row.deleted && <EntryRowActions row={row} managers={managers} />}
        </li>
      ))}
    </ul>
  );
}
