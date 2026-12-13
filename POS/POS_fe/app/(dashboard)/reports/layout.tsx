// Reports layout (server): title and the tabs, Profit & Loss | Expenses
// (2026-12-13, decision 0041). The tabs keep the dates and branch.
// Anyone with the Reports tick; each page checks again.
import { Suspense } from "react";
import PageTitle from "@/components/header/PageTitle";
import TabNav from "@/components/ui/TabNav";
import { requirePermission } from "@/lib/auth";

const TABS = [
  { label: "Profit & Loss", href: "/reports" },
  { label: "Expenses", href: "/reports/expenses" },
];

export default async function ReportsLayout({ children }: { children: React.ReactNode }) {
  await requirePermission("reports");
  return (
    <>
      <PageTitle title="Reports" />
      {/* Fallback: the same tabs without the dates, until the browser has read the URL */}
      <Suspense fallback={<TabNav tabs={TABS} />}>
        <TabNav tabs={TABS} keepParams={["from", "to", "branch"]} />
      </Suspense>
      {children}
    </>
  );
}
