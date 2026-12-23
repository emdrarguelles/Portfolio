"use client";
// BellMenu (client): the bell and the list under it (decision 0057).
//   red number → requests waiting that this person can approve
//   list       → "Pending your approval" (the newest few) and "Your requests"
//                (own ones completed, declined or reverted lately); rules: bellList in
//                lib/requests.ts
// The number starts with the layout's count and is checked again every
// minute and whenever the page comes back into view, so a request sent from
// the Register shows up without a reload. While the list is open, the same
// check brings the whole list. Nothing is approved here: every row leads to
// the Requests page, where an approver enters their PIN.
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import { bellListAction, requestCountAction } from "@/app/(dashboard)/requests/actions";
import { REQUEST_STATUS_LABEL, requestsTabHref, type BellItem, type BellList } from "@/lib/requests";
import { slipDateTime } from "@/lib/slip";
import { useCloseMenu } from "./useCloseMenu";
import styles from "./header.module.css";

/** How often the bell checks for new requests */
const BELL_CHECK_MS = 60_000;

const LIST_ID = "bell-list";

export default function BellMenu({ requestCount }: { requestCount: number }) {
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(requestCount);
  const [list, setList] = useState<BellList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const bellRef = useRef<HTMLDivElement>(null);

  // A fresh number from the server (after a request was done, the page refreshes)
  const [seenCount, setSeenCount] = useState(requestCount);
  if (seenCount !== requestCount) {
    setSeenCount(requestCount);
    setCount(requestCount);
  }

  const close = useCallback(() => setOpen(false), []);
  useCloseMenu(open, bellRef, close);

  useEffect(() => {
    let stopped = false;
    async function check() {
      try {
        if (!open) {
          const n = await requestCountAction();
          if (!stopped) setCount(n);
          return;
        }
        const result = await bellListAction();
        if (stopped) return;
        if (!result.ok) {
          setError(result.error);
          return;
        }
        setError(null);
        setList(result.list);
        setCount(result.list.waitingCount);
      } catch {
        // Offline: keep the last number; an open list says so
        if (!stopped && open) setError("Couldn't load the list. Check the internet, then press the bell again.");
      }
    }
    if (open) check();
    const timer = window.setInterval(check, BELL_CHECK_MS);
    function onVisible() {
      if (document.visibilityState === "visible") check();
    }
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [open]);

  function toggle() {
    if (!open) {
      // Never show an old list while the new one loads
      setList(null);
      setError(null);
    }
    setOpen(!open);
  }

  return (
    <div ref={bellRef}>
      <button
        type="button"
        className={`${styles.iconButton} ${styles.bell}`}
        aria-label={count > 0 ? `Requests: ${count} pending` : "Requests"}
        title={count > 0 ? `${count} pending request${count === 1 ? "" : "s"}` : "Requests"}
        aria-expanded={open}
        aria-controls={open ? LIST_ID : undefined}
        onClick={toggle}
      >
        <Bell size={18} aria-hidden="true" />
        {count > 0 && (
          <span className={styles.bellCount} aria-hidden="true">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </button>

      {open && (
        <section id={LIST_ID} className={styles.bellList} aria-label="Requests">
          <div className={styles.bellScroll}>
            {error ? (
              <p className={styles.bellNote} role="alert">
                {error}
              </p>
            ) : list === null ? (
              <p className={styles.bellNote}>Loading…</p>
            ) : list.waiting.length === 0 && list.answered.length === 0 ? (
              <p className={styles.bellNote}>Nothing new.</p>
            ) : (
              <>
                <BellGroup title={`Pending your approval (${list.waitingCount})`} items={list.waiting} onPick={close} />
                <BellGroup title="Your requests" items={list.answered} onPick={close} />
              </>
            )}
          </div>
          <Link href="/requests" className={styles.bellAll} onClick={close}>
            See all requests
          </Link>
        </section>
      )}
    </div>
  );
}

function BellGroup({ title, items, onPick }: { title: string; items: BellItem[]; onPick: () => void }) {
  if (items.length === 0) return null;
  return (
    <>
      <h2 className={styles.bellHeading}>{title}</h2>
      <ul className={styles.bellItems}>
        {items.map((item) => (
          <li key={item.id}>
            <Link href={requestsTabHref(item.status)} className={styles.bellItem} onClick={onPick}>
              <span className={styles.bellLabel}>{item.label}</span>
              <span className={styles.bellText}>{item.summary}</span>
              <span
                className={
                  item.status === "declined" || item.reverted
                    ? `${styles.bellMeta} ${styles.bellDeclined}`
                    : styles.bellMeta
                }
              >
                {item.status === "waiting" ? "Asked" : item.reverted ? "Reverted" : REQUEST_STATUS_LABEL[item.status]}{" "}
                by {item.by} · {slipDateTime(item.at)}
                {item.note && <>: {item.note}</>}
              </span>
              {item.status === "waiting" && <span className={styles.bellMeta}>{item.branchName}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
