"use client";
// RefundButton (client): refunds a whole sale. Needs a reason and a manager's
// own name + PIN; checked on the server in refundSaleAction.
// RevertRefundButton: the same on a refunded sale, to take the refund back.
import { useShopWords } from "@/components/shop/ShopWords";
import ManagerActionButton from "@/components/ui/ManagerActionButton";
import { formatPeso } from "@/lib/format";
import type { StaffRef } from "@/lib/staff-rules";
import { revertNote } from "@/lib/requests";
import { refundSaleAction, revertRefundAction } from "../actions";
import { sendRequestAction } from "@/app/(dashboard)/requests/actions";

type RefundButtonProps = {
  receiptNo: number;
  total: number;
  managers: StaffRef[];
};

export default function RefundButton({ receiptNo, total, managers }: RefundButtonProps) {
  const words = useShopWords();
  return (
    <ManagerActionButton
      label="Refund"
      title={`Refund receipt No. ${receiptNo}?`}
      description={
        <>
          The whole sale ({formatPeso(total)}) is marked refunded and left out of the totals. Hand the money back
          separately. A refund made by mistake can be reverted later.
        </>
      }
      reasonPlaceholder={`e.g. ${words.refundReason}`}
      confirmLabel="Refund"
      managers={managers}
      onConfirm={(reason, managerId, pin) => refundSaleAction(receiptNo, reason, managerId, pin)}
      onRequest={(reason, pin) => sendRequestAction({ kind: "refund", receiptNo }, reason, pin)}
    />
  );
}

export function RevertRefundButton({
  receiptNo,
  refundAt,
  managers,
}: {
  receiptNo: number;
  refundAt: string;
  managers: StaffRef[];
}) {
  return (
    <ManagerActionButton
      variant="plain"
      label="Revert refund"
      title={`Revert the refund of receipt No. ${receiptNo}?`}
      description={revertNote({ kind: "refund", receiptNo })}
      reasonPlaceholder="e.g. The sale was correct"
      confirmLabel="Revert refund"
      managers={managers}
      onConfirm={(reason, managerId, pin) => revertRefundAction(receiptNo, refundAt, reason, managerId, pin)}
    />
  );
}
