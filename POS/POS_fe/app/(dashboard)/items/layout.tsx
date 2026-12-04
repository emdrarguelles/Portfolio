// Items layout (server): title, managers only (the menu hides it from
// cashiers; this checks too). One page, no tabs (developer, 2026-12-03).
import PageTitle from "@/components/header/PageTitle";
import { requireManager } from "@/lib/auth";

export default async function ItemsLayout({ children }: { children: React.ReactNode }) {
  await requireManager();
  return (
    <>
      <PageTitle title="Items" />
      {children}
    </>
  );
}
