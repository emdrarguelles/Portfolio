"use client";
// OptionPicker (client): the panel that opens when a tile (or a cart line)
// is tapped. Pick the option, the quantity and the staff, then add or save.
// An item under a "one item per order" header (e.g. Drop-Off / Self-Service)
// has no quantity (always 1), and adding it replaces the other item from
// that header already in the order (lineToReplace).
//
// It uses the browser's own <dialog> element: showModal() dims the page,
// keeps keyboard focus inside, and Escape closes it, with no extra library.
import { useEffect, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import type { CatalogItem } from "@/lib/items";
import { formatPeso } from "@/lib/format";
import { lineProblem, lineToReplace, QTY_LIMITS, roundMoney, type CartLine } from "@/lib/cart";
import { openDialog } from "@/lib/touch-keyboard";
import { newLineId, useCart } from "../CartProvider";
import { useRegisterView } from "../RegisterView";
import styles from "../register.module.css";

type OptionPickerProps = {
  item: CatalogItem;
  /** Set when editing a line already in the order */
  line?: CartLine;
  onClose: () => void;
};

const UNIT_WORD = { kilo: "kg", load: "loads", each: "pcs" } as const;

export default function OptionPicker({ item, line, onClose }: OptionPickerProps) {
  const { dispatch, catalog, state } = useCart();
  const { staffNames } = useRegisterView(); // active staff, from the server
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [optionId, setOptionId] = useState(line?.optionId ?? item.options[0].id);
  // Kept as text so "6." can be typed on the way to "6.5"
  const [qtyText, setQtyText] = useState(String(line?.qty ?? 1));
  const [staff, setStaff] = useState<string | null>(line?.staff ?? null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    openDialog(dialogRef.current);
  }, []);

  const option = item.options.find((o) => o.id === optionId) ?? item.options[0];
  const limits = QTY_LIMITS[option.unit];
  const single = item.onePerOrder === true;
  const qty = single ? 1 : Number(qtyText);
  const lineTotal = Number.isFinite(qty) ? roundMoney(qty * option.price) : 0;

  function stepQty(direction: 1 | -1) {
    const current = Number.isFinite(qty) ? qty : limits.min;
    const next = roundMoney(current + direction * limits.step);
    setQtyText(String(Math.min(limits.max, Math.max(limits.min, next))));
    setError(null);
  }

  function save() {
    const draft = { itemId: item.id, optionId, qty, staff: item.needsStaff ? staff : null };
    const problem = lineProblem(draft, catalog, staffNames);
    if (problem) {
      setError(problem);
      return;
    }
    const target = line ?? lineToReplace(state.lines, item.id, catalog);
    if (target) {
      dispatch({ type: "updateLine", lineId: target.lineId, changes: draft });
    } else {
      dispatch({ type: "addLine", line: { lineId: newLineId(), ...draft } });
    }
    dialogRef.current?.close(); // fires onClose
  }

  return (
    <dialog ref={dialogRef} className={styles.dialog} onClose={onClose} aria-labelledby="picker-title">
      <form
        className={styles.dialogBody}
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <h2 id="picker-title" className={styles.dialogTitle}>
          {item.name}
        </h2>

        {item.options.length > 1 && (
          <div>
            <span className={styles.fieldLabel}>Option</span>
            <div className={styles.choices}>
              {item.options.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  aria-pressed={o.id === optionId}
                  className={o.id === optionId ? `${styles.choice} ${styles.choiceSelected}` : styles.choice}
                  onClick={() => {
                    setOptionId(o.id);
                    setError(null);
                  }}
                >
                  {o.label} · {formatPeso(o.price)}
                </button>
              ))}
            </div>
          </div>
        )}

        {!single && (
          <div>
            <label className={styles.fieldLabel} htmlFor="picker-qty">
              Quantity ({UNIT_WORD[option.unit]})
            </label>
            <div className={styles.qtyRow}>
              <button type="button" className={styles.qtyButton} onClick={() => stepQty(-1)} aria-label="Less">
                <Minus size={18} />
              </button>
              <input
                id="picker-qty"
                className={styles.qtyInput}
                inputMode={option.unit === "kilo" ? "decimal" : "numeric"}
                value={qtyText}
                onChange={(e) => {
                  setQtyText(e.target.value);
                  setError(null);
                }}
              />
              <button type="button" className={styles.qtyButton} onClick={() => stepQty(1)} aria-label="More">
                <Plus size={18} />
              </button>
              <span className={styles.qtyUnit}>× {formatPeso(option.price)}</span>
            </div>
          </div>
        )}

        {item.needsStaff && (
          <div>
            <span className={styles.fieldLabel}>Handled by</span>
            <div className={styles.choices}>
              {staffNames.map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={name === staff}
                  className={name === staff ? `${styles.choice} ${styles.choiceSelected}` : styles.choice}
                  onClick={() => {
                    setStaff(name);
                    setError(null);
                  }}
                >
                  {name}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className={styles.lineTotal}>
          <span>Line total</span>
          <span>{formatPeso(lineTotal)}</span>
        </div>

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}

        <div className={styles.dialogActions}>
          <button type="button" className={styles.buttonSecondary} onClick={() => dialogRef.current?.close()}>
            Cancel
          </button>
          <button type="submit" className={styles.buttonPrimary}>
            {line ? "Save changes" : "Add to order"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
