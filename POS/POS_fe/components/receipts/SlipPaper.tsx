"use client";
// SlipPaper (client): put inside a receipt or claim slip. Right before the
// page prints (the Print button or Ctrl+P), the slip switches to its paper
// layout (58mm wide, 32 characters a line; `.paper` in receipt.module.css),
// its height is measured, and a page rule makes the paper exactly that
// long. After printing both are taken away again. Payslips and Documents
// never have this, so they keep printing on A4. Rules: lib/slip-print.ts.
import { useEffect, useRef } from "react";
import { pageLengthMm, pageRule } from "@/lib/slip-print";
import styles from "./receipt.module.css";

const PAGE_STYLE_ID = "slip-paper-page";

export default function SlipPaper() {
  const marker = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const slip = marker.current?.closest<HTMLElement>("[data-slip]");
    if (!slip) return;

    function before() {
      slip!.classList.add(styles.paper);
      const length = pageLengthMm(slip!.getBoundingClientRect().height);
      let style = document.getElementById(PAGE_STYLE_ID);
      if (!style) {
        style = document.createElement("style");
        style.id = PAGE_STYLE_ID;
        document.head.appendChild(style);
      }
      style.textContent = pageRule(length);
    }
    function after() {
      slip!.classList.remove(styles.paper);
      document.getElementById(PAGE_STYLE_ID)?.remove();
    }

    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
      after();
    };
  }, []);

  return <span ref={marker} hidden />;
}
