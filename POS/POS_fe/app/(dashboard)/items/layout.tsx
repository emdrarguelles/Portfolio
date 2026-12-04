// Items layout (server): title, managers only (the menu hides it from
// cashiers; this checks too). One page, no tabs (developer, 2026-12-03).
import PageTitle from "@/components/header/PageTitle";
import { requireAdmin } from "@/lib/auth";

export default async function ItemsLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <>
      <PageTitle title="Items" />
      {children}
    </>
  );
}
