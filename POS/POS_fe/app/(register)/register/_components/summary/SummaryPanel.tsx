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
//
// Smaller screens (narrower than 900px or shorter than 820px): the pay
// area folds to a slim bar (Total · lines + Pay) so the chosen items get
// the room; Pay ▲ opens it, Pay ▼ (same button, arrow down) folds it
// (lib/pay-area.ts says when it folds
// by itself). Larger screens always show it open (register.module.css).
import { useEffect, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronUp, ClipboardList, X } from "lucide-react";
import type { CatalogItem } from "@/lib/items";
import type { ParkedOrder } from "@/lib/data/parked";
import type { CartLine as CartLineType } from "@/lib/cart";
import { formatClaimNo, formatPeso } from "@/lib/format";
import { payAreaOpenAfter } from "@/lib/pay-area";
import { isTextBox } from "@/lib/touch-keyboard";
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
import WalkInPanel from "./WalkInPanel";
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
  const { state, dispatch, totals } = useCart();
  const { view, show } = useRegisterView();
  const parked = state.parked;

  // Smaller screens: the pay area starts folded and folds again after a
  // sale / park / Close, or when the panel leaves the order
  const [payOpen, setPayOpen] = useState(false);
  const [seen, setSeen] = useState({ lines: state.lines.length, view: view.name as string });
  if (seen.lines !== state.lines.length || seen.view !== view.name) {
    const now = { lines: state.lines.length, view: view.name as string };
    setSeen(now);
    setPayOpen(payAreaOpenAfter(payOpen, seen, now));
  }

  // Change / Discount / Print: all closed until tapped. Closes again when the
  // order is emptied (after a sale or park), so the next order starts short.
  const [openTab, setOpenTab] = useState<ActionTab | null>(null);
  const empty = state.lines.length === 0;
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- only when the order is emptied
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
  if (view.name === "walkIn") {
    return <WalkInPanel onShowItems={onShowItems} />;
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
        {/* "Order" with the customer icons (or the picked customer) beside it.
            On phones (under 600px) the customer moves to a second row, after the
            word "Customer" (register.module.css .customerRow). */}
        <div className={styles.summaryTitleRow}>
          <h2 className={styles.summaryTitle}>
            {parked ? `${formatClaimNo(parked.claimNo)} · ${parked.name}` : "Order"}
          </h2>
          <div className={styles.customerRow}>
            <span className={styles.customerRowLabel}>Customer</span>
            <CustomerButton />
          </div>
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

      {/* Typing here keeps the pay area open: the keyboard can make a large
          screen short enough to fold it, which would hide the box being typed in */}
      <div
        className={styles.payArea}
        data-open={payOpen ? "true" : "false"}
        onFocusCapture={(e) => {
          if (isTextBox(e.target as HTMLInputElement)) setPayOpen(true);
        }}
      >
        {/* Smaller screens, folded: Total + Pay (hidden on larger screens) */}
        <div className={styles.payFoldBar}>
          <p className={styles.payFoldTotal}>
            Total {formatPeso(totals.total)}
            <span className={styles.payFoldLines}>
              {" "}
              · {state.lines.length} {state.lines.length === 1 ? "line" : "lines"}
            </span>
          </p>
          <button type="button" className={styles.payFoldOpen} aria-expanded={false} onClick={() => setPayOpen(true)}>
            Pay
            <ChevronUp size={18} aria-hidden="true" />
          </button>
        </div>
        <div className={styles.payDetails}>
          {/* Smaller screens, open: the same Pay button, arrow down, folds it again (hidden on larger screens) */}
          <button type="button" className={styles.payFoldHide} aria-expanded onClick={() => setPayOpen(false)}>
            Pay
            <ChevronDown size={18} aria-hidden="true" />
          </button>
          <ActionTabs lastReceiptNo={lastReceiptNo} open={openTab} onOpen={setOpenTab} />
          <NotesBox />
          <TotalsBlock />
          <PayButtons changeOpen={openTab === "Change"} onNeedCash={() => setOpenTab("Change")} />
        </div>
      </div>
    </>
  );
}
