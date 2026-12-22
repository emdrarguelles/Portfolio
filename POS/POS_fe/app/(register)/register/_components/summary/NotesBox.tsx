"use client";
// NotesBox (client): order notes, typed before charging (optional). They
// print on the receipt as "Notes:" and show in Transactions. Part of the
// cart, so they stay through Switch, and a parked order's notes (Park
// dialog) are these same notes.
import { useShopWords } from "@/components/shop/ShopWords";
import { NOTES_MAX } from "@/lib/cart";
import { useCart } from "../CartProvider";
import styles from "../register.module.css";

export default function NotesBox() {
  const words = useShopWords();
  const { state, dispatch } = useCart();
  return (
    <label className={styles.notesBox}>
      <span className={styles.fieldLabel}>Notes (optional)</span>
      <input
        className={styles.amountInput}
        style={{ width: "100%" }}
        maxLength={NOTES_MAX}
        autoComplete="off"
        enterKeyHint="done"
        placeholder={`e.g. ${words.orderNote}`}
        value={state.notes}
        onChange={(e) => dispatch({ type: "setNotes", notes: e.target.value })}
      />
    </label>
  );
}
