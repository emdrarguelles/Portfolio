"use client";
// SheetTable (client): a spreadsheet-style table, shared by Customers now
// and Items / Inventory later.
//
// It only DRAWS: numbered rows, grid lines, headers you tap to sort (A–Z,
// tap again Z–A), cells you can type in, changed cells highlighted, a
// message under a row with a problem, and an optional actions cell per row.
// The page that uses it keeps the data, the edits, search, pages and saving.
//
// - Column widths fit the box (2026-12-04, like DataTable): the row-number
//   and actions columns keep their px widths; the other columns share the
//   rest in proportion to their `width` (`fitColumns` in lib/table-fit.ts).
//   A column shrinks to FIT_FLOOR of its width at most, and never below its
//   header's full label ("Ord…" never shows). Only when those smallest widths
//   don't fit does the box scroll sideways.
// - Drag the right edge of a header to change a column: from then on every
//   column keeps a px width (the table may scroll). Kept until the page
//   reloads (developer's choice, 2026-12-03).
// - Phones (under 600px wide, SheetTable.module.css): each row is a card,
//   the first column large on top, the others as labelled lines (boxes
//   with their label above when editable), the row's buttons at the
//   bottom; headings hidden, so the last sort stays (2026-12-13).
// - Text too long for its column ends in "…". The arrow at the start of a
//   row opens a panel under it with every field in full (still editable
//   there, in bigger boxes), like Transactions' expanded row.
// - A column with `options` is a dropdown, `type: "date"` a date box
//   (2026-12-13, Reports → Expenses); Customers uses neither.
// - Your own order (2026-12-13, Reports → Expenses, decision 0042; only
//   when the page passes `onMove`): a ⋮⋮ handle in the first column drags
//   the row; drop it on another row (it takes that row's place) or on a
//   heading row (`heading` on a row draws one above it: it goes first under
//   that heading). Moved rows (`moved`) get a mark on the left.
import { useLayoutEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronDown, ChevronRight, GripVertical } from "lucide-react";
import { fitColumns } from "@/lib/table-fit";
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
  /** Editable as a dropdown of these choices (value → label) */
  options?: { value: string; label: string }[];
  /** Editable as a date box ("YYYY-MM-DD") */
  type?: "date";
  /** Date box: latest day allowed */
  max?: string;
};

/** The box for an editable cell: dropdown, date or text */
function CellBox({
  col,
  value,
  className,
  label,
  onChange,
}: {
  col: SheetColumn;
  value: string;
  className: string;
  label?: string;
  onChange: (v: string) => void;
}) {
  if (col.options) {
    return (
      <select className={className} aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
        {!col.options.some((o) => o.value === value) && <option value={value}>{value || "—"}</option>}
        {col.options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    );
  }
  if (col.type === "date") {
    return (
      <input
        type="date"
        className={className}
        aria-label={label}
        max={col.max}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  }
  return null;
}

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
  /** A heading row drawn above this row (e.g. a section: "Rent & utilities · 3 · ₱18,500.00") */
  heading?: { key: string; label: string };
  /** Moved and not saved yet (your own order) */
  moved?: boolean;
};

/** Where a dragged row was dropped */
export type MoveTarget = { row: string } | { heading: string };

type SheetTableProps = {
  columns: SheetColumn[];
  rows: SheetRow[];
  sort: SheetSort | null;
  onSort: (key: string) => void;
  onEdit: (rowKey: string, columnKey: string, value: string) => void;
  /** Extra cell at the end of each row (e.g. Archive), or nothing */
  rowActions?: (row: SheetRow) => React.ReactNode;
  actionsLabel?: string;
  /** Width in px of the actions column (default 96) */
  actionsWidth?: number;
  /** Rows can be dragged by a ⋮⋮ handle (your own order); missing = no handles */
  onMove?: (rowKey: string, target: MoveTarget) => void;
  empty: string;
};

const DEFAULT_WIDTH = 140;
const MIN_WIDTH = 60;
const MAX_WIDTH = 800;
const NUMBER_WIDTH = 64;
const ACTIONS_WIDTH = 96; // fits the 76px row buttons with a little room each side
/** The ⋮⋮ drag handle next to the row number */
const HANDLE_WIDTH = 24;
/** Columns shrink to this share of their widths before the box scrolls sideways */
const FIT_FLOOR = 0.7;
/** Header padding left + right (10 + 14, .sortButton / .headerPlain), plus 2 px to spare */
const HEADER_PADDING = 26;
/** Sort arrow (14) + gap (4) */
const SORT_ICON = 18;

let measureCanvas: HTMLCanvasElement | null = null;

/** Width in px of `text` on one line, in the font of `el` */
function textWidth(text: string, el: HTMLElement): number {
  measureCanvas ??= document.createElement("canvas");
  const ctx = measureCanvas.getContext("2d");
  if (!ctx) return 0;
  const css = getComputedStyle(el);
  ctx.font = `${css.fontStyle} ${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
  return ctx.measureText(text).width;
}

export default function SheetTable({
  columns,
  rows,
  sort,
  onSort,
  onEdit,
  rowActions,
  actionsLabel,
  actionsWidth = ACTIONS_WIDTH,
  onMove,
  empty,
}: SheetTableProps) {
  const numberWidth = onMove ? NUMBER_WIDTH + HANDLE_WIDTH : NUMBER_WIDTH;
  /** Row being dragged, and the row / heading it's over */
  const [dragging, setDragging] = useState<string | null>(null);
  const [armed, setArmed] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [widths, setWidths] = useState<Record<string, number>>(() =>
    Object.fromEntries(columns.map((c) => [c.key, c.width ?? DEFAULT_WIDTH])),
  );
  /** false = columns share the box (fit); true = px widths after a drag */
  const [manual, setManual] = useState(false);
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const drag = useRef<{ key: string; startX: number; startWidth: number } | null>(null);
  // Header label elements, measured so no label is cut off
  const labelRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const headerRefs = useRef<Record<string, HTMLTableCellElement | null>>({});
  /** Px each column needs for its full header label (measured after loading); null = not yet */
  const [needs, setNeeds] = useState<Record<string, number> | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  /** The box's inner width in px (null until measured in the browser) */
  const [box, setBox] = useState<number | null>(null);

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const read = () => setBox(el.clientWidth);
    read();
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  // Measure the header labels once the fonts are in (the fallback font would
  // give the wrong width), and again if the labels change.
  const labelKey = columns.map((c) => `${c.key}:${c.label}:${c.sortable !== false}`).join("|");
  useLayoutEffect(() => {
    let cancelled = false;
    const measure = () => {
      if (cancelled) return;
      const next: Record<string, number> = {};
      for (const c of columns) {
        const el = labelRefs.current[c.key];
        if (!el) continue;
        const w = textWidth(c.label, el);
        if (w > 0) next[c.key] = Math.ceil(w + HEADER_PADDING + (c.sortable !== false ? SORT_ICON : 0));
      }
      setNeeds(next);
    };
    measure();
    document.fonts?.ready.then(measure);
    return () => {
      cancelled = true;
    };
    // labelKey stands for the columns' labels (a new columns array each render)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [labelKey]);

  /** On the first resize: keep every column at the width it is drawn now */
  function freeze(): Record<string, number> {
    if (manual) return widths;
    const drawn = Object.fromEntries(
      columns.map((c) => [
        c.key,
        Math.round(headerRefs.current[c.key]?.getBoundingClientRect().width ?? widths[c.key] ?? DEFAULT_WIDTH),
      ]),
    );
    setWidths(drawn);
    setManual(true);
    return drawn;
  }

  const span = columns.length + 1 + (rowActions ? 1 : 0);
  const fixedWidth = numberWidth + (rowActions ? actionsWidth : 0);
  const tableWidth = fixedWidth + columns.reduce((t, c) => t + (widths[c.key] ?? DEFAULT_WIDTH), 0);
  // Fit: px per column for the room the fixed columns leave (null before the box is measured)
  const fitted =
    box === null || manual
      ? null
      : fitColumns(
          columns.map((c) => widths[c.key] ?? DEFAULT_WIDTH),
          columns.map((c) => needs?.[c.key] ?? 0),
          FIT_FLOOR,
          box - fixedWidth,
        );
  const fittedTotal = fixedWidth + (fitted?.reduce((t, w) => t + w, 0) ?? 0);
  /** true = the smallest widths are wider than the box: px widths, the box scrolls */
  const overflow = fitted !== null && fittedTotal > box! + 0.5;
  /** A column's width: share of the table when it fits the box (no rounding scrollbar), else px */
  const colWidth = (px: number) => (fitted !== null && !overflow ? `${(px / fittedTotal) * 100}%` : px);
  const columnPx = (i: number, key: string) => (fitted !== null ? fitted[i] : (widths[key] ?? DEFAULT_WIDTH));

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
    const now = freeze();
    drag.current = { key, startX: e.clientX, startWidth: now[key] ?? DEFAULT_WIDTH };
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
    freeze();
    setWidths((prev) => ({
      ...prev,
      [key]: Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, (prev[key] ?? DEFAULT_WIDTH) + step)),
    }));
  }

  // Dragging a row (your own order): the handle arms the row, so typing
  // and selecting text in the cells still work normally
  const dropProps = (target: MoveTarget, id: string) =>
    onMove
      ? {
          onDragOver: (e: React.DragEvent) => {
            if (!dragging) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = "move";
            if (over !== id) setOver(id);
          },
          onDragLeave: () => setOver((o) => (o === id ? null : o)),
          onDrop: (e: React.DragEvent) => {
            e.preventDefault();
            if (dragging) onMove(dragging, target);
            setDragging(null);
            setArmed(null);
            setOver(null);
          },
        }
      : {};

  return (
    <div className={styles.wrap} ref={wrapRef}>
      {/* Fit: 100% of the box, columns as shares of it; px and a sideways
          scroll only when the smallest widths don't fit. After a drag: px
          widths; minWidth 100% still fills a narrow table. Before the box is
          measured (server draw): the set px widths. */}
      <table
        className={styles.table}
        style={
          manual
            ? { width: tableWidth, minWidth: "100%" }
            : fitted === null
              ? { width: tableWidth }
              : overflow
                ? { width: Math.ceil(fittedTotal) }
                : { width: "100%" }
        }
      >
        <colgroup>
          <col style={{ width: colWidth(numberWidth) }} />
          {columns.map((c, i) => (
            <col key={c.key} style={{ width: colWidth(columnPx(i, c.key)) }} />
          ))}
          {rowActions && <col style={{ width: colWidth(actionsWidth) }} />}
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
                  ref={(el) => {
                    headerRefs.current[col.key] = el;
                  }}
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
                      <span
                        className={styles.headerText}
                        ref={(el) => {
                          labelRefs.current[col.key] = el;
                        }}
                      >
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
                    <span
                      className={styles.headerPlain}
                      ref={(el) => {
                        labelRefs.current[col.key] = el;
                      }}
                    >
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
            {rowActions && (
              <th aria-label={actionsLabel || "Actions"}>
                {actionsLabel ? <span className={styles.headerPlain}>{actionsLabel}</span> : null}
              </th>
            )}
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
              const rowClass = [
                row.isNew && styles.rowNew,
                row.muted && styles.rowMuted,
                row.error && styles.rowError,
                row.moved && styles.rowMoved,
                dragging === row.key && styles.rowDragging,
                over === `row:${row.key}` && dragging !== row.key && styles.dropOver,
              ]
                .filter(Boolean)
                .join(" ");
              const out: React.ReactNode[] = [];
              if (row.heading) {
                const id = `heading:${row.heading.key}`;
                out.push(
                  <tr
                    key={`${row.key}-heading`}
                    className={`${styles.headingRow} ${over === id ? styles.dropOver : ""}`}
                    {...dropProps({ heading: row.heading.key }, id)}
                  >
                    <th colSpan={span} scope="colgroup">
                      {row.heading.label}
                    </th>
                  </tr>,
                );
              }
              out.push(
                <tr
                  key={row.key}
                  className={rowClass || undefined}
                  draggable={onMove ? armed === row.key : undefined}
                  onDragStart={
                    onMove
                      ? (e) => {
                          e.dataTransfer.effectAllowed = "move";
                          e.dataTransfer.setData("text/plain", row.key);
                          setDragging(row.key);
                        }
                      : undefined
                  }
                  onDragEnd={
                    onMove
                      ? () => {
                          setDragging(null);
                          setArmed(null);
                          setOver(null);
                        }
                      : undefined
                  }
                  {...dropProps({ row: row.key }, `row:${row.key}`)}
                >
                  <td className={styles.numberCell}>
                    {onMove && (
                      <span
                        className={styles.dragHandle}
                        title="Drag to move this row"
                        aria-hidden="true"
                        onPointerDown={() => setArmed(row.key)}
                        onPointerUp={() => !dragging && setArmed(null)}
                      >
                        <GripVertical size={14} />
                      </span>
                    )}
                    <button
                      type="button"
                      className={`${styles.expandButton} ${onMove ? styles.expandWithHandle : ""}`}
                      aria-expanded={isOpen}
                      aria-label={
                        isOpen ? `Close row ${row.number ?? "new"}` : `Show row ${row.number ?? "new"} in full`
                      }
                      onClick={() => toggle(row.key)}
                    >
                      {isOpen ? (
                        <ChevronDown size={14} aria-hidden="true" />
                      ) : (
                        <ChevronRight size={14} aria-hidden="true" />
                      )}
                      <span>{row.number ?? "New"}</span>
                    </button>
                  </td>
                  {columns.map((col, i) => {
                    const changed = row.changed?.has(col.key);
                    const value = row.values[col.key] ?? "";
                    // Phones: the row is a card; the first column is its title,
                    // the others show their label (data-label) before the value
                    const cellClass = [i === 0 && styles.cardTitle, changed && styles.cellChanged]
                      .filter(Boolean)
                      .join(" ");
                    return (
                      <td
                        key={col.key}
                        className={cellClass || undefined}
                        data-label={col.label}
                        style={{ textAlign: col.align ?? "left" }}
                        title={value.length > 0 ? value : undefined}
                      >
                        {col.editable && (col.options || col.type) ? (
                          <CellBox
                            col={col}
                            value={value}
                            className={styles.cellInput}
                            label={`${col.label}, row ${row.number ?? "new"}`}
                            onChange={(v) => onEdit(row.key, col.key, v)}
                          />
                        ) : col.editable ? (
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
              );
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
                            {col.editable && (col.options || col.type) ? (
                              <CellBox
                                col={col}
                                value={row.values[col.key] ?? ""}
                                className={`${styles.fullInput} ${row.changed?.has(col.key) ? styles.cellChanged : ""}`}
                                onChange={(v) => onEdit(row.key, col.key, v)}
                              />
                            ) : col.editable ? (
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
