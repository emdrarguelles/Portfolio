"use client";
// SettingsNav (client): the side nav, grouped by topic. Needs
// usePathname() to highlight the open section. Only "Password & PIN Codes"
// works so far; the others are placeholders for Phase 7.
import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./settings.module.css";

const GROUPS = [
  {
    title: "General",
    links: [
      { label: "Business Details", href: "/settings/business-details" },
      { label: "Branches", href: "/settings/branches" },
      { label: "Subscription", href: "/settings/subscription" },
    ],
  },
  {
    title: "System Setup",
    links: [
      { label: "Receipts", href: "/settings/receipts" },
      { label: "Sales & Inventory", href: "/settings/sales-inventory" },
      { label: "Online Store", href: "/settings/online-store" },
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

export default function SettingsNav() {
  const pathname = usePathname();
  return (
    <nav className={styles.nav} aria-label="Settings sections">
      {GROUPS.map((group) => (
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
  );
}
