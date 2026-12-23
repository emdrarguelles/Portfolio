"use client";
// InventoryTable (client): the stock table (shared DataTable). One row per
// product (per branch under All branches): SKU, Name, Variant, stock in
// pieces. Buttons open a form under the row: Restock (everyone), Used /
// waste, Stock count, Edit (name, variant, cost, Low at, hide) and History (Inventory tick or Super Admin). Forms only
// when the page has a branch to write to (`writeTo`). Every change is
// checked again on the server (inventory/actions.ts).
import { useState, useTransition } from "react";
import DataTable, { type DataColumn } from "@/components/table/DataTable";
import { formatPeso } from "@/lib/format";
import { PRODUCT_NAME_MAX, REASON_MAX, VARIANT_MAX, formatPieces } from "@/lib/inventory";
import {
  countStockAction,
  editProductAction,
  hideProductAction,
  restockAction,
  setLowAtAction,
  takeStockAction,
} from "../actions";
import { isTouchScreen } from "@/lib/touch-keyboard";
import styles from "./inventory.module.css";

export type InventoryRow = {
  key: string;
  productId: string;
  sku: string;
  name: string;
  /** "" = none */
  variant: string;
  /** "Ariel 58ml" */
  label: string;
  hidden: boolean;
  branchId: number;
  branchName: string;
  stock: number;
  /** 0 = not set */
  lowAt: number;
  low: boolean;
  /** null = not shown (no Inventory tick) */
  cost: number | null;
  value: number | null;
  /** Newest first */
  history: string[];
};

type Kind = "restock" | "use" | "count" | "edit" | "history";

type InventoryTableProps = {
  rows: InventoryRow[];
  showBranch: boolean;
  /** The branch changes go to; null = look only (the page shows why) */
  writeTo: number | null;
  manage: boolean;
  empty: string;
};

export default function InventoryTable({ rows, showBranch, writeTo, manage, empty }: InventoryTableProps) {
  const [open, setOpen] = useState<{ key: string; kind: Kind } | null>(null);
  const [message, setMessage] = useState<{ key: string; ok: boolean; text: string } | null>(null);

  const toggle = (row: InventoryRow, kind: Kind) => {
    setMessage(null);
    setOpen((o) => (o?.key === row.key && o.kind === kind ? null : { key: row.key, kind }));
  };
  const canWrite = (row: InventoryRow) => writeTo !== null && row.branchId === writeTo;

  const columns: DataColumn<InventoryRow>[] = [
    { key: "sku", label: "SKU", align: "left", width: 100, sortValue: (r) => r.sku, cell: (r) => r.sku },
    {
      key: "name",
      label: "Name",
      align: "left",
      width: 180,
      sortValue: (r) => r.name.toLowerCase(),
      cell: (r) => (
        <>
          {r.name}
          {r.hidden && <span className={styles.hiddenTag}>Hidden</span>}
        </>
      ),
    },
    {
      key: "variant",
      label: "Variant",
      align: "left",
      width: 110,
      sortValue: (r) => r.variant.toLowerCase(),
      cell: (r) => r.variant || "–",
    },
    ...(showBranch
      ? [
          {
            key: "branch",
            label: "Branch",
            width: 160,
            sortValue: (r: InventoryRow) => r.branchName,
            cell: (r: InventoryRow) => r.branchName,
          },
        ]
      : []),
    {
      key: "stock",
      label: "In stock",
      width: 130,
      sortValue: (r) => r.stock,
      cell: (r) => (
        <>
          <span className={r.stock < 0 ? styles.negative : undefined}>{formatPieces(r.stock)}</span>
          {r.low && <span className={styles.lowTag}>Low</span>}
        </>
      ),
    },
    {
      key: "lowAt",
      label: "Low at",
      width: 120,
      sortValue: (r) => r.lowAt,
      cell: (r) => (r.lowAt > 0 ? formatPieces(r.lowAt) : "Not set"),
    },
    ...(manage
      ? [
          {
            key: "cost",
            label: "Cost",
            width: 110,
            sortValue: (r: InventoryRow) => r.cost ?? 0,
            cell: (r: InventoryRow) => formatPeso(r.cost ?? 0),
          },
          {
            key: "value",
            label: "Stock value",
            width: 130,
            sortValue: (r: InventoryRow) => r.value ?? 0,
            cell: (r: InventoryRow) => formatPeso(r.value ?? 0),
          },
        ]
      : []),
    {
      key: "actions",
      label: "Actions",
      hideLabel: true,
      width: 330,
      cell: (r) => (
        <div className={styles.rowButtons}>
          {canWrite(r) && !r.hidden && (
            <button type="button" className={`${styles.button} ${styles.small}`} onClick={() => toggle(r, "restock")}>
              Restock
            </button>
          )}
          {manage && canWrite(r) && !r.hidden && (
            <>
              <button type="button" className={`${styles.button} ${styles.small}`} onClick={() => toggle(r, "use")}>
                Used / waste
              </button>
              <button type="button" className={`${styles.button} ${styles.small}`} onClick={() => toggle(r, "count")}>
                Stock count
              </button>
            </>
          )}
          {manage && canWrite(r) && (
            <button type="button" className={`${styles.button} ${styles.small}`} onClick={() => toggle(r, "edit")}>
              Edit
            </button>
          )}
          {manage && (
            <button type="button" className={`${styles.button} ${styles.small}`} onClick={() => toggle(r, "history")}>
              History ({r.history.length})
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <DataTable
      label="Inventory"
      columns={columns}
      rows={rows}
      rowKey={(r) => r.key}
      empty={empty}
      sortable
      rowClassName={(r) => (r.low ? styles.lowRow : undefined)}
      panel={(r) => {
        const msg = message?.key === r.key ? message : null;
        if (open?.key !== r.key) {
          return msg ? <Message ok={msg.ok} text={msg.text} /> : null;
        }
        const done = (ok: boolean, text: string) => {
          setMessage({ key: r.key, ok, text });
          if (ok) setOpen(null);
        };
        return (
          <div className={styles.panel}>
            {open.kind === "restock" && <RestockForm row={r} branchId={writeTo!} onDone={done} />}
            {open.kind === "use" && <UseForm row={r} branchId={writeTo!} onDone={done} />}
            {open.kind === "count" && <CountForm row={r} branchId={writeTo!} onDone={done} />}
            {open.kind === "edit" && <EditForm row={r} branchId={writeTo!} onDone={done} />}
            {open.kind === "history" &&
              (r.history.length ? (
                <ul className={styles.history}>
                  {r.history.map((h, i) => (
                    <li key={i}>{h}</li>
                  ))}
                </ul>
              ) : (
                <p className={styles.note}>No stock changes here yet.</p>
              ))}
            {msg && <Message ok={msg.ok} text={msg.text} />}
          </div>
        );
      }}
    />
  );
}

function Message({ ok, text }: { ok: boolean; text: string }) {
  return (
    <p className={ok ? styles.done : styles.error} role={ok ? "status" : "alert"}>
      {text}
    </p>
  );
}

type FormProps = { row: InventoryRow; branchId: number; onDone: (ok: boolean, text: string) => void };

/** Runs an action and reports back (errors keep the form open) */
function useSubmit(onDone: FormProps["onDone"]) {
  const [pending, startTransition] = useTransition();
  const submit = (run: () => Promise<{ ok: true; message: string } | { ok: false; error: string }>) =>
    startTransition(async () => {
      const result = await run();
      onDone(result.ok, result.ok ? result.message : result.error);
    });
  return { pending, submit };
}

function RestockForm({ row, branchId, onDone }: FormProps) {
  const { pending, submit } = useSubmit(onDone);
  const [amount, setAmount] = useState("");
  const [paid, setPaid] = useState("");
  return (
    <form
      className={styles.form}
      onSubmit={(e) => {
        e.preventDefault();
        submit(() => restockAction(branchId, row.productId, amount, paid));
      }}
    >
      <label className={styles.field}>
        <span className={styles.label}>Pieces received</span>
        <input
          className={styles.input}
          inputMode="numeric"
          autoFocus={!isTouchScreen()}
          value={amount}
          disabled={pending}
          onChange={(e) => setAmount(e.target.value)}
        />
      </label>
      <label className={styles.field}>
        <span className={styles.label}>Paid (₱, optional)</span>
        <input
          className={styles.input}
          inputMode="decimal"
          value={paid}
          disabled={pending}
          onChange={(e) => setPaid(e.target.value)}
        />
      </label>
      <button type="submit" className={styles.buttonPrimary} disabled={pending}>
        {pending ? "Saving…" : `Add to ${row.label}`}
      </button>
    </form>
  );
}

function UseForm({ row, branchId, onDone }: FormProps) {
  const { pending, submit } = useSubmit(onDone);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  return (
    <form
      className={styles.form}
      onSubmit={(e) => {
        e.preventDefault();
        submit(() => takeStockAction(branchId, row.productId, amount, reason));
      }}
    >
      <label className={styles.field}>
        <span className={styles.label}>Pieces used or wasted</span>
        <input
          className={styles.input}
          inputMode="numeric"
          autoFocus={!isTouchScreen()}
          value={amount}
          disabled={pending}
          onChange={(e) => setAmount(e.target.value)}
        />
      </label>
      <label className={`${styles.field} ${styles.fieldWide}`}>
        <span className={styles.label}>Reason</span>
        <input
          className={styles.input}
          maxLength={REASON_MAX}
          placeholder="e.g. spilled, used for cleaning"
          value={reason}
          disabled={pending}
          onChange={(e) => setReason(e.target.value)}
        />
      </label>
      <button type="submit" className={styles.buttonPrimary} disabled={pending}>
        {pending ? "Saving…" : "Take off stock"}
      </button>
    </form>
  );
}

function CountForm({ row, branchId, onDone }: FormProps) {
  const { pending, submit } = useSubmit(onDone);
  const [counted, setCounted] = useState("");
  const [reason, setReason] = useState("");
  return (
    <form
      className={styles.form}
      onSubmit={(e) => {
        e.preventDefault();
        submit(() => countStockAction(branchId, row.productId, counted, reason));
      }}
    >
      <label className={styles.field}>
        <span className={styles.label}>Pieces on the shelf now</span>
        <input
          className={styles.input}
          inputMode="numeric"
          autoFocus={!isTouchScreen()}
          value={counted}
          disabled={pending}
          onChange={(e) => setCounted(e.target.value)}
        />
      </label>
      <label className={`${styles.field} ${styles.fieldWide}`}>
        <span className={styles.label}>Note (optional)</span>
        <input
          className={styles.input}
          maxLength={REASON_MAX}
          placeholder="e.g. monthly count"
          value={reason}
          disabled={pending}
          onChange={(e) => setReason(e.target.value)}
        />
      </label>
      <button type="submit" className={styles.buttonPrimary} disabled={pending}>
        {pending ? "Saving…" : "Save count"}
      </button>
    </form>
  );
}

function EditForm({ row, branchId, onDone }: FormProps) {
  const { pending, submit } = useSubmit(onDone);
  const [name, setName] = useState(row.name);
  const [variant, setVariant] = useState(row.variant);
  const [cost, setCost] = useState(String(row.cost ?? 0));
  const [lowAt, setLowAt] = useState(row.lowAt > 0 ? String(row.lowAt) : "");
  return (
    <form
      className={styles.form}
      onSubmit={(e) => {
        e.preventDefault();
        submit(async () => {
          const changedDetails =
            name.trim() !== row.name || variant.trim() !== row.variant || Number(cost) !== row.cost;
          const changedLow = (lowAt === "" ? 0 : Number(lowAt)) !== row.lowAt;
          if (!changedDetails && !changedLow) return { ok: false, error: "Nothing was changed." };
          const messages: string[] = [];
          if (changedDetails) {
            const a = await editProductAction(row.productId, { name, variant, cost });
            if (!a.ok) return a;
            messages.push(a.message);
          }
          if (changedLow) {
            const b = await setLowAtAction(branchId, row.productId, lowAt === "" ? "0" : lowAt);
            if (!b.ok) return b;
            messages.push(b.message);
          }
          return { ok: true, message: messages.join(" ") };
        });
      }}
    >
      <label className={`${styles.field} ${styles.fieldWide}`}>
        <span className={styles.label}>Name</span>
        <input
          className={styles.input}
          maxLength={PRODUCT_NAME_MAX}
          value={name}
          disabled={pending}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <label className={styles.field}>
        <span className={styles.label}>Variant (optional)</span>
        <input
          className={styles.input}
          maxLength={VARIANT_MAX}
          value={variant}
          disabled={pending}
          onChange={(e) => setVariant(e.target.value)}
        />
      </label>
      <label className={styles.field}>
        <span className={styles.label}>Cost per piece (₱)</span>
        <input
          className={styles.input}
          inputMode="decimal"
          value={cost}
          disabled={pending}
          onChange={(e) => setCost(e.target.value)}
        />
      </label>
      <label className={styles.field}>
        <span className={styles.label}>Low at, {row.branchName} (pieces; empty = no warning)</span>
        <input
          className={styles.input}
          inputMode="numeric"
          value={lowAt}
          disabled={pending}
          onChange={(e) => setLowAt(e.target.value)}
        />
      </label>
      <button type="submit" className={styles.buttonPrimary} disabled={pending}>
        {pending ? "Saving…" : "Save"}
      </button>
      <button
        type="button"
        className={styles.button}
        disabled={pending}
        onClick={() => submit(() => hideProductAction(row.productId, !row.hidden))}
      >
        {row.hidden ? "Show again" : "Hide product"}
      </button>
    </form>
  );
}
