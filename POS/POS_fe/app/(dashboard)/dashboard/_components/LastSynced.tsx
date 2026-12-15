// LastSynced (server): under the Dashboard's cards, "Last synced Dec 13,
// 2026, Sunday, 8:52 PM" plus Refresh. The time is when the server made
// this page, so when its numbers were read; an open Dashboard doesn't
// update by itself, so the time shows how old the numbers are. Refresh
// (RefreshButton) reads everything again without leaving the page; the
// time changes with it. `connection()`: made for each visit, never at
// build time (like Greeting).
import { connection } from "next/server";
import { formatSyncedAt } from "@/lib/date";
import RefreshButton from "./RefreshButton";
import styles from "./dashboard.module.css";

export default async function LastSynced() {
  await connection();
  const now = new Date().toISOString();
  return (
    <div className={styles.lastSynced}>
      <p className={styles.lastSyncedText}>
        Last synced <time dateTime={now}>{formatSyncedAt(now)}</time>
      </p>
      <RefreshButton />
    </div>
  );
}
