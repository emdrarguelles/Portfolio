// Inventory layout (server): title + tabs, then the tab's page.
import PageTitle from "@/components/header/PageTitle";
import { requirePermission } from "@/lib/auth";
import TabNav from "@/components/ui/TabNav";

const TABS = [
  { label: "Inventory", href: "/inventory" },
  { label: "Link Ingredients", href: "/inventory/link-ingredients" },
  { label: "Tips", href: "/inventory/tips" },
];

// Managers only, for every page in Inventory (pages that read or change
// data check again themselves)
export default async function InventoryLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requirePermission("inventory");
  return (
    <>
      <PageTitle title="Inventory" />
      <TabNav tabs={TABS} />
      {children}
    </>
  );
}
