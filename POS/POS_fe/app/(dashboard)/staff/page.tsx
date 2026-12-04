// /staff (server): one card per active staff member. A day strip at the top
// (?day=…&end=…, default today) picks the day; each card shows that day's
// hours worked, first In and last Out. Today is the only day people clock
// in or out: tap your card and enter your own PIN. Earlier days are for
// looking only. Cashiers land here after signing in. Managers also get a
// date range (?from=…&to=…, default today) with Download CSV (staff hours,
// /staff/export) at the top. The title and tabs come from staff/layout.tsx.
import NoBranchNotice from "@/components/branch/NoBranchNotice";
import { requireStaff } from "@/lib/auth";
import { readTabletBranch } from "@/lib/data/branches";
import { parseDateRange, type RawSearchParams } from "@/lib/date-range";
import { listClockStatus, listDayWork } from "@/lib/data/timeclock";
import { formatShortDateTime, getShopToday } from "@/lib/date";
import { clockTimeLabel, formatHoursMins, pickStripDays } from "@/lib/timeclock";
import DownloadHours from "./_components/DownloadHours";
import FreshOnShow from "./_components/FreshOnShow";
import StaffGrid, { type StaffCardData } from "./_components/StaffGrid";
import WeekDayTabs from "./_components/WeekDayTabs";

export const metadata = { title: "Staff" };

type PageProps = { searchParams: Promise<RawSearchParams> };

export default async function StaffPage({ searchParams }: PageProps) {
  const me = await requireStaff();
  const now = new Date();
  const today = getShopToday(now);
  const params = await searchParams;
  const { day, end } = pickStripDays(params.day, params.end, today);
  const isToday = day === today;
  // No branch on this tablet: cards look-only until one is picked
  const branch = await readTabletBranch();
  // Managers' download dates; kept when a day is picked on the strip
  const range = me.role === "manager" ? parseDateRange(params, today) : null;

  // Labels are made here, so the server and the tablet agree on "today"
  const dated = (iso: string | null | undefined) => (iso ? formatShortDateTime(iso) : null);
  const dayCards = await listDayWork(day, now);
  const work = new Map(dayCards.map(({ staff, work: w }) => [staff.id, w]));
  const hoursOf = (id: string) => {
    const w = work.get(id);
    return { hours: formatHoursMins(w?.minutes ?? 0), stillIn: w?.open ?? false };
  };

  let cards: StaffCardData[];
  if (isToday) {
    cards = (await listClockStatus(now)).map(({ staff, clockedInSince, cardShift }) => ({
      id: staff.id,
      name: staff.name,
      role: staff.role,
      inSince: clockedInSince ? clockTimeLabel(clockedInSince, now) : null,
      // Always with the date: "Dec 3, 8:02 AM"
      timeIn: dated(cardShift?.clockIn),
      timeOut: dated(cardShift?.clockOut),
      ...hoursOf(staff.id),
    }));
  } else {
    cards = dayCards.map(({ staff, work: w }) => ({
      id: staff.id,
      name: staff.name,
      role: staff.role,
      inSince: null,
      timeIn: dated(w.firstIn),
      timeOut: dated(w.lastOut),
      ...hoursOf(staff.id),
    }));
  }

  return (
    <>
      <FreshOnShow />
      {range && <DownloadHours {...range} today={today} />}
      <WeekDayTabs day={day} end={end} today={today} keep={range ?? undefined} />
      {!branch && <NoBranchNotice isManager={me.role === "manager"} what="Clocking in and out" />}
      <StaffGrid cards={cards} readOnly={!isToday || !branch} />
    </>
  );
}
