"use client";
// SidebarNav (client): needs usePathname() to highlight the current page.
// It picks the links itself (linksFor) instead of receiving them as props,
// because the icons are components and a Server Component cannot pass those
// down. Only the role and the ticked rows (plain strings) come in as props.
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Permission } from "@/lib/permissions";
import type { Role } from "@/lib/staff-rules";
import { isLinkActive, linksFor } from "./nav-links";
import styles from "./sidebar.module.css";

export default function SidebarNav({ role, perms }: { role: Role; perms: Permission[] }) {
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
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
