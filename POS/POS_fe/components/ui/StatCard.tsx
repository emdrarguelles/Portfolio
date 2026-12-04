// StatCard (server): pure display. Icon, value and label all come in as props.
import type { LucideIcon } from "lucide-react";
import Link from "next/link";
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
  /** The whole card opens this page */
  href?: string;
};

export default function StatCard({ label, value, icon: Icon, tone, note, href }: StatCardProps) {
  const body = (
    <>
      <span className={styles.icon}>
        <Icon size={18} aria-hidden="true" />
      </span>
      <p className={styles.value}>{value}</p>
      <p className={styles.label}>{label}</p>
      {note && <p className={styles.note}>{note}</p>}
    </>
  );
  return href ? (
    <Link href={href} className={`${styles.card} ${styles[tone]} ${styles.link}`}>
      {body}
    </Link>
  ) : (
    <div className={`${styles.card} ${styles[tone]}`}>{body}</div>
  );
}
