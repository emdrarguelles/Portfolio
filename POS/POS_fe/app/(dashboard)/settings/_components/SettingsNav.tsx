"use client";
// SettingsNav (client): the side nav, grouped by topic. Needs
// usePathname() to highlight the open section. Only "Password & PIN Codes"
// works so far; the others are placeholders for Phase 7.
//
// Phones (under 600px, 2026-12-13; tablets went back to the side nav,
// decision 0045): the side nav is hidden and
// a short top menu shows instead: the group names side by side; tapping one
// drops its pages down under the row (tap again, or pick a page, to close);
// under it "Group › Page" says where you are. The content starts right
// below, so nobody scrolls past every option first.
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ChevronDown } from "lucide-react";
import styles from "./settings.module.css";

const GROUPS = [
  {
    title: "General",
    links: [
      { label: "Business Details", href: "/settings/business-details" },
      { label: "Branches", href: "/settings/branches" },
    ],
  },
  {
    title: "System Setup",
    links: [
      { label: "Receipts", href: "/settings/receipts" },
      { label: "Sales & Inventory", href: "/settings/sales-inventory" },
      { label: "Customer Display Screen", href: "/settings/customer-display" },
    ],
  },
  {
    title: "Security",
    links: [
      { label: "Password & PIN Codes", href: "/settings/password-pin" },
      { label: "Access Level", href: "/settings/access-level" },
      { label: "Devices Used", href: "/settings/devices" },
    ],
  },
];

/** The demo site only (DEMO_MODE=1) */
const DEMO_GROUP = { title: "Demo", links: [{ label: "Reset demo data", href: "/settings/demo" }] };

export default function SettingsNav({ demo = false }: { demo?: boolean }) {
  const pathname = usePathname();
  const groups = demo ? [...GROUPS, DEMO_GROUP] : GROUPS;
  const current = groups.find((g) => g.links.some((l) => l.href === pathname));
  const currentLink = current?.links.find((l) => l.href === pathname);
  /** Top menu (tablets / phones): the group whose pages are dropped down */
  const [openGroup, setOpenGroup] = useState<string | null>(null);

  // A new page closes the dropped-down list
  // eslint-disable-next-line react-hooks/set-state-in-effect -- closing on a page change is the point
  useEffect(() => setOpenGroup(null), [pathname]);

  const shown = groups.find((g) => g.title === openGroup);

  return (
    <>
      <nav className={styles.topNav} aria-label="Settings sections">
        <div className={styles.topGroups}>
          {groups.map((group) => (
            <button
              key={group.title}
              type="button"
              aria-expanded={openGroup === group.title}
              className={[
                styles.topGroup,
                current?.title === group.title && styles.topGroupCurrent,
                openGroup === group.title && styles.topGroupOpen,
              ]
                .filter(Boolean)
                .join(" ")}
              onClick={() => setOpenGroup((g) => (g === group.title ? null : group.title))}
            >
              {group.title}
              <ChevronDown size={14} aria-hidden="true" />
            </button>
          ))}
        </div>
        {shown && (
          <ul className={styles.topLinks}>
            {shown.links.map((link) => {
              const active = pathname === link.href;
              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={active ? "page" : undefined}
                    className={active ? `${styles.link} ${styles.linkActive}` : styles.link}
                    onClick={() => setOpenGroup(null)}
                  >
                    {link.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        {current && currentLink && (
          <p className={styles.topWhere}>
            {current.title} › <strong>{currentLink.label}</strong>
          </p>
        )}
      </nav>
      <nav className={styles.nav} aria-label="Settings sections">
        {groups.map((group) => (
          <div key={group.title}>
            <p className={styles.group}>{group.title}</p>
            <ul className={styles.links}>
              {group.links.map((link) => {
                const active = pathname === link.href;
                return (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      aria-current={active ? "page" : undefined}
                      className={active ? `${styles.link} ${styles.linkActive}` : styles.link}
                    >
                      {link.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </>
  );
}
