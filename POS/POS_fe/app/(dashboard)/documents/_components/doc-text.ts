// Text both Documents pages (server) show in their tables.
import { formatDateTime } from "@/lib/date";
import type { DocStamps, ThirteenthLine } from "@/lib/documents";
import { formatPeso } from "@/lib/format";

/** "₱15,000.00 × 3 months + ₱16,000.00 × 2 months" */
export const linesText = (lines: ThirteenthLine[]) =>
  lines.map((l) => `${formatPeso(l.rate)} × ${l.months} ${l.months === 1 ? "month" : "months"}`).join(" + ");

/** "Made Dec 3, 2026, 9:00 AM by Mia" (+ "; last changed … by …") */
export function savedText(doc: DocStamps): string {
  const made = `Made ${formatDateTime(doc.created.at)} by ${doc.created.by.name}`;
  return doc.updated.at === doc.created.at
    ? made
    : `${made}; last changed ${formatDateTime(doc.updated.at)} by ${doc.updated.by.name}`;
}
