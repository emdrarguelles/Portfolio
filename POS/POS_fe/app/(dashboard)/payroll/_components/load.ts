// Shared loader for Payroll → Schedules and Holidays (server only).
import { formatDateTime, getShopToday } from "@/lib/date";
import { readHolidays, readSchedules } from "@/lib/data/schedule";
import { listActiveStaff } from "@/lib/data/staff";
import type { ScheduleData } from "./ScheduleManager";

export async function loadScheduleData(): Promise<ScheduleData> {
  const [staff, schedules, holidays] = await Promise.all([listActiveStaff(), readSchedules(), readHolidays()]);
  const names = new Map(staff.map((s) => [s.id, s.name]));

  return {
    today: getShopToday(),
    staff: staff.map((s) => ({ id: s.id, name: s.name })),
    weeks: staff.map((s) => {
      const week = schedules.weeks.find((w) => w.staffId === s.id);
      return {
        staffId: s.id,
        days: week?.days ?? [null, null, null, null, null, null, null],
        saved: week ? `Saved ${formatDateTime(week.updatedAt)} by ${week.updatedBy.name}` : "Not set yet",
      };
    }),
    changes: schedules.changes
      .filter((c) => names.has(c.staffId))
      .sort((a, b) => a.date.localeCompare(b.date) || names.get(a.staffId)!.localeCompare(names.get(b.staffId)!))
      .map((c) => ({
        id: c.id,
        staffName: names.get(c.staffId)!,
        date: c.date,
        plan: c.plan,
        note: c.note,
        by: `${c.by.name}, ${formatDateTime(c.at)}`,
      })),
    holidays: holidays.map((h) => ({ date: h.date, name: h.name, type: h.type })),
  };
}
