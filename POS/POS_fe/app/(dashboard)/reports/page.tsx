import PageTitle from "@/components/header/PageTitle";
import { requirePermission } from "@/lib/auth";

export const metadata = { title: "Reports" };

// Managers only: a cashier who types the address is sent to the Register
export default async function ReportsPage() {
  await requirePermission("reports");
  return (
    <>
      <PageTitle title="Reports" />
      <div className="stub">Reports</div>
    </>
  );
}
