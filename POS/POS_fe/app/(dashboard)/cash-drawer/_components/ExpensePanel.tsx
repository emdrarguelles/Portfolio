// ExpensePanel (server): tabs All / Cash / Non-Cash, the expense form, the
// CSV download (managers) and the list for the chosen dates and tab.
import { Download } from "lucide-react";
import type { StaffRef } from "@/lib/staff-rules";
import EntryList, { type EntryRow } from "./EntryList";
import ExpenseFilterTabs from "./ExpenseFilterTabs";
import ExpenseForm from "./ExpenseForm";
import styles from "./cash-drawer.module.css";

export type ExpenseTab = "all" | "cash" | "nonCash";

type ExpensePanelProps = {
  /** Already filtered by the tab */
  rows: EntryRow[];
  tab: ExpenseTab;
  /** "from=…&to=…" */
  range: string;
  /** Where new expenses go; null = the form is replaced by `addNote` (or the dates note) */
  addTo: number | null;
  addNote: string | null;
  /** null = not a manager */
  downloadHref: string | null;
  managers: StaffRef[];
};

const EMPTY: Record<ExpenseTab, string> = {
  all: "No expenses on these dates.",
  cash: "No Cash expenses on these dates.",
  nonCash: "No Non-Cash expenses on these dates.",
};

export default function ExpensePanel({ rows, tab, range, addTo, addNote, downloadHref, managers }: ExpensePanelProps) {
  return (
    <section id="expenses" className={styles.panel} aria-labelledby="expenses-title">
      <div className={`${styles.panelHeader} ${styles.headerSky}`}>
        <h2 id="expenses-title" className={styles.panelTitle}>
          Expense Added
        </h2>
        <ExpenseFilterTabs tab={tab} range={range} />
      </div>
      <div className={styles.panelBody}>
        <ExpenseForm branchId={addTo} note={addNote} />
        {downloadHref && (
          <a className={styles.download} href={downloadHref} download>
            <Download size={16} aria-hidden="true" /> Download {tab === "all" ? "All" : tab === "cash" ? "Cash" : "Non-Cash"}{" "}
            Expenses
          </a>
        )}
        <EntryList rows={rows} managers={managers} empty={EMPTY[tab]} />
      </div>
    </section>
  );
}
