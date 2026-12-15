"use client";
// UploadCustomers (client): Customers → Upload file (Super Admin; decision
// 0047). Pick a CSV (utak's customer export), see every row before saving:
// New and Already here (same phone: their empty email / notes filled,
// Before this POS set) ticked; Maybe already here (same name and location,
// no phone) unticked; Can't be added shows why. "SampleName T1 2C" comes in
// as name SampleName, location T1 2C. One "Tick all" box at the top left
// of the list: ticks every row that can be added; unticking it clears all
// (shows a dash when only some are ticked). Save is all or nothing; the server
// checks and matches every row again (lib/customer-import.ts).
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  CUSTOMER_IMPORT_MAX_BYTES,
  customerCanTick,
  customerTickedByDefault,
  previewCustomerImport,
  toSend,
  type CustomerImportRow,
} from "@/lib/customer-import";
import { formatPeso } from "@/lib/format";
import { importCustomersAction } from "../actions";
import styles from "./customers.module.css";

const STATUS_LABEL: Record<CustomerImportRow["status"], string> = {
  new: "New",
  update: "Already here",
  maybe: "Maybe already here",
  problem: "Can't be added",
};

type Existing = { id: string; name: string; phone: string; location: string; archived: boolean };

export default function UploadCustomers({
  existing,
  onDone,
}: {
  existing: Existing[];
  onDone: (message: { ok: boolean; text: string }) => void;
}) {
  const [file, setFile] = useState<{ name: string; text: string } | null>(null);
  const [ticked, setTicked] = useState<ReadonlySet<number>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const known = useMemo(
    () => existing.map((c) => ({ ...c, archived: c.archived ? { at: "", by: { id: "", name: "" } } : null })),
    [existing],
  );
  const preview = useMemo(() => (file ? previewCustomerImport(file.text, known) : null), [file, known]);
  const rows = preview?.ok ? preview.rows : [];

  const pick = async (f: File | undefined) => {
    setError(null);
    if (!f) return;
    if (!/\.csv$/i.test(f.name)) return setError("Pick a .csv file. In Excel or Google Sheets: Save As / Download → CSV.");
    if (f.size > CUSTOMER_IMPORT_MAX_BYTES) return setError("That file is too big. Split it and upload each part.");
    const text = await f.text();
    setFile({ name: f.name, text });
    const p = previewCustomerImport(text, known);
    if (p.ok) setTicked(new Set(p.rows.filter(customerTickedByDefault).map((r) => r.line)));
  };

  const chosen = rows.filter((r) => ticked.has(r.line) && customerCanTick(r));
  const adding = chosen.filter((r) => r.status !== "update").length;
  const updating = chosen.length - adding;
  const count = (s: CustomerImportRow["status"]) => rows.filter((r) => r.status === s).length;
  const tickable = rows.filter(customerCanTick).length;
  // "Tick all" shows a dash when only some rows are ticked
  const allRef = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    if (allRef.current) allRef.current.indeterminate = chosen.length > 0 && chosen.length < tickable;
  }, [chosen.length, tickable]);

  const save = () =>
    start(async () => {
      const result = await importCustomersAction(file?.name, chosen.map(toSend));
      if (result.ok) {
        setFile(null);
        onDone({ ok: true, text: result.message });
      } else setError(result.error);
    });

  return (
    <div className={styles.upload}>
      <label className={styles.uploadField}>
        <span>CSV file (e.g. utak&apos;s customer export)</span>
        <input type="file" accept=".csv,text/csv" onChange={(e) => void pick(e.target.files?.[0])} />
      </label>
      <p className={styles.uploadHint}>
        Columns read: Customer (needed), Phone Number, Email Address, Note, Transactions, Total Amount Purchase. A tower and
        unit at the end of the name (e.g. SampleName T1 2C) becomes the Location. Transactions and Total Amount Purchase
        become Before this POS. Nothing is saved until you press Save.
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
          <p className={styles.uploadHint}>
            {rows.length} row{rows.length === 1 ? "" : "s"}: {count("new")} new · {count("update")} already here ·{" "}
            {count("maybe")} maybe already here · {count("problem")} can&apos;t be added · <strong>{chosen.length} ticked</strong>
          </p>
          <label className={`${styles.uploadTick} ${styles.uploadTickAll}`}>
            <input
              ref={allRef}
              type="checkbox"
              disabled={pending || tickable === 0}
              checked={tickable > 0 && chosen.length === tickable}
              onChange={() =>
                setTicked(chosen.length === tickable ? new Set() : new Set(rows.filter(customerCanTick).map((r) => r.line)))
              }
            />
            <span>Tick all</span>
          </label>
          <ul className={styles.uploadList} aria-label="Rows in the file">
            {rows.map((r) => (
              <li key={r.line} className={`${styles.uploadRow} ${styles[`up_${r.status}`] ?? ""}`}>
                <label className={styles.uploadTick}>
                  <input
                    type="checkbox"
                    disabled={!customerCanTick(r) || pending}
                    checked={ticked.has(r.line) && customerCanTick(r)}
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
                  <span className={styles.uploadMain}>
                    <strong>{r.name || r.rawName || "(no name)"}</strong>
                    {r.location && <span> · {r.location}</span>}
                    {r.phone && <span> · {r.phone}</span>}
                  </span>
                </label>
                <p className={styles.uploadMeta}>
                  Line {r.line}
                  {r.prior ? ` · Before this POS: ${r.prior.orders} orders, ${formatPeso(r.prior.spent)}` : ""} ·{" "}
                  <strong>{STATUS_LABEL[r.status]}</strong>
                  {r.status === "update" && r.matchName ? `: updates ${r.matchName} (empty email / notes, Before this POS)` : ""}
                  {r.status === "maybe" && r.matchName ? `: ${r.matchName} has the same name and location, no phone` : ""}
                  {r.problem ? `: ${r.problem}` : ""}
                </p>
              </li>
            ))}
          </ul>
          <div className={styles.actions}>
            <button type="button" className={styles.buttonPrimary} disabled={pending || chosen.length === 0} onClick={save}>
              {pending ? "Saving…" : `Save: add ${adding}, update ${updating}`}
            </button>
            <button type="button" className={styles.button} disabled={pending} onClick={() => setFile(null)}>
              Cancel
            </button>
          </div>
        </>
      )}
    </div>
  );
}
