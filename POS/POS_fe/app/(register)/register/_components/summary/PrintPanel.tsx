"use client";
// PrintPanel (client): show a saved receipt again, to print it. It appears
// in the Register's right panel (a new sale shows its receipt there by
// itself after payment).
import { useState, useTransition } from "react";
import { getReceiptAction } from "../../actions";
import { useRegisterView } from "../RegisterView";
import styles from "../register.module.css";

export default function PrintPanel({ lastReceiptNo }: { lastReceiptNo: number | null }) {
  const { show } = useRegisterView();
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const valid = /^\d+$/.test(text.trim());

  function open(receiptNo: number | string) {
    setError(null);
    startTransition(async () => {
      const result = await getReceiptAction(receiptNo);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      show({ name: "slip", slip: { kind: "receipt", sale: result.sale }, back: "order" });
    });
  }

  return (
    <div>
      {lastReceiptNo !== null ? (
        <button
          type="button"
          className={styles.buttonSecondary}
          disabled={pending}
          onClick={() => open(lastReceiptNo)}
        >
          Reprint last receipt (No. {lastReceiptNo})
        </button>
      ) : (
        <p className={styles.panelNote}>No receipts yet. A receipt is made when an order is paid.</p>
      )}

      <form
        className={styles.amountRow}
        style={{ marginTop: 8 }}
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) open(text.trim());
        }}
      >
        <input
          className={styles.amountInput}
          inputMode="numeric"
          placeholder="Receipt number"
          aria-label="Receipt number"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError(null);
          }}
        />
        <button type="submit" className={styles.buttonPrimary} disabled={!valid || pending}>
          {pending ? "Opening…" : "Open"}
        </button>
      </form>
      {error && (
        <p className={styles.error} role="alert" style={{ marginTop: 8 }}>
          {error}
        </p>
      )}
    </div>
  );
}
