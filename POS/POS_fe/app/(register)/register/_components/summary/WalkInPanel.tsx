"use client";
// WalkInPanel (client): in the Order's place, like the Customer panel.
// Opens from the feet icon beside "Order", or by tapping a walk-in's name
// to correct it. Name and phone are both required, so the shop can always
// call (decision 0050). They are kept on the sale or parked order, not in
// the Customers list. The server checks them again (orderWho in actions.ts).
import { useRef, useState } from "react";
import { ArrowLeft, ChevronLeft } from "lucide-react";
import { buildWalkIn, CUSTOMER_NAME_MAX, CUSTOMER_PHONE_MAX, walkInContactOf } from "@/lib/cart";
import { isTouchScreen } from "@/lib/touch-keyboard";
import { useCart } from "../CartProvider";
import { useRegisterView } from "../RegisterView";
import FormField, { focusField } from "./FormField";
import styles from "../register.module.css";

export default function WalkInPanel({ onShowItems }: { onShowItems: () => void }) {
  const { state, dispatch } = useCart();
  const { show } = useRegisterView();
  const formRef = useRef<HTMLFormElement>(null);
  // Correcting: what was typed. A parked order without a customer: the name and phone it was parked with.
  const [form, setForm] = useState(() => {
    const start = walkInContactOf(state.customer) ?? state.parked;
    return { name: start?.name ?? "", phone: start?.phone ?? "" };
  });
  const [problem, setProblem] = useState<{ field: string; error: string } | null>(null);

  const errorOf = (field: string) => (problem?.field === field ? problem.error : null);

  function save() {
    const checked = buildWalkIn(form);
    if (!checked.ok) {
      setProblem(checked);
      focusField(formRef.current, checked.field);
      return;
    }
    dispatch({ type: "setCustomer", customer: { walkIn: true, ...checked.contact } });
    show({ name: "order" });
  }

  return (
    <>
      <div className={styles.summaryHeader}>
        <button type="button" className={styles.backToItems} onClick={onShowItems}>
          <ChevronLeft size={18} aria-hidden="true" />
          Back
        </button>
        <h2 className={styles.summaryTitle}>Walk-in</h2>
        <button type="button" className={styles.headerButton} onClick={() => show({ name: "order" })}>
          <ArrowLeft size={16} aria-hidden="true" />
          Back to order
        </button>
      </div>
      <form
        ref={formRef}
        noValidate
        className={styles.customerForm}
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <p className={styles.panelNote} style={{ margin: 0 }}>
          So the shop can call about this order. Saved with the order, not in the Customers list.
        </p>
        <FormField
          name="name"
          label="Name (required)"
          maxLength={CUSTOMER_NAME_MAX}
          autoFocus={!isTouchScreen()} // tablet: the keyboard opens when the box is tapped
          value={form.name}
          error={errorOf("name")}
          onChange={(name) => {
            setForm({ ...form, name });
            setProblem(null);
          }}
        />
        <FormField
          name="phone"
          label="Phone (required)"
          type="tel"
          inputMode="tel"
          placeholder="e.g. 0917 123 4567"
          maxLength={CUSTOMER_PHONE_MAX}
          value={form.phone}
          error={errorOf("phone")}
          onChange={(phone) => {
            setForm({ ...form, phone });
            setProblem(null);
          }}
        />
        <button type="submit" className={styles.buttonPrimary}>
          Add to order
        </button>
      </form>
    </>
  );
}
