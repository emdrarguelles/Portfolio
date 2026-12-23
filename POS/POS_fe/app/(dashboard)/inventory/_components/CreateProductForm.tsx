"use client";
// CreateProductForm (client): Inventory → Add product (Inventory tick or
// Super Admin). Name, Variant (optional) and cost per piece; the app gives
// it the next SKU (INV-0001…). "Low at" is set per branch afterwards (Edit
// on the row). Checked again on the server (lib/inventory.ts).
import { useState, useTransition } from "react";
import { useShopWords } from "@/components/shop/ShopWords";
import { PRODUCT_NAME_MAX, VARIANT_MAX } from "@/lib/inventory";
import { addProductAction } from "../actions";
import styles from "./inventory.module.css";

export default function CreateProductForm({ nextSku }: { nextSku: string }) {
  const words = useShopWords();
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [variant, setVariant] = useState("");
  const [cost, setCost] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  function add(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    startTransition(async () => {
      const result = await addProductAction({ name, variant, cost: cost === "" ? "0" : cost });
      setMessage(result.ok ? { ok: true, text: result.message } : { ok: false, text: result.error });
      if (result.ok) {
        setName("");
        setVariant("");
        setCost("");
      }
    });
  }

  return (
    <form className={styles.card} onSubmit={add}>
      <h2 className={styles.cardTitle}>Add product</h2>
      <p className={styles.note}>
        Each size is its own product, e.g. {words.product} {words.variant} and {words.product} {words.otherVariant}.
        Stock is counted in whole pieces. This one gets SKU <strong>{nextSku}</strong>.
      </p>
      <div className={styles.form}>
        <label className={`${styles.field} ${styles.fieldWide}`}>
          <span className={styles.label}>Name</span>
          <input
            className={styles.input}
            maxLength={PRODUCT_NAME_MAX}
            placeholder={`e.g. ${words.product}`}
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
            placeholder={`e.g. ${words.variant}`}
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
            placeholder="e.g. 12.00"
            value={cost}
            disabled={pending}
            onChange={(e) => setCost(e.target.value)}
          />
        </label>
        <button type="submit" className={styles.buttonPrimary} disabled={pending}>
          {pending ? "Adding…" : "Add product"}
        </button>
      </div>
      {message && (
        <p
          className={message.ok ? styles.done : styles.error}
          role={message.ok ? "status" : "alert"}
          style={{ marginTop: 10 }}
        >
          {message.text}
        </p>
      )}
    </form>
  );
}
