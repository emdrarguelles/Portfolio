"use client";
// ScheduleManager (client): Payroll → Schedules (usual week + changed days)
// and Payroll → Holidays (managers). `part` picks which one a page shows.
//   1. Usual week — one row per active staff member, Mon–Sun: a start time,
//      or Rest. Each row saves on its own ("Save week").
//   2. Changed days — change ONE date for one person: works from a time,
//      or rest day (cover a shift, swap a rest day), with an optional note.
//      Upcoming and recent changes are listed with Remove (the usual week
//      applies again).
//   3. Holidays — date, name, Regular / Special; Remove.
// Every change is checked again on the server (lib/schedule.ts).
import { useState, useTransition } from "react";
import { formatShortDay } from "@/lib/date";
import {
  formatTimeOfDay,
  HOLIDAY_LABEL,
  HOLIDAY_NAME_MAX,
  NOTE_MAX,
  WEEKDAYS,
  type DayPlan,
  type HolidayType,
} from "@/lib/schedule";
import {
  addHolidayAction,
  removeDayChangeAction,
  removeHolidayAction,
  saveUsualWeekAction,
  setDayChangeAction,
  type PayrollActionResult,
} from "../actions";
import PasteHolidays from "./PasteHolidays";
import styles from "./schedules.module.css";

export type ScheduleData = {
  today: string;
  staff: { id: string; name: string }[];
  weeks: { staffId: string; days: DayPlan[]; saved: string }[];
  changes: {
    id: string;
    staffName: string;
    date: string;
    plan: { start: string } | { rest: true };
    note: string;
    by: string;
  }[];
  holidays: { date: string; name: string; type: HolidayType }[];
};

type Message = { ok: boolean; text: string } | null;

const planText = (plan: DayPlan) =>
  !plan ? "Not set" : "rest" in plan ? "Rest day" : `From ${formatTimeOfDay(plan.start)}`;
const weekday = (date: string) => WEEKDAYS.find((w) => w.day === new Date(`${date}T00:00:00Z`).getUTCDay())!.short;

export default function ScheduleManager({ data, part }: { data: ScheduleData; part: "schedules" | "holidays" }) {
  const [message, setMessage] = useState<Message>(null);
  const [pending, startTransition] = useTransition();

  function run(action: () => Promise<PayrollActionResult>, after?: () => void) {
    setMessage(null);
    startTransition(async () => {
      const result = await action();
      setMessage(result.ok ? { ok: true, text: result.message } : { ok: false, text: result.error });
      if (result.ok) after?.();
    });
  }

  return (
    <div className={styles.page}>
      {message && (
        <p className={message.ok ? styles.done : styles.error} role={message.ok ? "status" : "alert"}>
          {message.text}
        </p>
      )}
      {part === "schedules" ? (
        <>
          <UsualWeeks data={data} pending={pending} run={run} />
          <DayChanges data={data} pending={pending} run={run} />
        </>
      ) : (
        <Holidays data={data} pending={pending} run={run} />
      )}
    </div>
  );
}

type SectionProps = {
  data: ScheduleData;
  pending: boolean;
  run: (action: () => Promise<PayrollActionResult>, after?: () => void) => void;
};

// ---------- 1. Usual week ----------

function UsualWeeks({ data, pending, run }: SectionProps) {
  return (
    <section className={styles.section}>
      <h2 className={styles.title}>Usual week</h2>
      <p className={styles.hint}>
        Each person&apos;s normal start time per day, or Rest. Payroll uses it for rest days and late minutes (5-minute
        grace). Change a single date below when someone covers a shift or swaps a rest day.
      </p>
      {data.staff.length === 0 ? (
        <p className={styles.hint}>No active staff yet.</p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Staff</th>
                {WEEKDAYS.map((w) => (
                  <th key={w.day}>{w.short}</th>
                ))}
                <th />
              </tr>
            </thead>
            <tbody>
              {data.weeks.map((week) => (
                <WeekRow
                  key={week.staffId}
                  name={data.staff.find((s) => s.id === week.staffId)!.name}
                  week={week}
                  pending={pending}
                  onSave={(days) => run(() => saveUsualWeekAction(week.staffId, days))}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function WeekRow({
  name,
  week,
  pending,
  onSave,
}: {
  name: string;
  week: ScheduleData["weeks"][number];
  pending: boolean;
  onSave: (days: DayPlan[]) => void;
}) {
  const [days, setDays] = useState<DayPlan[]>(week.days);
  const changed = JSON.stringify(days) !== JSON.stringify(week.days);
  const set = (i: number, plan: DayPlan) => setDays((prev) => prev.map((p, j) => (j === i ? plan : p)));

  return (
    <tr className={changed ? styles.rowChanged : undefined}>
      <th scope="row" className={styles.name}>
        {name}
        <span className={styles.saved}>{week.saved}</span>
      </th>
      {WEEKDAYS.map((w) => {
        const plan = days[w.day];
        const rest = plan !== null && "rest" in plan;
        return (
          <td key={w.day} className={styles.dayCell}>
            <input
              type="time"
              className={styles.time}
              aria-label={`${name}, ${w.long} start time`}
              disabled={rest}
              value={plan && "start" in plan ? plan.start : ""}
              onChange={(e) => set(w.day, e.target.value ? { start: e.target.value } : null)}
            />
            <label className={styles.rest}>
              <input
                type="checkbox"
                checked={rest}
                onChange={(e) => set(w.day, e.target.checked ? { rest: true } : null)}
              />
              Rest
            </label>
          </td>
        );
      })}
      <td>
        <button
          type="button"
          className={styles.buttonPrimary}
          disabled={pending || !changed}
          onClick={() => onSave(days)}
        >
          Save week
        </button>
      </td>
    </tr>
  );
}

// ---------- 2. Changed days ----------

function DayChanges({ data, pending, run }: SectionProps) {
  const [staffId, setStaffId] = useState("");
  const [date, setDate] = useState(data.today);
  const [kind, setKind] = useState<"work" | "rest">("work");
  const [start, setStart] = useState("");
  const [note, setNote] = useState("");

  // Recent (last 31 days) and upcoming changes
  const fromDay = new Date(`${data.today}T00:00:00Z`);
  fromDay.setUTCDate(fromDay.getUTCDate() - 31);
  const since = fromDay.toISOString().slice(0, 10);
  const shown = data.changes.filter((c) => c.date >= since);

  return (
    <section className={styles.section}>
      <h2 className={styles.title}>Changed days</h2>
      <p className={styles.hint}>
        One date for one person, e.g. covering another&apos;s shift on their rest day. It replaces the usual week for
        that date only.
      </p>
      <form
        className={styles.formRow}
        onSubmit={(e) => {
          e.preventDefault();
          run(
            () => setDayChangeAction(staffId, date, kind === "rest" ? { rest: true } : { start }, note),
            () => {
              setNote("");
              setStart("");
            },
          );
        }}
      >
        <label>
          <span className={styles.label}>Staff</span>
          <select className={styles.input} value={staffId} onChange={(e) => setStaffId(e.target.value)}>
            <option value="">Pick…</option>
            {data.staff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className={styles.label}>Date</span>
          <input type="date" className={styles.input} value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <fieldset className={styles.choice}>
          <legend className={styles.label}>That day</legend>
          <label>
            <input type="radio" checked={kind === "work"} onChange={() => setKind("work")} /> Works from
          </label>
          <input
            type="time"
            className={styles.time}
            aria-label="Start time that day"
            disabled={kind !== "work"}
            value={start}
            onChange={(e) => setStart(e.target.value)}
          />
          <label>
            <input type="radio" checked={kind === "rest"} onChange={() => setKind("rest")} /> Rest day
          </label>
        </fieldset>
        <label className={styles.grow}>
          <span className={styles.label}>Note (optional)</span>
          <input
            className={styles.input}
            maxLength={NOTE_MAX}
            placeholder="e.g. Covers Rovelyn's rest day"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        <button
          type="submit"
          className={styles.buttonPrimary}
          disabled={pending || !staffId || !date || (kind === "work" && !start)}
        >
          Save change
        </button>
      </form>

      {shown.length === 0 ? (
        <p className={styles.hint}>No changed days in the last month or coming up.</p>
      ) : (
        <ul className={styles.list}>
          {shown.map((c) => (
            <li key={c.id} className={c.date < data.today ? styles.past : undefined}>
              <span>
                <strong>
                  {weekday(c.date)} {formatShortDay(c.date)}
                </strong>{" "}
                · {c.staffName} · {planText(c.plan)}
                {c.note && <span className={styles.muted}> · {c.note}</span>}
                <span className={styles.muted}> (by {c.by})</span>
              </span>
              <button
                type="button"
                className={styles.buttonDanger}
                disabled={pending}
                onClick={() => run(() => removeDayChangeAction(c.id))}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// ---------- 3. Holidays ----------

function Holidays({ data, pending, run }: SectionProps) {
  const [date, setDate] = useState("");
  const [name, setName] = useState("");
  const [type, setType] = useState<HolidayType>("regular");
  const year = data.today.slice(0, 4);
  const shown = data.holidays.filter((h) => h.date >= `${Number(year) - 1}-12-01`);

  return (
    <section className={styles.section}>
      <h2 className={styles.title}>Holidays</h2>
      <p className={styles.hint}>
        Add each holiday as it&apos;s announced. Payroll shows it on everyone&apos;s day and sorts overtime by it
        (Regular ×2×1.3, Special ×1.3×1.3).
      </p>
      <div className={styles.pasteRow}>
        <PasteHolidays
          listed={data.holidays.map((h) => h.date)}
          defaultYear={Number(year)}
          pending={pending}
          run={run}
        />
      </div>
      <form
        className={styles.formRow}
        onSubmit={(e) => {
          e.preventDefault();
          run(
            () => addHolidayAction(date, name, type),
            () => {
              setDate("");
              setName("");
            },
          );
        }}
      >
        <label>
          <span className={styles.label}>Date</span>
          <input type="date" className={styles.input} value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label className={styles.grow}>
          <span className={styles.label}>Name</span>
          <input
            className={styles.input}
            maxLength={HOLIDAY_NAME_MAX}
            placeholder="e.g. Bonifacio Day"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label>
          <span className={styles.label}>Type</span>
          <select className={styles.input} value={type} onChange={(e) => setType(e.target.value as HolidayType)}>
            <option value="regular">Regular</option>
            <option value="special">Special</option>
          </select>
        </label>
        <button type="submit" className={styles.buttonPrimary} disabled={pending || !date || !name.trim()}>
          Add holiday
        </button>
      </form>

      {shown.length === 0 ? (
        <p className={styles.hint}>No holidays listed yet.</p>
      ) : (
        <ul className={styles.list}>
          {shown.map((h) => (
            <li key={h.date} className={h.date < data.today ? styles.past : undefined}>
              <span>
                <strong>
                  {weekday(h.date)} {formatShortDay(h.date)}, {h.date.slice(0, 4)}
                </strong>{" "}
                · {h.name} ·{" "}
                <span className={h.type === "regular" ? styles.tagRegular : styles.tagSpecial}>
                  {HOLIDAY_LABEL[h.type]}
                </span>
              </span>
              <button
                type="button"
                className={styles.buttonDanger}
                disabled={pending}
                onClick={() => {
                  if (window.confirm(`Remove ${h.name} (${h.date})?`)) run(() => removeHolidayAction(h.date));
                }}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
