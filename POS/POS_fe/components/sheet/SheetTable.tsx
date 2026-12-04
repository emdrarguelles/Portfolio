"use client";
// SheetTable (client): a spreadsheet-style table, shared by Customers now
// and Items / Inventory later.
//
// It only DRAWS: numbered rows, grid lines, headers you tap to sort (A–Z,
// tap again Z–A), cells you can type in, changed cells highlighted, a
// message under a row with a problem, and an optional actions cell per row.
// The page that uses it keeps the data, the edits, search, pages and saving.
//
// - Column widths: drag the right edge of a header. Kept until the page
//   reloads (developer's choice, 2026-12-03). When the table first shows,
//   any column too narrow for its header's full label ("Ord…") is widened
//   so every header reads in full; dragging narrower afterwards still works.
// - Text too long for its column ends in "…". The arrow at the start of a
//   row opens a panel under it with every field in full (still editable
//   there, in bigger boxes), like Transactions' expanded row.
import { useLayoutEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronDown, ChevronRight } from "lucide-react";
import styles from "./SheetTable.module.css";

export type SortDir = "asc" | "desc";
export type SheetSort = { key: string; dir: SortDir };

export type SheetColumn = {
  key: string;
  label: string;
  /** Typed in (an input); otherwise shown as text */
  editable?: boolean;
  maxLength?: number;
  inputMode?: "text" | "tel" | "email" | "decimal" | "numeric";
  align?: "left" | "right";
  /** Starting width in px (can be dragged wider / narrower) */
  width?: number;
  /** Headers can be tapped to sort (default true) */
  sortable?: boolean;
};

export type SheetRow = {
  key: string;
  /** What each cell shows (editable cells: the current text, edits included) */
  values: Record<string, string>;
  /** Column keys whose value was changed and not saved yet */
  changed?: ReadonlySet<string>;
  /** A brand-new row, not saved yet */
  isNew?: boolean;
  /** Greyed out (e.g. archived) */
  muted?: boolean;
  /** Shown in red under the row */
  error?: string;
  /** Number in the first column; null shows "New" */
  number: number | null;
};

type SheetTableProps = {
  columns: SheetColumn[];
  rows: SheetRow[];
  sort: SheetSort | null;
  onSort: (key: string) => void;
  onEdit: (rowKey: string, columnKey: string, value: string) => void;
  /** Extra cell at the end of each row (e.g. Archive), or nothing */
  rowActions?: (row: SheetRow) => React.ReactNode;
  actionsLabel?: string;
  empty: string;
};

const DEFAULT_WIDTH = 140;
const MIN_WIDTH = 60;
const MAX_WIDTH = 800;
const NUMBER_WIDTH = 64;
const ACTIONS_WIDTH = 96; // fits the 76px row buttons with a little room each side

export default function SheetTable({ columns, rows, sort, onSort, onEdit, rowActions, actionsLabel, empty }: SheetTableProps) {
  const [widths, setWidths] = useState<Record<string, number>>(() =>
    Object.fromEntries(columns.map((c) => [c.key, c.width ?? DEFAULT_WIDTH])),
  );
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const drag = useRef<{ key: string; startX: number; startWidth: number } | null>(null);
  // Header label elements, measured once to make sure no label is cut off
  const labelRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const fitted = useRef(false);

  // First draw: widen any column whose header label doesn't fit
  useLayoutEffect(() => {
    if (fitted.current) return;
    fitted.current = true;
    const grow: Record<string, number> = {};
    for (const col of columns) {
      const el = labelRefs.current[col.key];
      if (el && el.scrollWidth > el.clientWidth) grow[col.key] = el.scrollWidth - el.clientWidth + 4;
    }
    if (Object.keys(grow).length) {
      setWidths((prev) =>
        Object.fromEntries(Object.entries(prev).map(([k, w]) => [k, Math.min(MAX_WIDTH, w + (grow[k] ?? 0))])),
      );
    }
  }, [columns]);

  const span = columns.length + 1 + (rowActions ? 1 : 0);
  const tableWidth = NUMBER_WIDTH + columns.reduce((t, c) => t + (widths[c.key] ?? DEFAULT_WIDTH), 0) + (rowActions ? ACTIONS_WIDTH : 0);

  const toggle = (key: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  // Dragging a header's right edge changes that column's width
  function startDrag(e: React.PointerEvent<HTMLSpanElement>, key: string) {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { key, startX: e.clientX, startWidth: widths[key] ?? DEFAULT_WIDTH };
  }
  function moveDrag(e: React.PointerEvent<HTMLSpanElement>) {
    const d = drag.current;
    if (!d) return;
    const width = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, d.startWidth + e.clientX - d.startX));
    setWidths((prev) => ({ ...prev, [d.key]: width }));
  }
  function endDrag() {
    drag.current = null;
  }
  // Keyboard: arrow keys on the handle make the column narrower / wider
  function keyResize(e: React.KeyboardEvent<HTMLSpanElement>, key: string) {
    const step = e.key === "ArrowRight" ? 20 : e.key === "ArrowLeft" ? -20 : 0;
    if (!step) return;
    e.preventDefault();
    setWidths((prev) => ({ ...prev, [key]: Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, (prev[key] ?? DEFAULT_WIDTH) + step)) }));
  }

  return (
    <div className={styles.wrap}>
      <table className={styles.table} style={{ width: tableWidth }}>
        <colgroup>
          <col style={{ width: NUMBER_WIDTH }} />
          {columns.map((c) => (
            <col key={c.key} style={{ width: widths[c.key] ?? DEFAULT_WIDTH }} />
          ))}
          {rowActions && <col style={{ width: ACTIONS_WIDTH }} />}
        </colgroup>
        <thead>
          <tr>
            <th className={styles.numberCell} aria-label="Row" />
            {columns.map((col) => {
              const sorted = sort?.key === col.key ? sort.dir : null;
              const sortable = col.sortable !== false;
              return (
                <th
                  key={col.key}
                  style={{ textAlign: col.align ?? "left" }}
                  aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined}
                >
                  {sortable ? (
                    <button
                      type="button"
                      className={styles.sortButton}
                      style={{ justifyContent: col.align === "right" ? "flex-end" : "flex-start" }}
                      onClick={() => onSort(col.key)}
                    >
                      <span className={styles.headerText} ref={(el) => { labelRefs.current[col.key] = el; }}>
                        {col.label}
                      </span>
                      {sorted === "asc" ? (
                        <ArrowUp size={14} aria-hidden="true" />
                      ) : sorted === "desc" ? (
                        <ArrowDown size={14} aria-hidden="true" />
                      ) : (
                        <ArrowUpDown size={14} aria-hidden="true" className={styles.sortIdle} />
                      )}
                    </button>
                  ) : (
                    <span className={styles.headerPlain} ref={(el) => { labelRefs.current[col.key] = el; }}>
                      {col.label}
                    </span>
                  )}
                  <span
                    className={styles.resizer}
                    role="separator"
                    aria-orientation="vertical"
                    aria-label={`Resize ${col.label} column (drag, or use the left and right arrow keys)`}
                    tabIndex={0}
                    onPointerDown={(e) => startDrag(e, col.key)}
                    onPointerMove={moveDrag}
                    onPointerUp={endDrag}
                    onPointerCancel={endDrag}
                    onKeyDown={(e) => keyResize(e, col.key)}
                  />
                </th>
              );
            })}
            {/* A plain table cell (no text styles on the cell itself, so the column stays aligned) */}
            {rowActions && <th aria-label={actionsLabel || "Actions"}>{actionsLabel ? <span className={styles.headerPlain}>{actionsLabel}</span> : null}</th>}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={span} className={styles.empty}>
                {empty}
              </td>
            </tr>
          ) : (
            rows.flatMap((row) => {
              const isOpen = open.has(row.key);
              const rowClass = [row.isNew && styles.rowNew, row.muted && styles.rowMuted, row.error && styles.rowError]
                .filter(Boolean)
                .join(" ");
              const out = [
                <tr key={row.key} className={rowClass}>
                  <td className={styles.numberCell}>
                    <button
                      type="button"
                      className={styles.expandButton}
                      aria-expanded={isOpen}
                      aria-label={isOpen ? `Close row ${row.number ?? "new"}` : `Show row ${row.number ?? "new"} in full`}
                      onClick={() => toggle(row.key)}
                    >
                      {isOpen ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronRight size={14} aria-hidden="true" />}
                      <span>{row.number ?? "New"}</span>
                    </button>
                  </td>
                  {columns.map((col) => {
                    const changed = row.changed?.has(col.key);
                    const value = row.values[col.key] ?? "";
                    return (
                      <td
                        key={col.key}
                        className={changed ? styles.cellChanged : undefined}
                        style={{ textAlign: col.align ?? "left" }}
                        title={value.length > 0 ? value : undefined}
                      >
                        {col.editable ? (
                          <input
                            className={styles.cellInput}
                            style={{ textAlign: col.align ?? "left" }}
                            maxLength={col.maxLength}
                            inputMode={col.inputMode}
                            autoComplete="off"
                            aria-label={`${col.label}, row ${row.number ?? "new"}`}
                            value={value}
                            onChange={(e) => onEdit(row.key, col.key, e.target.value)}
                          />
                        ) : (
                          <span className={styles.cellText}>{value}</span>
                        )}
                      </td>
                    );
                  })}
                  {rowActions && <td className={styles.actionsCell}>{rowActions(row)}</td>}
                </tr>,
              ];
              if (row.error) {
                out.push(
                  <tr key={`${row.key}-error`} className={styles.errorRow}>
                    <td colSpan={span} role="alert">
                      {row.error}
                    </td>
                  </tr>,
                );
              }
              if (isOpen) {
                // Every field in full, in bigger boxes (same edits as the cells)
                out.push(
                  <tr key={`${row.key}-full`} className={styles.fullRow}>
                    <td colSpan={span}>
                      <div className={styles.fullGrid}>
                        {columns.map((col) => (
                          <label key={col.key} className={styles.fullField}>
                            <span className={styles.fullLabel}>{col.label}</span>
                            {col.editable ? (
                              <textarea
                                className={`${styles.fullInput} ${row.changed?.has(col.key) ? styles.cellChanged : ""}`}
                                rows={2}
                                maxLength={col.maxLength}
                                inputMode={col.inputMode}
                                value={row.values[col.key] ?? ""}
                                onChange={(e) => onEdit(row.key, col.key, e.target.value.replace(/\n/g, " "))}
                              />
                            ) : (
                              <span className={styles.fullText}>{row.values[col.key] ?? ""}</span>
                            )}
                          </label>
                        ))}
                      </div>
                    </td>
                  </tr>,
                );
              }
              return out;
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
