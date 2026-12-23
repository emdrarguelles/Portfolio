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
// wrap, so a 1920 × 1080 screen needs no sideways scroll. Each column has
// a smallest width: FIT_FLOOR of its width, or what the longest word of its
// heading needs if that's more (developer, 2026-12-04: headings wrap
// between words, never inside one; words measured in the browser, rule
// `fitColumns` in lib/table-fit.ts). A column that would go under it stays
// at it and the others share the rest; only when the smallest widths don't
// fit does the box scroll sideways instead of squashing. The box has no height limit: every row shows and
// the page scrolls, not the table. The first drag freezes the drawn
// widths in pixels and changes only the dragged column from there.
// - pinFirst:  the first column stays put when the table scrolls sideways
// - onRowClick / isChosen: pick a row (e.g. Cut-off summary)
// - panel:     something under a row (a form, history), full width
// - footer:    a total row, cell by column key
import { Fragment, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { fitColumns, headingWords } from "@/lib/table-fit";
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
/** Header padding left + right (.sortButton / .headerPlain), plus 2 px to spare */
const HEADER_PADDING = 18;
/** Sort arrow (14) + gap (4) */
const SORT_ICON = 18;

let measureCanvas: HTMLCanvasElement | null = null;

/** Width in px of the widest word of `text`, in the font of `el` */
function widestWord(text: string, el: HTMLElement): number {
  measureCanvas ??= document.createElement("canvas");
  const ctx = measureCanvas.getContext("2d");
  if (!ctx) return 0;
  const css = getComputedStyle(el);
  ctx.font = `${css.fontStyle} ${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
  return Math.max(0, ...headingWords(text).map((w) => ctx.measureText(w).width));
}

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
  const textRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  /** Px each column needs for its longest heading word (measured after loading); null = not yet */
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

  // Measure once the fonts are in (a heading measured in the fallback font
  // would be the wrong width), and again if the headings change.
  const headingKey = columns.map((c) => `${c.key}:${c.hideLabel ? "" : c.label}`).join("|");
  useLayoutEffect(() => {
    let cancelled = false;
    const measure = () => {
      if (cancelled) return;
      const next: Record<string, number> = {};
      for (const c of columns) {
        const el = textRefs.current[c.key];
        if (!el || c.hideLabel) continue;
        const word = widestWord(c.label, el);
        if (word > 0) next[c.key] = Math.ceil(word + HEADER_PADDING + (sortable && c.sortValue ? SORT_ICON : 0));
      }
      setNeeds(next);
    };
    measure();
    document.fonts?.ready.then(measure);
    return () => {
      cancelled = true;
    };
    // headingKey stands for the columns' headings (a new columns array each render)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [headingKey, sortable]);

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
  // Fit: px per column for this box (before the box is measured: shares of the total)
  const fitted =
    box === null
      ? null
      : fitColumns(
          columns.map((c) => widths[c.key] ?? DEFAULT_WIDTH),
          columns.map((c) => needs?.[c.key] ?? 0),
          FIT_FLOOR,
          box,
        );
  const fittedTotal = fitted?.reduce((t, w) => t + w, 0) ?? 0;
  /** true = the smallest widths are wider than the box: px widths, the box scrolls */
  const overflow = fitted !== null && fittedTotal > box! + 0.5;
  const colWidth = (i: number, w: number) =>
    manual
      ? w
      : fitted === null
        ? `${(w / tableWidth) * 100}%`
        : overflow
          ? fitted[i]
          : `${(fitted[i] / fittedTotal) * 100}%`;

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
    setWidths((prev) => ({
      ...prev,
      [key]: Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, (prev[key] ?? DEFAULT_WIDTH) + step)),
    }));
  }

  const pin = (i: number) => (pinFirst && i === 0 ? styles.pinned : "");
  // Phones (DataTable.module.css): each row is a card. The first column is
  // its title, a column with a hidden heading (buttons) goes to the bottom,
  // the others show their heading before the value (data-label).
  const cardCell = (i: number, col: DataColumn<R>) =>
    [pin(i), i === 0 && styles.cardTitle, col.hideLabel && styles.cardActions].filter(Boolean).join(" ") || undefined;
  const cardLabel = (i: number, col: DataColumn<R>) => (i === 0 || col.hideLabel ? undefined : col.label);

  return (
    <div className={styles.wrap} ref={wrapRef}>
      {/* Fit: 100% of the box, columns from fitColumns (as shares, so no
          rounding scrollbar); px and a sideways scroll only when the smallest
          widths don't fit. After a drag: pixel widths; minWidth 100% still
          fills a narrow table. */}
      <table
        className={styles.table}
        style={
          manual
            ? { width: tableWidth, minWidth: "100%" }
            : overflow
              ? { width: Math.ceil(fittedTotal) }
              : { width: "100%", minWidth: fitted === null ? Math.round(tableWidth * FIT_FLOOR) : undefined }
        }
        aria-label={label}
      >
        <colgroup>
          {columns.map((c, i) => (
            <col key={c.key} style={{ width: colWidth(i, widths[c.key] ?? DEFAULT_WIDTH) }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            {columns.map((col, i) => {
              const align = col.align ?? "center";
              const canSort = sortable && !!col.sortValue;
              const sorted = sort?.key === col.key ? sort.dir : null;
              const text = (
                <span
                  ref={(el) => {
                    textRefs.current[col.key] = el;
                  }}
                  className={`${styles.headerText} ${col.hideLabel ? "sr-only" : ""}`}
                >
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
              const classes = [onRowClick && styles.clickable, isChosen?.(row) && styles.chosen, rowClassName?.(row)]
                .filter(Boolean)
                .join(" ");
              return (
                <Fragment key={key}>
                  <tr
                    className={`${styles.dataRow} ${classes}`}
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
                      <td
                        key={col.key}
                        className={cardCell(i, col)}
                        data-label={cardLabel(i, col)}
                        style={{ textAlign: col.align ?? "center" }}
                      >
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
            <tr className={`${styles.dataRow} ${styles.footRow}`}>
              {columns.map((col, i) => (
                <td
                  key={col.key}
                  className={cardCell(i, col)}
                  data-label={footer[col.key] == null ? undefined : cardLabel(i, col)}
                  style={{ textAlign: col.align ?? "center" }}
                >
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
