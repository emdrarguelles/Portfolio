// Sidebar (server): static shell — logo, nav, Sign out (with Change user).
// The interactive parts are small client components placed inside it.
// `role` and `perms` (ticked in Settings → Access Level) decide which links show; `role` where the logo goes.
import Link from "next/link";
import Image from "next/image";
import type { Permission } from "@/lib/permissions";
import type { Role, StaffMember } from "@/lib/staff-rules";
import { BACK_OFFICE_HOME } from "./nav-links";
import SidebarNav from "./SidebarNav";
import SidebarToggle from "./SidebarToggle";
import SignOutMenu from "./SignOutMenu";
import styles from "./sidebar.module.css";

export default function Sidebar({
  role,
  perms,
  badges,
  others,
}: {
  role: Role;
  perms: Permission[];
  /** Number bubbles by link href (Inventory: low on stock) */
  badges?: Record<string, number>;
  /** Change user: the other active staff */
  others: StaffMember[];
}) {
  return (
    <aside className={styles.sidebar}>
      <Link href={BACK_OFFICE_HOME[role]} className={styles.logo} aria-label="The Laundry Butler, back office home">
        {/* The logo is a JPG with a white background, so this whole area is
            white too and the logo blends in without a visible box. */}
        <Image src="/logo.jpg" alt="" width={64} height={64} priority />
        <span className={styles.logoText}>The Laundry Butler</span>
      </Link>

      <SidebarToggle />

      <nav className={styles.nav} aria-label="Main">
        <SidebarNav role={role} perms={perms} badges={badges} />
      </nav>

      <div className={styles.footer}>
        <SignOutMenu others={others} />
      </div>
    </aside>
  );
}
