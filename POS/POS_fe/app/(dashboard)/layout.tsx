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
import { readGrants } from "@/lib/data/permissions";
import { permissionsOf } from "@/lib/permissions";
import styles from "./layout.module.css";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const staff = await requireStaff();

  return (
    <div className={styles.shell}>
      <Sidebar role={staff.role} perms={permissionsOf(staff, await readGrants())} />
      <div className={styles.main}>
        <header className={styles.header}>
          <HeaderActions staff={staff} />
        </header>
        <main className={styles.content}>{children}</main>
      </div>
    </div>
  );
}
