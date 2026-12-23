"use client";
// CancelParkedButton (client): cancels an unpaid parked order. A manager
// approves it with their own name + PIN (checked on the server).
import ManagerActionButton from "@/components/ui/ManagerActionButton";
import { formatClaimNo, formatPeso } from "@/lib/format";
import { cancelParkedAction } from "../actions";
import { sendRequestAction } from "@/app/(dashboard)/requests/actions";
import { useRegisterView } from "./RegisterView";

export default function CancelParkedButton({ claimNo, total }: { claimNo: number; total: number }) {
  const { managers } = useRegisterView();
  return (
    <ManagerActionButton
      label="Cancel"
      title={`Cancel ${formatClaimNo(claimNo)}?`}
      description={
        <>
          The unpaid order ({formatPeso(total)}) is removed from Saved Park and kept on record as cancelled. It
          can&apos;t be paid after this.
        </>
      }
      reasonPlaceholder="e.g. Customer never came back"
      confirmLabel="Cancel order"
      managers={managers}
      onConfirm={(reason, managerId, pin) => cancelParkedAction(claimNo, reason, managerId, pin)}
      onRequest={(reason, pin) => sendRequestAction({ kind: "cancelParked", claimNo }, reason, pin)}
    />
  );
}
