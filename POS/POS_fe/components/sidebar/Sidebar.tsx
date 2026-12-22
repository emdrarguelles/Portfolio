// Sidebar (server): static shell — logo, nav, Sign out (with Change user).
// The interactive parts are small client components placed inside it.
// `role` and `perms` (ticked in Settings → Access Level) decide which links show; `role` where the logo goes.
// Under 900px wide it is a slide-out menu (☰ Menu in the top bar,
// MobileMenu.tsx): hidden until opened, with ✕ to close it.
import Link from "next/link";
import Image from "next/image";
import type { Brand } from "@/lib/brand";
import type { Permission } from "@/lib/permissions";
import type { Role, StaffMember } from "@/lib/staff-rules";
import { BACK_OFFICE_HOME } from "./nav-links";
import SidebarNav from "./SidebarNav";
import SidebarToggle from "./SidebarToggle";
import { MenuClose, SIDEBAR_ID } from "./MobileMenu";
import SignOutMenu from "./SignOutMenu";
import styles from "./sidebar.module.css";

export default function Sidebar({
  brand,
  role,
  perms,
  badges,
  others,
}: {
  brand: Brand;
  role: Role;
  perms: Permission[];
  /** Number bubbles by link href (Inventory: low on stock) */
  badges?: Record<string, number>;
  /** Change user: the other active staff */
  others: StaffMember[];
}) {
  return (
    <aside id={SIDEBAR_ID} className={styles.sidebar} aria-label="Menu">
      <Link href={BACK_OFFICE_HOME[role]} className={styles.logo} aria-label={`${brand.name}, back office home`}>
        {/* The logo has a white background, so this whole area is
            white too and the logo blends in without a visible box. */}
        <Image src={brand.logo} alt="" width={64} height={64} priority />
        <span className={styles.logoText}>{brand.name}</span>
      </Link>

      <MenuClose />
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
