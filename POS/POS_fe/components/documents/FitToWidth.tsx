"use client";
// FitToWidth (client): lays the document out at the laptop pop-up's width
// (PAPER_WIDTH) on every screen, and where there's less room (tablets,
// phones) shrinks it as a whole to fit, like a PDF preview, so the whole
// payslip is in view; pinch to zoom in. Laptops: no change. Printing: no change
// (the shrink is screen-only CSS, documents.module.css .fitPaper).
// The scale: this box's width ÷ the paper's, never above 1 (fitScale).
import { useEffect, useRef, useState } from "react";
import { fitScale, PAPER_WIDTH } from "@/lib/fit";
import styles from "./documents.module.css";

export default function FitToWidth({ children }: { children: React.ReactNode }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const measure = () => setScale(fitScale(box.clientWidth, PAPER_WIDTH));
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(box);
    return () => watch.disconnect();
  }, []);

  return (
    <div ref={boxRef} className={styles.fitBox}>
      {/* data-fit: shrunk (fixed layout width + zoom); without it, fills the room */}
      <div
        className={styles.fitPaper}
        data-fit={scale < 1 || undefined}
        style={{ "--fit": scale } as React.CSSProperties}
      >
        {children}
      </div>
    </div>
  );
}
