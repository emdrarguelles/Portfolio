"use client";
// ReceiptDrawer (client): a receipt in a panel that slides over the right
// side of the screen, with Print and Close. Used by Transactions.
//
// It's the browser's own <dialog> (showModal): Escape closes it and focus
// stays inside while it's open. Clicking the dimmed area outside the panel
// also closes it. Print prints only the slip (the "print-area" rule in
// globals.css).
import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import type { Sale } from "@/lib/data/sales";
import PrintButton, { SavePdfButton } from "./PrintButton";
import { useReceiptHeader } from "./ReceiptHeaderProvider";
import ReceiptView from "./ReceiptView";
import { openDialog } from "@/lib/touch-keyboard";
import receiptStyles from "./receipt.module.css";
import styles from "./ReceiptDrawer.module.css";

type ReceiptDrawerProps = {
  sale: Sale;
  onClose: () => void;
};

export default function ReceiptDrawer({ sale, onClose }: ReceiptDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const header = useReceiptHeader();

  useEffect(() => {
    openDialog(dialogRef.current);
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className={styles.drawer}
      onClose={onClose}
      aria-labelledby={`receipt-drawer-${sale.receiptNo}`}
      // A click on the dialog element itself (not on anything inside it) is
      // a click on the dimmed backdrop around the panel.
      onClick={(e) => {
        if (e.target === dialogRef.current) dialogRef.current?.close();
      }}
    >
      <div className={styles.inner}>
        <div className={styles.header}>
          <h2 id={`receipt-drawer-${sale.receiptNo}`} className={styles.title}>
            Receipt No. {sale.receiptNo}
          </h2>
          <button
            type="button"
            className={styles.close}
            onClick={() => dialogRef.current?.close()}
            aria-label="Close receipt"
          >
            <X size={18} />
          </button>
        </div>
        <div className={styles.body}>
          <div className={receiptStyles.slipActions}>
            <PrintButton />
            <SavePdfButton />
            <button type="button" className={receiptStyles.secondary} onClick={() => dialogRef.current?.close()}>
              Close
            </button>
          </div>
          <ReceiptView sale={sale} header={header} />
        </div>
      </div>
    </dialog>
  );
}
