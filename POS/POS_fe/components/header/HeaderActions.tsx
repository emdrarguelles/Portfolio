"use client";
// HeaderActions (client): bell + profile dropdown (open/close state).
// The bell opens the Requests page; its red number = change requests
// waiting that this person can carry out (lib/requests.ts). It starts with
// the layout's count and checks again every minute and whenever the page
// comes back into view, so a request sent from the Register shows up
// without a reload.
// The menu is a plain button + list (no menu library); the profile shows
// the person's initials.
//
// Shows who is signed in (passed down from the layout, which read it on the
// server). Sign out is a <form> that runs the signOutAction Server Action.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CircleUser } from "lucide-react";
import { signOutAction } from "@/app/(auth)/login/actions";
import { requestCountAction } from "@/app/(dashboard)/requests/actions";
import { ROLE_LABEL, type StaffMember } from "@/lib/staff-rules";
import styles from "./header.module.css";

function getInitials(name: string): string {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "U"
  );
}

/** How often the bell checks for new requests */
const BELL_CHECK_MS = 60_000;

export default function HeaderActions({ staff, requestCount }: { staff: StaffMember; requestCount: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState(requestCount);

  // A fresh number from the server (after a request was done, the page refreshes)
  const [seenCount, setSeenCount] = useState(requestCount);
  if (seenCount !== requestCount) {
    setSeenCount(requestCount);
    setCount(requestCount);
  }

  useEffect(() => {
    let stopped = false;
    async function check() {
      try {
        const n = await requestCountAction();
        if (!stopped) setCount(n);
      } catch {
        // offline or signed out: keep the last number
      }
    }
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
  }, []);

  // Close the menu on a click outside it, or on Escape.
  useEffect(() => {
    if (!open) return;

    function onClick(event: MouseEvent) {
      if (!profileRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className={styles.actions}>
      <Link
        href="/requests"
        className={`${styles.iconButton} ${styles.bell}`}
        aria-label={count > 0 ? `Requests: ${count} waiting` : "Requests"}
        title={count > 0 ? `${count} request${count === 1 ? "" : "s"} waiting` : "Requests"}
      >
        <Bell size={18} aria-hidden="true" />
        {count > 0 && (
          <span className={styles.bellCount} aria-hidden="true">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </Link>

      <div className={styles.profile} ref={profileRef}>
        <button
          type="button"
          className={styles.iconButton}
          aria-label="Account menu"
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          <CircleUser size={20} />
        </button>

        {open && (
          <div className={styles.menu} role="menu">
            <div className={styles.menuHeader}>
              <span className={styles.avatar}>{getInitials(staff.name)}</span>
              <div>
                <span className={styles.name}>{staff.name}</span>
                <span className={styles.role}>{ROLE_LABEL[staff.role]}</span>
              </div>
            </div>
            {staff.role === "admin" && (
              <button
                type="button"
                role="menuitem"
                className={styles.menuItem}
                onClick={() => {
                  setOpen(false);
                  router.push("/settings");
                }}
              >
                Settings
              </button>
            )}
            <form action={signOutAction}>
              <button type="submit" role="menuitem" className={styles.menuItem}>
                Sign out
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
