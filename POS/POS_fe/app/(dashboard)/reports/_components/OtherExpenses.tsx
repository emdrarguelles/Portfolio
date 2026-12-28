"use client";
// OtherExpenses (client): Reports → the Other expenses panel under the P&L
// (decision 0039). Lists the other expenses counted for the dates and
// branch shown (newest first), with who added / last edited them. Super
// Admins: + Add expense, Edit (same form) and Remove (asks why; kept in the
// file, marked removed), Upload file (UploadExpenses, decision 0040) and
// the Uploads list with "Remove this upload". Everyone else with the
// Reports tick: list only.
// Rules: lib/other-expenses.ts; saving: ../actions.ts.
import { useId, useState, useTransition } from "react";
import { Plus, Upload } from "lucide-react";
import { formatPeso } from "@/lib/format";
import { OTHER_NAME_MAX, WHOLE_BUSINESS, WHOLE_BUSINESS_LABEL } from "@/lib/other-expenses";
import {
  addOtherExpenseAction,
  editOtherExpenseAction,
  removeOtherExpenseAction,
  removeOtherImportAction,
} from "../actions";
import UploadExpenses from "./UploadExpenses";
import styles from "./reports.module.css";

export type OtherRow = {
  id: string;
  date: string;
  /** e.g. "Dec 3, 2026" */
  dateLabel: string;
  /** a branch id, or WHOLE_BUSINESS */
  branch: string;
  branchLabel: string;
  name: string;
  amount: number;
  /** "Added by Ed, Dec 3, 2:05 PM · edited by Ed, Dec 4, 9:00 AM" */
  history: string;
  /** From an uploaded file: Cash / Non-Cash as in the file */
  tag?: string;
};

export type UploadRow = {
  id: string;
  fileName: string;
  /** "12 expenses to RLC Tower 1 · Dec 13, 9:05 PM by Ed" */
  summary: string;
  /** "Removed by Ed, Dec 13: Wrong branch"; null = still counted */
  removed: string | null;
};

type Draft = { date: string; branch: string; name: string; amount: string };

export default function OtherExpenses({
  rows,
  canEdit,
  branches,
  defaultBranch,
  today,
  names,
  existingKeys,
  uploads,
}: {
  rows: OtherRow[];
  canEdit: boolean;
  branches: { value: string; label: string }[];
  /** The Branch box's first choice: the branch shown, or Whole business on All */
  defaultBranch: string;
  today: string;
  /** Names used before (suggestions) */
  names: string[];
  /** For the upload preview's "Already added" */
  existingKeys: string[];
  /** Uploaded files, newest first */
  uploads: UploadRow[];
}) {
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [draft, setDraft] = useState<Draft>({ date: today, branch: defaultBranch, name: "", amount: "" });
  const [removing, setRemoving] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const [uploading, setUploading] = useState(false);
  const [removingUpload, setRemovingUpload] = useState<string | null>(null);
  const listId = useId();

  const removeUpload = (id: string) =>
    start(async () => {
      const result = await removeOtherImportAction(id, reason);
      if (result.ok) {
        setRemovingUpload(null);
        setReason("");
        setMessage({ ok: true, text: result.message });
      } else setMessage({ ok: false, text: result.error });
    });

  const openNew = () => {
    setEditing("new");
    setRemoving(null);
    setMessage(null);
    setDraft({ date: today, branch: defaultBranch, name: "", amount: "" });
  };
  const openEdit = (r: OtherRow) => {
    setEditing(r.id);
    setRemoving(null);
    setMessage(null);
    setDraft({ date: r.date, branch: r.branch, name: r.name, amount: String(r.amount) });
  };
  const close = () => setEditing(null);

  const save = () =>
    start(async () => {
      const result =
        editing === "new" ? await addOtherExpenseAction(draft) : await editOtherExpenseAction(editing, draft);
      if (result.ok) {
        setEditing(null);
        setMessage({ ok: true, text: result.message });
      } else setMessage({ ok: false, text: result.error });
    });

  const remove = (id: string) =>
    start(async () => {
      const result = await removeOtherExpenseAction(id, reason);
      if (result.ok) {
        setRemoving(null);
        setReason("");
        setMessage({ ok: true, text: result.message });
      } else setMessage({ ok: false, text: result.error });
    });

  const form = (
    <div className={styles.otherForm}>
      <label className={styles.field}>
        <span>Date paid</span>
        <input
          type="date"
          className={styles.input}
          max={today}
          value={draft.date}
          onChange={(e) => setDraft({ ...draft, date: e.target.value })}
        />
      </label>
      <label className={styles.field}>
        <span>Branch</span>
        <select
          className={styles.input}
          value={draft.branch}
          onChange={(e) => setDraft({ ...draft, branch: e.target.value })}
        >
          <option value={WHOLE_BUSINESS}>{WHOLE_BUSINESS_LABEL}</option>
          {branches.map((b) => (
            <option key={b.value} value={b.value}>
              {b.label}
            </option>
          ))}
        </select>
      </label>
      <label className={`${styles.field} ${styles.fieldWide}`}>
        <span>Name</span>
        <input
          className={styles.input}
          list={listId}
          maxLength={OTHER_NAME_MAX}
          placeholder="e.g. Bookkeeping fee"
          value={draft.name}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
        />
        <datalist id={listId}>
          {names.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
      </label>
      <label className={styles.field}>
        <span>Amount (₱)</span>
        <input
          className={styles.input}
          inputMode="decimal"
          placeholder="e.g. 1500"
          value={draft.amount}
          onChange={(e) => setDraft({ ...draft, amount: e.target.value })}
        />
      </label>
      <div className={styles.formButtons}>
        <button type="button" className={styles.buttonPrimary} disabled={pending} onClick={save}>
          {pending ? "Saving…" : editing === "new" ? "Add expense" : "Save"}
        </button>
        <button type="button" className={styles.button} disabled={pending} onClick={close}>
          Cancel
        </button>
      </div>
    </div>
  );

  return (
    <section className={`${styles.card} ${styles.otherCard}`} aria-labelledby="other-title">
      <div className={styles.otherHead}>
        <div>
          <h2 id="other-title" className={styles.title}>
            Other expenses
          </h2>
          <p className={styles.sub}>
            Costs that don&apos;t go through Cash Drawer: bookkeeping fee, registration, rent, rice subsidy… They count
            in the P&amp;L above.
            {!canEdit && " Only a Super Admin can add or change them."}
          </p>
        </div>
        {canEdit && (
          <div className={styles.headButtons}>
            {editing !== "new" && (
              <button type="button" className={styles.buttonPrimary} onClick={openNew}>
                <Plus size={16} aria-hidden="true" />
                Add expense
              </button>
            )}
            <button
              type="button"
              className={styles.button}
              aria-expanded={uploading}
              onClick={() => {
                setUploading((v) => !v);
                setMessage(null);
              }}
            >
              <Upload size={16} aria-hidden="true" />
              {uploading ? "Close upload" : "Upload file"}
            </button>
          </div>
        )}
      </div>

      {canEdit && uploading && (
        <UploadExpenses
          branches={branches}
          defaultBranch={defaultBranch}
          today={today}
          existingKeys={existingKeys}
          onDone={(m) => {
            setUploading(false);
            setMessage(m);
          }}
        />
      )}

      {message && (
        <p className={message.ok ? styles.done : styles.error} role={message.ok ? "status" : "alert"}>
          {message.text}
        </p>
      )}

      {editing === "new" && form}

      {rows.length === 0 ? (
        <p className={styles.sub}>No other expenses for these dates and branch.</p>
      ) : (
        <ul className={styles.otherList}>
          {rows.map((r) => (
            <li key={r.id} className={styles.otherRow}>
              {editing === r.id ? (
                form
              ) : (
                <>
                  <div className={styles.otherMain}>
                    <span className={styles.otherName}>{r.name}</span>
                    <span className={styles.otherAmount}>{formatPeso(r.amount)}</span>
                  </div>
                  <p className={styles.otherMeta}>
                    {r.dateLabel} · {r.branchLabel}
                    {r.tag ? ` · ${r.tag}` : ""}
                  </p>
                  <p className={styles.otherMeta}>{r.history}</p>
                  {canEdit && removing !== r.id && (
                    <div className={styles.rowButtons}>
                      <button type="button" className={styles.button} disabled={pending} onClick={() => openEdit(r)}>
                        Edit
                      </button>
                      <button
                        type="button"
                        className={`${styles.button} ${styles.buttonDanger}`}
                        disabled={pending}
                        onClick={() => {
                          setRemoving(r.id);
                          setEditing(null);
                          setReason("");
                          setMessage(null);
                        }}
                      >
                        Remove
                      </button>
                    </div>
                  )}
                  {removing === r.id && (
                    <div className={styles.removeBox}>
                      <label className={`${styles.field} ${styles.fieldWide}`}>
                        <span>Why remove it?</span>
                        <input
                          className={styles.input}
                          placeholder="e.g. Typed twice"
                          value={reason}
                          onChange={(e) => setReason(e.target.value)}
                        />
                      </label>
                      <div className={styles.formButtons}>
                        <button
                          type="button"
                          className={`${styles.buttonPrimary} ${styles.buttonDangerFill}`}
                          disabled={pending}
                          onClick={() => remove(r.id)}
                        >
                          {pending ? "Removing…" : "Remove"}
                        </button>
                        <button
                          type="button"
                          className={styles.button}
                          disabled={pending}
                          onClick={() => setRemoving(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      {canEdit && uploads.length > 0 && (
        <div className={styles.aside}>
          <h3 className={styles.asideTitle}>Uploads</h3>
          <ul className={styles.otherList}>
            {uploads.map((u) => (
              <li key={u.id} className={styles.otherRow}>
                <span className={styles.otherName}>{u.fileName}</span>
                <p className={styles.otherMeta}>{u.summary}</p>
                {u.removed ? (
                  <p className={styles.otherMeta}>{u.removed}</p>
                ) : removingUpload === u.id ? (
                  <div className={styles.removeBox}>
                    <label className={`${styles.field} ${styles.fieldWide}`}>
                      <span>Why remove this whole upload?</span>
                      <input
                        className={styles.input}
                        placeholder="e.g. Wrong branch"
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                      />
                    </label>
                    <div className={styles.formButtons}>
                      <button
                        type="button"
                        className={`${styles.buttonPrimary} ${styles.buttonDangerFill}`}
                        disabled={pending}
                        onClick={() => removeUpload(u.id)}
                      >
                        {pending ? "Removing…" : "Remove upload"}
                      </button>
                      <button
                        type="button"
                        className={styles.button}
                        disabled={pending}
                        onClick={() => setRemovingUpload(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className={styles.rowButtons}>
                    <button
                      type="button"
                      className={`${styles.button} ${styles.buttonDanger}`}
                      disabled={pending}
                      onClick={() => {
                        setRemovingUpload(u.id);
                        setRemoving(null);
                        setReason("");
                        setMessage(null);
                      }}
                    >
                      Remove this upload
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
