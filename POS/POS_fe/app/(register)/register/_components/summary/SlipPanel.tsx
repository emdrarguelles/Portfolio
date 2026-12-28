"use client";
// SlipPanel (client): a receipt or claim slip in the Register's right
// panel, with Print and a way on:
//   back "order" → ‹ Back to Register: a new order (after paying or parking)
//   back "saved" → Back to Saved Park (a claim slip opened from the list)
// Tapping any item on the left also starts the next order (RegisterShell).
//
// Print prints only the slip (the "print-area" rule in globals.css).
import { ArrowLeft, ChevronLeft } from "lucide-react";
import ClaimSlipView from "@/components/receipts/ClaimSlipView";
import PrintButton, { SavePdfButton } from "@/components/receipts/PrintButton";
import { useReceiptHeader } from "@/components/receipts/ReceiptHeaderProvider";
import ReceiptView from "@/components/receipts/ReceiptView";
import receiptStyles from "@/components/receipts/receipt.module.css";
import { formatClaimNo } from "@/lib/format";
import { useRegisterView, type Slip } from "../RegisterView";
import styles from "../register.module.css";

type SlipPanelProps = {
  slip: Slip;
  back: "order" | "saved";
  onShowItems: () => void;
};

export default function SlipPanel({ slip, back, onShowItems }: SlipPanelProps) {
  const { show } = useRegisterView();
  const header = useReceiptHeader();
  const title =
    slip.kind === "receipt" ? `Receipt No. ${slip.sale.receiptNo}` : `Claim slip ${formatClaimNo(slip.order.claimNo)}`;

  return (
    <>
      <div className={styles.summaryHeader}>
        <button type="button" className={styles.backToItems} onClick={onShowItems}>
          <ChevronLeft size={18} aria-hidden="true" />
          Back
        </button>
        <h2 className={styles.summaryTitle}>{title}</h2>
      </div>

      <div className={styles.slipArea}>
        <div className={receiptStyles.slipActions}>
          <PrintButton />
          <SavePdfButton />
          {back === "saved" ? (
            <button type="button" className={receiptStyles.secondary} onClick={() => show({ name: "saved" })}>
              <ArrowLeft size={18} aria-hidden="true" />
              Back to Saved Park
            </button>
          ) : (
            <button type="button" className={receiptStyles.secondary} onClick={() => show({ name: "order" })}>
              <ChevronLeft size={18} aria-hidden="true" />
              Back to Register
            </button>
          )}
        </div>
        {slip.kind === "receipt" ? (
          <ReceiptView sale={slip.sale} header={header} />
        ) : (
          <ClaimSlipView order={slip.order} header={header} />
        )}
      </div>
    </>
  );
}
