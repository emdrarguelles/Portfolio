"use client";
// ItemsManager (client): the Items page. The Register header editor
// (StepsEditor; opens from "Edit Register Header"), then one shared DataTable per Register step, in
// tab order (a hidden header says so);
// each item with its options. "Add item" opens the form at the top; Edit
// opens it under the row; Hide / Show takes an item off the Register or
// puts it back; "History (n)" lists every change. The server checks
// everything again (actions.ts → lib/data/items.ts).
import { useState, useTransition } from "react";
import DataTable, { type DataColumn } from "@/components/table/DataTable";
import { formatPeso } from "@/lib/format";
import { UNIT_TEXT, type CatalogItem, type ItemDraft, type RegisterStep } from "@/lib/items";
import { saveItemAction, setItemHiddenAction } from "../actions";
import ItemForm from "./ItemForm";
import StepsEditor from "./StepsEditor";
import styles from "./items.module.css";

export type ItemRow = {
  item: CatalogItem;
  /** One line per change, newest first */
  history: string[];
};

type ItemsManagerProps = {
  rows: ItemRow[];
  /** Register steps in order, hidden ones included */
  steps: RegisterStep[];
  stepsHistory: string[];
};

export default function ItemsManager({ rows, steps, stepsHistory }: ItemsManagerProps) {
  /** Item id being edited, "new" for the add form, or null */
  const [editing, setEditing] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState<string | null>(null);
  /** The Register header editor is open (closed until asked for) */
  const [headerOpen, setHeaderOpen] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function run(action: () => Promise<{ ok: true; message: string } | { ok: false; error: string }>, done?: () => void) {
    setMessage(null);
    startTransition(async () => {
      const result = await action();
      setMessage(result.ok ? { ok: true, text: result.message } : { ok: false, text: result.error });
      if (result.ok) done?.();
    });
  }

  const save = (itemId: string | null) => (draft: ItemDraft) =>
    run(
      () => saveItemAction(itemId, draft),
      () => setEditing(null),
    );

  const columns: DataColumn<ItemRow>[] = [
    {
      key: "name",
      label: "Item",
      width: 220,
      cell: (r) => (
        <>
          {r.item.name}
          {r.item.hidden && <span className={styles.tag}>Hidden</span>}
          {r.history.length > 0 && (
            <button
              type="button"
              className={styles.linkCentered}
              aria-expanded={showHistory === r.item.id}
              onClick={() => setShowHistory((v) => (v === r.item.id ? null : r.item.id))}
            >
              History ({r.history.length})
            </button>
          )}
        </>
      ),
    },
    {
      key: "options",
      label: "Options and prices",
      width: 360,
      cell: (r) => (
        <ul className={styles.optionList}>
          {r.item.options.map((o) => (
            <li key={o.id} className={o.hidden ? styles.hiddenOption : undefined}>
              {o.label}: {formatPeso(o.price)} {UNIT_TEXT[o.unit]}
              {o.hidden && " (hidden)"}
            </li>
          ))}
        </ul>
      ),
    },
    { key: "staff", label: "Asks who handled it", width: 150, cell: (r) => (r.item.needsStaff ? "Yes" : "No") },
    {
      key: "actions",
      label: "Actions",
      hideLabel: true,
      width: 200,
      cell: (r) => (
        <span className={styles.slipButtons}>
          <button
            type="button"
            className={styles.slipButton}
            disabled={pending || editing === r.item.id}
            onClick={() => {
              setEditing(r.item.id);
              setMessage(null);
            }}
          >
            Edit
          </button>
          <button
            type="button"
            className={styles.slipButton}
            disabled={pending}
            onClick={() => run(() => setItemHiddenAction(r.item.id, !r.item.hidden))}
          >
            {r.item.hidden ? "Show" : "Hide"}
          </button>
        </span>
      ),
    },
  ];

  return (
    <div className={styles.page}>
      <div className={styles.toolbar}>
        <button
          type="button"
          className={styles.buttonPrimary}
          disabled={pending || editing === "new"}
          onClick={() => {
            setEditing("new");
            setMessage(null);
          }}
        >
          Add item
        </button>
        <button
          type="button"
          className={styles.buttonPrimary}
          disabled={pending || headerOpen}
          onClick={() => {
            setHeaderOpen(true);
            setMessage(null);
          }}
        >
          Edit Register Header
        </button>
        <p className={styles.hint}>
          What staff can ring up on the Register, in the order the tiles show. Changes show on the Register the next
          time it loads. Hidden items and options don&apos;t show on the Register; nothing is ever deleted. Past sales
          keep the price they were sold at.
        </p>
      </div>
      {headerOpen && (
        <StepsEditor
          steps={steps}
          itemCounts={Object.fromEntries(steps.map((s) => [s.id, rows.filter((r) => r.item.step === s.id).length]))}
          history={stepsHistory}
          onSaved={(text) => {
            setHeaderOpen(false);
            setMessage({ ok: true, text });
          }}
          onCancel={() => setHeaderOpen(false)}
        />
      )}
      {message && (
        <p className={message.ok ? styles.done : styles.errorBox} role={message.ok ? "status" : "alert"}>
          {message.text}
        </p>
      )}
      {editing === "new" && (
        <section className={styles.section} aria-label="Add an item">
          <h2 className={styles.title}>Add an item</h2>
          <ItemForm item={null} steps={steps} pending={pending} onSave={save(null)} onCancel={() => setEditing(null)} />
        </section>
      )}

      {steps.map((step) => {
        const stepRows = rows.filter((r) => r.item.step === step.id);
        return (
          <section key={step.id} className={styles.section} aria-label={step.label}>
            <h2 className={styles.title}>
              {step.label} ({stepRows.length})
              {step.hidden && <span className={styles.tag}>Hidden header: not on the Register</span>}
            </h2>
            <DataTable
              label={step.label}
              columns={columns}
              rows={stepRows}
              rowKey={(r) => r.item.id}
              empty="No items under this header."
              resizable
              pinFirst
              panel={(r) => {
                const history = showHistory === r.item.id;
                const form = editing === r.item.id;
                if (!history && !form) return null;
                return (
                  <>
                    {history && (
                      <ul className={styles.history}>
                        {r.history.map((line, i) => (
                          <li key={i}>{line}</li>
                        ))}
                      </ul>
                    )}
                    {form && (
                      <ItemForm
                        item={r.item}
                        steps={steps}
                        pending={pending}
                        onSave={save(r.item.id)}
                        onCancel={() => setEditing(null)}
                      />
                    )}
                  </>
                );
              }}
            />
          </section>
        );
      })}
    </div>
  );
}
