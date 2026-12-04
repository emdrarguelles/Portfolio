// (dashboard) layout (server): Sidebar + header around every back-office page.
//
// Anyone signed in may come in (requireStaff; signed-out visitors go to the
// Register to sign in). What each ROLE may open is decided per page:
//   cashiers → Transactions, Staff, Cash Drawer (and the Register)
//   managers → everything; managers-only pages call requireManager(), which
//              sends a cashier to the Register.
// The sidebar and header only show what the role can open.
//
// The page title is not in this header: a layout does not know which page
// is showing, so each page (or section layout) renders its own <PageTitle>.
import Sidebar from "@/components/sidebar/Sidebar";
import HeaderActions from "@/components/header/HeaderActions";
import { requireStaff } from "@/lib/auth";
import styles from "./layout.module.css";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const staff = await requireStaff();

  return (
    <div className={styles.shell}>
      <Sidebar role={staff.role} />
      <div className={styles.main}>
        <header className={styles.header}>
          <HeaderActions staff={staff} />
        </header>
        <main className={styles.content}>{children}</main>
      </div>
    </div>
  );
}
