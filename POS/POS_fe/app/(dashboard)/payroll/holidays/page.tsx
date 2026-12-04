// /payroll/holidays (server): Payroll → Holidays, managers only. Date + name
// + Regular / Special; add one, paste a table, or (soon) read a screenshot.
import { requireManager } from "@/lib/auth";
import ScheduleManager from "../_components/ScheduleManager";
import { loadScheduleData } from "../_components/load";

export const metadata = { title: "Holidays" };

export default async function HolidaysPage() {
  await requireManager();
  return <ScheduleManager data={await loadScheduleData()} part="holidays" />;
}
