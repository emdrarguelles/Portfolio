// Payroll layout (server): title + tabs, managers only (the menu hides it
// from cashiers; this checks too).
//   Cut-off   — every day per person for a pay period (P3)
//   Pay info  — full name, position, monthly rate, SSS / PhilHealth / Pag-IBIG (P5a)
//   Schedules — usual week + changed days
//   Holidays  — Regular / Special list (paste or screenshot import)
import PageTitle from "@/components/header/PageTitle";
import TabNav from "@/components/ui/TabNav";
import { requireManager } from "@/lib/auth";

const TABS = [
  { label: "Cut-off", href: "/payroll" },
  { label: "Pay info", href: "/payroll/pay-info" },
  { label: "Schedules", href: "/payroll/schedules" },
  { label: "Holidays", href: "/payroll/holidays" },
];

export default async function PayrollLayout({ children }: { children: React.ReactNode }) {
  await requireManager();
  return (
    <>
      <PageTitle title="Payroll" />
      <TabNav tabs={TABS} />
      {children}
    </>
  );
}
