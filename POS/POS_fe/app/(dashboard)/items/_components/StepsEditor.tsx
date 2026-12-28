"use client";
// StepsEditor (client): "Register header" on the Items page — the
// Register's tabs ("headers" on screen; "steps" in code), in order. Opens
// only from the "Edit Register Header" button (developer, 2026-12-03); Save
// closes it, Cancel closes it and drops unsaved changes. Add a header (it
// starts at the end), type over a name, drag one by its handle (mouse or finger; built with pointer
// events, so it works on the tablet, no library) or use ↑ / ↓, tick
// Hidden to take a tab and its items off the Register, tick "One item per
// order" so the Register sells one item of that tab, once (no − / +; picking
// another replaces it; e.g. Drop-Off or Self-Service), tick "Link to
// products" so its items are listed on Inventory → Link Add-ons (decision
// 0044; an Add-ons header starts ticked). Nothing saves until
// Save; the whole list is saved at once. Steps are never deleted; a new,
// unsaved one can be removed. The server checks again (checkStepsDraft).
import { useRef, useState, useTransition } from "react";
import { GripVertical } from "lucide-react";
import { useShopWords } from "@/components/shop/ShopWords";
import { STEP_LABEL_MAX, STEPS_MAX, type RegisterStep, type StepDraft } from "@/lib/items";
import { saveStepsAction } from "../actions";
import styles from "./items.module.css";

type Row = StepDraft & { key: string };

const toRows = (steps: RegisterStep[]): Row[] =>
  steps.map((s) => ({
    key: `step-${s.id}`,
    id: s.id,
    label: s.label,
    hidden: Boolean(s.hidden),
    onePerOrder: Boolean(s.onePerOrder),
    linkable: Boolean(s.linkable),
  }));

const sameRows = (a: Row[], b: Row[]) =>
  JSON.stringify(a.map(({ key: _k, ...r }) => r)) === JSON.stringify(b.map(({ key: _k, ...r }) => r));

let nextKey = 1;

type StepsEditorProps = {
  steps: RegisterStep[];
  /** Items per step id (hidden items included) */
  itemCounts: Record<number, number>;
  /** One line per save, newest first */
  history: string[];
  /** Saved: close the editor; the page shows the message */
  onSaved: (message: string) => void;
  /** Cancel: close without saving */
  onCancel: () => void;
};

export default function StepsEditor({ steps, itemCounts, history, onSaved, onCancel }: StepsEditorProps) {
  const words = useShopWords();
  const saved = toRows(steps);
  const [rows, setRows] = useState<Row[]>(saved);
  const [dragging, setDragging] = useState<number | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const rowRefs = useRef<(HTMLLIElement | null)[]>([]);
  // After a save the page sends the saved list (new steps now have ids): start from it
  const [lastSteps, setLastSteps] = useState(steps);
  if (lastSteps !== steps) {
    setLastSteps(steps);
    setRows(toRows(steps));
  }
  const changed = !sameRows(rows, saved);

  const move = (from: number, to: number) =>
    setRows((r) => {
      if (to < 0 || to >= r.length || from === to) return r;
      const next = r.slice();
      const [row] = next.splice(from, 1);
      next.splice(to, 0, row);
      return next;
    });

  const update = (i: number, change: Partial<Row>) =>
    setRows((r) => r.map((row, j) => (j === i ? { ...row, ...change } : row)));

  /** While dragging: the row whose middle the pointer has passed */
  function dragTo(clientY: number) {
    if (dragging === null) return;
    let target = dragging;
    rowRefs.current.forEach((el, i) => {
      if (!el) return;
      const box = el.getBoundingClientRect();
      const middle = box.top + box.height / 2;
      if (i < dragging && clientY < middle) target = Math.min(target, i);
      if (i > dragging && clientY > middle) target = Math.max(target, i);
    });
    if (target !== dragging) {
      move(dragging, target);
      setDragging(target);
    }
  }

  function save() {
    setMessage(null);
    startTransition(async () => {
      const result = await saveStepsAction(
        rows.map(({ id, label, hidden, onePerOrder, linkable }) => ({ id, label, hidden, onePerOrder, linkable })),
      );
      if (result.ok) onSaved(result.message);
      else setMessage({ ok: false, text: result.error });
    });
  }

  return (
    <section className={styles.section} aria-label="Register header">
      <h2 className={styles.title}>Register header</h2>
      <p className={styles.hint}>
        The headers are the tabs along the top of the Register, in this order. Drag a header by its handle (or use ↑ ↓)
        to move it, type over a name to rename it, tick Hidden to take a header and all its items off the Register, and
        tick One item per order when an order can have only one of that header&apos;s items, once (for example{" "}
        {words.onePerOrder}: no − or +, and picking the other one swaps them). Nothing changes until you press Save
        header. Up to {STEPS_MAX} headers; headers are never deleted, only hidden.
      </p>
      {message && (
        <p className={message.ok ? styles.done : styles.errorBox} role={message.ok ? "status" : "alert"}>
          {message.text}
        </p>
      )}
      <ol className={styles.stepList}>
        {rows.map((row, i) => (
          <li
            key={row.key}
            ref={(el) => {
              rowRefs.current[i] = el;
            }}
            className={`${styles.stepRow} ${dragging === i ? styles.stepDragging : ""}`}
          >
            <button
              type="button"
              className={styles.dragHandle}
              aria-label={`Drag ${row.label || "this header"} to move it`}
              disabled={pending}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setDragging(i);
              }}
              onPointerMove={(e) => dragTo(e.clientY)}
              onPointerUp={() => setDragging(null)}
              onPointerCancel={() => setDragging(null)}
            >
              <GripVertical size={18} aria-hidden="true" />
            </button>
            <span className={styles.stepPos}>{i + 1}</span>
            <input
              className={styles.input}
              aria-label={`Header ${i + 1} name`}
              maxLength={STEP_LABEL_MAX}
              placeholder="Header name"
              disabled={pending}
              value={row.label}
              onChange={(e) => update(i, { label: e.target.value })}
            />
            <span className={styles.sub}>
              {row.id === null
                ? "New"
                : `${itemCounts[row.id] ?? 0} ${(itemCounts[row.id] ?? 0) === 1 ? "item" : "items"}`}
            </span>
            <span className={styles.slipButtons}>
              <button
                type="button"
                className={styles.slipButton}
                disabled={pending || i === 0}
                onClick={() => move(i, i - 1)}
                aria-label={`Move ${row.label} up`}
              >
                ↑
              </button>
              <button
                type="button"
                className={styles.slipButton}
                disabled={pending || i === rows.length - 1}
                onClick={() => move(i, i + 1)}
                aria-label={`Move ${row.label} down`}
              >
                ↓
              </button>
            </span>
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
            <label className={styles.checkLabel}>
              <input
                type="checkbox"
                disabled={pending}
                checked={row.onePerOrder}
                onChange={(e) => update(i, { onePerOrder: e.target.checked })}
              />
              One item per order
            </label>
            <label
              className={styles.checkLabel}
              title="Its items are listed on Inventory → Link Add-ons, to take products off stock"
            >
              <input
                type="checkbox"
                disabled={pending}
                checked={row.linkable}
                onChange={(e) => update(i, { linkable: e.target.checked })}
              />
              Link to products
            </label>
          </li>
        ))}
      </ol>
      <div className={styles.toolbar}>
        <button
          type="button"
          className={styles.linkButton}
          disabled={pending || rows.length >= STEPS_MAX}
          onClick={() =>
            setRows((r) => [
              ...r,
              { key: `new-${nextKey++}`, id: null, label: "", hidden: false, onePerOrder: false, linkable: false },
            ])
          }
        >
          + Add header{rows.length >= STEPS_MAX ? ` (${STEPS_MAX} is the most)` : ""}
        </button>
        {history.length > 0 && (
          <button
            type="button"
            className={styles.linkButton}
            aria-expanded={showHistory}
            onClick={() => setShowHistory((v) => !v)}
          >
            Header history ({history.length})
          </button>
        )}
      </div>
      {showHistory && (
        <ul className={styles.history}>
          {history.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
      )}
      <div className={styles.payActions}>
        <button type="button" className={styles.buttonPrimary} disabled={pending || !changed} onClick={save}>
          {pending ? "Saving…" : "Save header"}
        </button>
        <button type="button" className={styles.buttonSecondary} disabled={pending} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </section>
  );
}
