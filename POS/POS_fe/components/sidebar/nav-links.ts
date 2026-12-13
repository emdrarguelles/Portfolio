// The sidebar menu, in the order it appears on screen. Each link carries
// its icon and which roles may open it, so there is one list to edit.
//
// `access`: "all" = everyone signed in; "admin" = Super Admin only; or a
// row of Settings → Access Level (lib/permissions.ts) the role must be ticked for.
// This only decides what the menu SHOWS; each page also checks on the
// server (requireAdmin / requirePermission), so typing the address doesn't
// get anyone in.
import {
  BarChart3,
  Boxes,
  CircleHelp,
  Contact,
  FileText,
  HandCoins,
  LayoutGrid,
  Layers,
  List,
  Settings,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { Permission } from "@/lib/permissions";
import type { Role } from "@/lib/staff-rules";

export type NavLink = {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Who sees it: everyone, Super Admin only, or a ticked row */
  access: "all" | "admin" | Permission;
};

// The Register isn't in this list: it's a button in the top bar, on the
// left (layout.tsx), on every screen size (developer, 2026-12-13).
// Homes: Super Admin → Dashboard, everyone else → Staff ("/" sends each there). Register opens
// full-screen, without this sidebar; its "Back office" button comes back
// here (to the Dashboard for Super Admins, to Staff for everyone else).
// Order agreed 2026-12-03: money overview first, then the till, then
// records, then people, then setup.
export const NAV_LINKS: NavLink[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutGrid, access: "dashboard" },
  { label: "Reports", href: "/reports", icon: BarChart3, access: "reports" },
  { label: "Cash Drawer", href: "/cash-drawer", icon: Wallet, access: "all" },
  { label: "Transactions", href: "/transactions", icon: Layers, access: "all" },
  { label: "Items", href: "/items", icon: List, access: "admin" },
  { label: "Inventory", href: "/inventory", icon: Boxes, access: "all" },
  // Everyone may look; editing needs the Customers tick (or a request)
  { label: "Customers", href: "/customers", icon: Contact, access: "all" },
  { label: "Staff", href: "/staff", icon: Users, access: "all" },
  { label: "Payroll", href: "/payroll", icon: HandCoins, access: "admin" },
  // 13th month and last payslips (later COEs, contracts); managers only
  { label: "Documents", href: "/documents", icon: FileText, access: "admin" },
  { label: "Settings", href: "/settings", icon: Settings, access: "admin" },
  { label: "Help", href: "/help", icon: CircleHelp, access: "help" },
];

/** The links one person sees (`perms`: what their role is ticked for; Super Admin: everything) */
export function linksFor(role: Role, perms: readonly Permission[]): NavLink[] {
  if (role === "admin") return NAV_LINKS;
  return NAV_LINKS.filter((link) => link.access === "all" || (link.access !== "admin" && perms.includes(link.access)));
}

/** Where "Back office" and the sidebar logo go for each role */
export const BACK_OFFICE_HOME: Record<Role, string> = {
  admin: "/dashboard",
  supervisor: "/staff",
  attendant: "/staff",
};

// A link is active on its own page and on any page under it
// (/transactions/daily keeps "Transactions" lit). "/" is the exception,
// otherwise it would be active on every page.
export function isLinkActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
