"use client";
// RefreshButton (client): asks the server for the Dashboard again (cards,
// charts, payment types, Last synced), keeping the branch and dates in the
// address. The page stays on screen while it loads; the button says
// "Refreshing…" and can't be tapped until the new numbers are in.
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import styles from "./dashboard.module.css";

export default function RefreshButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      className={styles.refreshButton}
      disabled={pending}
      onClick={() => startTransition(() => router.refresh())}
    >
      <RefreshCw size={14} aria-hidden="true" className={pending ? styles.spinning : undefined} />
      {pending ? "Refreshing…" : "Refresh"}
    </button>
  );
}
