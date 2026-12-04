// DownloadButton (server): a link to /transactions/export with the same
// filters (and branch) as the page, so the file holds exactly what the table shows
// (all pages, not just the one on screen).
import { Download } from "lucide-react";
import type { TransactionFilters } from "@/lib/transactions";
import type { SalesView } from "@/lib/types";
import styles from "./transactions.module.css";

type DownloadButtonProps = {
  tab: "details" | SalesView;
  /** The branch shown (an id or "all"); the file holds the same */
  branch: string;
  filters: Pick<TransactionFilters, "from" | "to"> & Partial<TransactionFilters>;
};

export default function DownloadButton({ tab, branch, filters }: DownloadButtonProps) {
  const params = new URLSearchParams({ tab, branch, from: filters.from, to: filters.to });
  if (tab === "details") {
    for (const key of ["receipt", "method", "staff", "item"] as const) {
      const value = filters[key];
      if (value) params.set(key, value);
    }
  }

  return (
    <a href={`/transactions/export?${params}`} className={styles.download} download>
      <Download size={16} aria-hidden="true" />
      Download CSV
    </a>
  );
}
