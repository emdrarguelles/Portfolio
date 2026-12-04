// The sidebar menu, in the order it appears on screen. Each link carries
// its icon and which roles may open it, so there is one list to edit.
//
// `cashier: true` = cashiers see the link. This only decides what the menu
// SHOWS; each managers-only page also checks on the server
// (requireManager), so typing the address doesn't get a cashier in.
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
  ShoppingCart,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "@/lib/staff-rules";

export type NavLink = {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Cashiers may open it (managers can open everything) */
  cashier: boolean;
};

// Homes: managers → Dashboard, cashiers → Staff ("/" sends each there). Register opens
// full-screen, without this sidebar; its "Back office" button comes back
// here (to the Dashboard for managers, to Staff for cashiers).
// Order agreed 2026-12-03: money overview first, then the till, then
// records, then people, then setup.
export const NAV_LINKS: NavLink[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutGrid, cashier: false },
  { label: "Reports", href: "/reports", icon: BarChart3, cashier: false },
  { label: "Register", href: "/register", icon: ShoppingCart, cashier: true },
  { label: "Cash Drawer", href: "/cash-drawer", icon: Wallet, cashier: true },
  { label: "Transactions", href: "/transactions", icon: Layers, cashier: true },
  { label: "Items", href: "/items", icon: List, cashier: false },
  { label: "Inventory", href: "/inventory", icon: Boxes, cashier: false },
  { label: "Customers", href: "/customers", icon: Contact, cashier: false },
  { label: "Staff", href: "/staff", icon: Users, cashier: true },
  { label: "Payroll", href: "/payroll", icon: HandCoins, cashier: false },
  // 13th month and last payslips (later COEs, contracts); managers only
  { label: "Documents", href: "/documents", icon: FileText, cashier: false },
  { label: "Settings", href: "/settings", icon: Settings, cashier: false },
  { label: "Help", href: "/help", icon: CircleHelp, cashier: false },
];

/** The links one role sees */
export function linksFor(role: Role): NavLink[] {
  return role === "manager" ? NAV_LINKS : NAV_LINKS.filter((link) => link.cashier);
}

/** Where "Back office" and the sidebar logo go for each role */
export const BACK_OFFICE_HOME: Record<Role, string> = {
  manager: "/dashboard",
  cashier: "/staff",
};

// A link is active on its own page and on any page under it
// (/transactions/daily keeps "Transactions" lit). "/" is the exception,
// otherwise it would be active on every page.
export function isLinkActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
