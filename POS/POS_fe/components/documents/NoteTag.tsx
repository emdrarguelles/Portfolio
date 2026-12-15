"use client";
// NoteTag (client): a small tag in a document pop-up's top bar on narrow
// screens ("Not final ⓘ"), standing in for a note that would otherwise sit
// on top of the document. Hover it (mouse) or tap it (phones have no hover)
// and the full note shows in a small box; tap it again or anywhere else to
// close. Shown under 760px only; wider screens show the note itself
// (DocumentDialog `notes`).
import { useEffect, useId, useRef, useState } from "react";
import { Info } from "lucide-react";
import styles from "./documents.module.css";

export default function NoteTag({ label, children }: { label: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLSpanElement>(null);
  const id = useId();

  // A tap anywhere else closes it
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  return (
    <span ref={boxRef} className={styles.noteTagBox} data-open={open || undefined}>
      <button
        type="button"
        className={styles.noteTag}
        aria-expanded={open}
        aria-describedby={id}
        onClick={() => setOpen((v) => !v)}
      >
        {label}
        <Info size={14} aria-hidden="true" />
      </button>
      <span id={id} role="tooltip" className={styles.notePop}>
        {children}
      </span>
    </span>
  );
}
