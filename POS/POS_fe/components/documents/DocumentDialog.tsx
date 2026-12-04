"use client";
// DocumentDialog (client): the pop-up around any printed document (a
// payslip today; COEs and contracts later). A bar with Print — or, when it
// can't print yet, a short note saying why — and Close; then whatever notes
// and the document itself the caller passes. Only the element marked
// "print-area" prints (global rule in app/globals.css).
// `printNow`: open straight into the browser's print dialog (when allowed).
import { useEffect, useRef } from "react";
import styles from "./documents.module.css";

type DocumentDialogProps = {
  /** Read out by screen readers, e.g. "Payslip: Ana Cruz" */
  label: string;
  /** null = can print; otherwise why not (shown instead of Print) */
  printBlocked: string | null;
  printNow: boolean;
  onClose: () => void;
  children: React.ReactNode;
};

export default function DocumentDialog({ label, printBlocked, printNow, onClose, children }: DocumentDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const canPrint = printBlocked === null;

  useEffect(() => {
    dialogRef.current?.showModal();
    if (printNow && canPrint) {
      // Let the document draw first
      const id = window.setTimeout(() => window.print(), 50);
      return () => window.clearTimeout(id);
    }
  }, [printNow, canPrint]);

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-label={label}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) dialogRef.current?.close();
      }}
    >
      <div className={`${styles.bar} no-print`}>
        {canPrint ? (
          <button type="button" className={styles.buttonPrimary} onClick={() => window.print()}>
            Print
          </button>
        ) : (
          <span className={styles.barNote}>{printBlocked}</span>
        )}
        <button type="button" className={styles.buttonSecondary} onClick={() => dialogRef.current?.close()}>
          Close
        </button>
      </div>
      {children}
    </dialog>
  );
}
