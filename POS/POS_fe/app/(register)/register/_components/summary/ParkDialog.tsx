"use client";
// ParkDialog (client): asks for the customer's name (required), phone
// number and notes (both optional), then saves the order unpaid and shows
// (Notes here are the order notes: the same field as the Notes box in the
// pay area, so what's typed in one shows in the other.)
// its claim slip in the Register's right panel. On an already parked order
// it saves the changes to it.
// The same checks run again on the server (buildCustomer in lib/cart.ts).
import { useEffect, useRef, useState, useTransition } from "react";
import {
  CUSTOMER_NAME_MAX,
  CUSTOMER_NAME_MIN,
  CUSTOMER_NOTES_MAX,
  CUSTOMER_PHONE_MAX,
  customerRefOf,
  isWalkIn,
  phoneProblem,
} from "@/lib/cart";
import { formatClaimNo } from "@/lib/format";
import { parkOrderAction } from "../../actions";
import { useCart } from "../CartProvider";
import { useRegisterView } from "../RegisterView";
import styles from "../register.module.css";

export default function ParkDialog({ onClose }: { onClose: () => void }) {
  const { show } = useRegisterView();
  const { state, dispatch } = useCart();
  const dialogRef = useRef<HTMLDialogElement>(null);
  // A new park fills in from the linked customer (Customer button), if any
  const linked = customerRefOf(state.customer);
  const [name, setName] = useState(state.parked?.name ?? linked?.name ?? "");
  const [phone, setPhone] = useState(state.parked?.phone ?? linked?.phone ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);

  function save() {
    if (name.trim().length < CUSTOMER_NAME_MIN) {
      setError("Enter the customer's name.");
      return;
    }
    const badPhone = phoneProblem(phone.trim());
    if (badPhone) {
      setError(badPhone);
      return;
    }
    startTransition(async () => {
      const result = await parkOrderAction({
        lines: state.lines.map(({ itemId, optionId, qty, staff }) => ({ itemId, optionId, qty, staff })),
        discount: state.discount,
        customer: { name, phone, notes: state.notes },
        customerId: linked?.id,
        walkIn: isWalkIn(state.customer),
        claimNo: state.parked?.claimNo,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      dispatch({ type: "clear" });
      dialogRef.current?.close(); // fires onClose
      show({ name: "slip", slip: { kind: "claim", order: result.order }, back: "order" });
    });
  }

  const editing = state.parked;

  return (
    <dialog ref={dialogRef} className={styles.dialog} onClose={onClose} aria-labelledby="park-title">
      <form
        className={styles.dialogBody}
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <h2 id="park-title" className={styles.dialogTitle}>
          {editing ? `Save changes to ${formatClaimNo(editing.claimNo)}` : "Park order (pay later)"}
        </h2>
        <p className={styles.panelNote} style={{ marginTop: 0 }}>
          The order is saved unpaid with a claim number. Find it later under Saved Park and take payment then.
        </p>

        <label>
          <span className={styles.fieldLabel}>Customer name</span>
          <input
            className={styles.amountInput}
            style={{ width: "100%" }}
            maxLength={CUSTOMER_NAME_MAX}
            autoComplete="off"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
          />
        </label>
        <label>
          <span className={styles.fieldLabel}>Phone (optional)</span>
          <input
            type="tel"
            className={styles.amountInput}
            style={{ width: "100%" }}
            inputMode="tel"
            maxLength={CUSTOMER_PHONE_MAX}
            autoComplete="off"
            placeholder="e.g. 0917 123 4567"
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              setError(null);
            }}
          />
        </label>
        <label>
          <span className={styles.fieldLabel}>Notes (optional)</span>
          <textarea
            className={styles.amountInput}
            style={{ width: "100%", height: 72, paddingTop: 8, resize: "vertical" }}
            maxLength={CUSTOMER_NOTES_MAX}
            placeholder="e.g. Tower 2 unit 12B, no fabric conditioner"
            value={state.notes}
            onChange={(e) => dispatch({ type: "setNotes", notes: e.target.value })}
          />
        </label>

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}

        <div className={styles.dialogActions}>
          <button type="button" className={styles.buttonSecondary} onClick={() => dialogRef.current?.close()}>
            Cancel
          </button>
          <button type="submit" className={styles.buttonPrimary} disabled={pending}>
            {pending ? "Saving…" : editing ? "Save changes" : "Park order"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
