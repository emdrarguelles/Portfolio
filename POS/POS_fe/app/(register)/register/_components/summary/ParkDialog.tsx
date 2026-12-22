"use client";
// ParkDialog (client): asks for the customer's name and phone number (both
// required, filled in from the order's customer or walk-in) and notes
// (optional), then saves the order unpaid and shows
// (Notes here are the order notes: the same field as the Notes box in the
// pay area, so what's typed in one shows in the other.)
// its claim slip in the Register's right panel. On an already parked order
// it saves the changes to it.
// The same checks run again on the server (buildCustomer in lib/cart.ts).
import { useEffect, useRef, useState, useTransition } from "react";
import { useShopWords } from "@/components/shop/ShopWords";
import {
  buildCustomer,
  CUSTOMER_NAME_MAX,
  CUSTOMER_NOTES_MAX,
  CUSTOMER_PHONE_MAX,
  customerRefOf,
  walkInContactOf,
} from "@/lib/cart";
import { formatClaimNo } from "@/lib/format";
import { parkOrderAction } from "../../actions";
import { openDialog } from "@/lib/touch-keyboard";
import { useCart } from "../CartProvider";
import { useRegisterView } from "../RegisterView";
import FormField, { focusField } from "./FormField";
import styles from "../register.module.css";

export default function ParkDialog({ onClose }: { onClose: () => void }) {
  const words = useShopWords();
  const { show } = useRegisterView();
  const { state, dispatch } = useCart();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  // Fills in from the order: a walk-in's name and phone, or what it was
  // parked with, or the linked customer (|| : an old parked order may have no phone)
  const linked = customerRefOf(state.customer);
  const walkIn = walkInContactOf(state.customer);
  const [name, setName] = useState(walkIn?.name || state.parked?.name || linked?.name || "");
  const [phone, setPhone] = useState(walkIn?.phone || state.parked?.phone || linked?.phone || "");
  const [problem, setProblem] = useState<{ field: string; error: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    openDialog(dialogRef.current);
  }, []);

  function save() {
    const checked = buildCustomer({ name, phone, notes: state.notes });
    if (!checked.ok) {
      setProblem(checked);
      focusField(formRef.current, checked.field);
      return;
    }
    startTransition(async () => {
      const result = await parkOrderAction({
        lines: state.lines.map(({ itemId, optionId, qty, staff }) => ({ itemId, optionId, qty, staff })),
        discount: state.discount,
        customer: { name, phone, notes: state.notes },
        customerId: linked?.id,
        walkIn: walkIn ? { name, phone } : null, // as corrected here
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
        ref={formRef}
        noValidate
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

        <FormField
          name="name"
          label="Customer name (required)"
          maxLength={CUSTOMER_NAME_MAX}
          value={name}
          error={problem?.field === "name" ? problem.error : null}
          onChange={(value) => {
            setName(value);
            setProblem(null);
            setError(null);
          }}
        />
        <FormField
          name="phone"
          label="Phone (required)"
          type="tel"
          inputMode="tel"
          placeholder="e.g. 0917 123 4567"
          maxLength={CUSTOMER_PHONE_MAX}
          value={phone}
          error={problem?.field === "phone" ? problem.error : null}
          onChange={(value) => {
            setPhone(value);
            setProblem(null);
            setError(null);
          }}
        />
        <label>
          <span className={styles.fieldLabel}>Notes (optional)</span>
          <textarea
            className={styles.amountInput}
            style={{ width: "100%", height: 72, paddingTop: 8, resize: "vertical" }}
            maxLength={CUSTOMER_NOTES_MAX}
            placeholder={`e.g. ${words.parkNote}`}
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
