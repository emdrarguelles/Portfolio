// StatCard (server): pure display. Icon, value and label all come in as props.
import type { LucideIcon } from "lucide-react";
import styles from "./StatCard.module.css";

export type StatTone = "royal" | "navy" | "sky";

type StatCardProps = {
  label: string;
  /** Already formatted, e.g. "₱6,734.00" or "115" */
  value: string;
  icon: LucideIcon;
  tone: StatTone;
  /** Optional short line under the label, e.g. "Shows once Inventory is set up" */
  note?: string;
};

export default function StatCard({ label, value, icon: Icon, tone, note }: StatCardProps) {
  return (
    <div className={`${styles.card} ${styles[tone]}`}>
      <span className={styles.icon}>
        <Icon size={18} aria-hidden="true" />
      </span>
      <p className={styles.value}>{value}</p>
      <p className={styles.label}>{label}</p>
      {note && <p className={styles.note}>{note}</p>}
    </div>
  );
}
