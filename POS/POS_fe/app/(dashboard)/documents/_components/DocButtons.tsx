"use client";
// DocButtons (client): a row's Make / Edit, View and Print. View and Print
// always show; until the payslip is made they are greyed out and hovering
// says why (same as Payroll → Cut-off's Payslip column).
import HoverTip from "@/components/ui/HoverTip";
import styles from "./documents.module.css";

export const NOT_MADE_TIP = "Make this payslip first";

type DocButtonsProps = {
  made: boolean;
  editing: boolean;
  /** null = can print; otherwise why not */
  printBlocked: string | null;
  onEdit: () => void;
  onView: () => void;
  onPrint: () => void;
};

export default function DocButtons({ made, editing, printBlocked, onEdit, onView, onPrint }: DocButtonsProps) {
  const viewWhy = made ? null : NOT_MADE_TIP;
  const printWhy = made ? printBlocked : NOT_MADE_TIP;
  return (
    <span className={styles.slipButtons}>
      <button type="button" className={styles.slipButton} disabled={editing} onClick={onEdit}>
        {made ? "Edit" : "Make"}
      </button>
      <HoverTip tip={viewWhy}>
        <button type="button" className={styles.slipButton} disabled={!made} onClick={onView}>
          View
        </button>
      </HoverTip>
      <HoverTip tip={printWhy}>
        <button type="button" className={styles.slipButton} disabled={printWhy !== null} onClick={onPrint}>
          Print
        </button>
      </HoverTip>
    </span>
  );
}
