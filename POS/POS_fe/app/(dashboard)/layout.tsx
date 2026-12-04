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
import Sidebar from "@/components/sidebar/Sidebar";
import HeaderActions from "@/components/header/HeaderActions";
import { requireStaff } from "@/lib/auth";
import { branchIdsFor, pickBranchView } from "@/lib/branch-view";
import { readBranches, readTabletBranch } from "@/lib/data/branches";
import { readInventory } from "@/lib/data/inventory";
import { readGrants } from "@/lib/data/permissions";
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

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const staff = await requireStaff();

  return (
    <div className={styles.shell}>
      <Sidebar
        role={staff.role}
        perms={permissionsOf(staff, await readGrants())}
        badges={{ "/inventory": await lowOnStock(staff) }}
        others={(await listActiveStaff()).filter((s) => s.id !== staff.id)}
      />
      <div className={styles.main}>
        <header className={styles.header}>
          <HeaderActions staff={staff} />
        </header>
        <main className={styles.content}>{children}</main>
      </div>
    </div>
  );
}
