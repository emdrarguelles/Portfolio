"use client";
// RowExpandButton (client): the ▸ / ▾ button that opens a sale's lines.
import { ChevronDown, ChevronRight } from "lucide-react";
import styles from "./transactions.module.css";

type RowExpandButtonProps = {
  open: boolean;
  onToggle: () => void;
  receiptNo: number;
};

export default function RowExpandButton({ open, onToggle, receiptNo }: RowExpandButtonProps) {
  return (
    <button
      type="button"
      className={styles.expandButton}
      onClick={onToggle}
      aria-expanded={open}
      aria-label={open ? `Hide receipt ${receiptNo}` : `Show receipt ${receiptNo}`}
    >
      {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
    </button>
  );
}
