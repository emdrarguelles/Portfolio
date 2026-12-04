"use client";
// SavedParkPanel (client): the unpaid parked orders, shown in the Order's
// place inside the Register. The search filters as you type, right here in
// the browser (same rule as the server: lib/parked-search.ts). An empty
// box shows them all.
//
// "Open" loads the order straight into the cart, on this same page. If a
// new order is in progress, it asks first, because opening replaces it.
// "Claim slip" shows the slip in this panel, with a way back to the list.
import { useState } from "react";
import { ArrowLeft, ChevronLeft, Search } from "lucide-react";
import { cartFromParked } from "@/lib/cart";
import type { ParkedOrder } from "@/lib/data/parked";
import { formatDateTime } from "@/lib/date";
import { formatClaimNo, formatPeso } from "@/lib/format";
import { matchesParkedSearch } from "@/lib/parked-search";
import { useCart } from "../CartProvider";
import { useRegisterView } from "../RegisterView";
import CancelParkedButton from "../CancelParkedButton";
import styles from "../register.module.css";

type SavedParkPanelProps = {
  orders: ParkedOrder[];
  onShowItems: () => void;
};

export default function SavedParkPanel({ orders, onShowItems }: SavedParkPanelProps) {
  const { state, dispatch } = useCart();
  const { show } = useRegisterView();
  const [query, setQuery] = useState("");

  const shown = orders.filter((o) => matchesParkedSearch(o, query));

  function open(order: ParkedOrder) {
    const replacing = state.lines.length > 0 && state.parked?.claimNo !== order.claimNo;
    if (
      replacing &&
      !window.confirm(`The order in progress will be cleared. Open ${formatClaimNo(order.claimNo)} instead?`)
    ) {
      return;
    }
    dispatch({ type: "load", state: cartFromParked(order) });
    show({ name: "order" });
  }

  return (
    <>
      <div className={styles.summaryHeader}>
        <button type="button" className={styles.backToItems} onClick={onShowItems}>
          <ChevronLeft size={18} aria-hidden="true" />
          Back
        </button>
        <h2 className={styles.summaryTitle}>Saved Park</h2>
        <button type="button" className={styles.headerButton} onClick={() => show({ name: "order" })}>
          <ArrowLeft size={16} aria-hidden="true" />
          Back to order
        </button>
      </div>

      <div className={styles.parkSearch} role="search">
        <Search size={16} className={styles.searchIcon} aria-hidden="true" />
        <input
          type="search"
          className={styles.searchInput}
          placeholder="Name, phone, notes or P-number"
          aria-label="Search parked orders"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoFocus
        />
      </div>

      {shown.length === 0 ? (
        <p className={styles.emptyCart}>
          {query.trim()
            ? `No unpaid parked orders match “${query.trim()}”.`
            : "No unpaid parked orders. Use Park on an order to save one."}
        </p>
      ) : (
        <ul className={styles.parkList}>
          {shown.map((order) => (
            <li key={order.claimNo} className={styles.parkCard}>
              <div className={styles.parkCardTop}>
                <span className={styles.parkClaim}>{formatClaimNo(order.claimNo)}</span>
                <div className={styles.parkWho}>
                  <span className={styles.cartLineName}>{order.customer.name}</span>
                  <span className={styles.cartLineDetail}>
                    {order.customer.phone && `${order.customer.phone} · `}
                    Parked {formatDateTime(order.parkedAt)}
                  </span>
                  {order.customer.notes && (
                    <span className={styles.cartLineDetail}>Notes: {order.customer.notes}</span>
                  )}
                </div>
                <span className={styles.parkTotal}>{formatPeso(order.total)}</span>
              </div>
              {/* Most used first: Open, then Claim slip, Cancel last */}
              <div className={styles.parkActions}>
                <button type="button" className={styles.buttonPrimary} onClick={() => open(order)}>
                  Open to pay or edit
                </button>
                <button
                  type="button"
                  className={styles.buttonSecondary}
                  onClick={() => show({ name: "slip", slip: { kind: "claim", order }, back: "saved" })}
                >
                  Claim slip
                </button>
                <CancelParkedButton claimNo={order.claimNo} total={order.total} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
