"use client";
// HeaderActions (client): bell + profile dropdown (open/close state).
// The menu is a plain button + list (no menu library); the profile shows
// the person's initials.
//
// Shows who is signed in (passed down from the layout, which read it on the
// server). Sign out is a <form> that runs the signOutAction Server Action.
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, CircleUser } from "lucide-react";
import { signOutAction } from "@/app/(auth)/login/actions";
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

export default function HeaderActions({ staff }: { staff: StaffMember }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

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
      <button type="button" className={styles.iconButton} aria-label="Notifications">
        <Bell size={18} />
      </button>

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
            {staff.role === "manager" && (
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
