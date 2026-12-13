"use client";
// PrintButton / SavePdfButton (client): window.print() only exists in the
// browser. Both print the slip on 58mm paper (SlipPaper.tsx).
//   Print    → for the receipt printer: no line around the slip
//   Save PDF → a thin black line around the slip, so the PDF looks like a
//              till slip; the person picks "Save as PDF" in the dialog.
// A browser can't tell a PDF from a printer, hence two buttons. The line
// is switched on with <html data-slip-pdf="on"> and off again after the
// print dialog closes (receipt.module.css draws it).
import { FileDown, Printer } from "lucide-react";
import styles from "./receipt.module.css";

export const SLIP_PDF_ATTR = "slipPdf";

export default function PrintButton() {
  return (
    <button type="button" className={styles.primary} onClick={() => window.print()}>
      <Printer size={18} aria-hidden="true" />
      Print
    </button>
  );
}

export function SavePdfButton() {
  function savePdf() {
    const html = document.documentElement;
    html.dataset[SLIP_PDF_ATTR] = "on";
    window.addEventListener("afterprint", () => delete html.dataset[SLIP_PDF_ATTR], { once: true });
    window.print();
  }
  return (
    <button type="button" className={styles.secondary} onClick={savePdf}>
      <FileDown size={18} aria-hidden="true" />
      Save PDF
    </button>
  );
}
