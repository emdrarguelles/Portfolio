// WeekDayTabs (server): the Staff page's day strip
// ("SUN 22 · MON 23 · … · THU 3"). 12 days ending at `end`; ‹ and › move the
// strip a week back / forward (never past today). Each day is a link
// (?day=…&end=…), so refresh and Back keep the chosen day. Today is the
// default and the only day people clock in on. `keep` carries the
// managers' download dates (?from=…&to=…) so picking a day doesn't reset them.
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { addDays } from "@/lib/date";
import { STRIP_DAYS } from "@/lib/timeclock";
import styles from "./staff.module.css";

const SHOWN = STRIP_DAYS;
const DAY = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

type WeekDayTabsProps = {
  /** The chosen day, "YYYY-MM-DD" */
  day: string;
  /** Last day on the strip */
  end: string;
  today: string;
  /** Other URL params to keep, e.g. { from, to } */
  keep?: Record<string, string>;
};

export default function WeekDayTabs({ day, end, today, keep = {} }: WeekDayTabsProps) {
  const href = (d: string, e: string) => `/staff?${new URLSearchParams({ day: d, end: e, ...keep })}`;
  const days = Array.from({ length: SHOWN }, (_, i) => addDays(end, i - SHOWN + 1));
  const back = addDays(end, -7);
  const forward = addDays(end, 7) > today ? today : addDays(end, 7);
  const label = (d: string) => `${DAY[new Date(`${d}T00:00:00Z`).getUTCDay()]} ${Number(d.slice(8))}`;

  return (
    <nav className={styles.dayStrip} aria-label="Pick a day">
      <Link className={styles.dayArrow} href={href(day, back)} aria-label="A week earlier" scroll={false}>
        <ChevronLeft size={18} aria-hidden="true" />
      </Link>
      <div className={styles.dayList}>
        {days.map((d) => (
          <Link
            key={d}
            href={href(d, end)}
            scroll={false}
            aria-current={d === day ? "date" : undefined}
            className={d === day ? `${styles.dayTab} ${styles.dayTabOn}` : styles.dayTab}
          >
            {label(d)}
            {d === today && <span className={styles.dayToday}>Today</span>}
          </Link>
        ))}
      </div>
      {end < today ? (
        <Link className={styles.dayArrow} href={href(day, forward)} aria-label="A week later" scroll={false}>
          <ChevronRight size={18} aria-hidden="true" />
        </Link>
      ) : (
        <span className={`${styles.dayArrow} ${styles.dayArrowOff}`} aria-hidden="true">
          <ChevronRight size={18} />
        </span>
      )}
    </nav>
  );
}
