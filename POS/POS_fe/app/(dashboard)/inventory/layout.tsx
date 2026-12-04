// Inventory layout (server): title + tabs, then the tab's page. Everyone
// signed in opens Inventory (stock, Restock). Link Add-ons and Tips are
// for Super Admins and roles ticked for Inventory (Settings → Access
// Level); those pages check again.
import PageTitle from "@/components/header/PageTitle";
import { requireStaff } from "@/lib/auth";
import { readGrants } from "@/lib/data/permissions";
import { can } from "@/lib/permissions";
import TabNav from "@/components/ui/TabNav";

const TABS = [{ label: "Inventory", href: "/inventory" }];

const MANAGE_TABS = [
  ...TABS,
  { label: "Link Add-ons", href: "/inventory/link-add-ons" },
  { label: "Tips", href: "/inventory/tips" },
];

export default async function InventoryLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const me = await requireStaff();
  return (
    <>
      <PageTitle title="Inventory" />
      <TabNav tabs={can(me, await readGrants(), "inventory") ? MANAGE_TABS : TABS} />
      {children}
    </>
  );
}
