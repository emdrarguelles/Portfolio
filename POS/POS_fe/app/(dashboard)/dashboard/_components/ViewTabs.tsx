// ViewTabs: Hourly / Daily / Monthly.
//
// Your plan marks this as a Client Component (useState). Because the view
// lives in the URL (?view=daily), each tab can be a plain <Link> instead,
// so it needs no browser JavaScript and works as a Server Component.
import Link from "next/link";
import type { BranchView } from "@/lib/branch-view";
import type { SalesView } from "@/lib/types";
import styles from "./dashboard.module.css";

const TABS: { view: SalesView; label: string }[] = [
  { view: "hourly", label: "Hourly" },
  { view: "daily", label: "Daily" },
  { view: "monthly", label: "Monthly" },
];

type ViewTabsProps = {
  from: string;
  to: string;
  view: SalesView;
  /** Kept in the links, so switching the grouping keeps the branch */
  branch: BranchView;
};

export default function ViewTabs({ from, to, view, branch }: ViewTabsProps) {
  return (
    <nav className={styles.viewTabs} aria-label="Group sales by">
      {TABS.map((tab) => {
        const active = tab.view === view;
        const href = `/dashboard?${new URLSearchParams({ from, to, view: tab.view, branch: String(branch) })}`;
        return (
          <Link
            key={tab.view}
            href={href}
            replace
            scroll={false}
            aria-current={active ? "page" : undefined}
            className={active ? `${styles.viewTab} ${styles.viewTabActive}` : styles.viewTab}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
