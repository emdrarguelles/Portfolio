"use client";
// HeaderActions (client): the bell (BellMenu.tsx) + the account menu.
// The menu is a plain button + list (no menu library); the profile shows
// the person's initials.
//
// Shows who is signed in (passed down from the layout, which read it on the
// server). Sign out is a <form> that runs the signOutAction Server Action.
import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CircleUser } from "lucide-react";
import { useShopWords } from "@/components/shop/ShopWords";
import { signOutAction } from "@/app/(auth)/login/actions";
import { type StaffMember } from "@/lib/staff-rules";
import BellMenu from "./BellMenu";
import { useCloseMenu } from "./useCloseMenu";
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

export default function HeaderActions({ staff, requestCount }: { staff: StaffMember; requestCount: number }) {
  const { roleLabel } = useShopWords();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => setOpen(false), []);
  useCloseMenu(open, profileRef, close);

  return (
    <div className={styles.actions}>
      <BellMenu requestCount={requestCount} />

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
                <span className={styles.role}>{roleLabel[staff.role]}</span>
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
