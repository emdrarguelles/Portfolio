"use client";
// SidebarNav (client): needs usePathname() to highlight the current page.
// It picks the links itself (linksFor) instead of receiving them as props,
// because the icons are components and a Server Component cannot pass those
// down. Only the role, the ticked rows (plain strings) and the number
// bubbles (e.g. Inventory: how many products are low) come in as props.
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Permission } from "@/lib/permissions";
import type { Role } from "@/lib/staff-rules";
import { isLinkActive, linksFor } from "./nav-links";
import styles from "./sidebar.module.css";

export default function SidebarNav({
  role,
  perms,
  badges = {},
}: {
  role: Role;
  perms: Permission[];
  /** A red number on a link, by href (0 = none) */
  badges?: Record<string, number>;
}) {
  const pathname = usePathname();

  return (
    <ul className={styles.list}>
      {linksFor(role, perms).map(({ label, href, icon: Icon }) => {
        const active = isLinkActive(pathname, href);
        return (
          <li key={href}>
            <Link
              href={href}
              title={label}
              aria-current={active ? "page" : undefined}
              className={active ? `${styles.link} ${styles.active}` : styles.link}
            >
              <Icon size={20} aria-hidden="true" />
              <span className={styles.label}>{label}</span>
              {(badges[href] ?? 0) > 0 && (
                <span className={styles.badge} aria-label={`${badges[href]} low on stock`}>
                  {badges[href] > 99 ? "99+" : badges[href]}
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
