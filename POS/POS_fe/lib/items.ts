// The catalog: what staff can ring up on the Register, and at what price.
// Pure rules, used by the browser and the server alike (no files here).
// Saved in data/items.json (lib/data/items.ts), edited on the Items page
// (managers). The starting list is lib/items-seed.ts.
//
// - Ids never change once made (sales and parked orders point at them);
//   renaming changes only the name / label. New ids come from the name.
// - Nothing is deleted: an item or an option is hidden instead. Hidden ones
//   don't show on the Register and can't be sold; they show again when
//   un-hidden. An item with no shown options doesn't show either.
// - Every sale saves its line names and prices, so editing never changes
//   past sales.
// - Register steps (the Register's tabs; called "headers" on screen) are saved too: added, renamed,
//   reordered and hidden on the Items page (never deleted, up to 8). A
//   hidden step takes its items off the Register (sellableCatalog).
// - A step can be "one item per order" (developer, 2026-12-04: Drop-Off OR
//   Self-Service, never both, never more than 1): its items are sold at
//   quantity 1 only, and an order holds at most one of them
//   (sellableCatalog stamps `onePerOrder` on those items; lib/cart.ts
//   checks it).
import { SHOP_WORDS, type ShopWords } from "./shop-words";
import { readMoney } from "./pay-info";

export type Unit = "kilo" | "load" | "each";

export type CatalogOption = {
  id: string;
  label: string;
  /** Pesos per unit */
  price: number;
  unit: Unit;
  /** Hidden: not on the Register (kept for the record) */
  hidden?: boolean;
};

/** A Register step's id: never changes (items point at it); the tab order is the list order */
export type StepId = number;

export type CatalogItem = {
  id: string;
  name: string;
  /** Which step tab it appears under */
  step: StepId;
  /** Staff must pick who handled it */
  needsStaff: boolean;
  options: CatalogOption[];
  hidden?: boolean;
  /** Set by sellableCatalog (never saved): its step is "one item per order" */
  onePerOrder?: boolean;
};

/** A Register tab. Saved in tab order. */
export type RegisterStep = {
  id: StepId;
  label: string;
  hidden?: boolean;
  /** Its items: quantity 1 only, and one of them per order (e.g. Drop-Off OR Self-Service) */
  onePerOrder?: boolean;
  /** "Link to products": its items are listed on Inventory → Link Add-ons (decision 0044). Missing = only an Add-ons header. */
  linkable?: boolean;
};

/** A header named like Add-ons ("Add-ons", "Add ons", "Addon"): starts as "Link to products" */
export const isAddOnsHeader = (label: string) => /\badd[\s-]?ons?\b/i.test(label);

/** The headers ticked "Link to products" (after withStepDefaults) */
export const linkableStepIds = (steps: readonly RegisterStep[]): Set<StepId> =>
  new Set(
    withStepDefaults(steps)
      .filter((s) => s.linkable)
      .map((s) => s.id),
  );

/** The step that starts as "one item per order": Options (Drop-Off / Self-Service) */
export const ONE_PER_ORDER_START_STEP: StepId = 2;

/** The starting steps, before any are saved */
export const SEED_STEPS: RegisterStep[] = [
  { id: 1, label: "Services", onePerOrder: false },
  { id: 2, label: "Options", onePerOrder: true },
  { id: 3, label: "Add-ons", onePerOrder: false },
  { id: 4, label: "Delivery", onePerOrder: false },
  { id: 5, label: "Payment", onePerOrder: false },
];

/**
 * Steps saved before "one item per order" existed have no setting: Options
 * (ONE_PER_ORDER_START_STEP) starts on, the others off. Saved settings are
 * kept as they are.
 */
export function withStepDefaults(steps: readonly RegisterStep[]): RegisterStep[] {
  return steps.map((s) => ({
    ...s,
    onePerOrder: typeof s.onePerOrder === "boolean" ? s.onePerOrder : s.id === ONE_PER_ORDER_START_STEP,
    // "Link to products" (decision 0044): never saved yet = only an Add-ons header
    linkable: typeof s.linkable === "boolean" ? s.linkable : isAddOnsHeader(s.label),
  }));
}

export const UNITS: Unit[] = ["load", "kilo", "each"];

/** How a unit reads after a price: "₱120.00 per load" */
export const UNIT_TEXT: Record<Unit, string> = { load: "per load", kilo: "per kilo", each: "each" };

export const stepLabel = (steps: readonly RegisterStep[], step: StepId) =>
  steps.find((s) => s.id === step)?.label ?? `Header ${step}`;

export function findItem(catalog: readonly CatalogItem[], itemId: string): CatalogItem | undefined {
  return catalog.find((item) => item.id === itemId);
}

export function findOption(item: CatalogItem, optionId: string): CatalogOption | undefined {
  return item.options.find((option) => option.id === optionId);
}

/**
 * The catalog as it can be sold: an item under a hidden (or missing) step
 * counts as hidden. The Register and checkout use this, so a hidden step's
 * items neither show nor sell.
 */
export function sellableCatalog(catalog: readonly CatalogItem[], steps: readonly RegisterStep[]): CatalogItem[] {
  const shown = new Set(steps.filter((s) => !s.hidden).map((s) => s.id));
  const single = new Set(
    withStepDefaults(steps)
      .filter((s) => s.onePerOrder)
      .map((s) => s.id),
  );
  return catalog.map((item) => {
    const sold = shown.has(item.step) || item.hidden ? item : { ...item, hidden: true };
    // Set from the header every time (never from the saved item)
    const { onePerOrder: _saved, ...rest } = sold;
    return single.has(item.step) ? { ...rest, onePerOrder: true } : rest;
  });
}

/** The Register's tabs: shown steps, in order */
export const visibleSteps = (steps: readonly RegisterStep[]) => steps.filter((s) => !s.hidden);

/** What the Register shows: shown items with their shown options (none left = item left out) */
export function visibleCatalog(catalog: readonly CatalogItem[]): CatalogItem[] {
  return catalog
    .filter((item) => !item.hidden)
    .map((item) => ({ ...item, options: item.options.filter((o) => !o.hidden) }))
    .filter((item) => item.options.length > 0);
}

// ---------- Checking the Items form ----------

export const NAME_MAX = 60;
export const LABEL_MAX = 60;
export const OPTIONS_MAX = 20;

/** One option row as typed. `id` = an existing option (null = new). */
export type OptionDraft = { id: string | null; label: string; price: string; unit: Unit; hidden: boolean };

export type ItemDraft = { name: string; step: StepId; needsStaff: boolean; options: OptionDraft[] };

const tidy = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "");

/** "Wash & Fold (Big)" → "wash-fold-big"; "" when nothing usable */
export function slug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);
}

/** A slug not in `taken`: "wash", "wash-2", "wash-3"… ("item" if the text has no letters) */
export function uniqueId(text: string, taken: readonly string[], fallback: string): string {
  const base = slug(text) || fallback;
  if (!taken.includes(base)) return base;
  let n = 2;
  while (taken.includes(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

type Checked = { ok: true; item: CatalogItem } | { ok: false; error: string };

/**
 * Checks the Items form and builds the item to save. `editingId` = the item
 * being changed (null = a new one). Existing options keep their id; new
 * ones get one from their label. Existing options can only be hidden, never
 * dropped (left out of the form = kept as they were).
 */
export function checkItemDraft(
  raw: unknown,
  catalog: readonly CatalogItem[],
  editingId: string | null,
  steps: readonly RegisterStep[],
  words: ShopWords = SHOP_WORDS.laundry,
): Checked {
  const r = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  const before = editingId === null ? null : findItem(catalog, editingId);
  if (editingId !== null && !before) return { ok: false, error: "That item was not found. Reload the page." };

  const name = tidy(r.name);
  if (name.length < 2) return { ok: false, error: "Type the item's name (at least 2 letters)." };
  if (name.length > NAME_MAX) return { ok: false, error: `Keep the name under ${NAME_MAX} characters.` };
  const clash = catalog.find((i) => i.id !== editingId && i.name.toLowerCase() === name.toLowerCase());
  if (clash)
    return {
      ok: false,
      error: `There is already an item called "${clash.name}"${clash.hidden ? " (hidden; show it again instead)" : ""}.`,
    };

  const step = r.step;
  if (!steps.some((s) => s.id === step)) return { ok: false, error: "Pick the Register header it shows under." };
  if (typeof r.needsStaff !== "boolean") return { ok: false, error: "Reload the page and try again." };
  if (!Array.isArray(r.options)) return { ok: false, error: "Reload the page and try again." };
  if (r.options.length > OPTIONS_MAX) return { ok: false, error: `An item can have up to ${OPTIONS_MAX} options.` };

  const options: CatalogOption[] = [];
  const seenIds = new Set<string>();
  for (const [i, rawOption] of r.options.entries()) {
    const o = (typeof rawOption === "object" && rawOption !== null ? rawOption : {}) as Record<string, unknown>;
    const n = i + 1;
    const label = tidy(o.label);
    if (label.length < 1) return { ok: false, error: `Option ${n}: type its name (for example "${words.option}").` };
    if (label.length > LABEL_MAX)
      return { ok: false, error: `Option ${n}: keep the name under ${LABEL_MAX} characters.` };
    if (options.some((x) => x.label.toLowerCase() === label.toLowerCase())) {
      return { ok: false, error: `Two options are called "${label}". Give each a different name.` };
    }
    const price = readMoney(o.price);
    if (price === null)
      return { ok: false, error: `${label}: type the price in pesos, like 120 or 18.50 (0 is fine).` };
    if (!UNITS.includes(o.unit as Unit)) return { ok: false, error: `${label}: pick per load, per kilo or each.` };
    if (typeof o.hidden !== "boolean") return { ok: false, error: "Reload the page and try again." };

    let id: string;
    if (o.id === null || o.id === undefined) {
      if (o.hidden) return { ok: false, error: `${label}: a new option can't start hidden; remove it instead.` };
      const taken = [...(before?.options.map((x) => x.id) ?? []), ...options.map((x) => x.id)];
      id = uniqueId(label, taken, "option");
    } else {
      if (typeof o.id !== "string" || !before?.options.some((x) => x.id === o.id) || seenIds.has(o.id)) {
        return { ok: false, error: "Reload the page and try again." };
      }
      id = o.id;
    }
    seenIds.add(id);
    options.push({ id, label, price, unit: o.unit as Unit, ...(o.hidden ? { hidden: true } : {}) });
  }
  // Existing options left out of the form are kept as they were (never dropped)
  for (const old of before?.options ?? []) if (!seenIds.has(old.id)) options.push(old);

  if (!options.some((o) => !o.hidden)) {
    return { ok: false, error: "Keep at least one option shown, or hide the whole item instead." };
  }

  const id = before
    ? before.id
    : uniqueId(
        name,
        catalog.map((i) => i.id),
        "item",
      );
  return {
    ok: true,
    item: {
      id,
      name,
      step: step as StepId,
      needsStaff: r.needsStaff,
      options,
      ...(before?.hidden ? { hidden: true } : {}),
    },
  };
}

// ---------- History lines ----------

const yesNo = (b: boolean) => (b ? "Yes" : "No");

/** "Per Load ₱120.00 per load" */
export function optionText(o: CatalogOption, peso: (n: number) => string): string {
  return `${o.label} ${peso(o.price)} ${UNIT_TEXT[o.unit]}`;
}

/** What changed, in words, for the item's History. `before` null = just added. */
export function itemChanges(
  before: CatalogItem | null,
  after: CatalogItem,
  peso: (n: number) => string,
  steps: readonly RegisterStep[],
): string[] {
  if (!before) {
    return [`Added under ${stepLabel(steps, after.step)}: ${after.options.map((o) => optionText(o, peso)).join("; ")}`];
  }
  const out: string[] = [];
  if (before.name !== after.name) out.push(`Name: ${before.name} → ${after.name}`);
  if (before.step !== after.step)
    out.push(`Header: ${stepLabel(steps, before.step)} → ${stepLabel(steps, after.step)}`);
  if (before.needsStaff !== after.needsStaff) {
    out.push(`Asks who handled it: ${yesNo(before.needsStaff)} → ${yesNo(after.needsStaff)}`);
  }
  for (const o of after.options) {
    const old = before.options.find((x) => x.id === o.id);
    if (!old) {
      out.push(`Option added: ${optionText(o, peso)}`);
      continue;
    }
    if (old.label !== o.label) out.push(`Option renamed: ${old.label} → ${o.label}`);
    if (old.price !== o.price) out.push(`${o.label}: ${peso(old.price)} → ${peso(o.price)}`);
    if (old.unit !== o.unit) out.push(`${o.label}: ${UNIT_TEXT[old.unit]} → ${UNIT_TEXT[o.unit]}`);
    if (!old.hidden && o.hidden) out.push(`${o.label}: hidden from the Register`);
    if (old.hidden && !o.hidden) out.push(`${o.label}: shown on the Register again`);
  }
  return out;
}

// ---------- Register steps ----------

export const STEPS_MAX = 8;
export const STEP_LABEL_MIN = 2;
/** Short, so the Register's tab row fits the tablet */
export const STEP_LABEL_MAX = 20;

/** One row of the steps editor, in tab order. `id` null = a new step. */
export type StepDraft = { id: StepId | null; label: string; hidden: boolean; onePerOrder: boolean; linkable: boolean };

type StepsChecked = { ok: true; steps: RegisterStep[] } | { ok: false; error: string };

/**
 * Checks the whole steps list (the editor saves it in one go). Every saved
 * step must still be there (steps are hidden, never deleted); new ones get
 * the next free id. At least one step must stay shown.
 */
export function checkStepsDraft(raw: unknown, before: readonly RegisterStep[]): StepsChecked {
  if (!Array.isArray(raw)) return { ok: false, error: "Reload the page and try again." };
  if (raw.length > STEPS_MAX) return { ok: false, error: `The Register can have up to ${STEPS_MAX} headers.` };
  const steps: RegisterStep[] = [];
  let nextId = Math.max(0, ...before.map((s) => s.id)) + 1;
  for (const [i, rawStep] of raw.entries()) {
    const r = (typeof rawStep === "object" && rawStep !== null ? rawStep : {}) as Record<string, unknown>;
    const label = tidy(r.label);
    if (label.length < STEP_LABEL_MIN || label.length > STEP_LABEL_MAX) {
      return { ok: false, error: `Header ${i + 1}: type a name of ${STEP_LABEL_MIN} to ${STEP_LABEL_MAX} characters.` };
    }
    if (steps.some((s) => s.label.toLowerCase() === label.toLowerCase())) {
      return { ok: false, error: `Two headers are called "${label}". Give each a different name.` };
    }
    if (typeof r.hidden !== "boolean" || typeof r.onePerOrder !== "boolean" || typeof r.linkable !== "boolean") {
      return { ok: false, error: "Reload the page and try again." };
    }
    let id: number;
    if (r.id === null || r.id === undefined) {
      if (r.hidden) return { ok: false, error: `${label}: a new header can't start hidden; remove it instead.` };
      id = nextId++;
    } else {
      if (typeof r.id !== "number" || !before.some((s) => s.id === r.id) || steps.some((s) => s.id === r.id)) {
        return { ok: false, error: "Reload the page and try again." };
      }
      id = r.id;
    }
    steps.push({ id, label, ...(r.hidden ? { hidden: true } : {}), onePerOrder: r.onePerOrder, linkable: r.linkable });
  }
  if (before.some((b) => !steps.some((s) => s.id === b.id)))
    return { ok: false, error: "Reload the page and try again." };
  if (!steps.some((s) => !s.hidden)) return { ok: false, error: "Keep at least one header shown on the Register." };
  return { ok: true, steps };
}

/** What changed in the steps, in words, for the steps history */
export function stepsChanges(before: readonly RegisterStep[], after: readonly RegisterStep[]): string[] {
  const out: string[] = [];
  for (const s of after) {
    const old = before.find((b) => b.id === s.id);
    if (!old) {
      out.push(`Added header ${s.label}`);
      continue;
    }
    if (old.label !== s.label) out.push(`${old.label} renamed to ${s.label}`);
    if (!old.hidden && s.hidden) out.push(`${s.label} hidden from the Register`);
    if (old.hidden && !s.hidden) out.push(`${s.label} shown on the Register again`);
    if (Boolean(old.onePerOrder) !== Boolean(s.onePerOrder)) {
      out.push(`${s.label}: one item per order ${s.onePerOrder ? "on" : "off"}`);
    }
    if (Boolean(withStepDefaults([old])[0].linkable) !== Boolean(s.linkable)) {
      out.push(`${s.label}: link to products ${s.linkable ? "on" : "off"}`);
    }
  }
  // Order of the steps that were already there
  const oldOrder = before.map((b) => b.id);
  const newOrder = after.map((s) => s.id).filter((id) => oldOrder.includes(id));
  const added = after.some((s) => !oldOrder.includes(s.id));
  const moved = newOrder.join(",") !== oldOrder.join(",");
  // A new step placed anywhere but the end also changes the order
  const newAtEnd =
    after.slice(before.length).every((s) => !oldOrder.includes(s.id)) &&
    after.slice(0, before.length).every((s) => oldOrder.includes(s.id));
  if (moved || (added && !newAtEnd)) out.push(`Order: ${after.map((s) => s.label).join(", ")}`);
  return out;
}
