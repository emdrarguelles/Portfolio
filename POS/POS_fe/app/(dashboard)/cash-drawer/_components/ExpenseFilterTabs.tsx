// ExpenseFilterTabs (server): All / Cash / Non-Cash. Each tab is a link
// (?tab=…), keeping the dates, so refresh and Back keep the chosen tab.
import Link from "next/link";
import type { ExpenseTab } from "./ExpensePanel";
import styles from "./cash-drawer.module.css";

const TABS: { tab: ExpenseTab; label: string }[] = [
  { tab: "all", label: "All" },
  { tab: "cash", label: "Cash" },
  { tab: "nonCash", label: "Non-Cash" },
];

export default function ExpenseFilterTabs({ tab, range }: { tab: ExpenseTab; range: string }) {
  return (
    <nav className={styles.tabs} aria-label="Which expenses to show">
      {TABS.map((t) => (
        <Link
          key={t.tab}
          href={`?${range}${t.tab === "all" ? "" : `&tab=${t.tab}`}#expenses`}
          scroll={false}
          aria-current={t.tab === tab ? "page" : undefined}
          className={t.tab === tab ? `${styles.tab} ${styles.tabActive}` : styles.tab}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
