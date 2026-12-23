// WeekDayTabs (server): the Staff page's day strip (rules: pickDayStrip in
// lib/timeclock.ts). Default: one week, Sunday to Saturday
// ("SUN 13 · MON 14 · … · SAT 19"); days after today are greyed and can't
// be picked; ‹ and › move a week (never past this week). When a manager has
// picked a date range, the strip shows those days instead (wrapping onto
// more rows, at most 31: the last ones, with a note) and no arrows. Each day
// is a link (?day=…&week=…), so refresh and Back keep it. Today is the only
// day people clock in on. `keep` carries a picked range (?from=…&to=…).
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { DayStrip } from "@/lib/timeclock";
import { STRIP_MAX_DAYS } from "@/lib/timeclock";
import styles from "./staff.module.css";

const DAY = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

type WeekDayTabsProps = {
  strip: DayStrip;
  today: string;
  /** A picked range to keep in the links, e.g. { from, to }; empty in week mode */
  keep?: Record<string, string>;
};

export default function WeekDayTabs({ strip, today, keep = {} }: WeekDayTabsProps) {
  const rangeMode = strip.back === null && strip.forward === null && Object.keys(keep).length > 0;
  const week = strip.days[0];
  const href = (params: Record<string, string>) => `/staff?${new URLSearchParams({ ...params, ...keep })}`;
  const dayHref = (d: string) => href(rangeMode ? { day: d } : { day: d, week });
  const label = (d: string) => `${DAY[new Date(`${d}T00:00:00Z`).getUTCDay()]} ${Number(d.slice(8))}`;

  return (
    <>
      <nav className={styles.dayStrip} aria-label="Pick a day">
        {strip.back && (
          <Link
            className={styles.dayArrow}
            href={href({ week: strip.back })}
            aria-label="A week earlier"
            scroll={false}
          >
            <ChevronLeft size={18} aria-hidden="true" />
          </Link>
        )}
        <div className={rangeMode ? `${styles.dayList} ${styles.dayListWrap}` : styles.dayList}>
          {strip.days.map((d) =>
            d > today ? (
              // After today: shown so the week is whole, but nothing to pick yet
              <span key={d} className={`${styles.dayTab} ${styles.dayTabLater}`} aria-disabled="true">
                {label(d)}
              </span>
            ) : (
              <Link
                key={d}
                href={dayHref(d)}
                scroll={false}
                aria-current={d === strip.day ? "date" : undefined}
                className={d === strip.day ? `${styles.dayTab} ${styles.dayTabOn}` : styles.dayTab}
              >
                {label(d)}
                {d === today && <span className={styles.dayToday}>Today</span>}
              </Link>
            ),
          )}
        </div>
        {!rangeMode &&
          (strip.forward ? (
            <Link
              className={styles.dayArrow}
              href={href({ week: strip.forward })}
              aria-label="A week later"
              scroll={false}
            >
              <ChevronRight size={18} aria-hidden="true" />
            </Link>
          ) : (
            <span className={`${styles.dayArrow} ${styles.dayArrowOff}`} aria-hidden="true">
              <ChevronRight size={18} />
            </span>
          ))}
      </nav>
      {strip.cut && (
        <p className={styles.stripNote}>The strip shows the last {STRIP_MAX_DAYS} days. Download CSV has them all.</p>
      )}
    </>
  );
}
