// /payroll/schedules (server): Payroll → Schedules, managers only.
//   - Usual week: per active staff member, a start time or rest day per weekday
//   - Changed days: one date for one person (cover a shift, swap a rest day)
// (Holidays: /payroll/holidays, same data loader.)
// Payroll (next step) reads these: Rest Day from the schedule, late minutes
// from the start time, OT kind from the holiday type.
import { requireManager } from "@/lib/auth";
import ScheduleManager from "../_components/ScheduleManager";
import { loadScheduleData } from "../_components/load";

export const metadata = { title: "Schedules" };

export default async function SchedulesPage() {
  await requireManager();
  return <ScheduleManager data={await loadScheduleData()} part="schedules" />;
}
