"use client";
// TotalBar (client): one panel at a time only (phones, narrow windows; CSS
// hides it on wider screens). "To Counter >" opens the order panel, with
// the order total beside it. The order panel's "< Back" comes back here.
import { ChevronRight } from "lucide-react";
import { formatPeso } from "@/lib/format";
import { useCart } from "../CartProvider";
import styles from "../register.module.css";

export default function TotalBar({ onClick }: { onClick: () => void }) {
  const { state, totals } = useCart();
  const count = state.lines.length;

  return (
    <button type="button" className={styles.totalBar} onClick={onClick}>
      <span className={styles.totalBarTotal}>
        {formatPeso(totals.total)}
        {count > 0 && ` · ${count} ${count === 1 ? "line" : "lines"}`}
      </span>
      <span className={styles.totalBarGo}>
        To Counter
        <ChevronRight size={22} aria-hidden="true" />
      </span>
    </button>
  );
}
