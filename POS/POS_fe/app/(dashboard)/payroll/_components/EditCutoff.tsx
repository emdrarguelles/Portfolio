"use client";
// EditCutoff (client): the Edit Cut-off panel at the top of Payroll →
// Cut-off, shown only while ?edit=cutoff is set (the "Edit Cut-off" button
// on the Payroll title row, EditCutoffButton). First the cut-off in force
// (and any change set for later), then the edit options. Twice a month (two start days, a pay day each) or once a month;
// the new pattern starts on a date picked from a list (after the last
// closed cut-off). History (n) lists every save. Rules:
// lib/cutoff-settings.ts; the server checks everything again
// (saveCutoffAction).
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { addDays, formatLongDay, formatShortDay } from "@/lib/date";
import {
  CUTOFF_KIND_LABEL,
  PAY_DAY_MAX,
  START_DAY_MAX,
  checkCutoffDraft,
  cutoffFor,
  describePattern,
  rulesAfter,
  startDates,
  type CutoffKind,
  type CutoffPattern,
  type CutoffRule,
} from "@/lib/cutoff-settings";
import { saveCutoffAction } from "../actions";
import styles from "./cutoff.module.css";

type EditCutoffProps = {
  rules: CutoffRule[];
  /** The pattern in force today (the form starts from it) */
  current: CutoffPattern;
  /** "Twice a month, 11–25 and 26–10 of the next month, paid on …" */
  currentText: string;
  /** Changes set to start later: "From Jan 11, 2027: …." */
  upcoming: string[];
  /** Saves, newest first */
  history: { head: string; lines: string[] }[];
  /** First date the new pattern may start on */
  earliest: string;
  /** Last date offered */
  latest: string;
  /** This page without ?edit=cutoff (Close) */
  closeHref: string;
};

const range = (max: number) => Array.from({ length: max }, (_, i) => i + 1);

const shortRange = (from: string, to: string) => `${formatShortDay(from)} – ${formatShortDay(to)}, ${to.slice(0, 4)}`;

export default function EditCutoff({
  rules,
  current,
  currentText,
  upcoming,
  history,
  earliest,
  latest,
  closeHref,
}: EditCutoffProps) {
  const router = useRouter();
  const [showHistory, setShowHistory] = useState(false);
  const [kind, setKind] = useState<CutoffKind>(current.kind);
  const [startA, setStartA] = useState(current.starts[0]);
  const [startB, setStartB] = useState(current.starts[1] ?? 26);
  const [payA, setPayA] = useState(current.payDays[0]);
  const [payB, setPayB] = useState(current.payDays[1] ?? 15);
  const [startsOn, setStartsOn] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const pattern: CutoffPattern =
    kind === "twice"
      ? { kind, starts: [startA, startB], payDays: [payA, payB] }
      : { kind, starts: [startA], payDays: [payA] };

  const dates = startDates(pattern, earliest, latest);
  const chosenStart = dates.includes(startsOn) ? startsOn : (dates[0] ?? "");
  const draft = { ...pattern, startsOn: chosenStart };
  const checked = checkCutoffDraft(draft);

  // What the new setting does around its start date
  const after = checked.ok ? rulesAfter(rules, checked.draft) : null;
  const preview =
    checked.ok && after
      ? {
          before: cutoffFor(addDays(checked.draft.startsOn, -1), after),
          first: cutoffFor(checked.draft.startsOn, after),
        }
      : null;

  const save = () => {
    setMessage(null);
    startTransition(async () => {
      const result = await saveCutoffAction(draft);
      setMessage(result.ok ? { ok: true, text: result.message } : { ok: false, text: result.error });
    });
  };

  const daySelect = (label: string, value: number, max: number, set: (n: number) => void) => (
    <label>
      <span className={styles.label}>{label}</span>
      <select className={styles.input} value={value} disabled={pending} onChange={(e) => set(Number(e.target.value))}>
        {range(max).map((d) => (
          <option key={d} value={d}>
            {d}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <div className={styles.cutoffSetting}>
      <p className={styles.cutoffLine}>
        <strong>Cut-off:</strong> {currentText}.
        {upcoming.map((line) => (
          <span key={line} className={styles.sub}>
            {line}
          </span>
        ))}
      </p>

      <form
        className={styles.cutoffForm}
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <div className={styles.cutoffGrid}>
          <label>
            <span className={styles.label}>Pay pattern</span>
            <select
              className={styles.input}
              value={kind}
              disabled={pending}
              onChange={(e) => setKind(e.target.value as CutoffKind)}
            >
              {(Object.keys(CUTOFF_KIND_LABEL) as CutoffKind[]).map((k) => (
                <option key={k} value={k}>
                  {CUTOFF_KIND_LABEL[k]}
                </option>
              ))}
            </select>
          </label>
          {kind === "twice" ? (
            <>
              {daySelect("First cut-off starts on day", startA, START_DAY_MAX, setStartA)}
              {daySelect("First cut-off is paid on day", payA, PAY_DAY_MAX, setPayA)}
              {daySelect("Second cut-off starts on day", startB, START_DAY_MAX, setStartB)}
              {daySelect("Second cut-off is paid on day", payB, PAY_DAY_MAX, setPayB)}
            </>
          ) : (
            <>
              {daySelect("Cut-off starts on day", startA, START_DAY_MAX, setStartA)}
              {daySelect("Paid on day", payA, PAY_DAY_MAX, setPayA)}
            </>
          )}
          <label>
            <span className={styles.label}>New cut-offs start on</span>
            <select
              className={styles.input}
              value={chosenStart}
              disabled={pending || dates.length === 0}
              onChange={(e) => setStartsOn(e.target.value)}
            >
              {dates.map((d) => (
                <option key={d} value={d}>
                  {formatLongDay(d)}
                </option>
              ))}
            </select>
          </label>
        </div>

        <p className={styles.hint}>
          Start days go up to {START_DAY_MAX}, so every month has them. A pay day later than a month&apos;s last day
          (e.g. 30 in February) means that month&apos;s last day. Cut-offs before the start date keep their dates, and
          closed cut-offs never change. Basic pay: twice a month = half the monthly rate; once a month = the whole
          monthly rate (SSS, PhilHealth and Pag-IBIG the same way).
        </p>

        {!checked.ok ? (
          <p className={styles.errorBox} role="alert">
            {dates.length === 0 ? "Pick start days first; no start date fits yet." : checked.error}
          </p>
        ) : (
          preview && (
            <p className={styles.done}>
              New: {describePattern(pattern)}. The first new cut-off is{" "}
              {shortRange(preview.first.from, preview.first.to)}, paid on {formatLongDay(preview.first.payDate)}. The
              cut-off before it is {shortRange(preview.before.from, preview.before.to)}, paid on{" "}
              {formatLongDay(preview.before.payDate)}.
            </p>
          )
        )}

        <div className={styles.cutoffButtons}>
          <button type="submit" className={styles.buttonPrimary} disabled={pending || !checked.ok}>
            {pending ? "Saving…" : "Save cut-off"}
          </button>
          <button
            type="button"
            className={styles.buttonSecondary}
            disabled={pending}
            onClick={() => router.replace(closeHref, { scroll: false })}
          >
            Close
          </button>
        </div>
      </form>

      {message && (
        <p className={message.ok ? styles.done : styles.errorBox} role={message.ok ? "status" : "alert"}>
          {message.text}
        </p>
      )}

      {history.length > 0 && (
        <div>
          <button
            type="button"
            className={styles.historyToggle}
            aria-expanded={showHistory}
            onClick={() => setShowHistory((s) => !s)}
          >
            History ({history.length})
          </button>
          {showHistory && (
            <ul className={styles.closeHistory}>
              {history.map((h, i) => (
                <li key={i}>
                  <strong>{h.head}:</strong> {h.lines.join(" ")}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
