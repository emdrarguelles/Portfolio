// /dashboard (server): reads the URL, then composes the screen.
//
// The URL drives everything: ?from=2026-12-01&to=2026-12-03&view=daily&branch=1
// (branch: one branch or "all"; lib/branch-view.ts; managers only page, so
// the Branch picker always shows)
// The Date Filter and the view tabs only change the URL; this page reads it
// again and the parts below fetch for the new range.
//
// Order (2026-12-13): title, greeting, the cards, then a row with Last
// synced + Refresh on the left and the Branch picker / dates on the right
// (where the greeting used to be), then the charts.
//
// Streaming: each slow part sits in its own <Suspense>. The page shell
// (title, greeting, filter) shows at once; each part replaces its
// skeleton as soon as its own data arrives.
//
// Why the `key` on each <Suspense>: without it, changing the dates would
// keep the old numbers on screen while the new ones load, with no sign
// that anything is happening. A new key makes React treat it as a new
// boundary, so the skeleton shows again until the new data is ready.
import { Suspense } from "react";
import PageTitle from "@/components/header/PageTitle";
import BranchPicker from "@/components/filters/BranchPicker";
import DateRangePicker from "@/components/filters/DateRangePicker";
import { requirePermission } from "@/lib/auth";
import { branchViewOptions, picksBranch } from "@/lib/branch-view";
import NoBranchNotice from "@/components/branch/NoBranchNotice";
import { readBranchView } from "@/lib/data/branches";
import { getShopToday } from "@/lib/date";
import { parseDashboardParams } from "./params";
import StatsGrid from "./_components/StatsGrid";
import Greeting from "./_components/Greeting";
import LastSynced from "./_components/LastSynced";
import SalesByDate from "./_components/SalesByDate";
import PaymentTypes from "./_components/PaymentTypes";
import { PanelSkeleton, StatsSkeleton } from "./_components/Skeletons";
import styles from "./page.module.css";

export const metadata = { title: "Dashboard" };

type DashboardPageProps = {
  // In Next.js 15+ searchParams is a Promise, so it is awaited
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const me = await requirePermission("dashboard"); // Super Admin, or a role ticked for Dashboard
  const today = getShopToday();
  const raw = await searchParams;
  const { from, to, view } = parseDashboardParams(raw, today);
  const shown = await readBranchView(raw.branch, me);
  // Super Admins always get a branch or "all"; others with no branch: the notice
  if (shown.view === null) return <NoBranchNotice isAdmin={false} what="The Dashboard" />;
  const branch = shown.view;
  const range = `${from}_${to}_${branch}`;

  return (
    <>
      <PageTitle title="Dashboard" />

      <div className={styles.greetingTop}>
        <Greeting />
      </div>

      <Suspense key={`stats-${range}`} fallback={<StatsSkeleton />}>
        <StatsGrid from={from} to={to} branch={branch} />
      </Suspense>

      <div className={styles.greetingRow}>
        <LastSynced />
        <div className={styles.filters}>
          {picksBranch(me) && (
            <BranchPicker value={String(branch)} options={branchViewOptions(shown.branches, shown.tabletBranchId)} />
          )}
          <DateRangePicker from={from} to={to} max={today} />
        </div>
      </div>

      <div className={styles.bottomRow}>
        {/* view is in this key too: switching Hourly/Daily/Monthly reloads only the chart */}
        <Suspense key={`sales-${range}-${view}`} fallback={<PanelSkeleton height={420} />}>
          <SalesByDate from={from} to={to} view={view} branch={branch} />
        </Suspense>
        <Suspense key={`payments-${range}`} fallback={<PanelSkeleton height={240} />}>
          <PaymentTypes from={from} to={to} branch={branch} />
        </Suspense>
      </div>
    </>
  );
}
