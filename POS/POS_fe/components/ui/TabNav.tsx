"use client";
// TabNav (client): a row of links that look like tabs. Each tab is its own
// URL, so the section's layout.tsx renders TabNav once and the page below
// changes. A tab is active only on its exact path, because the first tab
// (e.g. /transactions) is the parent of all the others.
//
// keepParams: URL params to carry over when switching tabs, e.g. ["from",
// "to"] so Transactions keeps the chosen dates. Only sections that pass it
// read the URL (useSearchParams), so the others can stay static pages.
//
// action (optional): shown at the right end of the tab row, level with the
// tabs (e.g. Payroll's Edit Cut-off button). Only the tabs scroll sideways
// (tabList), so the action stays in view on narrow screens; on phones it
// sits on its own line above the tabs (2026-12-13).
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import styles from "./TabNav.module.css";

export type Tab = {
  label: string;
  href: string;
};

type TabNavProps = {
  tabs: Tab[];
  keepParams?: string[];
  action?: React.ReactNode;
};

export default function TabNav({ tabs, keepParams, action }: TabNavProps) {
  return keepParams?.length ? (
    <TabsKeepingParams tabs={tabs} keepParams={keepParams} action={action} />
  ) : (
    <TabLinks tabs={tabs} query="" action={action} />
  );
}

function TabsKeepingParams({
  tabs,
  keepParams,
  action,
}: {
  tabs: Tab[];
  keepParams: string[];
  action?: React.ReactNode;
}) {
  const searchParams = useSearchParams();
  const kept = new URLSearchParams();
  for (const key of keepParams) {
    const value = searchParams.get(key);
    if (value) kept.set(key, value);
  }
  const query = kept.toString();
  return <TabLinks tabs={tabs} query={query ? `?${query}` : ""} action={action} />;
}

function TabLinks({ tabs, query, action }: { tabs: Tab[]; query: string; action?: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <nav className={styles.tabs} aria-label="Section tabs">
      <div className={styles.tabList}>
        {tabs.map((tab) => {
          const active = pathname === tab.href;
          return (
            <Link
              key={tab.href}
              href={`${tab.href}${query}`}
              aria-current={active ? "page" : undefined}
              className={active ? `${styles.tab} ${styles.active}` : styles.tab}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>
      {action && <div className={styles.action}>{action}</div>}
    </nav>
  );
}
