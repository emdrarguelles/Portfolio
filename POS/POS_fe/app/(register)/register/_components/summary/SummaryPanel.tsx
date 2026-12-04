"use client";
// SummaryPanel (client): the right-hand side of the Register.
//
// Row 1: "Hello, <name>" + Switch + Sign out. Switch shows the other
// staff's names + PIN in place of the order until someone takes over (or
// Cancel). Below that, depending on useRegisterView():
//   order → the lines on top, payment underneath
//   saved → the Saved Park list
//   slip  → a receipt (after paying) or claim slip (after parking)
// all in the same spot, so staff never leave the Register.
//
// When a parked order is open, the Order bar says which one, and Close
// clears it (back to a new order) without saving changes.
import { useEffect, useState } from "react";
import { ChevronLeft, ClipboardList, X } from "lucide-react";
import type { CatalogItem } from "@/lib/items";
import type { ParkedOrder } from "@/lib/data/parked";
import type { CartLine as CartLineType } from "@/lib/cart";
import { formatClaimNo } from "@/lib/format";
import type { StaffMember } from "@/lib/staff-rules";
import { useCart } from "../CartProvider";
import { useRegisterView } from "../RegisterView";
import CartList from "./CartList";
import EmptyCart from "./EmptyCart";
import ActionTabs, { type ActionTab } from "./ActionTabs";
import NotesBox from "./NotesBox";
import TotalsBlock from "./TotalsBlock";
import PayButtons from "./PayButtons";
import SavedParkPanel from "./SavedParkPanel";
import CustomerPanel from "./CustomerPanel";
import CustomerButton from "../catalog/CustomerButton";
import SlipPanel from "./SlipPanel";
import SwitchPanel from "./SwitchPanel";
import HelloBar from "./HelloBar";
import styles from "../register.module.css";

type SummaryPanelProps = {
  cashier: StaffMember;
  /** The other active staff, to hand over to */
  switchStaff: StaffMember[];
  lastReceiptNo: number | null;
  openParked: ParkedOrder[];
  tabletBranchId: number;
  parkBranchOptions: { value: string; label: string }[] | null;
  onEditLine: (item: CatalogItem, line: CartLineType) => void;
  onShowItems: () => void;
};

export default function SummaryPanel({ cashier, switchStaff, ...rest }: SummaryPanelProps) {
  // Switch: show the names + PIN in place of the order. The current person
  // stays signed in until the next person's PIN is right; Cancel comes back.
  const [switching, setSwitching] = useState(false);

  if (switching) {
    return (
      <SwitchPanel
        staff={switchStaff}
        onCancel={() => setSwitching(false)}
        onDone={() => setSwitching(false)}
      />
    );
  }
  return (
    <>
      <HelloBar name={cashier.name} onSwitch={() => setSwitching(true)} />
      <PanelBody {...rest} />
    </>
  );
}

type PanelBodyProps = Omit<SummaryPanelProps, "cashier" | "switchStaff">;

function PanelBody({ lastReceiptNo, openParked, tabletBranchId, parkBranchOptions, onEditLine, onShowItems }: PanelBodyProps) {
  // The count on the Saved Park button: this branch's orders only
  const ownParked = openParked.filter((o) => o.branchId === tabletBranchId).length;
  const { state, dispatch } = useCart();
  const { view, show } = useRegisterView();
  const parked = state.parked;

  // Change / Discount / Print: all closed until tapped. Closes again when the
  // order is emptied (after a sale or park), so the next order starts short.
  const [openTab, setOpenTab] = useState<ActionTab | null>(null);
  const empty = state.lines.length === 0;
  useEffect(() => {
    if (empty) setOpenTab(null);
  }, [empty]);

  if (view.name === "saved") {
    return (
      <SavedParkPanel
        orders={openParked}
        tabletBranchId={tabletBranchId}
        branchOptions={parkBranchOptions}
        onShowItems={onShowItems}
      />
    );
  }
  if (view.name === "customer") {
    return <CustomerPanel onShowItems={onShowItems} />;
  }
  if (view.name === "slip") {
    return <SlipPanel slip={view.slip} back={view.back} onShowItems={onShowItems} />;
  }

  function closeParked() {
    if (window.confirm(`Close ${formatClaimNo(parked!.claimNo)} without saving changes?`)) {
      dispatch({ type: "clear" });
    }
  }

  return (
    <>
      <div className={styles.summaryHeader}>
        <button type="button" className={styles.backToItems} onClick={onShowItems}>
          <ChevronLeft size={18} aria-hidden="true" />
          Back
        </button>
        {/* "Order" with the customer icons (or the picked customer) beside it */}
        <div className={styles.summaryTitleRow}>
          <h2 className={styles.summaryTitle}>
            {parked ? `${formatClaimNo(parked.claimNo)} · ${parked.name}` : "Order"}
          </h2>
          <CustomerButton />
        </div>
        {parked ? (
          <button type="button" className={styles.headerButton} onClick={closeParked}>
            <X size={16} aria-hidden="true" />
            Close
          </button>
        ) : (
          <button type="button" className={styles.headerButton} onClick={() => show({ name: "saved" })}>
            <ClipboardList size={16} aria-hidden="true" />
            Saved Park{ownParked > 0 && ` (${ownParked})`}
          </button>
        )}
      </div>

      {parked && (
        <p className={styles.parkedBanner}>
          Parked order{parked.phone && ` · ${parked.phone}`}. Change items, then Park again to save, or pay.
        </p>
      )}

      {state.lines.length === 0 ? <EmptyCart /> : <CartList onEditLine={onEditLine} />}

      <div className={styles.payArea}>
        <ActionTabs lastReceiptNo={lastReceiptNo} open={openTab} onOpen={setOpenTab} />
        <NotesBox />
        <TotalsBlock />
        <PayButtons changeOpen={openTab === "Change"} onNeedCash={() => setOpenTab("Change")} />
      </div>
    </>
  );
}
