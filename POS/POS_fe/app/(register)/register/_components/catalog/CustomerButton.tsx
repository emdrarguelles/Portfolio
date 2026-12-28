"use client";
// CustomerButton (client): sits beside "Order" in the order header, small
// on purpose. Every order needs a customer before it can be paid or parked:
//   none picked → two icons: Add customer (person +) and Walk-in (feet).
//                 Their names show when hovered or focused. Once items are
//                 in the order they're highlighted, as a reminder.
//                 Walk-in asks for a name and phone (WalkInPanel).
//   picked      → a chip with the name (feet icon = walk-in): tap it to change,
//                 × to remove. A long name is cut ("Ana Maria…"); hovering
//                 shows name and location on two lines, up to 24 characters
//                 each (e.g. "Ana Maria Dela Cruz" / "T1 14C").
// Labels use HoverTip, drawn on top of every panel so nothing cuts them off.
// The choice is part of the cart, so it survives Switch and clears after
// the sale.
import { Footprints, UserPlus, UserRound, X } from "lucide-react";
import HoverTip from "@/components/ui/HoverTip";
import { isWalkIn, orderCustomerName } from "@/lib/cart";
import { useCart } from "../CartProvider";
import { useRegisterView } from "../RegisterView";
import styles from "../register.module.css";

// Long enough for a full name ("Ana Maria Dela Cruz", 19) and a location
// ("T1 14C"); only unusually long entries get "…", so the label never
// stretches across the screen.
const TIP_CHARS = 24;
/** First 24 characters, with "…" only when something was cut */
const short = (text: string) => (text.length > TIP_CHARS ? `${text.slice(0, TIP_CHARS).trimEnd()}…` : text);

export default function CustomerButton() {
  const { state, dispatch } = useCart();
  const { show } = useRegisterView();
  const customer = state.customer;

  if (!customer) {
    const needed = state.lines.length > 0;
    const cls = `${styles.customerIcon} ${needed ? styles.customerIconNeeded : ""}`;
    return (
      <div className={styles.customerIcons} role="group" aria-label="Customer (required)">
        <HoverTip tip="Add customer">
          <button type="button" className={cls} aria-label="Add customer" onClick={() => show({ name: "customer" })}>
            <UserPlus size={18} aria-hidden="true" />
          </button>
        </HoverTip>
        <HoverTip tip="Walk-in">
          <button
            type="button"
            className={cls}
            aria-label="Walk-in (name and phone)"
            onClick={() => show({ name: "walkIn" })}
          >
            <Footprints size={18} aria-hidden="true" />
          </button>
        </HoverTip>
      </div>
    );
  }

  const walkIn = isWalkIn(customer);
  const label = customer.name || "Walk-in";
  const spoken = walkIn ? orderCustomerName(customer) : [customer.name, customer.location].filter(Boolean).join(", ");
  const tip = [short(label), walkIn ? (customer.name ? "Walk-in" : "") : short(customer.location ?? "")]
    .filter(Boolean)
    .join("\n");
  return (
    <div className={styles.customerChip}>
      <HoverTip tip={tip} className={styles.customerChipTip}>
        <button
          type="button"
          className={styles.customerChipName}
          aria-label={`Customer: ${spoken}. Change customer`}
          onClick={() => show({ name: walkIn ? "walkIn" : "customer" })}
        >
          {walkIn ? <Footprints size={14} aria-hidden="true" /> : <UserRound size={14} aria-hidden="true" />}
          <span className={styles.customerChipText}>{label}</span>
        </button>
      </HoverTip>
      <HoverTip tip="Remove customer">
        <button
          type="button"
          className={styles.customerChipRemove}
          aria-label={`Remove ${label} from this order`}
          onClick={() => dispatch({ type: "setCustomer", customer: null })}
        >
          <X size={14} aria-hidden="true" />
        </button>
      </HoverTip>
    </div>
  );
}
