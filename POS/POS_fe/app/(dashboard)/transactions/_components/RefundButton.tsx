"use client";
// RefundButton (client): refunds a whole sale. Needs a reason and a manager's
// own name + PIN; checked on the server in refundSaleAction.
import ManagerActionButton from "@/components/ui/ManagerActionButton";
import { formatPeso } from "@/lib/format";
import type { StaffRef } from "@/lib/staff-rules";
import { refundSaleAction } from "../actions";
import { sendRequestAction } from "@/app/(dashboard)/requests/actions";

type RefundButtonProps = {
  receiptNo: number;
  total: number;
  managers: StaffRef[];
};

export default function RefundButton({ receiptNo, total, managers }: RefundButtonProps) {
  return (
    <ManagerActionButton
      label="Refund"
      title={`Refund receipt No. ${receiptNo}?`}
      description={
        <>
          The whole sale ({formatPeso(total)}) is marked refunded and left out of the totals. This
          can&apos;t be undone. Hand the money back separately.
        </>
      }
      reasonPlaceholder="e.g. Customer cancelled before washing"
      confirmLabel="Refund"
      managers={managers}
      onConfirm={(reason, managerId, pin) => refundSaleAction(receiptNo, reason, managerId, pin)}
      onRequest={(reason, pin) => sendRequestAction({ kind: "refund", receiptNo }, reason, pin)}
    />
  );
}
