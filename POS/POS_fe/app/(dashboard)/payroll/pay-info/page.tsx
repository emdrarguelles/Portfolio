// /payroll/pay-info (server): Payroll → Pay info, managers only (the layout
// checks; this checks too). One row per active staff member: full name for
// the payslip, position, monthly rate (+ daily rate for checking), and the
// monthly SSS / PhilHealth / Pag-IBIG amounts. Every save is listed under
// the person. Rules: lib/pay-info.ts. P5b uses these for the payslip numbers.
import { requireManager } from "@/lib/auth";
import { readPayInfo } from "@/lib/data/pay-info";
import { listActiveStaff } from "@/lib/data/staff";
import { formatDateTime } from "@/lib/date";
import { payChangeText } from "@/lib/pay-info";
import PayInfoTable, { type PayInfoRow } from "../_components/PayInfoTable";

export const metadata = { title: "Pay info" };

export default async function PayInfoPage() {
  await requireManager();
  const [staff, pay] = await Promise.all([listActiveStaff(), readPayInfo()]);
  const rows: PayInfoRow[] = staff.map((person) => {
    const info = pay.find((p) => p.staffId === person.id) ?? null;
    return {
      staffId: person.id,
      name: person.name,
      fields: info && {
        fullName: info.fullName,
        position: info.position,
        monthlyRate: info.monthlyRate,
        sss: info.sss,
        philhealth: info.philhealth,
        pagibig: info.pagibig,
      },
      // Newest first
      history: (info?.history ?? [])
        .slice()
        .reverse()
        .map((e) => `${formatDateTime(e.at)}, ${e.by.name}: ${e.changes.map(payChangeText).join("; ")}`),
    };
  });
  return <PayInfoTable rows={rows} />;
}
