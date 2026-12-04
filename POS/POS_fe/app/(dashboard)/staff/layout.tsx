// Staff layout (server): title + tabs, then the tab's page. Everyone gets
// Staff (clock in/out). Time Records (fixing clock times) is for Super
// Admins and roles ticked for it in Settings → Access Level; that page checks again. (Totals was removed 2026-12-03; totals
// may come back on the Staff page itself.)
// Schedules and Holidays live under Payroll now.
import PageTitle from "@/components/header/PageTitle";
import TabNav from "@/components/ui/TabNav";
import { requireStaff } from "@/lib/auth";
import { readGrants } from "@/lib/data/permissions";
import { can } from "@/lib/permissions";

const TABS = [{ label: "Staff", href: "/staff" }];

const MANAGER_TABS = [
  ...TABS,
  { label: "Time Records", href: "/staff/records" },
];

export default async function StaffLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const me = await requireStaff();
  return (
    <>
      <PageTitle title="Staff" />
      <TabNav tabs={can(me, await readGrants(), "timeRecords") ? MANAGER_TABS : TABS} />
      {children}
    </>
  );
}
