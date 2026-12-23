"use client";
// DocumentDialog (client): the pop-up around any printed document (a
// payslip today; COEs and contracts later). A bar with Print — or, when it
// can't print yet, a short note saying why — and Close; then whatever notes
// and the document itself the caller passes. Only the element marked
// "print-area" prints (global rule in app/globals.css).
// `printNow`: open straight into the browser's print dialog (when allowed).
// `notes` (2026-12-13): notes about the document ("Not final…"). Wide
// screens: shown above the document as before. Under 760px: a small tag in
// the bar each (NoteTag, hover or tap to read), so the document starts at
// the top.
import { useEffect, useRef } from "react";
import NoteTag from "./NoteTag";
import { openDialog } from "@/lib/touch-keyboard";
import styles from "./documents.module.css";

type DocumentDialogProps = {
  /** Read out by screen readers, e.g. "Payslip: Ana Cruz" */
  label: string;
  /** null = can print; otherwise why not (shown instead of Print) */
  printBlocked: string | null;
  printNow: boolean;
  onClose: () => void;
  /** Notes about the document: `tag` on narrow screens, `text` in full */
  notes?: { tag: string; text: React.ReactNode }[];
  children: React.ReactNode;
};

export default function DocumentDialog({
  label,
  printBlocked,
  printNow,
  onClose,
  notes = [],
  children,
}: DocumentDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const canPrint = printBlocked === null;

  useEffect(() => {
    openDialog(dialogRef.current);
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
        {notes.length > 0 && (
          <span className={styles.noteTags}>
            {notes.map((n) => (
              <NoteTag key={n.tag} label={n.tag}>
                {n.text}
              </NoteTag>
            ))}
          </span>
        )}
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
      {notes.map((n) => (
        <p key={n.tag} className={`${styles.notFinal} ${styles.noteFull} no-print`}>
          {n.text}
        </p>
      ))}
      {children}
    </dialog>
  );
}
