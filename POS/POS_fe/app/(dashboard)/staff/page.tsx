// /staff (server): one card per active staff member. A day strip at the top
// (this week by default, ?day=…&week=…; WeekDayTabs) picks the day; each card shows that day's
// hours worked, first In and last Out. Today is the only day people clock
// in or out: tap your card and enter your own PIN. Earlier days are for
// looking only. Cashiers land here after signing in. Managers also get a
// date range (?from=…&to=…, default this week so far; once picked, the
// strip shows those days) with Download CSV (staff hours,
// /staff/export) at the top. The title and tabs come from staff/layout.tsx.
import { can } from "@/lib/permissions";
import { readGrants } from "@/lib/data/permissions";
import { hasHomeBranch, worksAt, type StaffMember } from "@/lib/staff-rules";
import NoBranchNotice from "@/components/branch/NoBranchNotice";
import { requireStaff } from "@/lib/auth";
import { readBranchView, readTabletBranch } from "@/lib/data/branches";
import { branchViewOptions, picksBranch } from "@/lib/branch-view";
import { parseDateRange, type RawSearchParams } from "@/lib/date-range";
import { listClockStatus, listDayWork } from "@/lib/data/timeclock";
import { formatShortDateTime, getShopToday } from "@/lib/date";
import { clockTimeLabel, formatHoursMins, pickDayStrip, rangePicked, weekSoFar } from "@/lib/timeclock";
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
  // Download dates (Super Admin, or a role ticked for staff hours). Not
  // picked yet: this week so far, and the strip shows the week. Picked
  // (?from / ?to): the strip shows those days.
  const mayDownload = can(me, await readGrants(), "staffHours");
  const picked = mayDownload && rangePicked(params.from, params.to);
  const range = mayDownload ? (picked ? parseDateRange(params, today) : weekSoFar(today)) : null;
  const strip = pickDayStrip(params.day, params.week, today, picked ? range : null);
  const day = strip.day;
  const isToday = day === today;
  // No branch on this tablet: cards look-only until one is picked
  const branch = await readTabletBranch();
  const hoursView = range ? await readBranchView(params.branch, me) : null;
  // This branch's people (home branch here, Super Admins, no home branch yet), plus anyone who worked that day / is clocked in
  const shows = (person: StaffMember, worked: boolean) => !branch || worked || worksAt(person, branch.id);
  const noHome = (person: StaffMember) => hasHomeBranch(person.role) && person.homeBranchId === null;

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
    cards = (await listClockStatus(now))
      .filter(({ staff, clockedInSince, cardShift }) => shows(staff, clockedInSince !== null || cardShift !== null))
      .map(({ staff, clockedInSince, cardShift }) => ({
        id: staff.id,
        name: staff.name,
        role: staff.role,
        noHome: noHome(staff),
        inSince: clockedInSince ? clockTimeLabel(clockedInSince, now) : null,
        // Always with the date: "Dec 3, 8:02 AM"
        timeIn: dated(cardShift?.clockIn),
        timeOut: dated(cardShift?.clockOut),
        ...hoursOf(staff.id),
      }));
  } else {
    cards = dayCards
      .filter(({ staff, work: w }) => shows(staff, w.minutes > 0 || w.open))
      .map(({ staff, work: w }) => ({
        id: staff.id,
        name: staff.name,
        role: staff.role,
        noHome: noHome(staff),
        inSince: null,
        timeIn: dated(w.firstIn),
        timeOut: dated(w.lastOut),
        ...hoursOf(staff.id),
      }));
  }

  return (
    <>
      <FreshOnShow />
      {range && hoursView && hoursView.view !== null && (
        <DownloadHours
          {...range}
          today={today}
          picked={picked}
          branch={String(hoursView.view)}
          branchOptions={picksBranch(me) ? branchViewOptions(hoursView.branches, hoursView.tabletBranchId) : null}
        />
      )}
      <WeekDayTabs strip={strip} today={today} keep={picked && range ? range : undefined} />
      {!branch && <NoBranchNotice isAdmin={me.role === "admin"} what="Clocking in and out" />}
      <StaffGrid cards={cards} readOnly={!isToday || !branch} />
    </>
  );
}
