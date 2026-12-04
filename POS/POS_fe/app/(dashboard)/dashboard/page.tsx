// /dashboard (server): reads the URL, then composes the screen.
//
// The URL drives everything: ?from=2026-12-01&to=2026-12-03&view=daily
// The Date Filter and the view tabs only change the URL; this page reads it
// again and the parts below fetch for the new range.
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
import DateRangePicker from "@/components/filters/DateRangePicker";
import { requireManager } from "@/lib/auth";
import { getShopToday } from "@/lib/date";
import { parseDashboardParams } from "./params";
import StatsGrid from "./_components/StatsGrid";
import Greeting from "./_components/Greeting";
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
  await requireManager(); // managers only (the layout checks too)
  const today = getShopToday();
  const { from, to, view } = parseDashboardParams(await searchParams, today);
  const range = `${from}_${to}`;

  return (
    <>
      <PageTitle title="Dashboard" />

      <Suspense key={`stats-${range}`} fallback={<StatsSkeleton />}>
        <StatsGrid from={from} to={to} />
      </Suspense>

      <div className={styles.greetingRow}>
        <Greeting />
        <DateRangePicker from={from} to={to} max={today} />
      </div>

      <div className={styles.bottomRow}>
        {/* view is in this key too: switching Hourly/Daily/Monthly reloads only the chart */}
        <Suspense key={`sales-${range}-${view}`} fallback={<PanelSkeleton height={420} />}>
          <SalesByDate from={from} to={to} view={view} />
        </Suspense>
        <Suspense key={`payments-${range}`} fallback={<PanelSkeleton height={240} />}>
          <PaymentTypes from={from} to={to} />
        </Suspense>
      </div>
    </>
  );
}
