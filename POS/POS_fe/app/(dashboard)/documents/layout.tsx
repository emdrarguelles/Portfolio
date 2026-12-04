// Documents layout (server): title, managers only (the menu hides it from
// cashiers; this checks too). No tabs: the page picks the document type
// from a dropdown (developer, 2026-12-03). See page.tsx.
import PageTitle from "@/components/header/PageTitle";
import { requireManager } from "@/lib/auth";

export default async function DocumentsLayout({ children }: { children: React.ReactNode }) {
  await requireManager();
  return (
    <>
      <PageTitle title="Documents" />
      {children}
    </>
  );
}
