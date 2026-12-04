// Transactions layout (server): title + tabs, then the tab's page.
// The tabs keep ?from, ?to and ?branch, so switching tab keeps the chosen
// dates and branch.
// (A layout can't read the URL itself; TabNav reads it in the browser.)
import { Suspense } from "react";
import PageTitle from "@/components/header/PageTitle";
import TabNav from "@/components/ui/TabNav";

const TABS = [
  { label: "Details", href: "/transactions" },
  { label: "Hourly", href: "/transactions/hourly" },
  { label: "Daily", href: "/transactions/daily" },
  { label: "Monthly", href: "/transactions/monthly" },
];

export default function TransactionsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <PageTitle title="Transactions" />
      {/* Fallback: the same tabs without the dates, for the moment before
          the browser has read the URL */}
      <Suspense fallback={<TabNav tabs={TABS} />}>
        <TabNav tabs={TABS} keepParams={["from", "to", "branch"]} />
      </Suspense>
      {children}
    </>
  );
}
