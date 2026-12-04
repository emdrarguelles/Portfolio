"use client";
// ActionTabs (client): Change / Discount / Print, collapsed by default so
// the order list keeps its space. Tap a tab to open it; tap it again (or
// another tab) to close or switch. The totals below always show Cash
// received and Change, so nothing is hidden while it's closed.
// Which tab is open lives in SummaryPanel, so tapping Cash with no cash
// entered can open Change (PayButtons).
import { ChevronDown, ChevronUp } from "lucide-react";
import QuickCashButtons from "./QuickCashButtons";
import AmountInput from "./AmountInput";
import DiscountForm from "./DiscountForm";
import PrintPanel from "./PrintPanel";
import styles from "../register.module.css";

export const ACTION_TABS = ["Change", "Discount", "Print"] as const;
export type ActionTab = (typeof ACTION_TABS)[number];

type ActionTabsProps = {
  lastReceiptNo: number | null;
  /** null = all closed */
  open: ActionTab | null;
  onOpen: (tab: ActionTab | null) => void;
};

export default function ActionTabs({ lastReceiptNo, open, onOpen }: ActionTabsProps) {
  return (
    <div>
      <div className={`${styles.actionTabs} ${open ? "" : styles.actionTabsClosed}`}>
        {ACTION_TABS.map((t) => {
          const isOpen = t === open;
          return (
            <button
              key={t}
              type="button"
              aria-expanded={isOpen}
              aria-controls="action-panel"
              className={isOpen ? `${styles.actionTab} ${styles.actionTabActive}` : styles.actionTab}
              onClick={() => onOpen(isOpen ? null : t)}
            >
              {t}
              {isOpen ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
            </button>
          );
        })}
      </div>

      {open && (
        <div id="action-panel" className={styles.actionPanel}>
          {open === "Change" && (
            <>
              <QuickCashButtons />
              <AmountInput />
            </>
          )}
          {open === "Discount" && <DiscountForm />}
          {open === "Print" && <PrintPanel lastReceiptNo={lastReceiptNo} />}
        </div>
      )}
    </div>
  );
}
