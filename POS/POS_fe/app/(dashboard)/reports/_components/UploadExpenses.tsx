"use client";
// UploadExpenses (client): Reports → Other expenses → Upload file
// (decision 0040). Pick a CSV (utak's expense tracker, or a sheet with
// Date, Name, Amount) and the branch (or Whole business) the whole file
// goes to; a preview lists every row with a tick box and its status
// (lib/expense-import.ts): Will be added (ticked), Deposit / Already added
// (unticked, may be ticked), Can't be added (reason). "Add N expenses"
// saves the ticked rows as one upload; the server checks every row again.
// The file is read here in the browser; only the ticked rows are sent.
import { useMemo, useState, useTransition } from "react";
import { formatPeso } from "@/lib/format";
import { canTick, IMPORT_MAX_BYTES, previewImport, tickedByDefault, type ImportRow } from "@/lib/expense-import";
import { OTHER_SECTION_ID, WHOLE_BUSINESS, WHOLE_BUSINESS_LABEL, type ExpenseSection } from "@/lib/other-expenses";
import { importOtherExpensesAction } from "../actions";
import styles from "./reports.module.css";

const STATUS_LABEL: Record<ImportRow["status"], string> = {
  add: "Will be added",
  deposit: "Deposit: left out unless ticked",
  duplicate: "Already added: left out unless ticked",
  problem: "Can't be added",
};

export default function UploadExpenses({
  branches,
  defaultBranch,
  today,
  existingKeys,
  sections,
  onDone,
}: {
  branches: { value: string; label: string }[];
  defaultBranch: string;
  today: string;
  /** duplicateKey()s of expenses already saved */
  existingKeys: string[];
  /** Reports → Expenses: a section box for the whole file (decision 0041); missing = no box (Other) */
  sections?: ExpenseSection[];
  onDone: (message: { ok: boolean; text: string }) => void;
}) {
  const [branch, setBranch] = useState(defaultBranch);
  const [section, setSection] = useState(OTHER_SECTION_ID);
  const [file, setFile] = useState<{ name: string; text: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ticked, setTicked] = useState<Set<number>>(new Set());
  const [pending, start] = useTransition();
  const existing = useMemo(() => new Set(existingKeys), [existingKeys]);
  const branchIds = useMemo(() => branches.map((b) => Number(b.value)), [branches]);

  const preview = useMemo(
    () => (file ? previewImport(file.text, { today, branch, branchIds, existing }) : null),
    [file, today, branch, branchIds, existing],
  );
  const rows = preview?.ok ? preview.rows : [];

  // A new file or branch: tick the default rows again
  const resetTicks = (list: ImportRow[]) => setTicked(new Set(list.filter(tickedByDefault).map((r) => r.line)));

  const pick = async (f: File | undefined) => {
    setError(null);
    if (!f) return;
    if (!/\.csv$/i.test(f.name))
      return setError("Pick a .csv file. In Excel or Google Sheets: Save As / Download → CSV.");
    if (f.size > IMPORT_MAX_BYTES) return setError("That file is too big. Split it by month and upload each part.");
    const text = await f.text();
    setFile({ name: f.name, text });
    const p = previewImport(text, { today, branch, branchIds, existing });
    if (p.ok) resetTicks(p.rows);
  };

  const changeBranch = (value: string) => {
    setBranch(value);
    if (file) {
      const p = previewImport(file.text, { today, branch: value, branchIds, existing });
      if (p.ok) resetTicks(p.rows);
    }
  };

  const chosen = rows.filter((r) => ticked.has(r.line) && canTick(r));
  const total = chosen.reduce((t, r) => t + r.amount, 0);

  const save = () =>
    start(async () => {
      const result = await importOtherExpensesAction(
        file?.name,
        branch,
        chosen.map((r) => ({ date: r.date, name: r.name, amount: r.amount, tag: r.tag ?? undefined })),
        sections ? section : undefined,
      );
      if (result.ok) {
        setFile(null);
        onDone({ ok: true, text: result.message });
      } else setError(result.error);
    });

  return (
    <div className={styles.upload}>
      <div className={styles.uploadPick}>
        <label className={styles.field}>
          <span>The whole file goes to</span>
          <select className={styles.input} value={branch} onChange={(e) => changeBranch(e.target.value)}>
            <option value={WHOLE_BUSINESS}>{WHOLE_BUSINESS_LABEL}</option>
            {branches.map((b) => (
              <option key={b.value} value={b.value}>
                {b.label}
              </option>
            ))}
          </select>
        </label>
        {sections && (
          <label className={styles.field}>
            <span>Section for every row</span>
            <select className={styles.input} value={section} onChange={(e) => setSection(e.target.value)}>
              {sections.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className={styles.field}>
          <span>CSV file (e.g. utak&apos;s expense tracker)</span>
          <input
            type="file"
            accept=".csv,text/csv"
            className={styles.fileInput}
            onChange={(e) => void pick(e.target.files?.[0])}
          />
        </label>
      </div>
      <p className={styles.asideHint}>
        Columns needed: Date (like Nov 01, 2026 or 2026-11-01), Name, Amount. Tag (Cash / Non-Cash) is kept if there.
        Nothing is saved until you press Add.
      </p>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {preview && !preview.ok && (
        <p className={styles.error} role="alert">
          {preview.error}
        </p>
      )}

      {rows.length > 0 && (
        <>
          <ul className={styles.previewList} aria-label="Rows in the file">
            {rows.map((r) => (
              <li key={r.line} className={`${styles.previewRow} ${styles[`status_${r.status}`]}`}>
                <label className={styles.previewTick}>
                  <input
                    type="checkbox"
                    disabled={!canTick(r) || pending}
                    checked={ticked.has(r.line) && canTick(r)}
                    onChange={() =>
                      setTicked((t) => {
                        const next = new Set(t);
                        if (next.has(r.line)) next.delete(r.line);
                        else next.add(r.line);
                        return next;
                      })
                    }
                    aria-label={`Line ${r.line}: ${r.name || "(no name)"}`}
                  />
                  <span className={styles.previewMain}>
                    <span className={styles.otherName}>{r.name || "(no name)"}</span>
                    <span className={styles.otherAmount}>
                      {r.status === "problem" ? r.rawAmount : formatPeso(r.amount)}
                    </span>
                  </span>
                </label>
                <p className={styles.otherMeta}>
                  Line {r.line} · {r.rawDate || "(no date)"}
                  {r.tag ? ` · ${r.tag}` : ""} · <strong>{STATUS_LABEL[r.status]}</strong>
                  {r.problem ? `: ${r.problem}` : ""}
                </p>
              </li>
            ))}
          </ul>
          <div className={styles.formButtons}>
            <button
              type="button"
              className={styles.buttonPrimary}
              disabled={pending || chosen.length === 0}
              onClick={save}
            >
              {pending
                ? "Adding…"
                : `Add ${chosen.length} expense${chosen.length === 1 ? "" : "s"} (${formatPeso(total)})`}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
