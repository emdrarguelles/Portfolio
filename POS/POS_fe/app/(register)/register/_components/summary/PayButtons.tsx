"use client";
// PayButtons (client): Cash, Split (two payment methods, one transaction),
// GCash, Maya, Card, and Park (pay later).
// Paying calls the checkout Server Action, then shows the receipt in this
// same panel. When a parked order is open, paying pays THAT order (claimNo
// is sent along).
//
// Only item, option, qty and staff are sent; the server prices them itself.
// useTransition gives `pending` while the server works, so the buttons can't
// be tapped twice and save the same sale twice.
import { useState, useTransition } from "react";
import { Banknote, CreditCard, PauseCircle, Smartphone, Split, type LucideIcon } from "lucide-react";
import { customerRefOf, isWalkIn, PAYMENT_METHODS } from "@/lib/cart";
import { formatClaimNo } from "@/lib/format";
import type { PaymentMethod } from "@/lib/types";
import { checkout } from "../../actions";
import { useCart } from "../CartProvider";
import { useRegisterView } from "../RegisterView";
import ParkDialog from "./ParkDialog";
import ConfirmPayDialog, { type PaymentDetail } from "./ConfirmPayDialog";
import SplitPayDialog, { type SplitPayment } from "./SplitPayDialog";
import HoverTip from "@/components/ui/HoverTip";
import styles from "../register.module.css";

const ICONS: Record<PaymentMethod, LucideIcon> = {
  Cash: Banknote,
  GCash: Smartphone,
  Maya: Smartphone,
  Card: CreditCard,
};

type PayButtonsProps = {
  /** Is the Change tab open (ActionTabs)? */
  changeOpen: boolean;
  /** Opens the Change tab: Cash was tapped before the cash received was entered */
  onNeedCash: () => void;
};

export default function PayButtons({ changeOpen, onNeedCash }: PayButtonsProps) {
  const { show } = useRegisterView();
  const { state, dispatch, totals } = useCart();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [parking, setParking] = useState(false);
  // GCash / Maya / Card ask "Charge ₱X by …?" first (ConfirmPayDialog)
  const [confirming, setConfirming] = useState<PaymentMethod | null>(null);
  const [splitting, setSplitting] = useState(false);

  const empty = state.lines.length === 0;
  // Every order needs a customer or Walk-in before paying or parking
  const noCustomer = state.customer === null;
  const cashShort = state.cashReceived < totals.total;

  /**
   * Why a button is off, shown as a label when it is hovered (with the
   * not-allowed cursor). null = the button works (or the sale is saving).
   */
  function offReason(needsCash = false): string | null {
    if (pending) return null;
    if (empty) return "Add an item first";
    if (noCustomer) return "Pick a customer or Walk-in first";
    if (needsCash && changeOpen) return "Enter the cash received first";
    return null;
  }

  /**
   * detail: GCash/Maya reference number or Card last 4 digits, from the
   * confirm prompt. split: the two parts and cash received (Split pop-up).
   */
  function pay(method: PaymentMethod | "Split", detail: PaymentDetail = {}, split?: SplitPayment) {
    setError(null);
    startTransition(async () => {
      const result = await checkout({
        lines: state.lines.map(({ itemId, optionId, qty, staff }) => ({ itemId, optionId, qty, staff })),
        discount: state.discount,
        method,
        parts: split?.parts,
        cashReceived: split ? split.cashReceived : state.cashReceived,
        notes: state.notes,
        customerId: customerRefOf(state.customer)?.id,
        walkIn: isWalkIn(state.customer),
        paymentRef: detail.paymentRef,
        cardLast4: detail.cardLast4,
        claimNo: state.parked?.claimNo,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      dispatch({ type: "clear" });
      // The receipt shows in this panel; New sale (or tapping an item) moves on
      show({ name: "slip", slip: { kind: "receipt", sale: result.sale }, back: "order" });
    });
  }

  return (
    <div>
      <div className={styles.payButtons}>
        {PAYMENT_METHODS.map((method) => {
          const Icon = ICONS[method];
          // Cash with the cash received not entered yet: opens Change instead
          // of paying (it never pays short; the server checks too)
          const needsCash = method === "Cash" && cashShort;
          const disabled = pending || empty || noCustomer || (needsCash && changeOpen);
          const reason = disabled ? offReason(needsCash) : null;
          return (
            // HoverTip draws the label on top of every panel, so nothing cuts it off
            <HoverTip key={method} className={styles.tipWrap} tip={reason}>
            <button
              type="button"
              className={method === "Cash" ? `${styles.payButton} ${styles.payButtonCash}` : styles.payButton}
              disabled={disabled}
              onClick={() => {
                if (needsCash) onNeedCash();
                else if (method === "Cash") pay(method); // cash: the cash received was already entered
                else setConfirming(method);
              }}
            >
              <Icon size={20} aria-hidden="true" />
              {method}
              {reason && <span className="sr-only"> ({reason})</span>}
            </button>
            </HoverTip>
          );
        }).flatMap((button, i) =>
          // Split sits right after Cash
          i === 0
            ? [
                button,
                <HoverTip key="Split" className={styles.tipWrap} tip={pending || empty || noCustomer ? offReason() : null}>
                  <button
                    type="button"
                    className={styles.payButton}
                    disabled={pending || empty || noCustomer}
                    onClick={() => setSplitting(true)}
                  >
                    <Split size={20} aria-hidden="true" />
                    Split
                    {(empty || noCustomer) && <span className="sr-only"> ({offReason()})</span>}
                  </button>
                </HoverTip>,
              ]
            : [button],
        )}
      </div>

      <HoverTip
        className={`${styles.tipWrap} ${styles.tipWrapBlock}`}
        tip={pending || empty || noCustomer ? offReason() : null}
      >
        <button
          type="button"
          className={styles.parkButton}
          disabled={pending || empty || noCustomer}
          onClick={() => setParking(true)}
        >
          <PauseCircle size={18} aria-hidden="true" />
          {state.parked ? `Park again (save changes to ${formatClaimNo(state.parked.claimNo)})` : "Park (pay later)"}
        </button>
      </HoverTip>

      {pending && <p className={styles.payHint}>Saving the sale…</p>}
      {!pending && !empty && !noCustomer && cashShort && (
        <p className={styles.payHint}>
          {changeOpen
            ? "To pay with Cash, enter the cash received above."
            : "To pay with Cash, tap Cash or Change and enter the cash received."}
        </p>
      )}
      {error && (
        <p className={styles.error} role="alert" style={{ marginTop: 8 }}>
          {error}
        </p>
      )}

      {parking && <ParkDialog onClose={() => setParking(false)} />}
      {splitting && (
        <SplitPayDialog
          total={totals.total}
          lineCount={state.lines.length}
          customerName={isWalkIn(state.customer) ? "Walk-in" : (customerRefOf(state.customer)?.name ?? null)}
          onProceed={(split) => pay("Split", {}, split)}
          onCancel={() => setSplitting(false)}
        />
      )}
      {confirming && (
        <ConfirmPayDialog
          method={confirming}
          total={totals.total}
          lineCount={state.lines.length}
          customerName={isWalkIn(state.customer) ? "Walk-in" : (customerRefOf(state.customer)?.name ?? null)}
          onProceed={(detail) => pay(confirming, detail)}
          onCancel={() => setConfirming(null)}
        />
      )}
    </div>
  );
}
