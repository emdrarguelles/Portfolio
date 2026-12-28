"use client";
// ExpensesSheet (client): Reports → Expenses (decision 0041), a sheet like
// Customers (SheetTable). Columns: Section, Date, Branch (or Whole
// business), Name, Amount, Tag (Cash / Non-Cash / blank), Added by.
// - Super Admins: type into any cell, Add Row (new rows at the top);
//   changes are highlighted and saved only with Save Changes (all or
//   nothing: rows with a problem get their message, nothing is saved);
//   Discard drops them; leaving with unsaved changes asks first. Remove
//   asks why (kept, marked removed). Upload file (UploadExpenses, with a
//   section for the whole file) and Manage sections (ManageSections).
// - Everyone else with the Reports tick: read only (section and branch
//   names shown instead of boxes).
// - Your own order (decision 0042): grouped by section (a heading row each:
//   name · count · total), in your saved order. Super Admins drag a row by
//   its ⋮⋮ handle (onto a row: takes its place; onto a heading: first in
//   that section), or ↑ ↓ on phones and touch tablets (past the top / bottom of a section:
//   into the next one); + adds a blank row right under a row (same
//   section, date and branch). Moves are saved with Save Changes, like
//   edits; Discard puts them back.
// - Tap a column heading to sort: a view only (no headings, no moving);
//   "My order" goes back. While searching, moving is paused.
// - Search (name or section). Sorting / searching use the saved values,
//   so rows don't jump while typing. The total is of the rows shown.
import { useEffect, useMemo, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, ListOrdered, Plus, Search, Settings2, Upload } from "lucide-react";
import SheetTable, {
  type MoveTarget,
  type SheetColumn,
  type SheetRow,
  type SheetSort,
} from "@/components/sheet/SheetTable";
import { changedOrder, currentGroups, insertBelow, moveRow, stepRow, type Groups } from "@/lib/expense-order";
import { formatPeso } from "@/lib/format";
import {
  OTHER_NAME_MAX,
  OTHER_SECTION_ID,
  WHOLE_BUSINESS,
  WHOLE_BUSINESS_LABEL,
  type ExpenseSection,
} from "@/lib/other-expenses";
import { removeOtherExpenseAction, saveExpenseSheetAction } from "../actions";
import ManageSections from "./ManageSections";
import UploadExpenses from "./UploadExpenses";
import styles from "./reports.module.css";

const FIELDS = ["section", "date", "branch", "name", "amount", "tag"] as const;
type Field = (typeof FIELDS)[number];
type Values = Record<Field, string>;

export type ExpenseSheetRow = Values & {
  id: string;
  /** "Added by Ed, Dec 3, 2:05 PM · edited by …" */
  by: string;
};

const TAGS = [
  { value: "", label: "—" },
  { value: "Cash", label: "Cash" },
  { value: "Non-Cash", label: "Non-Cash" },
];

export default function ExpensesSheet({
  rows: saved,
  canEdit,
  sections,
  inUse,
  branches,
  defaultBranch,
  today,
  existingKeys,
  shownLabel,
}: {
  rows: ExpenseSheetRow[];
  canEdit: boolean;
  sections: ExpenseSection[];
  /** Counted expenses per section id (all dates), for Manage sections */
  inUse: Record<string, number>;
  branches: { value: string; label: string }[];
  defaultBranch: string;
  today: string;
  existingKeys: string[];
  /** The branch view's name, for the total line */
  shownLabel: string;
}) {
  const [drafts, setDrafts] = useState<Record<string, Partial<Values>>>({});
  const [newRows, setNewRows] = useState<{ key: string; values: Values }[]>([]);
  const [nextNew, setNextNew] = useState(1);
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [search, setSearch] = useState("");
  /** null = your own order (grouped); a column = sorted view */
  const [sort, setSort] = useState<SheetSort | null>(null);
  /** The order after moves (null = as saved) */
  const [layout, setLayout] = useState<Groups | null>(null);
  /** Rows moved (saved rows) and rows added with + (new rows), not saved yet */
  const [moved, setMoved] = useState<ReadonlySet<string>>(new Set());
  const [inserted, setInserted] = useState<ReadonlySet<string>>(new Set());
  const [removing, setRemoving] = useState<ExpenseSheetRow | null>(null);
  const [reason, setReason] = useState("");
  const [panel, setPanel] = useState<"upload" | "sections" | null>(null);
  const [pending, start] = useTransition();
  /** A touch screen (tablet): ↑ ↓ shown too, as dragging with a finger isn't reliable there */
  const [touch, setTouch] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(hover: none)");
    const read = () => setTouch(m.matches);
    read();
    m.addEventListener("change", read);
    return () => m.removeEventListener("change", read);
  }, []);

  const sectionName = useMemo(() => new Map(sections.map((x) => [x.id, x.name])), [sections]);
  const branchName = useMemo(
    () =>
      new Map([[WHOLE_BUSINESS, WHOLE_BUSINESS_LABEL], ...branches.map((b) => [b.value, b.label] as [string, string])]),
    [branches],
  );
  const blank = (): Values => ({ section: "other", date: today, branch: defaultBranch, name: "", amount: "", tag: "" });

  const valueOf = (r: ExpenseSheetRow, f: Field) => drafts[r.id]?.[f] ?? r[f];
  const changedOf = (r: ExpenseSheetRow) => new Set(FIELDS.filter((f) => valueOf(r, f) !== r[f]));
  const editedIds = saved.filter((r) => changedOf(r).size > 0).map((r) => r.id);
  const filledNew = newRows.filter((r) => r.values.name.trim() || r.values.amount.trim());
  const movedSaved = saved.filter((r) => moved.has(r.id) && !changedOf(r).size).length;
  const dirty = editedIds.length > 0 || filledNew.length > 0 || movedSaved > 0;

  // Leaving with unsaved changes: ask first (closing / reloading, and links in the app)
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    const onClick = (e: MouseEvent) => {
      const link = (e.target as HTMLElement).closest("a[href]");
      if (link && !window.confirm("You have unsaved changes on Expenses. Leave without saving?")) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty]);

  const q = search.trim().toLowerCase();
  const shown = useMemo(
    () =>
      saved.filter(
        (r) => !q || r.name.toLowerCase().includes(q) || (sectionName.get(r.section) ?? "").toLowerCase().includes(q),
      ),
    [saved, q, sectionName],
  );
  const total = shown.reduce((t, r) => t + Number(r.amount), 0);

  // Sorted view (a column heading tapped)
  const sorted = useMemo(() => {
    if (!sort) return shown;
    const dir = sort.dir === "asc" ? 1 : -1;
    const text = (r: ExpenseSheetRow, k: string) =>
      k === "section"
        ? (sectionName.get(r.section) ?? "")
        : k === "branch"
          ? (branchName.get(r.branch) ?? "")
          : String(r[k as Field] ?? r.by);
    return [...shown].sort((a, b) =>
      sort.key === "amount"
        ? (Number(a.amount) - Number(b.amount)) * dir
        : text(a, sort.key).localeCompare(text(b, sort.key), undefined, { sensitivity: "base" }) * dir ||
          b.date.localeCompare(a.date),
    );
  }, [shown, sort, sectionName, branchName]);

  // Your own order: groups by section, moves included
  const sectionOrder = sections.map((x) => x.id);
  const savedById = useMemo(() => new Map(saved.map((r) => [r.id, r])), [saved]);
  const newByKey = new Map(newRows.map((r) => [r.key, r]));
  const groupRows = [
    ...saved.map((r) => ({ key: r.id, section: valueOf(r, "section") })),
    ...newRows.map((r) => ({ key: r.key, section: r.values.section })),
  ];
  const groups = currentGroups(layout, groupRows, sectionOrder);
  const savedGroups = currentGroups(
    null,
    saved.map((r) => ({ key: r.id, section: r.section })),
    sectionOrder,
  );
  /** Moving is on: Super Admin, your own order, no search */
  const canMove = canEdit && !sort && !q;

  function applyMove(res: { groups: Groups; section: string } | null, key: string) {
    if (!res) return;
    setLayout(res.groups);
    setMessage(null);
    const current = savedById.get(key) ? valueOf(savedById.get(key)!, "section") : newByKey.get(key)?.values.section;
    if (current !== res.section) edit(key, "section", res.section);
    if (savedById.has(key)) setMoved((m) => new Set(m).add(key));
  }
  const onMove = (key: string, target: MoveTarget) => applyMove(moveRow(groups, key, target), key);
  const step = (key: string, dir: -1 | 1) => applyMove(stepRow(groups, key, dir), key);

  function addBelow(key: string) {
    const from = savedById.get(key);
    const base = from
      ? (Object.fromEntries(FIELDS.map((f) => [f, valueOf(from, f)])) as Values)
      : newByKey.get(key)?.values;
    if (!base) return;
    const newKey = `new-${nextNew}`;
    setNextNew((n) => n + 1);
    setNewRows((prev) => [
      ...prev,
      { key: newKey, values: { ...blank(), section: base.section, date: base.date, branch: base.branch } },
    ]);
    setLayout(insertBelow(groups, key, newKey));
    setInserted((s) => new Set(s).add(newKey));
    setMessage(null);
  }

  const sectionOptions = sections.map((x) => ({ value: x.id, label: x.name }));
  const branchOptions = [{ value: WHOLE_BUSINESS, label: WHOLE_BUSINESS_LABEL }, ...branches];
  const columns: SheetColumn[] = [
    { key: "section", label: "Section", editable: canEdit, options: sectionOptions, width: 190 },
    { key: "date", label: "Date", editable: canEdit, type: "date", max: today, width: 150 },
    { key: "branch", label: "Branch", editable: canEdit, options: branchOptions, width: 160 },
    { key: "name", label: "Name", editable: canEdit, maxLength: OTHER_NAME_MAX, width: 220 },
    { key: "amount", label: "Amount (₱)", editable: canEdit, inputMode: "decimal", align: "right", width: 120 },
    { key: "tag", label: "Tag", editable: canEdit, options: TAGS, width: 110 },
    { key: "by", label: "Added by", width: 240 },
  ];
  // Read-only: names instead of ids
  const show = (v: Values): Record<string, string> =>
    canEdit
      ? v
      : {
          ...v,
          section: sectionName.get(v.section) ?? v.section,
          branch: branchName.get(v.branch) ?? v.branch,
          tag: v.tag || "—",
        };

  const newSheetRow = (r: { key: string; values: Values }): SheetRow => ({
    key: r.key,
    number: null,
    isNew: true,
    values: { ...show(r.values), by: "New" },
    changed: new Set<string>(FIELDS.filter((f) => r.values[f] !== "")),
    error: rowErrors[r.key],
  });
  const savedSheetRow = (r: ExpenseSheetRow, n: number): SheetRow => {
    const v = Object.fromEntries(FIELDS.map((f) => [f, valueOf(r, f)])) as Values;
    return {
      key: r.id,
      number: n,
      values: { ...show(v), by: r.by },
      changed: changedOf(r),
      error: rowErrors[r.id],
      moved: moved.has(r.id),
    };
  };

  let sheetRows: SheetRow[];
  if (sort) {
    sheetRows = [...newRows.map(newSheetRow), ...sorted.map((r, i) => savedSheetRow(r, i + 1))];
  } else {
    const shownIds = new Set(shown.map((r) => r.id));
    let n = 0;
    sheetRows = groups.flatMap((g) => {
      const list = g.keys
        .map((k) => {
          const r = savedById.get(k);
          if (r) return shownIds.has(k) ? savedSheetRow(r, ++n) : null;
          const nr = newByKey.get(k);
          return nr ? newSheetRow(nr) : null;
        })
        .filter((r): r is SheetRow => r !== null);
      if (list.length === 0) return [];
      const sum = g.keys.reduce((t, k) => {
        const r = savedById.get(k);
        return r && shownIds.has(k) ? t + (Number(valueOf(r, "amount").replace(/,/g, "")) || 0) : t;
      }, 0);
      const count = g.keys.filter((k) => shownIds.has(k)).length;
      list[0] = {
        ...list[0],
        heading: {
          key: g.section,
          label: `${sectionName.get(g.section) ?? g.section} · ${count} · ${formatPeso(sum)}`,
        },
      };
      return list;
    });
  }

  function edit(rowKey: string, field: string, value: string) {
    setMessage(null);
    setRowErrors(({ [rowKey]: _gone, ...rest }) => rest);
    if (rowKey.startsWith("new-")) {
      setNewRows((prev) => prev.map((r) => (r.key === rowKey ? { ...r, values: { ...r.values, [field]: value } } : r)));
    } else {
      setDrafts((prev) => ({ ...prev, [rowKey]: { ...prev[rowKey], [field]: value } }));
    }
  }

  function addRow() {
    setNewRows((prev) => [{ key: `new-${nextNew}`, values: blank() }, ...prev]);
    setNextNew((n) => n + 1);
    setMessage(
      sort
        ? null
        : {
            ok: true,
            text: `New row added at the end of ${sectionName.get(OTHER_SECTION_ID) ?? "Other"}. Change its section in the row.`,
          },
    );
  }

  function clearOrder() {
    setLayout(null);
    setMoved(new Set());
    setInserted(new Set());
  }

  function discard() {
    if (dirty && !window.confirm("Throw away all unsaved changes?")) return;
    setDrafts({});
    setNewRows([]);
    setRowErrors({});
    clearOrder();
    setMessage(null);
  }

  function save() {
    const byId = new Map(saved.map((r) => [r.id, r]));
    const changes = [
      ...editedIds.map((id) => {
        const r = byId.get(id)!;
        return { key: id, id, fields: Object.fromEntries(FIELDS.map((f) => [f, valueOf(r, f)])) };
      }),
      ...filledNew.map((r) => ({ key: r.key, id: null, fields: r.values })),
    ];
    // Only when rows were moved or inserted with +: the sections whose order changed
    const order =
      moved.size > 0 || inserted.size > 0
        ? changedOrder(groups, savedGroups, (k) => savedById.has(k) || inserted.has(k))
        : [];
    setMessage(null);
    start(async () => {
      const result = await saveExpenseSheetAction(changes, order);
      if (!result.ok) {
        setRowErrors(result.rowErrors ?? {});
        setMessage({ ok: false, text: result.error });
        return;
      }
      setDrafts({});
      setNewRows([]);
      setRowErrors({});
      clearOrder();
      setMessage({ ok: true, text: result.message });
    });
  }

  function remove() {
    if (!removing) return;
    start(async () => {
      const result = await removeOtherExpenseAction(removing.id, reason);
      if (result.ok) {
        setRemoving(null);
        setReason("");
        setMessage({ ok: true, text: result.message });
      } else setMessage({ ok: false, text: result.error });
    });
  }

  const changeCount = editedIds.length + filledNew.length + movedSaved;

  return (
    <section className={styles.sheetBox} aria-label="Expenses">
      <div className={styles.sheetToolbar}>
        <div className={styles.searchBox} role="search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            className={styles.searchInput}
            placeholder="Search name or section"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search expenses"
          />
        </div>
        {sort && (
          <button type="button" className={styles.button} onClick={() => setSort(null)}>
            <ListOrdered size={16} aria-hidden="true" />
            My order
          </button>
        )}
        {canEdit && (
          <div className={styles.headButtons}>
            <button type="button" className={styles.button} onClick={addRow} disabled={pending}>
              <Plus size={16} aria-hidden="true" />
              Add Row
            </button>
            <button type="button" className={styles.button} onClick={discard} disabled={pending || !dirty}>
              Discard
            </button>
            <button type="button" className={styles.buttonPrimary} onClick={save} disabled={pending || !dirty}>
              {pending ? "Saving…" : changeCount > 0 ? `Save Changes (${changeCount})` : "Save Changes"}
            </button>
            <button
              type="button"
              className={styles.button}
              aria-expanded={panel === "upload"}
              onClick={() => setPanel((p) => (p === "upload" ? null : "upload"))}
            >
              <Upload size={16} aria-hidden="true" />
              Upload file
            </button>
            <button
              type="button"
              className={styles.button}
              aria-expanded={panel === "sections"}
              onClick={() => setPanel((p) => (p === "sections" ? null : "sections"))}
            >
              <Settings2 size={16} aria-hidden="true" />
              Manage sections
            </button>
          </div>
        )}
      </div>
      {!canEdit && <p className={styles.sub}>Only a Super Admin can add or change expenses.</p>}

      {message && (
        <p className={message.ok ? styles.done : styles.error} role={message.ok ? "status" : "alert"}>
          {message.text}
        </p>
      )}

      {canEdit && panel === "upload" && (
        <UploadExpenses
          branches={branches}
          defaultBranch={defaultBranch}
          today={today}
          existingKeys={existingKeys}
          sections={sections}
          onDone={(m) => {
            setPanel(null);
            setMessage(m);
          }}
        />
      )}
      {canEdit && panel === "sections" && <ManageSections sections={sections} inUse={inUse} />}

      {removing && (
        <div className={styles.removeBox}>
          <label className={`${styles.field} ${styles.fieldWide}`}>
            <span>
              Remove {removing.name} ({formatPeso(Number(removing.amount))})? Why?
            </span>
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
              onClick={remove}
            >
              {pending ? "Removing…" : "Remove"}
            </button>
            <button type="button" className={styles.button} disabled={pending} onClick={() => setRemoving(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {canEdit && sort && <p className={styles.sub}>Sorted by a column: to move rows, go back to My order.</p>}
      {canEdit && !sort && q && <p className={styles.sub}>Moving rows is paused while searching.</p>}

      <p className={styles.sheetTotal}>
        {shown.length} expense{shown.length === 1 ? "" : "s"} · {shownLabel} · <strong>{formatPeso(total)}</strong>
      </p>

      <SheetTable
        columns={columns}
        rows={sheetRows}
        sort={sort}
        onSort={(key) =>
          setSort((s) => (s?.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: "asc" }))
        }
        onEdit={edit}
        onMove={canMove ? onMove : undefined}
        actionsWidth={canMove ? (touch ? 200 : 150) : 96}
        rowActions={
          canEdit
            ? (row) => (
                <div className={styles.rowActions}>
                  {canMove && (
                    <>
                      <button
                        type="button"
                        className={`${styles.rowButton} ${styles.phoneOnly}`}
                        aria-label="Move up"
                        onClick={() => step(row.key, -1)}
                      >
                        <ArrowUp size={14} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className={`${styles.rowButton} ${styles.phoneOnly}`}
                        aria-label="Move down"
                        onClick={() => step(row.key, 1)}
                      >
                        <ArrowDown size={14} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className={styles.rowButton}
                        title="Insert a row below"
                        aria-label="Insert a row below"
                        onClick={() => addBelow(row.key)}
                      >
                        <Plus size={14} aria-hidden="true" />
                      </button>
                    </>
                  )}
                  {row.isNew ? (
                    <button
                      type="button"
                      className={styles.rowButton}
                      onClick={() => {
                        setNewRows((prev) => prev.filter((r) => r.key !== row.key));
                        setRowErrors(({ [row.key]: _gone, ...rest }) => rest);
                      }}
                    >
                      Drop
                    </button>
                  ) : (
                    <button
                      type="button"
                      className={`${styles.rowButton} ${styles.buttonDanger}`}
                      disabled={pending}
                      onClick={() => {
                        setRemoving(saved.find((r) => r.id === row.key) ?? null);
                        setReason("");
                        setMessage(null);
                      }}
                    >
                      Remove
                    </button>
                  )}
                </div>
              )
            : undefined
        }
        actionsLabel={canMove ? "Rows" : "Remove"}
        empty="No other expenses for these dates and branch."
      />
    </section>
  );
}
