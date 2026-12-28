"use client";
// LinkAddOns (client): Inventory → Link Add-ons. One row per item option
// (grouped by Register header, Add-ons first): the products and pieces it
// takes per kilo, load or piece sold. Edit opens the option's list: pick a
// product and the pieces per row (up to 10), Save. Checked again on the
// server (lib/inventory.ts). Only headers ticked "Link to products"
// (decision 0044); links saved earlier under other headers are listed at
// the bottom ("Linked under other headers"): they still take stock until
// cleared (Clear asks first).
import { Fragment, useState, useTransition } from "react";
import { useShopWords } from "@/components/shop/ShopWords";
import { USES_PER_OPTION_MAX, formatPieces, type ProductUse } from "@/lib/inventory";
import { saveLinkAction } from "../actions";
import styles from "./inventory.module.css";

export type LinkOptionRow = {
  key: string;
  itemId: string;
  optionId: string;
  /** "Detergent – Ariel" */
  title: string;
  /** The Register header it is under */
  header: string;
  /** "per load", "per kilo", "each" */
  perUnit: string;
  uses: ProductUse[];
};

/** "Ariel 58ml" in `label` */
type ProductChoice = { id: string; sku: string; label: string; hidden: boolean };

type Props = { rows: LinkOptionRow[]; oldRows: LinkOptionRow[]; products: ProductChoice[] };

type EditRow = { productId: string; pieces: string };

export default function LinkAddOns({ rows, oldRows, products }: Props) {
  const words = useShopWords();
  const [pending, startTransition] = useTransition();
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<EditRow[]>([]);
  const [message, setMessage] = useState<{ key: string; ok: boolean; text: string } | null>(null);

  const byId = new Map(products.map((p) => [p.id, p]));
  const label = (uses: ProductUse[]) =>
    uses
      .map((u) => {
        const p = byId.get(u.productId);
        return p ? `${formatPieces(u.pieces)} ${p.label}` : null;
      })
      .filter(Boolean)
      .join(", ");

  function startEdit(row: LinkOptionRow) {
    setMessage(null);
    setEditing(row.key);
    setDraft(
      row.uses.length
        ? row.uses.map((u) => ({ productId: u.productId, pieces: String(u.pieces) }))
        : [{ productId: "", pieces: "1" }],
    );
  }

  function save(row: LinkOptionRow) {
    const uses = draft.filter((d) => d.productId !== "" || (d.pieces !== "" && d.pieces !== "1"));
    startTransition(async () => {
      const result = await saveLinkAction(row.itemId, row.optionId, uses);
      setMessage({ key: row.key, ok: result.ok, text: result.ok ? result.message : result.error });
      if (result.ok) setEditing(null);
    });
  }

  function clear(row: LinkOptionRow) {
    if (!window.confirm(`Clear ${row.title}? Its sales will stop taking ${label(row.uses)} off stock.`)) return;
    startTransition(async () => {
      const result = await saveLinkAction(row.itemId, row.optionId, []);
      setMessage({ key: row.key, ok: result.ok, text: result.ok ? result.message : result.error });
    });
  }

  if (products.length === 0) {
    return <p className={styles.note}>No products yet. Add them on the Inventory tab first, then link them here.</p>;
  }

  return (
    <div className={styles.card}>
      <p className={styles.note}>
        The products each option takes, in whole pieces, for every kilo, load or piece sold. A paid sale takes them off
        that branch&apos;s stock and a refund puts them back. Options with nothing linked take nothing, e.g.{" "}
        {words.nothingLinked}. Sales from before a link was saved don&apos;t change.
      </p>
      {rows.length === 0 && (
        <p className={styles.note}>No header is set to Link to products. Tick it on Items → headers.</p>
      )}
      <ul className={styles.options}>
        {rows.map((row, i) => {
          // The header's name, once, above its first row
          const header = row.header !== rows[i - 1]?.header ? row.header : null;
          const isEditing = editing === row.key;
          const msg = message?.key === row.key ? message : null;
          return (
            <Fragment key={row.key}>
              {header && (
                <li className={styles.cardTitle} style={{ paddingTop: 12 }}>
                  {header}
                </li>
              )}
              <li className={styles.optionRow}>
                <span className={styles.optionName}>
                  {row.title} <span className={styles.label}>({row.perUnit})</span>
                </span>
                <span className={styles.optionUses}>
                  {row.uses.length ? label(row.uses) : "Takes nothing from stock"}
                </span>
                {!isEditing && (
                  <button
                    type="button"
                    className={`${styles.button} ${styles.small}`}
                    disabled={pending}
                    onClick={() => startEdit(row)}
                  >
                    Edit
                  </button>
                )}
                {isEditing && (
                  <div className={styles.panel} style={{ flexBasis: "100%" }}>
                    {draft.map((d, i) => (
                      <div key={i} className={styles.useRow}>
                        <label className={`${styles.field} ${styles.fieldWide}`}>
                          <span className={styles.label}>Product</span>
                          <select
                            className={styles.input}
                            value={d.productId}
                            disabled={pending}
                            onChange={(e) =>
                              setDraft((rows) =>
                                rows.map((r, j) => (j === i ? { ...r, productId: e.target.value } : r)),
                              )
                            }
                          >
                            <option value="">Pick a product</option>
                            {products
                              .filter((x) => !x.hidden || x.id === d.productId)
                              .map((x) => (
                                <option key={x.id} value={x.id}>
                                  {x.sku} · {x.label}
                                  {x.hidden ? " (hidden)" : ""}
                                </option>
                              ))}
                          </select>
                        </label>
                        <label className={styles.field}>
                          <span className={styles.label}>Pieces {row.perUnit}</span>
                          <input
                            className={styles.input}
                            inputMode="numeric"
                            value={d.pieces}
                            disabled={pending}
                            onChange={(e) =>
                              setDraft((rows) => rows.map((r, j) => (j === i ? { ...r, pieces: e.target.value } : r)))
                            }
                          />
                        </label>
                        <button
                          type="button"
                          className={`${styles.button} ${styles.small}`}
                          disabled={pending}
                          onClick={() => setDraft((rows) => rows.filter((_, j) => j !== i))}
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                    <div className={styles.useRow}>
                      <button
                        type="button"
                        className={styles.button}
                        disabled={pending || draft.length >= USES_PER_OPTION_MAX}
                        onClick={() => setDraft((rows) => [...rows, { productId: "", pieces: "1" }])}
                      >
                        + Add product
                        {draft.length >= USES_PER_OPTION_MAX ? ` (${USES_PER_OPTION_MAX} is the most)` : ""}
                      </button>
                      <button
                        type="button"
                        className={styles.buttonPrimary}
                        disabled={pending}
                        onClick={() => save(row)}
                      >
                        {pending ? "Saving…" : "Save"}
                      </button>
                      <button
                        type="button"
                        className={styles.button}
                        disabled={pending}
                        onClick={() => setEditing(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
                {msg && (
                  <p
                    className={msg.ok ? styles.done : styles.error}
                    role={msg.ok ? "status" : "alert"}
                    style={{ flexBasis: "100%" }}
                  >
                    {msg.text}
                  </p>
                )}
              </li>
            </Fragment>
          );
        })}
      </ul>
      {oldRows.length > 0 && (
        <>
          <h3 className={styles.cardTitle} style={{ paddingTop: 16 }}>
            Linked under other headers
          </h3>
          <p className={styles.note}>
            Saved before only some headers could be linked. They still take stock at every sale. Clear them, or tick
            their header &quot;Link to products&quot; on Items → headers to edit them here.
          </p>
          <ul className={styles.options}>
            {oldRows.map((row) => {
              const msg = message?.key === row.key ? message : null;
              return (
                <li key={row.key} className={styles.optionRow}>
                  <span className={styles.optionName}>
                    {row.title}{" "}
                    <span className={styles.label}>
                      ({row.header} · {row.perUnit})
                    </span>
                  </span>
                  <span className={styles.optionUses}>{label(row.uses)}</span>
                  <button
                    type="button"
                    className={`${styles.button} ${styles.small}`}
                    disabled={pending}
                    onClick={() => clear(row)}
                  >
                    Clear
                  </button>
                  {msg && (
                    <p
                      className={msg.ok ? styles.done : styles.error}
                      role={msg.ok ? "status" : "alert"}
                      style={{ flexBasis: "100%" }}
                    >
                      {msg.text}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
