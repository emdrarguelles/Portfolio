"use client";
// SavedParkPanel (client): the unpaid parked orders, shown in the Order's
// place inside the Register. The search filters as you type, right here in
// the browser (same rule as the server: lib/parked-search.ts). An empty
// box shows them all.
//
// "Open" loads the order straight into the cart, on this same page. If a
// new order is in progress, it asks first, because opening replaces it.
// "Claim slip" shows the slip in this panel, with a way back to the list.
//
// Only this tablet's branch's orders can be opened, slipped or cancelled
// (claim numbers are counted per branch). Managers get a Branch choice to
// look at another branch's open orders, or all of them: look only.
import { useState } from "react";
import { ArrowLeft, ChevronLeft, Search } from "lucide-react";
import { cartFromParked } from "@/lib/cart";
import type { ParkedOrder } from "@/lib/data/parked";
import { formatDateTime } from "@/lib/date";
import { formatClaimNo, formatPeso } from "@/lib/format";
import { matchesParkedSearch } from "@/lib/parked-search";
import { isTouchScreen } from "@/lib/touch-keyboard";
import { useCart } from "../CartProvider";
import { useRegisterView } from "../RegisterView";
import CancelParkedButton from "../CancelParkedButton";
import styles from "../register.module.css";

type SavedParkPanelProps = {
  /** Open orders: this branch's, plus (managers) the other branches' */
  orders: ParkedOrder[];
  tabletBranchId: number;
  /** Managers: the Branch choice; null = cashiers */
  branchOptions: { value: string; label: string }[] | null;
  onShowItems: () => void;
};

export default function SavedParkPanel({ orders, tabletBranchId, branchOptions, onShowItems }: SavedParkPanelProps) {
  const { state, dispatch } = useCart();
  const { show } = useRegisterView();
  const [query, setQuery] = useState("");
  // "<id>" or "all"; starts on this tablet's branch
  const [branch, setBranch] = useState(String(tabletBranchId));

  const shown = orders.filter(
    (o) => (branch === "all" || o.branchId === Number(branch)) && matchesParkedSearch(o, query),
  );
  const own = branch === String(tabletBranchId);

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

      {branchOptions && (
        <label className={styles.parkBranch}>
          Branch
          <select className={styles.parkBranchSelect} value={branch} onChange={(e) => setBranch(e.target.value)}>
            {branchOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      )}
      {!own && (
        <p className={styles.parkedBanner}>
          Look only: another branch&apos;s orders are opened, paid and cancelled on that branch&apos;s tablet.
        </p>
      )}

      <div className={styles.parkSearch} role="search">
        <Search size={16} className={styles.searchIcon} aria-hidden="true" />
        <input
          type="search"
          className={styles.searchInput}
          placeholder="Name, phone, notes or P-number"
          aria-label="Search parked orders"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoFocus={!isTouchScreen()} // tablet: the keyboard opens when the box is tapped
        />
      </div>

      {shown.length === 0 ? (
        <p className={styles.emptyCart}>
          {query.trim()
            ? `No unpaid parked orders match “${query.trim()}”.`
            : own
              ? "No unpaid parked orders. Use Park on an order to save one."
              : "No unpaid parked orders here."}
        </p>
      ) : (
        <ul className={styles.parkList}>
          {shown.map((order) => (
            <li key={`${order.branchId}-${order.claimNo}`} className={styles.parkCard}>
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
                  {branch === "all" && <span className={styles.cartLineDetail}>Branch: {order.branchName}</span>}
                </div>
                <span className={styles.parkTotal}>{formatPeso(order.total)}</span>
              </div>
              {/* Most used first: Open, then Claim slip, Cancel last; this tablet's branch's orders only */}
              {order.branchId === tabletBranchId && (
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
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
