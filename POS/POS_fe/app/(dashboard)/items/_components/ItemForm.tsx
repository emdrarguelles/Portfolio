"use client";
// ItemForm (client): add or edit one item on the Items page. Name, the
// Register step it shows under, whether it asks who handled it, and its
// options (name, price, per load / per kilo / each). A saved option can't
// be removed, only hidden (sales point at it); a new, unsaved one can be
// removed. The server checks everything again (lib/items.ts checkItemDraft).
import { useState } from "react";
import { useShopWords } from "@/components/shop/ShopWords";
import { moneyTyping } from "@/lib/pay-info";
import {
  LABEL_MAX,
  NAME_MAX,
  OPTIONS_MAX,
  UNIT_TEXT,
  UNITS,
  type CatalogItem,
  type ItemDraft,
  type OptionDraft,
  type RegisterStep,
  type StepId,
  type Unit,
} from "@/lib/items";
import styles from "./items.module.css";

const toDraft = (item: CatalogItem | null, step: StepId, unit: Unit): ItemDraft =>
  item
    ? {
        name: item.name,
        step: item.step,
        needsStaff: item.needsStaff,
        options: item.options.map((o) => ({
          id: o.id,
          label: o.label,
          price: o.price.toFixed(2),
          unit: o.unit,
          hidden: Boolean(o.hidden),
        })),
      }
    : { name: "", step, needsStaff: step === 1, options: [{ id: null, label: "", price: "", unit, hidden: false }] };

type ItemFormProps = {
  /** null = a new item */
  item: CatalogItem | null;
  /** Register steps in order, hidden ones included */
  steps: RegisterStep[];
  pending: boolean;
  onSave: (draft: ItemDraft) => void;
  onCancel: () => void;
};

export default function ItemForm({ item, steps, pending, onSave, onCancel }: ItemFormProps) {
  const words = useShopWords();
  // A new item starts under the first shown step
  const [draft, setDraft] = useState<ItemDraft>(() =>
    toDraft(item, (steps.find((s) => !s.hidden) ?? steps[0]).id, words.unit),
  );

  const setOption = (i: number, change: Partial<OptionDraft>) =>
    setDraft((d) => ({ ...d, options: d.options.map((o, j) => (j === i ? { ...o, ...change } : o)) }));

  return (
    <form
      className={styles.form}
      onSubmit={(e) => {
        e.preventDefault();
        onSave(draft);
      }}
    >
      <label className={styles.payWide}>
        <span className={styles.label}>Item name (as on the Register tile)</span>
        <input
          className={styles.input}
          required
          maxLength={NAME_MAX}
          disabled={pending}
          value={draft.name}
          onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
        />
      </label>
      <label>
        <span className={styles.label}>Register header</span>
        <select
          className={styles.input}
          disabled={pending}
          value={draft.step}
          onChange={(e) => setDraft((d) => ({ ...d, step: Number(e.target.value) as StepId }))}
        >
          {steps.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
              {s.hidden ? " (hidden header)" : ""}
            </option>
          ))}
        </select>
      </label>
      <label className={styles.checkLabel}>
        <input
          type="checkbox"
          disabled={pending}
          checked={draft.needsStaff}
          onChange={(e) => setDraft((d) => ({ ...d, needsStaff: e.target.checked }))}
        />
        Asks who handled it
      </label>

      <div className={`${styles.formWide} ${styles.lines}`}>
        {draft.options.map((o, i) => (
          <div key={o.id ?? `new-${i}`} className={styles.optionRow}>
            <label>
              <span className={styles.label}>Option name</span>
              <input
                className={styles.input}
                required
                maxLength={LABEL_MAX}
                placeholder={`e.g. ${words.option}`}
                disabled={pending}
                value={o.label}
                onChange={(e) => setOption(i, { label: e.target.value })}
              />
            </label>
            <label>
              <span className={styles.label}>Price (₱)</span>
              <input
                className={styles.input}
                inputMode="decimal"
                autoComplete="off"
                required
                placeholder="0.00"
                disabled={pending}
                value={o.price}
                onChange={(e) => setOption(i, { price: moneyTyping(e.target.value) })}
              />
            </label>
            <label>
              <span className={styles.label}>Charged</span>
              <select
                className={styles.input}
                disabled={pending}
                value={o.unit}
                onChange={(e) => setOption(i, { unit: e.target.value as Unit })}
              >
                {UNITS.map((u) => (
                  <option key={u} value={u}>
                    {UNIT_TEXT[u]}
                  </option>
                ))}
              </select>
            </label>
            {o.id === null ? (
              <button
                type="button"
                className={styles.linkButton}
                disabled={pending}
                onClick={() => setDraft((d) => ({ ...d, options: d.options.filter((_, j) => j !== i) }))}
              >
                Remove
              </button>
            ) : (
              <label className={styles.checkLabel}>
                <input
                  type="checkbox"
                  disabled={pending}
                  checked={o.hidden}
                  onChange={(e) => setOption(i, { hidden: e.target.checked })}
                />
                Hidden
              </label>
            )}
          </div>
        ))}
        <button
          type="button"
          className={styles.linkButton}
          disabled={pending || draft.options.length >= OPTIONS_MAX}
          onClick={() =>
            setDraft((d) => ({
              ...d,
              options: [...d.options, { id: null, label: "", price: "", unit: words.unit, hidden: false }],
            }))
          }
        >
          + Add an option
        </button>
      </div>

      <p className={styles.payNote}>
        A price of ₱0.00 is fine (for example {words.freeOption}). A saved option can&apos;t be removed, only hidden:
        hidden options don&apos;t show on the Register but stay here. Past sales keep the price they were sold at.
      </p>
      <div className={styles.payActions}>
        <button type="submit" className={styles.buttonPrimary} disabled={pending}>
          {pending ? "Saving…" : item ? "Save" : "Add item"}
        </button>
        <button type="button" className={styles.buttonSecondary} disabled={pending} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
