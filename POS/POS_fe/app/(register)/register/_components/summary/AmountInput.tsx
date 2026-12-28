"use client";
// AmountInput (client): type the exact cash received, or clear it.
import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { useCart } from "../CartProvider";
import styles from "../register.module.css";

export default function AmountInput() {
  const { state, dispatch } = useCart();
  // Text, so "100." can be typed on the way to "100.50"
  const [text, setText] = useState(state.cashReceived ? String(state.cashReceived) : "");

  // Keep the box in step when a quick-cash button or Clear changes the
  // amount. (Typing here also changes it, but then text already matches.)
  useEffect(() => {
    if (Number(text || 0) !== state.cashReceived) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- only when the amount was changed elsewhere
      setText(state.cashReceived ? String(state.cashReceived) : "");
    }
  }, [state.cashReceived]); // eslint-disable-line react-hooks/exhaustive-deps -- text is read, not watched

  return (
    <div className={styles.amountRow}>
      <input
        className={styles.amountInput}
        inputMode="decimal"
        enterKeyHint="done"
        placeholder="Enter amount received"
        aria-label="Cash received"
        value={text}
        onChange={(e) => {
          const value = e.target.value;
          setText(value);
          const amount = Number(value);
          if (Number.isFinite(amount)) dispatch({ type: "setCash", amount });
        }}
      />
      <button
        type="button"
        className={styles.iconButton}
        onClick={() => dispatch({ type: "setCash", amount: 0 })}
        aria-label="Clear cash received"
      >
        <Trash2 size={16} />
      </button>
    </div>
  );
}
