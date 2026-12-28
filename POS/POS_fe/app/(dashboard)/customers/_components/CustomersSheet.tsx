"use client";
// CustomersSheet (client): the Customers page's spreadsheet (SheetTable).
//
// - Edit any Name / Phone / Location / Email / Notes cell, or Add Row; the
//   changes are highlighted and NOT saved until Save Changes (Discard drops
//   them). Leaving the page with unsaved changes asks first.
// - Save Changes is all or nothing: the server checks every row (same rules
//   as the Register, no duplicate phone). If any row has a problem, nothing
//   is saved and only the rows with problems are shown, each with its message.
//   They stay while being fixed; the full list is back with Show all rows,
//   Add Row, Discard, a good save, or once the last of them is removed
//   (lib/customer-sheet.ts).
// - Orders and Total spent are read-only in the table: "Before this POS"
//   (set with Edit, above Archive; or by import) + this POS's linked sales,
//   refunded ones out.
// - Search (name, phone, location, email), tap a header to sort, pages of 50.
// - Archive / Restore saves straight away (after asking). Archived customers
//   are hidden unless "Show archived".
// Sorting and search use the SAVED values, so rows don't jump while typing.
//
// Everyone signed in sees this list. `canEdit` = Super Admin or a role
// ticked for Customers: everything above. Everyone else: read-only (no
// cell editing, no Add Row / Save), and each row has "Request change"
// (RequestCustomerDialog): an approver does it from the Requests page.
// Super Admins also get Upload file (UploadCustomers, decision 0047).
import { useEffect, useMemo, useState, useTransition } from "react";
import { Plus, Search, ChevronLeft, ChevronRight, Upload } from "lucide-react";
import UploadCustomers from "./UploadCustomers";
import SheetTable, { type SheetColumn, type SheetRow, type SheetSort } from "@/components/sheet/SheetTable";
import { refusedFrom, showsRow, withoutRow, type RefusedRows } from "@/lib/customer-sheet";
import { CUSTOMER_FIELD_MAX, phoneDigits } from "@/lib/customers";
import { formatCount, formatPeso } from "@/lib/format";
import { archiveCustomerAction, saveCustomersAction } from "../actions";
import EditTotalsDialog from "./EditTotalsDialog";
import RequestCustomerDialog from "./RequestCustomerDialog";
import styles from "./customers.module.css";

export type CustomerSheetRow = {
  id: string;
  name: string;
  phone: string;
  location: string;
  email: string;
  notes: string;
  /** Total = "Before this POS" + this POS's sales */
  orders: number;
  spent: number;
  posOrders: number;
  posSpent: number;
  priorOrders: number;
  priorSpent: number;
  /** "Dec 3, 2026, 9:10 AM by Boss", or null if never set */
  priorSetBy: string | null;
  archived: boolean;
};

const FIELDS = ["name", "phone", "location", "email", "notes"] as const;
type Field = (typeof FIELDS)[number];
type Values = Record<Field, string>;

const PAGE_SIZE = 50;
const EMPTY_VALUES: Values = { name: "", phone: "", location: "", email: "", notes: "" };

const COLUMNS: SheetColumn[] = [
  { key: "name", label: "Name (required)", editable: true, maxLength: CUSTOMER_FIELD_MAX.name, width: 200 },
  {
    key: "phone",
    label: "Phone (required)",
    editable: true,
    maxLength: CUSTOMER_FIELD_MAX.phone,
    inputMode: "tel",
    width: 150,
  },
  { key: "location", label: "Location", editable: true, maxLength: CUSTOMER_FIELD_MAX.location, width: 140 },
  { key: "email", label: "Email", editable: true, maxLength: CUSTOMER_FIELD_MAX.email, inputMode: "email", width: 200 },
  { key: "notes", label: "Notes", editable: true, maxLength: CUSTOMER_FIELD_MAX.notes, width: 220 },
  { key: "orders", label: "Orders", align: "right", width: 80 },
  { key: "spent", label: "Total spent", align: "right", width: 120 },
];

function matches(c: CustomerSheetRow, q: string): boolean {
  if (!q) return true;
  const text = q.toLowerCase();
  if ([c.name, c.location, c.email].some((v) => v.toLowerCase().includes(text))) return true;
  const digits = phoneDigits(q);
  return digits.length >= 3 && phoneDigits(c.phone).includes(digits);
}

/** Same columns, nothing editable (people who can only ask for changes) */
const READ_ONLY_COLUMNS: SheetColumn[] = COLUMNS.map((c) => ({
  ...c,
  label: c.label.replace(" (required)", ""),
  editable: false,
}));

type CustomersSheetProps = {
  customers: CustomerSheetRow[];
  lastUpdated: string;
  canEdit: boolean;
  /** Super Admin: Upload file (decision 0047) */
  canUpload?: boolean;
};

export default function CustomersSheet({ customers, lastUpdated, canEdit, canUpload = false }: CustomersSheetProps) {
  const [drafts, setDrafts] = useState<Record<string, Partial<Values>>>({});
  const [newRows, setNewRows] = useState<{ key: string; values: Values }[]>([]);
  const [nextNew, setNextNew] = useState(1);
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SheetSort>({ key: "name", dir: "asc" });
  const [page, setPage] = useState(1);
  const [showArchived, setShowArchived] = useState(false);
  // Rows the last save refused: only these show (empty = every row)
  const [refused, setRefused] = useState<RefusedRows>([]);
  const [pending, startTransition] = useTransition();
  // Edit (orders and amount spent before this POS): the customer being edited
  const [editing, setEditing] = useState<CustomerSheetRow | null>(null);
  // Request change (read-only people): the customer it's about
  const [asking, setAsking] = useState<CustomerSheetRow | null>(null);
  const [uploading, setUploading] = useState(false);

  const byId = useMemo(() => new Map(customers.map((c) => [c.id, c])), [customers]);
  const valueOf = (c: CustomerSheetRow, f: Field) => drafts[c.id]?.[f] ?? c[f];
  const changedOf = (c: CustomerSheetRow) => new Set(FIELDS.filter((f) => valueOf(c, f) !== c[f]));
  const editedIds = customers.filter((c) => changedOf(c).size > 0).map((c) => c.id);
  const filledNew = newRows.filter((r) => FIELDS.some((f) => r.values[f].trim()));
  const dirty = editedIds.length > 0 || filledNew.length > 0;

  // Leaving with unsaved changes: ask first (closing / reloading the tab, and links inside the app)
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    const onClick = (e: MouseEvent) => {
      const link = (e.target as HTMLElement).closest("a[href]");
      if (link && !window.confirm("You have unsaved changes on Customers. Leave without saving?")) {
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

  const shown = useMemo(() => {
    const q = search.trim();
    const list = customers
      .filter((c) => showArchived || !c.archived)
      .filter((c) => showsRow(refused, c.id))
      .filter((c) => matches(c, q));
    const dir = sort.dir === "asc" ? 1 : -1;
    return list.sort((a, b) => {
      const k = sort.key as keyof CustomerSheetRow;
      const x = a[k];
      const y = b[k];
      if (typeof x === "number" && typeof y === "number") return (x - y) * dir;
      return String(x).localeCompare(String(y), undefined, { sensitivity: "base" }) * dir;
    });
  }, [customers, search, sort, showArchived, refused]);

  const pageCount = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const pageRows = shown.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  const rows: SheetRow[] = [
    ...newRows
      .filter((r) => showsRow(refused, r.key))
      .map((r) => ({
        key: r.key,
        number: null,
        isNew: true,
        values: { ...r.values, orders: "—", spent: "—" },
        changed: new Set(FIELDS.filter((f) => r.values[f] !== "")),
        error: rowErrors[r.key],
      })),
    ...pageRows.map((c, i) => ({
      key: c.id,
      number: (current - 1) * PAGE_SIZE + i + 1,
      muted: c.archived,
      values: {
        ...Object.fromEntries(FIELDS.map((f) => [f, valueOf(c, f)])),
        orders: formatCount(c.orders),
        spent: formatPeso(c.spent),
      },
      changed: changedOf(c),
      error: rowErrors[c.id],
    })),
  ];

  function edit(rowKey: string, field: string, value: string) {
    // While only the refused rows show, the message (with Show all rows) stays
    if (refused.length === 0) setMessage(null);
    setRowErrors(({ [rowKey]: _gone, ...rest }) => rest);
    if (rowKey.startsWith("new-")) {
      setNewRows((prev) => prev.map((r) => (r.key === rowKey ? { ...r, values: { ...r.values, [field]: value } } : r)));
    } else {
      setDrafts((prev) => ({ ...prev, [rowKey]: { ...prev[rowKey], [field]: value } }));
    }
  }

  function addRow() {
    setMessage(null);
    setRefused([]); // or the new row would be hidden
    setNewRows((prev) => [{ key: `new-${nextNew}`, values: { ...EMPTY_VALUES } }, ...prev]);
    setNextNew((n) => n + 1);
  }

  function removeNewRow(key: string) {
    const left = withoutRow(refused, key);
    const { [key]: _gone, ...errors } = rowErrors;
    setNewRows((prev) => prev.filter((r) => r.key !== key));
    setRowErrors(errors);
    setRefused(left);
    // No problem row left: "Nothing was saved…" no longer applies
    if (left.length === 0 && Object.keys(errors).length === 0) setMessage(null);
  }

  function discard() {
    if (dirty && !window.confirm("Throw away all unsaved changes?")) return;
    setDrafts({});
    setNewRows([]);
    setRowErrors({});
    setRefused([]);
    setMessage(null);
  }

  function save() {
    const changes = [
      ...editedIds.map((id) => {
        const c = byId.get(id)!;
        return { key: id, id, fields: Object.fromEntries(FIELDS.map((f) => [f, valueOf(c, f)])) };
      }),
      ...filledNew.map((r) => ({ key: r.key, id: null, fields: r.values })),
    ];
    setMessage(null);
    startTransition(async () => {
      const result = await saveCustomersAction(changes);
      if (!result.ok) {
        setRowErrors(result.rowErrors ?? {});
        setRefused(refusedFrom(result.rowErrors));
        setMessage({ ok: false, text: result.error });
        return;
      }
      setDrafts({});
      setNewRows([]);
      setRowErrors({});
      setRefused([]);
      setMessage({ ok: true, text: result.message });
    });
  }

  function archive(c: CustomerSheetRow) {
    const ask = c.archived
      ? `Restore ${c.name}? They can be picked at the Register again.`
      : `Archive ${c.name}? They won't show in the Register search or this list (use Show archived to see them). Their past sales still count.`;
    if (!window.confirm(ask)) return;
    setMessage(null);
    startTransition(async () => {
      const result = await archiveCustomerAction(c.id, !c.archived);
      if (result.ok) setRefused((prev) => withoutRow(prev, c.id));
      setMessage(result.ok ? { ok: true, text: result.message } : { ok: false, text: result.error });
    });
  }

  const changeCount = editedIds.length + filledNew.length;

  return (
    <section className={styles.sheet}>
      <div className={styles.toolbar}>
        <div className={styles.search} role="search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            placeholder="Search name, phone, location or email"
            aria-label="Search customers"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <label className={styles.toggle}>
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(e) => {
              setShowArchived(e.target.checked);
              setPage(1);
            }}
          />
          Show archived
        </label>
        {canEdit && (
          <div className={styles.actions}>
            <button type="button" className={styles.button} onClick={addRow} disabled={pending}>
              <Plus size={16} aria-hidden="true" /> Add Row
            </button>
            <button type="button" className={styles.button} onClick={discard} disabled={pending || !dirty}>
              Discard
            </button>
            <button type="button" className={styles.buttonPrimary} onClick={save} disabled={pending || !dirty}>
              {pending ? "Saving…" : changeCount ? `Save Changes (${changeCount})` : "Save Changes"}
            </button>
            {canUpload && (
              <button
                type="button"
                className={styles.button}
                aria-expanded={uploading}
                disabled={pending || dirty}
                title={dirty ? "Save or discard your changes first" : undefined}
                onClick={() => setUploading((u) => !u)}
              >
                <Upload size={16} aria-hidden="true" /> Upload file
              </button>
            )}
          </div>
        )}
      </div>

      {canUpload && uploading && (
        <UploadCustomers
          existing={customers.map((c) => ({
            id: c.id,
            name: c.name,
            phone: c.phone,
            location: c.location,
            archived: c.archived,
          }))}
          onDone={(m) => {
            setUploading(false);
            setMessage(m);
          }}
        />
      )}

      {!canEdit && (
        <p className={styles.readOnlyNote}>
          You can look up customers here. To change one, tap Request change on its row: an approver can approve it on
          the Requests page.
        </p>
      )}

      <p className={styles.meta}>
        {lastUpdated}
        {dirty && <span className={styles.unsaved}> · Unsaved changes are highlighted</span>}
      </p>

      {message && (
        <p className={message.ok ? styles.done : styles.error} role={message.ok ? "status" : "alert"}>
          {message.text}
          {refused.length > 0 && (
            <>
              {" "}
              <button type="button" className={styles.linkButton} onClick={() => setRefused([])}>
                Show all rows
              </button>
            </>
          )}
        </p>
      )}

      <SheetTable
        columns={canEdit ? COLUMNS : READ_ONLY_COLUMNS}
        rows={rows}
        sort={sort}
        onSort={(key) => {
          setSort((s) =>
            s.key === key
              ? { key, dir: s.dir === "asc" ? "desc" : "asc" }
              : { key, dir: key === "orders" || key === "spent" ? "desc" : "asc" },
          );
          setPage(1);
        }}
        onEdit={edit}
        actionsLabel=""
        rowActions={(row) => {
          if (row.isNew) {
            return (
              <button type="button" className={styles.rowButton} onClick={() => removeNewRow(row.key)}>
                Remove
              </button>
            );
          }
          const c = byId.get(row.key)!;
          if (!canEdit) {
            return (
              <button type="button" className={styles.rowButton} onClick={() => setAsking(c)}>
                Request change
              </button>
            );
          }
          return (
            <div className={styles.rowActions}>
              <button
                type="button"
                className={styles.rowButton}
                onClick={() => {
                  if (refused.length === 0) setMessage(null);
                  setEditing(c);
                }}
                disabled={pending}
              >
                Edit
              </button>
              <button
                type="button"
                className={c.archived ? styles.rowButton : `${styles.rowButton} ${styles.rowButtonDanger}`}
                onClick={() => archive(c)}
                disabled={pending}
              >
                {c.archived ? "Restore" : "Archive"}
              </button>
            </div>
          );
        }}
        empty={
          search.trim()
            ? `No customer matches “${search.trim()}”.`
            : "No customers yet. Use Add Row, or add them at the Register."
        }
      />

      {asking && <RequestCustomerDialog customer={asking} onClose={() => setAsking(null)} />}

      {editing && (
        <EditTotalsDialog
          customer={editing}
          onDone={(text) => setMessage({ ok: true, text })}
          onClose={() => setEditing(null)}
        />
      )}

      <div className={styles.pager}>
        <span>
          {formatCount(shown.length)} customer{shown.length === 1 ? "" : "s"}
          {!showArchived && customers.some((c) => c.archived) && " (archived ones hidden)"}
        </span>
        <div className={styles.pagerButtons}>
          {/* Phones: only the arrows show (the words are hidden; screen readers still say them) */}
          <button
            type="button"
            className={`${styles.button} ${styles.pageButton}`}
            aria-label="Previous page"
            onClick={() => setPage(current - 1)}
            disabled={current <= 1}
          >
            <ChevronLeft size={16} aria-hidden="true" />
            <span className={styles.pageWord}>Previous</span>
          </button>
          <span>
            Page {current} of {pageCount}
          </span>
          <button
            type="button"
            className={`${styles.button} ${styles.pageButton}`}
            aria-label="Next page"
            onClick={() => setPage(current + 1)}
            disabled={current >= pageCount}
          >
            <span className={styles.pageWord}>Next</span>
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
