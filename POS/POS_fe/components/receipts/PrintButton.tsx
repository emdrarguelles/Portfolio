"use client";
// PrintButton (client): window.print() only exists in the browser.
import { Printer } from "lucide-react";
import styles from "./receipt.module.css";

export default function PrintButton() {
  return (
    <button type="button" className={styles.primary} onClick={() => window.print()}>
      <Printer size={18} aria-hidden="true" />
      Print
    </button>
  );
}
