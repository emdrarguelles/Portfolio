// (dashboard) layout (server): Sidebar + header around every back-office page.
//
// Anyone signed in may come in (requireStaff; signed-out visitors go to the
// sign-in page). What each ROLE may open is decided per page:
//   everyone      → Transactions, Staff, Cash Drawer (and the Register)
//   ticked rows   → Settings → Access Level (requirePermission on those pages)
//   Super Admin   → everything; Payroll, Documents, Items and Settings call
//                   requireAdmin(), which sends anyone else to Staff.
// The sidebar and header only show what the role can open.
//
// The page title is not in this header: a layout does not know which page
// is showing, so each page (or section layout) renders its own <PageTitle>.
//
// The header's left: the Register button on every screen size (the
// Register isn't in the sidebar). Under 900px wide the sidebar becomes a
// slide-out menu, so ☰ and the logo (no name: the menu shows it) come
// first, then Register; MenuBackdrop dims the page while the menu is open.
import Link from "next/link";
import Image from "next/image";
import { ShoppingCart } from "lucide-react";
import Sidebar from "@/components/sidebar/Sidebar";
import { MenuBackdrop, MenuButton } from "@/components/sidebar/MobileMenu";
import { BACK_OFFICE_HOME } from "@/components/sidebar/nav-links";
import HeaderActions from "@/components/header/HeaderActions";
import { requireStaff } from "@/lib/auth";
import { branchIdsFor, pickBranchView } from "@/lib/branch-view";
import { readBranches, readTabletBranch } from "@/lib/data/branches";
import { readBrand } from "@/lib/data/demo-shop";
import { readInventory } from "@/lib/data/inventory";
import { readGrants } from "@/lib/data/permissions";
import { waitingCountFor } from "@/lib/data/requests";
import { listActiveStaff } from "@/lib/data/staff";
import { lowCount } from "@/lib/inventory";
import { permissionsOf } from "@/lib/permissions";
import type { StaffMember } from "@/lib/staff-rules";

/**
 * The Inventory bubble: products low on stock where this person works
 * (Branch Supervisor: home branch; Laundry Attendant: this tablet's;
 * Super Admin: this tablet's, or all branches if it has none).
 */
async function lowOnStock(staff: StaffMember): Promise<number> {
  const [branches, tablet, data] = await Promise.all([readBranches(), readTabletBranch(), readInventory()]);
  const view = pickBranchView(undefined, staff, branches, tablet?.id ?? null);
  return view === null ? 0 : lowCount(data, branchIdsFor(view, branches, []));
}
import styles from "./layout.module.css";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const staff = await requireStaff();
  const brand = await readBrand();

  return (
    <div className={styles.shell}>
      <Sidebar
        brand={brand}
        role={staff.role}
        perms={permissionsOf(staff, await readGrants())}
        badges={{ "/inventory": await lowOnStock(staff) }}
        others={(await listActiveStaff()).filter((s) => s.id !== staff.id)}
      />
      <div className={styles.main}>
        <header className={styles.header}>
          <div className={styles.headerLeft}>
            <MenuButton />
            <Link
              href={BACK_OFFICE_HOME[staff.role]}
              className={styles.headerLogo}
              aria-label={`${brand.name}, back office home`}
            >
              <Image src={brand.logo} alt="" width={40} height={40} />
            </Link>
            <Link href="/register" className={styles.registerButton}>
              <ShoppingCart size={18} aria-hidden="true" />
              Register
            </Link>
          </div>
          <HeaderActions staff={staff} requestCount={await waitingCountFor(staff)} />
        </header>
        <main className={styles.content}>{children}</main>
      </div>
      <MenuBackdrop />
    </div>
  );
}
