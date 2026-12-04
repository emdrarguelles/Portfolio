// DownloadButton (server): a link to /transactions/export with the same
// filters as the page, so the file holds exactly what the table shows
// (all pages, not just the one on screen).
import { Download } from "lucide-react";
import type { TransactionFilters } from "@/lib/transactions";
import type { SalesView } from "@/lib/types";
import styles from "./transactions.module.css";

type DownloadButtonProps = {
  tab: "details" | SalesView;
  filters: Pick<TransactionFilters, "from" | "to"> & Partial<TransactionFilters>;
};

export default function DownloadButton({ tab, filters }: DownloadButtonProps) {
  const params = new URLSearchParams({ tab, from: filters.from, to: filters.to });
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
