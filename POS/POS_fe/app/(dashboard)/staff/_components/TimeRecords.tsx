"use client";
// TimeRecords (client): the shifts table on Staff → Time Records (managers).
// - "Add time record" (above the table): a record that was never clocked,
//   e.g. the tablet was off. Person, clock in, clock out and a reason; the
//   row then shows "Added, not clocked" with who, when and why.
// - "Fix times" opens a form under the row: change the clock-in or
//   clock-out, or add a missing clock-out.
// - "Remove" asks for a reason. The record stays listed, crossed out, with
//   who removed it, when and why, and its hours count nowhere.
// A reason is always required. The server checks everything again
// (addShiftAction / correctShiftAction / removeShiftAction).
// Hand-built table on purpose: it was moved to the shared DataTable and
// back (developer, 2026-12-03: this layout reads better here).
// Phones (under 600px, staff.module.css): each record is a card, the name
// on top, the other cells as labelled lines (data-label), the buttons at
// the bottom; Fix times / Remove open inside the card (2026-12-13).
import { Fragment, useState, useTransition } from "react";
import { REASON_MAX } from "@/lib/timeclock";
import { addShiftAction, correctShiftAction, removeShiftAction, type StaffActionResult } from "../actions";
import styles from "./staff.module.css";

export type TimeRecordRow = {
  id: string;
  name: string;
  /** The branch it was clocked in at */
  branch: string;
  /** Display text, Manila time */
  clockIn: string;
  /** null = still clocked in */
  clockOut: string | null;
  /** "8h 05m"; null while still clocked in */
  worked: string | null;
  /** "2026-12-03T08:02" for the datetime inputs */
  clockInInput: string;
  /** "" when there is no clock-out yet */
  clockOutInput: string;
  /** One line per past fix, oldest first */
  history: string[];
  /** "Dec 3, 2026, 9:00 AM: Ana added this record. Reason: …"; null = clocked normally */
  added: string | null;
  /** Same, for a removed record; null = not removed */
  removed: string | null;
};

type TimeRecordsProps = {
  rows: TimeRecordRow[];
  /** All branches: a Branch column */
  showBranch: boolean;
  /** Active staff, for "Add time record" */
  staff: { id: string; name: string }[];
  maxInput: string;
};

type Open = { id: string; kind: "fix" | "remove" } | null;

export default function TimeRecords({ rows, staff, maxInput, showBranch }: TimeRecordsProps) {
  const [open, setOpen] = useState<Open>(null);
  const [adding, setAdding] = useState(false);
  const [person, setPerson] = useState("");
  const [clockIn, setClockIn] = useState("");
  const [clockOut, setClockOut] = useState("");
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function reset() {
    setPerson("");
    setClockIn("");
    setClockOut("");
    setReason("");
    setMessage(null);
  }

  function startFix(row: TimeRecordRow) {
    setAdding(false);
    reset();
    setOpen({ id: row.id, kind: "fix" });
    setClockIn(row.clockInInput);
    setClockOut(row.clockOutInput);
  }

  function startRemove(row: TimeRecordRow) {
    setAdding(false);
    reset();
    setOpen({ id: row.id, kind: "remove" });
  }

  function startAdd() {
    setOpen(null);
    reset();
    setAdding(true);
  }

  function run(action: () => Promise<StaffActionResult>, onOk: () => void) {
    setMessage(null);
    startTransition(async () => {
      const result = await action();
      setMessage(result.ok ? { ok: true, text: result.message } : { ok: false, text: result.error });
      if (result.ok) onOk();
    });
  }

  const reasonInput = (label: string, placeholder: string) => (
    <label className={styles.reasonField}>
      <span className={styles.label}>{label}</span>
      <input
        className={styles.input}
        maxLength={REASON_MAX}
        placeholder={placeholder}
        required
        value={reason}
        onChange={(e) => setReason(e.target.value)}
      />
    </label>
  );

  const timeInput = (label: string, value: string, set: (v: string) => void, required: boolean) => (
    <label>
      <span className={styles.label}>{label}</span>
      <input
        type="datetime-local"
        className={styles.input}
        max={maxInput}
        required={required}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  );

  const actions = (submit: string, danger = false) => (
    <div className={styles.formActions}>
      <button type="submit" className={danger ? styles.buttonDanger : styles.buttonPrimary} disabled={pending}>
        {pending ? "Saving…" : submit}
      </button>
      <button
        type="button"
        className={styles.buttonSecondary}
        onClick={() => {
          setOpen(null);
          setAdding(false);
        }}
      >
        Cancel
      </button>
    </div>
  );

  return (
    <>
      {!adding && (
        <div className={styles.recordsBar}>
          <button type="button" className={styles.buttonSecondary} onClick={startAdd}>
            Add time record
          </button>
        </div>
      )}

      {adding && (
        <form
          className={`${styles.editForm} ${styles.addForm}`}
          onSubmit={(e) => {
            e.preventDefault();
            run(
              () => addShiftAction(person, clockIn, clockOut, reason),
              () => setAdding(false),
            );
          }}
        >
          <p className={styles.formTitle}>
            Add a time record that wasn&apos;t clocked. It will be marked &quot;Added, not clocked&quot;.
          </p>
          <label>
            <span className={styles.label}>Staff</span>
            <select className={styles.input} required value={person} onChange={(e) => setPerson(e.target.value)}>
              <option value="">Pick a person</option>
              {staff.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          {timeInput("Clock in", clockIn, setClockIn, true)}
          {timeInput("Clock out", clockOut, setClockOut, true)}
          {reasonInput("Reason (kept with the record)", "e.g. Tablet was off; worked 8:00 AM to 5:00 PM")}
          {actions("Add record")}
        </form>
      )}

      {message && (
        <p className={message.ok ? styles.done : styles.error} role={message.ok ? "status" : "alert"}>
          {message.text}
        </p>
      )}

      {rows.length === 0 ? (
        <p className={styles.empty}>Nobody clocked in on these dates, and nobody is clocked in now.</p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Staff</th>
                {showBranch && <th>Branch</th>}
                <th>Clock in</th>
                <th>Clock out</th>
                <th>Hours worked</th>
                <th>
                  <span className="sr-only">Fix or remove</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const gone = row.removed !== null;
                const editing = open?.id === row.id ? open.kind : null;
                return (
                  <Fragment key={row.id}>
                    <tr
                      className={`${styles.recordRow} ${gone ? styles.removedRow : ""} ${editing ? styles.recordOpen : ""}`}
                    >
                      <td className={styles.recordTitle}>
                        <span className={styles.recordName}>{row.name}</span>
                        {row.added && <span className={styles.changedTag}>Added, not clocked</span>}
                        {row.history.length > 0 && <span className={styles.changedTag}>Changed</span>}
                        {gone && <span className={styles.removedTag}>Removed</span>}
                        {(row.added || row.history.length > 0 || gone) && (
                          <ul className={styles.history}>
                            {row.added && <li>{row.added}</li>}
                            {row.history.map((line, i) => (
                              <li key={i}>{line}</li>
                            ))}
                            {row.removed && <li>{row.removed}</li>}
                          </ul>
                        )}
                      </td>
                      {showBranch && <td data-label="Branch">{row.branch}</td>}
                      <td className={styles.recordTime} data-label="Clock in">
                        {row.clockIn}
                      </td>
                      <td className={styles.recordTime} data-label="Clock out">
                        {row.clockOut ?? (gone ? "—" : <span className={styles.open}>Still clocked in</span>)}
                      </td>
                      <td className={styles.recordTime} data-label="Hours worked">
                        {row.worked ?? "—"}
                      </td>
                      <td className={styles.recordButtons}>
                        {!gone && editing === null && (
                          <div className={styles.rowButtons}>
                            <button type="button" className={styles.buttonSmall} onClick={() => startFix(row)}>
                              {row.clockOut ? "Fix times" : "Fix / add clock-out"}
                            </button>
                            <button type="button" className={styles.buttonSmallDanger} onClick={() => startRemove(row)}>
                              Remove
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                    {editing === "fix" && (
                      <tr className={styles.editRow}>
                        <td colSpan={showBranch ? 6 : 5}>
                          <form
                            className={styles.editForm}
                            onSubmit={(e) => {
                              e.preventDefault();
                              run(
                                () => correctShiftAction(row.id, clockIn, clockOut, reason),
                                () => setOpen(null),
                              );
                            }}
                          >
                            {timeInput("Clock in", clockIn, setClockIn, true)}
                            {timeInput(
                              `Clock out${row.clockOut ? "" : " (leave empty if still working)"}`,
                              clockOut,
                              setClockOut,
                              row.clockOut !== null,
                            )}
                            {reasonInput("Reason (kept with the change)", "e.g. Forgot to clock out; left at 6:00 PM")}
                            {actions("Save change")}
                          </form>
                        </td>
                      </tr>
                    )}
                    {editing === "remove" && (
                      <tr className={styles.editRow}>
                        <td colSpan={showBranch ? 6 : 5}>
                          <form
                            className={styles.editForm}
                            onSubmit={(e) => {
                              e.preventDefault();
                              run(
                                () => removeShiftAction(row.id, reason),
                                () => setOpen(null),
                              );
                            }}
                          >
                            <p className={styles.formTitle}>
                              Remove {row.name}&apos;s record from {row.clockIn}? It stays listed here, crossed out, but
                              its hours won&apos;t count on the Staff page or in Payroll.
                              {row.clockOut === null && ` ${row.name} will show as clocked out.`}
                            </p>
                            {reasonInput("Reason (kept with the record)", "e.g. Clocked in on the wrong name")}
                            {actions("Remove record", true)}
                          </form>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
