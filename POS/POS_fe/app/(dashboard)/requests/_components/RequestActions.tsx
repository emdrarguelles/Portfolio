"use client";
// RequestActions (client): Approve / Decline on a waiting request (Requests
// page). Both use the same approval pop-up as everywhere else: the
// approver picks their name and types their PIN. Approve needs no reason
// (the request has one); Decline asks why. The server checks everything
// again (app/(dashboard)/requests/actions.ts).
import ManagerActionButton from "@/components/ui/ManagerActionButton";
import type { StaffRef } from "@/lib/staff-rules";
import { declineRequestAction, doRequestAction } from "../actions";
import styles from "./requests.module.css";

export default function RequestActions({ id, title, managers }: { id: string; title: string; managers: StaffRef[] }) {
  return (
    <div className={styles.actions}>
      <ManagerActionButton
        label="Approve"
        title={title}
        description="The change is made exactly as asked, and you're recorded as the approver. It can't be undone."
        reasonPlaceholder=""
        confirmLabel="Approve"
        managers={managers}
        askReason={false}
        onConfirm={async (_reason, managerId, pin) => {
          const result = await doRequestAction(id, managerId, pin);
          return result.ok ? { ok: true } : result;
        }}
      />
      <ManagerActionButton
        variant="plain"
        label="Decline"
        title={`Decline: ${title}`}
        description="Nothing is changed. The person who asked sees that it was declined and your reason."
        reasonPlaceholder="e.g. The amount was right"
        confirmLabel="Decline"
        managers={managers}
        onConfirm={async (reason, managerId, pin) => {
          const result = await declineRequestAction(id, reason, managerId, pin);
          return result.ok ? { ok: true } : result;
        }}
      />
    </div>
  );
}
