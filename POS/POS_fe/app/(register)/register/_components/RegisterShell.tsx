"use client";
// RegisterShell (client): lays out the two panels and owns the screen state
// they share:
//   - which panel a phone shows (catalog or order),
//   - what the right panel shows (order, Saved Park, or a slip), and
//   - which item the option picker is open for (from a tile, or a cart line).
//
// The Register never leaves this page: signing in, receipts, claim slips
// and Saved Park all appear in the right panel.
import { useMemo, useState } from "react";
import type { CatalogItem } from "@/lib/items";
import type { ParkedOrder } from "@/lib/data/parked";
import { lineToReplace, type CartLine } from "@/lib/cart";
import type { StaffMember, StaffRef } from "@/lib/staff-rules";
import type { PayMethod } from "@/lib/payment-methods";
import { newLineId, useCart } from "./CartProvider";
import { RegisterViewContext, type PanelView } from "./RegisterView";
import CatalogPanel from "./catalog/CatalogPanel";
import OptionPicker from "./catalog/OptionPicker";
import { useTouchKeyboard } from "./useTouchKeyboard";
import SummaryPanel from "./summary/SummaryPanel";
import styles from "./RegisterShell.module.css";

type Picker = { item: CatalogItem; line?: CartLine } | null;

type RegisterShellProps = {
  /** Who is signed in (the page makes sure someone is) */
  cashier: StaffMember;
  /** The other active staff, to hand over to with Switch */
  switchStaff: StaffMember[];
  lastReceiptNo: number | null;
  /** Unpaid parked orders, for the Saved Park panel (managers: every branch's) */
  openParked: ParkedOrder[];
  /** This tablet's branch: its orders can be opened and cancelled */
  tabletBranchId: number;
  /** Managers: the Saved Park branch choice; null = cashiers (this branch only) */
  parkBranchOptions: { value: string; label: string }[] | null;
  /** Active staff names, for "Handled by" */
  staffNames: string[];
  /** Active managers, for approvals */
  managers: StaffRef[];
  /** Payment methods that are on (Settings → Sales & Inventory) */
  payMethods: PayMethod[];
};

export default function RegisterShell({
  cashier,
  switchStaff,
  lastReceiptNo,
  openParked,
  tabletBranchId,
  parkBranchOptions,
  staffNames,
  managers,
  payMethods,
}: RegisterShellProps) {
  const { dispatch, catalog, state } = useCart();
  useTouchKeyboard();
  const [panel, setPanel] = useState<"catalog" | "summary">("catalog");
  const [picker, setPicker] = useState<Picker>(null);
  const [view, setView] = useState<PanelView>({ name: "order" });
  const viewValue = useMemo(
    () => ({ view, show: setView, staffNames, managers, payMethods }),
    [view, staffNames, managers, payMethods],
  );

  // A tile was tapped. If a slip or Saved Park is showing, tapping an item
  // starts the next order, so the right panel goes back to the Order.
  // Nothing to choose (one option, no staff)? Add it straight away (or, for
  // a "one item per order" header, put it in place of the one already
  // there). Otherwise open the picker.
  function pickItem(item: CatalogItem) {
    if (view.name !== "order") setView({ name: "order" });
    const [only] = item.options;
    if (item.options.length === 1 && !item.needsStaff) {
      const line = { itemId: item.id, optionId: only.id, qty: 1, staff: null };
      const target = lineToReplace(state.lines, item.id, catalog);
      if (target) dispatch({ type: "updateLine", lineId: target.lineId, changes: line });
      else dispatch({ type: "addLine", line: { lineId: newLineId(), ...line } });
      return;
    }
    setPicker({ item });
  }

  return (
    <RegisterViewContext.Provider value={viewValue}>
      <div className={styles.shell} data-panel={panel}>
        <section className={styles.catalog} aria-label="Items">
          <CatalogPanel onPickItem={pickItem} onShowOrder={() => setPanel("summary")} />
        </section>

        <section className={styles.summary} aria-label="Order">
          <SummaryPanel
            cashier={cashier}
            switchStaff={switchStaff}
            lastReceiptNo={lastReceiptNo}
            openParked={openParked}
            tabletBranchId={tabletBranchId}
            parkBranchOptions={parkBranchOptions}
            onEditLine={(item, line) => setPicker({ item, line })}
            onShowItems={() => setPanel("catalog")}
          />
        </section>

        {picker && (
          <OptionPicker item={picker.item} line={picker.line} onClose={() => setPicker(null)} />
        )}
      </div>
    </RegisterViewContext.Provider>
  );
}
