// /requests (server): change requests (lib/requests.ts). Opened from the
// bell in the top bar. Anyone signed in may come in:
//   approvers (Super Admin anywhere; ticked roles at their home branch) see
//   every request at the branches they approve for, with Approve / Decline
//   on the waiting ones and Revert on the completed ones;
//   everyone also sees their own requests and how each went.
// Tabs (Pending · Completed · Declined) are links (?tab=done), newest first.
import Link from "next/link";
import PageTitle from "@/components/header/PageTitle";
import { requireStaff } from "@/lib/auth";
import { readGrants } from "@/lib/data/permissions";
import { approverCheck, readRequests } from "@/lib/data/requests";
import { listActiveStaff } from "@/lib/data/staff";
import { formatPeso } from "@/lib/format";
import { approversFor } from "@/lib/permissions";
import {
  REQUEST_STATUS_LABEL,
  REQUEST_TABS,
  requestLabel,
  requestsFor,
  requestsTabHref,
  revertNote,
  revertProblem,
  targetDetail,
} from "@/lib/requests";
import { slipDateTime } from "@/lib/slip";
import RequestActions, { RevertButton } from "./_components/RequestActions";
import styles from "./_components/requests.module.css";

export const metadata = { title: "Requests" };

type RequestsPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function RequestsPage({ searchParams }: RequestsPageProps) {
  const me = await requireStaff();
  const raw = await searchParams;
  const tab = REQUEST_TABS.find((t) => t.status === raw.tab)?.status ?? "waiting";

  const [list, canApproveAt, staff, grants] = await Promise.all([
    readRequests(),
    approverCheck(me),
    listActiveStaff(),
    readGrants(),
  ]);
  const mine = requestsFor(list, me.id, canApproveAt);
  const shown = mine.filter((r) => r.status === tab);
  const countOf = (status: string) => mine.filter((r) => r.status === status).length;

  return (
    <>
      <PageTitle title="Requests" />
      <p className={styles.intro}>
        Changes staff asked for: a refund, cancelling a parked order, changing or deleting a Cash Drawer entry, or
        changing, archiving or restoring a customer. An approver approves each one here with their PIN, or declines it.
        One approved by mistake can be reverted from Completed.
      </p>

      <nav className={styles.tabs} aria-label="Requests">
        {REQUEST_TABS.map((t) => (
          <Link
            key={t.status}
            href={requestsTabHref(t.status)}
            className={t.status === tab ? `${styles.tab} ${styles.tabActive}` : styles.tab}
            aria-current={t.status === tab ? "page" : undefined}
          >
            {t.label} ({countOf(t.status)})
          </Link>
        ))}
      </nav>

      {shown.length === 0 ? (
        <p className={styles.empty}>
          {tab === "waiting"
            ? "No pending requests."
            : tab === "done"
              ? "No completed requests yet."
              : "No declined requests."}
        </p>
      ) : (
        <ul className={styles.list}>
          {shown.map((r) => {
            const detail = targetDetail(r.target, formatPeso);
            const approvers = approversFor(staff, grants, r.branchId).map((s) => ({ id: s.id, name: s.name }));
            return (
              <li key={r.id} className={styles.card}>
                <div className={styles.cardHead}>
                  <span className={styles.kind}>{requestLabel(r.target)}</span>
                  <span className={styles.branch}>{r.branchName}</span>
                </div>
                <p className={styles.summary}>{r.summary}</p>
                {detail && <p className={styles.detail}>{detail}</p>}
                <p className={styles.why}>
                  <span className={styles.whyLabel}>Why:</span> {r.reason}
                </p>
                <p className={styles.meta}>
                  Asked by {r.requestedBy.name} · {slipDateTime(r.at)}
                </p>
                {r.closed && (
                  <p className={r.status === "declined" ? `${styles.meta} ${styles.declined}` : styles.meta}>
                    {REQUEST_STATUS_LABEL[r.status]} by {r.closed.by.name} · {slipDateTime(r.closed.at)}
                    {r.status === "declined" && r.closed.note && <>: {r.closed.note}</>}
                  </p>
                )}
                {r.reverted && (
                  <p className={`${styles.meta} ${styles.declined}`}>
                    Reverted by {r.reverted.by.name} · {slipDateTime(r.reverted.at)}: {r.reverted.reason}
                  </p>
                )}
                {r.status === "done" &&
                  !r.reverted &&
                  canApproveAt(r.branchId) &&
                  (revertProblem(r) === null ? (
                    <RevertButton
                      id={r.id}
                      title={`${requestLabel(r.target)}: ${r.summary}`}
                      note={revertNote(r.target)}
                      managers={approvers}
                    />
                  ) : (
                    <p className={styles.meta}>{revertProblem(r)}</p>
                  ))}
                {r.status === "waiting" && canApproveAt(r.branchId) && (
                  <RequestActions id={r.id} title={`${requestLabel(r.target)}: ${r.summary}`} managers={approvers} />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
