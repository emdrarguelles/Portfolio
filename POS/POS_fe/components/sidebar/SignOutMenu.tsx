"use client";
// SignOutMenu (client): the sidebar's Sign out, with two choices.
// Tapping "Sign out" opens them just above it, inside the sidebar (so the
// collapsed, icons-only sidebar never cuts them off):
//   Change user → ChangeUserDialog (name + PIN, like the Register's Switch)
//   Sign out    → signOutAction (ends the session, goes to the sign-in page)
// Escape or tapping "Sign out" again closes the choices.
import { useState } from "react";
import { ChevronUp, LogOut, UsersRound } from "lucide-react";
import { signOutAction } from "@/app/(auth)/login/actions";
import type { StaffMember } from "@/lib/staff-rules";
import ChangeUserDialog from "./ChangeUserDialog";
import styles from "./sidebar.module.css";

export default function SignOutMenu({ others }: { others: StaffMember[] }) {
  const [open, setOpen] = useState(false);
  const [changing, setChanging] = useState(false);

  return (
    <div
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
    >
      {open && (
        <div id="sign-out-choices" className={styles.signOutChoices}>
          <button
            type="button"
            className={styles.logout}
            title="Change user"
            onClick={() => {
              setOpen(false);
              setChanging(true);
            }}
          >
            <UsersRound size={20} aria-hidden="true" />
            <span className={styles.label}>Change user</span>
          </button>
          <form action={signOutAction}>
            <button type="submit" className={styles.logout} title="Sign out">
              <LogOut size={20} aria-hidden="true" />
              <span className={styles.label}>Sign out</span>
            </button>
          </form>
        </div>
      )}
      <button
        type="button"
        className={`${styles.logout} ${open ? styles.logoutOpen : ""}`}
        title="Sign out or change user"
        aria-expanded={open}
        aria-controls="sign-out-choices"
        onClick={() => setOpen((o) => !o)}
      >
        <LogOut size={20} aria-hidden="true" />
        <span className={styles.label}>Sign out</span>
        <ChevronUp
          size={16}
          aria-hidden="true"
          className={`${styles.label} ${styles.chevron} ${open ? "" : styles.chevronDown}`}
        />
      </button>
      {changing && <ChangeUserDialog others={others} onClose={() => setChanging(false)} />}
    </div>
  );
}
