"use client";
// BranchesForm (client): Settings → Branches. Top: "This tablet's branch"
// (saved on this tablet only; the Register, clock-in and Cash Drawer wait
// until it's picked). Below: the branch list, saved in one go: name,
// address (optional; slips print it instead of the Business Details
// address), Hidden (saved branches) or Remove (new, unsaved ones). Checked
// again on the server (lib/branches.ts). History (n), newest first.
import { useState, useTransition } from "react";
import {
  BRANCH_ADDRESS_LINES_MAX,
  BRANCH_NAME_MAX,
  BRANCHES_MAX,
  shownBranches,
  type Branch,
  type BranchDraft,
} from "@/lib/branches";
import { saveBranchesAction, setTabletBranchAction } from "../actions";
import styles from "./settings.module.css";

type Row = BranchDraft & { key: string };

const toRows = (branches: Branch[]): Row[] =>
  branches.map((b) => ({
    key: `b-${b.id}`,
    id: b.id,
    name: b.name,
    address: b.address.join("\n"),
    hidden: Boolean(b.hidden),
  }));

const sameRows = (a: Row[], b: Row[]) =>
  JSON.stringify(a.map(({ key: _k, ...r }) => r)) === JSON.stringify(b.map(({ key: _k, ...r }) => r));

let nextKey = 1;

type BranchesFormProps = {
  branches: Branch[];
  /** null = this tablet has no branch yet (or its branch was hidden) */
  tabletBranchId: number | null;
  /** From Business Details: what slips print when a branch has no address */
  businessAddress: string[];
  /** Ready-made lines, newest first */
  history: string[];
};

type Message = { ok: boolean; text: string } | null;

export default function BranchesForm({ branches, tabletBranchId, businessAddress, history }: BranchesFormProps) {
  const [pending, startTransition] = useTransition();
  const shown = shownBranches(branches);
  const tabletBranch = branches.find((b) => b.id === tabletBranchId) ?? null;

  // ---- This tablet's branch
  const [pick, setPick] = useState(String(tabletBranchId ?? shown[0]?.id ?? ""));
  const [tabletMessage, setTabletMessage] = useState<Message>(null);

  function pickForTablet() {
    setTabletMessage(null);
    startTransition(async () => {
      const result = await setTabletBranchAction(Number(pick));
      setTabletMessage(result.ok ? { ok: true, text: result.message } : { ok: false, text: result.error });
    });
  }

  // ---- The list
  const saved = toRows(branches);
  const [rows, setRows] = useState<Row[]>(saved);
  const [listMessage, setListMessage] = useState<Message>(null);
  const [showHistory, setShowHistory] = useState(false);
  // After a save the page sends the saved list (new branches now have ids): start from it
  const [lastBranches, setLastBranches] = useState(branches);
  if (lastBranches !== branches) {
    setLastBranches(branches);
    setRows(toRows(branches));
  }
  const changed = !sameRows(rows, saved);
  const update = (i: number, change: Partial<Row>) =>
    setRows((r) => r.map((row, j) => (j === i ? { ...row, ...change } : row)));

  function saveList() {
    setListMessage(null);
    startTransition(async () => {
      const result = await saveBranchesAction(
        rows.map(({ id, name, address, hidden }) => ({ id, name, address, hidden })),
      );
      setListMessage(result.ok ? { ok: true, text: result.message } : { ok: false, text: result.error });
    });
  }

  const businessAddressText = businessAddress.length > 0 ? businessAddress.join(", ") : "none yet";

  return (
    <section className={styles.section}>
      <h2 className={styles.sectionTitle}>Branches</h2>
      <p className={styles.sectionHint}>
        The shop&apos;s branches. Each tablet is set to one branch: its sales, parked orders, clock-ins and Cash Drawer
        entries are saved under that branch, and its receipts print that branch.
      </p>

      <div className={styles.card}>
        <h3 className={styles.formGroup}>This tablet&apos;s branch</h3>
        {tabletBranch ? (
          <p className={styles.readOnly}>
            This tablet is <strong>{tabletBranch.name}</strong>.
          </p>
        ) : (
          <p className={styles.warning}>
            Not picked yet. The Register, clock-in and Cash Drawer on this tablet wait until it is.
          </p>
        )}
        <p className={styles.cardHint}>
          Saved on this tablet only. Do this once on every tablet; each one can be a different branch.
        </p>
        <div className={styles.branchPick}>
          <select
            className={styles.input}
            aria-label="Branch for this tablet"
            value={pick}
            disabled={pending}
            onChange={(e) => setPick(e.target.value)}
          >
            {shown.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            className={styles.buttonPrimary}
            disabled={pending || pick === "" || Number(pick) === tabletBranchId}
            onClick={pickForTablet}
          >
            Use on this tablet
          </button>
        </div>
        {tabletMessage && (
          <p className={tabletMessage.ok ? styles.done : styles.error} role={tabletMessage.ok ? "status" : "alert"}>
            {tabletMessage.text}
          </p>
        )}
      </div>

      <div className={styles.card}>
        <h3 className={styles.formGroup}>Branch list</h3>
        <p className={styles.cardHint}>
          Address (optional, up to {BRANCH_ADDRESS_LINES_MAX} lines): printed on that branch&apos;s receipts and claim
          slips instead of the Business Details address ({businessAddressText}). Renaming a branch changes new receipts
          only; older ones keep the name they were made under. Branches are never deleted; tick Hidden to take one out
          of the list (a tablet set to it must pick again). Nothing changes until you press Save branches.
        </p>

        <ol className={styles.branchList}>
          {rows.map((row, i) => (
            <li key={row.key} className={styles.branchRow}>
              <label className={styles.field}>
                <span className={styles.label}>Branch name</span>
                <input
                  className={styles.input}
                  maxLength={BRANCH_NAME_MAX}
                  placeholder="e.g. Main Street"
                  disabled={pending}
                  value={row.name}
                  onChange={(e) => update(i, { name: e.target.value })}
                />
              </label>
              <label className={styles.field}>
                <span className={styles.label}>Address (optional; one printed line per line)</span>
                <textarea
                  className={styles.textarea}
                  rows={3}
                  disabled={pending}
                  value={row.address}
                  onChange={(e) => update(i, { address: e.target.value })}
                />
              </label>
              <div className={styles.branchRowEnd}>
                {row.id === null ? (
                  <button
                    type="button"
                    className={styles.linkButton}
                    disabled={pending}
                    onClick={() => setRows((r) => r.filter((_, j) => j !== i))}
                  >
                    Remove
                  </button>
                ) : (
                  <label className={styles.checkLabel}>
                    <input
                      type="checkbox"
                      disabled={pending}
                      checked={row.hidden}
                      onChange={(e) => update(i, { hidden: e.target.checked })}
                    />
                    Hidden
                  </label>
                )}
              </div>
            </li>
          ))}
        </ol>

        <div className={styles.branchActions}>
          <button
            type="button"
            className={styles.linkButton}
            disabled={pending || rows.length >= BRANCHES_MAX}
            onClick={() =>
              setRows((r) => [...r, { key: `new-${nextKey++}`, id: null, name: "", address: "", hidden: false }])
            }
          >
            + Add branch{rows.length >= BRANCHES_MAX ? ` (${BRANCHES_MAX} is the most)` : ""}
          </button>
          <button type="button" className={styles.buttonPrimary} disabled={pending || !changed} onClick={saveList}>
            {pending ? "Saving…" : "Save branches"}
          </button>
        </div>
        {listMessage && (
          <p className={listMessage.ok ? styles.done : styles.error} role={listMessage.ok ? "status" : "alert"}>
            {listMessage.text}
          </p>
        )}
      </div>

      {history.length > 0 && (
        <>
          <button
            type="button"
            className={styles.linkButton}
            aria-expanded={showHistory}
            onClick={() => setShowHistory((v) => !v)}
          >
            History ({history.length})
          </button>
          {showHistory && (
            <ul className={styles.history}>
              {history.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
