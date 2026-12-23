"use client";
// PasteHolidays (client): Payroll → Holidays → "Add from a website".
// The manager opens their holiday page (e.g. officeholidays.com → Cebu) and
// either copies the table and pastes it, or — when the site won't let them
// copy — takes a SCREENSHOT and reads it here. Reading uses tesseract.js
// (text recognition) inside the browser: the picture never leaves the
// device; the first time, the reader's engine and English data download
// (a few MB) and are then cached. What it reads goes into the same box, so
// misread words can be fixed by hand before the preview. The POS never
// fetches the holiday site itself: its terms forbid automated collection.
//
// Preview before anything is added: each row's Regular / Special comes from
// the page's comment; "Special Working day" / "Not a public holiday" rows
// come unticked (not a day off); rows whose comment doesn't say need a pick;
// dates already listed are shown and skipped. Add adds the ticked rows.
import { useMemo, useState } from "react";
import { formatShortDay } from "@/lib/date";
import { ocrToHolidayTable, parseHolidayPaste, WEEKDAYS, type HolidayType } from "@/lib/schedule";
import { addHolidaysAction, type PayrollActionResult } from "../actions";
import styles from "./schedules.module.css";

type PasteHolidaysProps = {
  /** Dates already in the holiday list */
  listed: string[];
  defaultYear: number;
  pending: boolean;
  run: (action: () => Promise<PayrollActionResult>, after?: () => void) => void;
};

type Choice = { tick: boolean; type: HolidayType | "" };

const weekday = (date: string) => WEEKDAYS.find((w) => w.day === new Date(`${date}T00:00:00Z`).getUTCDay())!.short;

export default function PasteHolidays({ listed, defaultYear, pending, run }: PasteHolidaysProps) {
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(String(defaultYear));
  const [text, setText] = useState("");
  const [choices, setChoices] = useState<Record<string, Choice>>({});
  // Screenshot reading: progress text while busy, or a problem
  const [reading, setReading] = useState<string | null>(null);
  const [readProblem, setReadProblem] = useState<string | null>(null);

  async function readScreenshot(file: File) {
    setReadProblem(null);
    setReading("Getting the reader ready (the first time downloads a few MB)…");
    try {
      const { createWorker } = await import("tesseract.js");
      const worker = await createWorker("eng", 1, {
        logger: (m) => {
          if (m.status === "recognizing text") setReading(`Reading the picture… ${Math.round(m.progress * 100)}%`);
        },
      });
      const { data } = await worker.recognize(file);
      await worker.terminate();
      const table = ocrToHolidayTable(data.text);
      if (!table) {
        setReadProblem(
          "No holiday rows could be read from that picture. Use a clear screenshot of the table (Day, Date, Holiday Name, Type, Comments).",
        );
      } else {
        setText(table);
        setChoices({});
      }
    } catch {
      setReadProblem(
        "The picture could not be read. Check the internet connection the first time (the reader downloads its data), then try again.",
      );
    } finally {
      setReading(null);
    }
  }

  const rows = useMemo(() => parseHolidayPaste(text, Number(year)), [text, year]);
  const listedSet = useMemo(() => new Set(listed), [listed]);

  // Starting choice per row (until the manager changes it)
  const choiceOf = (r: (typeof rows)[number]): Choice =>
    choices[r.date] ?? { tick: !r.notDayOff && !listedSet.has(r.date), type: r.type ?? "" };

  const ticked = rows.filter((r) => !listedSet.has(r.date) && choiceOf(r).tick);
  const missingType = ticked.filter((r) => !choiceOf(r).type).length;

  if (!open) {
    return (
      <button type="button" className={styles.buttonSecondary} onClick={() => setOpen(true)}>
        Add holidays from a website (paste or screenshot)…
      </button>
    );
  }

  return (
    <div className={styles.paste}>
      <p className={styles.hint}>
        Open your holiday page (e.g. officeholidays.com → Philippines → Cebu). Copy the holiday table and paste it
        below, or take a screenshot of the table and use <strong>Read a screenshot</strong>. Check the rows (a
        screenshot can be misread: fix the text in the box if needed). Nothing is added until you press Add.
      </p>
      <div className={styles.formRow}>
        <label>
          <span className={styles.label}>Year</span>
          <input
            className={styles.input}
            inputMode="numeric"
            maxLength={4}
            style={{ width: 90 }}
            value={year}
            onChange={(e) => {
              setYear(e.target.value.replace(/\D/g, ""));
              setChoices({});
            }}
          />
        </label>
        <label className={styles.buttonSecondary} aria-disabled={reading !== null}>
          Read a screenshot…
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            disabled={reading !== null}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = ""; // the same picture can be picked again
              if (file) void readScreenshot(file);
            }}
          />
        </label>
        <button
          type="button"
          className={styles.buttonSecondary}
          onClick={() => {
            setOpen(false);
            setText("");
            setChoices({});
            setReadProblem(null);
          }}
        >
          Close
        </button>
      </div>
      {reading && (
        <p className={styles.reading} role="status">
          {reading}
        </p>
      )}
      {readProblem && (
        <p className={styles.error} role="alert">
          {readProblem}
        </p>
      )}
      <textarea
        className={styles.pasteBox}
        rows={5}
        placeholder={"Paste the table here, e.g.\nThursday\tJan 01\tNew Year's Day\tNational Holiday\tRegular holiday"}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setChoices({});
        }}
      />

      {text.trim() && rows.length === 0 && (
        <p className={styles.error}>
          No holidays could be read. Copy the whole table (with the dates, like &quot;Jan 01&quot;) and check the year.
        </p>
      )}

      {rows.length > 0 && (
        <>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Add</th>
                  <th>Date</th>
                  <th>Holiday</th>
                  <th>Type</th>
                  <th>From the page</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const isListed = listedSet.has(r.date);
                  const c = choiceOf(r);
                  const set = (changes: Partial<Choice>) =>
                    setChoices((prev) => ({ ...prev, [r.date]: { ...c, ...changes } }));
                  return (
                    <tr key={r.date} className={isListed || !c.tick ? styles.past : undefined}>
                      <td>
                        <input
                          type="checkbox"
                          aria-label={`Add ${r.name}`}
                          disabled={isListed}
                          checked={!isListed && c.tick}
                          onChange={(e) => set({ tick: e.target.checked })}
                        />
                      </td>
                      <td className={styles.left}>
                        {weekday(r.date)} {formatShortDay(r.date)}
                      </td>
                      <td className={styles.left}>{r.name}</td>
                      <td>
                        {isListed ? (
                          <span className={styles.muted}>Already listed</span>
                        ) : (
                          <select
                            className={!c.type && c.tick ? `${styles.input} ${styles.needsPick}` : styles.input}
                            aria-label={`${r.name}: Regular or Special`}
                            value={c.type}
                            onChange={(e) => set({ type: e.target.value as HolidayType | "" })}
                          >
                            <option value="">Pick…</option>
                            <option value="regular">Regular</option>
                            <option value="special">Special</option>
                          </select>
                        )}
                      </td>
                      <td className={`${styles.left} ${styles.muted}`}>
                        {r.notDayOff ? "Not a day off · " : ""}
                        {r.note || "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className={styles.formRow} style={{ marginTop: 10 }}>
            <button
              type="button"
              className={styles.buttonPrimary}
              disabled={pending || ticked.length === 0 || missingType > 0}
              onClick={() =>
                run(
                  () => addHolidaysAction(ticked.map((r) => ({ date: r.date, name: r.name, type: choiceOf(r).type }))),
                  () => {
                    setText("");
                    setChoices({});
                    setOpen(false);
                  },
                )
              }
            >
              Add {ticked.length} holiday{ticked.length === 1 ? "" : "s"}
            </button>
            {missingType > 0 && (
              <span className={styles.pickNote}>
                Pick Regular or Special for {missingType} ticked row{missingType === 1 ? "" : "s"} (the page
                doesn&apos;t say).
              </span>
            )}
          </div>
        </>
      )}
    </div>
  );
}
