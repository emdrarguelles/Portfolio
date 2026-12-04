"use client";
// TabNav (client): a row of links that look like tabs. Each tab is its own
// URL, so the section's layout.tsx renders TabNav once and the page below
// changes. A tab is active only on its exact path, because the first tab
// (e.g. /transactions) is the parent of all the others.
//
// keepParams: URL params to carry over when switching tabs, e.g. ["from",
// "to"] so Transactions keeps the chosen dates. Only sections that pass it
// read the URL (useSearchParams), so the others can stay static pages.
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
};

export default function TabNav({ tabs, keepParams }: TabNavProps) {
  return keepParams?.length ? (
    <TabsKeepingParams tabs={tabs} keepParams={keepParams} />
  ) : (
    <TabLinks tabs={tabs} query="" />
  );
}

function TabsKeepingParams({ tabs, keepParams }: { tabs: Tab[]; keepParams: string[] }) {
  const searchParams = useSearchParams();
  const kept = new URLSearchParams();
  for (const key of keepParams) {
    const value = searchParams.get(key);
    if (value) kept.set(key, value);
  }
  const query = kept.toString();
  return <TabLinks tabs={tabs} query={query ? `?${query}` : ""} />;
}

function TabLinks({ tabs, query }: { tabs: Tab[]; query: string }) {
  const pathname = usePathname();

  return (
    <nav className={styles.tabs} aria-label="Section tabs">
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
    </nav>
  );
}
