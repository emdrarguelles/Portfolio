// CashAddedPanel (server): the Cash Added form, the CSV download (managers)
// and the list of cash added on the chosen dates.
import { Download } from "lucide-react";
import type { StaffRef } from "@/lib/staff-rules";
import CashAddedForm from "./CashAddedForm";
import EntryList, { type EntryRow } from "./EntryList";
import styles from "./cash-drawer.module.css";

type CashAddedPanelProps = {
  rows: EntryRow[];
  /** Where new cash added goes; null = the form is replaced by `addNote` (or the dates note) */
  addTo: number | null;
  addNote: string | null;
  /** null = not a manager */
  downloadHref: string | null;
  managers: StaffRef[];
};

export default function CashAddedPanel({ rows, addTo, addNote, downloadHref, managers }: CashAddedPanelProps) {
  return (
    <section id="cash-added" className={styles.panel} aria-labelledby="cash-added-title">
      <div className={`${styles.panelHeader} ${styles.headerRoyal}`}>
        <h2 id="cash-added-title" className={styles.panelTitle}>
          Cash Added
        </h2>
      </div>
      <div className={styles.panelBody}>
        <CashAddedForm branchId={addTo} note={addNote} />
        {downloadHref && (
          <a className={styles.download} href={downloadHref} download>
            <Download size={16} aria-hidden="true" /> Download Cash Added
          </a>
        )}
        <EntryList rows={rows} managers={managers} empty="No cash added on these dates." />
      </div>
    </section>
  );
}
