"use client";
// DataTable (client): the shared table for pages that SHOW data: Pay info,
// Cut-off and Documents (13th Month, Last Payslip: one row per person, like
// Pay info). Only for tables of that similar format; Time Records,
// Schedules, Holidays and Transactions keep their own tables on purpose
// (developer, 2026-12-03).
// SheetTable stays for spreadsheet-style typing (Customers, Items).
//
// The page sets the columns once: label, how to draw each cell (text,
// badges, buttons, pickers…), alignment and width. DataTable draws
// the same grid, header and spacing everywhere, so headers always sit over
// their cells. Alignment defaults to CENTRE for header and cells alike
// (developer, 2026-12-03: mixed left / right columns read as misaligned).
//
// Optional, per page:
// - sortable:  tap a header to sort (columns with sortValue), again to reverse
// - resizable: drag a header's right edge (or arrow keys); resets on reload
//
// Fit (developer, 2026-12-03): until someone drags a width, the columns
// SHARE the box's width in proportion to their `width`, and long headings
// wrap, so a 1920 × 1080 screen needs no sideways scroll. Below
// FIT_FLOOR of the widths' total (small screens), the box scrolls sideways
// instead of squashing. The box has no height limit: every row shows and
// the page scrolls, not the table. The first drag freezes the drawn
// widths in pixels and changes only the dragged column from there.
// - pinFirst:  the first column stays put when the table scrolls sideways
// - onRowClick / isChosen: pick a row (e.g. Cut-off summary)
// - panel:     something under a row (a form, history), full width
// - footer:    a total row, cell by column key
import { Fragment, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import styles from "./DataTable.module.css";

export type Align = "left" | "center" | "right";

export type DataColumn<R> = {
  key: string;
  /** Header text (also used for sorting and resize labels) */
  label: string;
  /** Hide the header text visually (still read out), e.g. an actions column */
  hideLabel?: boolean;
  /** What the cell shows */
  cell: (row: R) => React.ReactNode;
  /** Makes the column sortable (when the table is sortable) */
  sortValue?: (row: R) => string | number;
  /** Default "center" */
  align?: Align;
  /** Width in px (default 140): its share of the box until a column is dragged */
  width?: number;
};

export type DataTableSort = { key: string; dir: "asc" | "desc" };

type DataTableProps<R> = {
  columns: DataColumn<R>[];
  rows: R[];
  rowKey: (row: R) => string;
  /** Shown when there are no rows */
  empty: string;
  /** Read out for screen readers */
  label: string;
  sortable?: boolean;
  initialSort?: DataTableSort;
  resizable?: boolean;
  pinFirst?: boolean;
  onRowClick?: (row: R) => void;
  isChosen?: (row: R) => boolean;
  /** Extra class for a row (e.g. a greyed-out rest day) */
  rowClassName?: (row: R) => string | undefined;
  /** Full-width content under a row; null = nothing */
  panel?: (row: R) => React.ReactNode | null;
  /** A total row: content per column key */
  footer?: Record<string, React.ReactNode>;
};

const DEFAULT_WIDTH = 140;
const MIN_WIDTH = 60;
const MAX_WIDTH = 800;
/** Columns shrink to this share of their widths before the box scrolls sideways */
const FIT_FLOOR = 0.7;

const justify = (a: Align) => (a === "left" ? "flex-start" : a === "right" ? "flex-end" : "center");

export default function DataTable<R>({
  columns,
  rows,
  rowKey,
  empty,
  label,
  sortable = false,
  initialSort,
  resizable = false,
  pinFirst = false,
  onRowClick,
  isChosen,
  rowClassName,
  panel,
  footer,
}: DataTableProps<R>) {
  const [widths, setWidths] = useState<Record<string, number>>(() =>
    Object.fromEntries(columns.map((c) => [c.key, c.width ?? DEFAULT_WIDTH])),
  );
  const [sort, setSort] = useState<DataTableSort | null>(initialSort ?? null);
  /** false = columns share the box (fit); true = pixel widths after a drag */
  const [manual, setManual] = useState(false);
  const drag = useRef<{ key: string; startX: number; startWidth: number } | null>(null);
  const headerRefs = useRef<Record<string, HTMLTableCellElement | null>>({});

  /** On the first resize: keep every column at the width it is drawn now */
  function freeze(): Record<string, number> {
    if (manual) return widths;
    const drawn = Object.fromEntries(
      columns.map((c) => [c.key, Math.round(headerRefs.current[c.key]?.getBoundingClientRect().width ?? widths[c.key] ?? DEFAULT_WIDTH)]),
    );
    setWidths(drawn);
    setManual(true);
    return drawn;
  }

  const shown = useMemo(() => {
    const col = sort && columns.find((c) => c.key === sort.key);
    if (!sortable || !sort || !col?.sortValue) return rows;
    const value = col.sortValue;
    const sign = sort.dir === "asc" ? 1 : -1;
    return rows.slice().sort((a, b) => {
      const x = value(a);
      const y = value(b);
      return sign * (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y)));
    });
  }, [rows, sort, sortable, columns]);

  const tableWidth = columns.reduce((t, c) => t + (widths[c.key] ?? DEFAULT_WIDTH), 0);

  function toggleSort(key: string) {
    setSort((prev) => (prev?.key === key ? { key, dir: prev.dir === "asc" ? "desc" : "asc" } : { key, dir: "asc" }));
  }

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
  const endDrag = () => {
    drag.current = null;
  };
  function keyResize(e: React.KeyboardEvent<HTMLSpanElement>, key: string) {
    const step = e.key === "ArrowRight" ? 20 : e.key === "ArrowLeft" ? -20 : 0;
    if (!step) return;
    e.preventDefault();
    freeze();
    setWidths((prev) => ({ ...prev, [key]: Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, (prev[key] ?? DEFAULT_WIDTH) + step)) }));
  }

  const pin = (i: number) => (pinFirst && i === 0 ? styles.pinned : "");

  return (
    <div className={styles.wrap}>
      {/* Fit: 100% of the box, columns by share, never under FIT_FLOOR of the total.
          After a drag: pixel widths; minWidth 100% still fills a narrow table. */}
      <table
        className={styles.table}
        style={
          manual
            ? { width: tableWidth, minWidth: "100%" }
            : { width: "100%", minWidth: Math.round(tableWidth * FIT_FLOOR) }
        }
        aria-label={label}
      >
        <colgroup>
          {columns.map((c) => {
            const w = widths[c.key] ?? DEFAULT_WIDTH;
            return <col key={c.key} style={{ width: manual ? w : `${(w / tableWidth) * 100}%` }} />;
          })}
        </colgroup>
        <thead>
          <tr>
            {columns.map((col, i) => {
              const align = col.align ?? "center";
              const canSort = sortable && !!col.sortValue;
              const sorted = sort?.key === col.key ? sort.dir : null;
              const text = (
                <span className={`${styles.headerText} ${col.hideLabel ? "sr-only" : ""}`}>
                  {col.label}
                </span>
              );
              return (
                <th
                  key={col.key}
                  ref={(el) => {
                    headerRefs.current[col.key] = el;
                  }}
                  className={pin(i)}
                  style={{ textAlign: align }}
                  aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined}
                >
                  {canSort ? (
                    <button
                      type="button"
                      className={styles.sortButton}
                      style={{ justifyContent: justify(align) }}
                      onClick={() => toggleSort(col.key)}
                    >
                      {text}
                      {sorted === "asc" ? (
                        <ArrowUp size={14} aria-hidden="true" />
                      ) : sorted === "desc" ? (
                        <ArrowDown size={14} aria-hidden="true" />
                      ) : (
                        <ArrowUpDown size={14} aria-hidden="true" className={styles.sortIdle} />
                      )}
                    </button>
                  ) : (
                    <span className={styles.headerPlain} style={{ justifyContent: justify(align) }}>
                      {text}
                    </span>
                  )}
                  {resizable && (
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
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {shown.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className={styles.empty}>
                {empty}
              </td>
            </tr>
          ) : (
            shown.map((row) => {
              const key = rowKey(row);
              const under = panel?.(row) ?? null;
              const classes = [
                onRowClick && styles.clickable,
                isChosen?.(row) && styles.chosen,
                rowClassName?.(row),
              ]
                .filter(Boolean)
                .join(" ");
              return (
                <Fragment key={key}>
                  <tr
                    className={classes || undefined}
                    onClick={
                      onRowClick
                        ? (e) => {
                            // Buttons, links and inputs inside the row do their own thing
                            if ((e.target as HTMLElement).closest("a, button, input, select, textarea, label")) return;
                            onRowClick(row);
                          }
                        : undefined
                    }
                  >
                    {columns.map((col, i) => (
                      <td key={col.key} className={pin(i)} style={{ textAlign: col.align ?? "center" }}>
                        {col.cell(row)}
                      </td>
                    ))}
                  </tr>
                  {under !== null && (
                    <tr className={styles.panelRow}>
                      <td colSpan={columns.length}>{under}</td>
                    </tr>
                  )}
                </Fragment>
              );
            })
          )}
        </tbody>
        {footer && shown.length > 0 && (
          <tfoot>
            <tr>
              {columns.map((col, i) => (
                <td key={col.key} className={pin(i)} style={{ textAlign: col.align ?? "center" }}>
                  {footer[col.key] ?? null}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
