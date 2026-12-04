"use client";
// DiscountForm (client): a % or ₱ discount on the whole order.
// The same rules (discountProblem in lib/cart.ts) are checked again on the
// server at checkout.
import { useState } from "react";
import { discountProblem, type Discount } from "@/lib/cart";
import { formatPeso } from "@/lib/format";
import { useCart } from "../CartProvider";
import styles from "../register.module.css";

export default function DiscountForm() {
  const { state, dispatch, totals } = useCart();
  const [kind, setKind] = useState<Discount["kind"]>(state.discount?.kind ?? "percent");
  const [text, setText] = useState(state.discount ? String(state.discount.value) : "");
  const [error, setError] = useState<string | null>(null);

  function apply() {
    const discount: Discount = { kind, value: Number(text) };
    const problem = discountProblem(discount, totals.subtotal);
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    dispatch({ type: "setDiscount", discount });
  }

  return (
    <div>
      <div className={styles.discountRow}>
        {(["percent", "amount"] as const).map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={k === kind}
            className={k === kind ? `${styles.choice} ${styles.choiceSelected}` : styles.choice}
            onClick={() => setKind(k)}
          >
            {k === "percent" ? "% off" : "₱ off"}
          </button>
        ))}
        <input
          className={styles.amountInput}
          inputMode="decimal"
          placeholder={kind === "percent" ? "e.g. 10" : "e.g. 50"}
          aria-label={kind === "percent" ? "Discount percent" : "Discount in pesos"}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError(null);
          }}
        />
        <button type="button" className={styles.buttonPrimary} onClick={apply} disabled={!state.lines.length}>
          Apply
        </button>
        {state.discount && (
          <button
            type="button"
            className={styles.buttonSecondary}
            onClick={() => {
              dispatch({ type: "setDiscount", discount: null });
              setText("");
            }}
          >
            Remove
          </button>
        )}
      </div>

      {error && (
        <p className={styles.error} role="alert" style={{ marginTop: 8 }}>
          {error}
        </p>
      )}
      {state.discount && !error && (
        <p className={styles.panelNote}>
          {state.discount.kind === "percent"
            ? `${state.discount.value}% off the whole order (${formatPeso(totals.discount)}).`
            : `${formatPeso(totals.discount)} off the whole order.`}
        </p>
      )}
      {!state.lines.length && <p className={styles.panelNote}>Add items before giving a discount.</p>}
    </div>
  );
}
