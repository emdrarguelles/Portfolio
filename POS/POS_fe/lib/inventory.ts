// Inventory rules (shared, no file access). Decided 2026-12-04 (rework):
// - Products: one list for the whole shop. SKU (made by the app: INV-0001,
//   INV-0002…, never changes), Name, Variant ("Ariel" · "58ml": each
//   variant is its own product), Cost per piece / pack, and a "Low at"
//   number per branch. Never deleted, only hidden.
// - Stock: whole pieces, each branch its own, worked out from its stock
//   changes: restock (+), used / waste (−), stock count (sets it to what
//   was counted), sale (−, from Link Add-ons), refund (+, puts the sale's
//   back). It may go below zero (the till never stops); shown in red.
// - Link Add-ons: per item option, which products and how many pieces one
//   sold unit takes ("Ariel 58ml, 1 pc"). Unlinked options take nothing
//   (Wash & Dry: some customers bring their own detergent).
// - A sale records each product's cost per piece at that moment (costEach),
//   so changing a cost later never changes past figures. A refund copies it.
// - Low: below zero, or at / under its "Low at" for that branch (0 = no
//   warning). Hidden products never count.
// Store: lib/data/inventory.ts (data/inventory.json).
import { SHOP_WORDS, type ShopWords } from "./shop-words";
import { linkableStepIds, type CatalogItem, type RegisterStep, type Unit } from "./items";
import type { StaffRef } from "./staff-rules";
import { getShopToday } from "./date";

export type Product = {
  id: string;
  /** INV-0001…, made by the app, never changes */
  sku: string;
  name: string;
  /** "58ml", "1L", "Large"; "" when there is none */
  variant: string;
  /** Pesos per piece / pack */
  cost: number;
  /** "Low at" per branch id, in pieces (missing = 0 = no warning) */
  lowAt: Record<string, number>;
  hidden?: boolean;
};

/** How many pieces of one product one unit sold takes */
export type ProductUse = { productId: string; pieces: number };

export type OptionLink = { itemId: string; optionId: string; uses: ProductUse[] };

export type StockKind = "restock" | "use" | "count" | "sale" | "refund";

export type StockChange = {
  id: string;
  at: string;
  branchId: number;
  branchName: string;
  productId: string;
  kind: StockKind;
  /** Pieces: + adds to stock, − takes off */
  change: number;
  /** Stock count: what was on the shelf */
  counted?: number;
  /** Restock: what was paid (optional) */
  paid?: number;
  /** Used / waste and stock count: why */
  reason?: string;
  /** Sale / refund: which receipt */
  receiptNo?: number;
  /** Sale / refund: the product's cost per piece when it was sold */
  costEach?: number;
  /** Who recorded it (null for sales and refunds: the receipt says) */
  by: StaffRef | null;
};

export type InventoryData = { products: Product[]; links: OptionLink[]; changes: StockChange[] };

export const EMPTY_INVENTORY: InventoryData = { products: [], links: [], changes: [] };

export const STOCK_KIND_LABEL: Record<StockKind, string> = {
  restock: "Restock",
  use: "Used / waste",
  count: "Stock count",
  sale: "Sale",
  refund: "Refund",
};

export const PRODUCT_NAME_MAX = 40;
export const VARIANT_MAX = 30;
export const REASON_MAX = 120;
export const PIECES_MAX = 1_000_000;
export const USES_PER_OPTION_MAX = 10;

/** What a sold unit is called: "per load", "per kilo", "each" */
export const PER_UNIT_SOLD: Record<Unit, string> = { load: "per load", kilo: "per kilo", each: "each" };

/** "1 pc", "12 pcs", "-3 pcs" */
export const formatPieces = (n: number) => `${n.toLocaleString("en-PH")} ${Math.abs(n) === 1 ? "pc" : "pcs"}`;

/** "Ariel 58ml", or just "Ariel" */
export const productLabel = (p: Pick<Product, "name" | "variant">) => (p.variant ? `${p.name} ${p.variant}` : p.name);

/** The SKU after the highest one so far: INV-0001, INV-0002… (never reused) */
export function nextSku(products: readonly Pick<Product, "sku">[]): string {
  let top = 0;
  for (const p of products) {
    const m = /^INV-(\d+)$/.exec(p.sku);
    if (m) top = Math.max(top, Number(m[1]));
  }
  return `INV-${String(top + 1).padStart(4, "0")}`;
}

/** Whole pieces: "1,250" → 1250; null if it isn't one (or out of range) */
export function parsePieces(raw: unknown, { allowZero = false } = {}): number | null {
  const text = typeof raw === "number" ? String(raw) : typeof raw === "string" ? raw.trim().replace(/,/g, "") : "";
  if (!/^\d+$/.test(text)) return null;
  const n = Number(text);
  if (n > PIECES_MAX || (!allowZero && n === 0)) return null;
  return n;
}

/** Pesos: up to 2 decimals, 0 allowed */
export function parseCost(raw: unknown): number | null {
  const text =
    typeof raw === "number"
      ? String(raw)
      : typeof raw === "string"
        ? raw.trim().replace(/,/g, "").replace(/^₱/, "")
        : "";
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const n = Number(text);
  return n > 1_000_000 ? null : n;
}

const roundMoney = (n: number) => Math.round(n * 100) / 100;

const tidyText = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "");

export type ProductDraft = { name: string; variant: string; cost: number };

/** A new or edited product. Name + Variant together must be new. */
export function checkProduct(
  raw: unknown,
  existing: readonly Product[],
  editingId: string | null = null,
  words: ShopWords = SHOP_WORDS.laundry,
): { ok: true; draft: ProductDraft } | { ok: false; error: string } {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  if (editingId && !existing.some((p) => p.id === editingId))
    return { ok: false, error: "That product was not found. Reload the page." };
  const name = tidyText(r.name);
  if (name.length < 2)
    return { ok: false, error: `Enter the product's name (at least 2 letters), like ${words.product}.` };
  if (name.length > PRODUCT_NAME_MAX)
    return { ok: false, error: `Keep the name under ${PRODUCT_NAME_MAX} characters.` };
  const variant = tidyText(r.variant);
  if (variant.length > VARIANT_MAX)
    return { ok: false, error: `Keep the variant under ${VARIANT_MAX} characters, like ${words.variant}.` };
  const same = existing.find(
    (p) =>
      p.id !== editingId &&
      p.name.toLowerCase() === name.toLowerCase() &&
      p.variant.toLowerCase() === variant.toLowerCase(),
  );
  if (same) {
    return {
      ok: false,
      error: `${productLabel({ name, variant })} is already on the list (${same.sku}). Use another variant, like ${words.variant} or ${words.otherVariant}.`,
    };
  }
  const cost = parseCost(r.cost);
  if (cost === null)
    return { ok: false, error: "Enter the cost per piece in pesos, like 12.00 (0 if you don't know it)." };
  return { ok: true, draft: { name, variant, cost } };
}

export const lowAtFor = (product: Product, branchId: number) => product.lowAt[String(branchId)] ?? 0;

/** Below zero, or at / under "Low at" (when one is set) */
export const isLow = (stock: number, lowAt: number) => stock < 0 || (lowAt > 0 && stock <= lowAt);

/** One branch's stock of one product, in pieces */
export function stockOf(changes: readonly StockChange[], branchId: number, productId: string): number {
  let total = 0;
  for (const c of changes) if (c.branchId === branchId && c.productId === productId) total += c.change;
  return total;
}

export type StockRow = {
  product: Product;
  branchId: number;
  stock: number;
  lowAt: number;
  low: boolean;
  /** stock × cost (0 when stock is below zero) */
  value: number;
};

/**
 * The Inventory table: one row per product per branch shown (All
 * branches: every branch, then a Branch column). Hidden products only with
 * `withHidden`. By SKU, then branch.
 */
export function stockRows(data: InventoryData, branchIds: readonly number[], withHidden = false): StockRow[] {
  const rows: StockRow[] = [];
  const shown = data.products.filter((p) => withHidden || !p.hidden).sort((a, b) => a.sku.localeCompare(b.sku));
  for (const product of shown) {
    for (const branchId of branchIds) {
      const stock = stockOf(data.changes, branchId, product.id);
      const lowAt = lowAtFor(product, branchId);
      rows.push({
        product,
        branchId,
        stock,
        lowAt,
        low: !product.hidden && isLow(stock, lowAt),
        value: roundMoney(Math.max(0, stock) * product.cost),
      });
    }
  }
  return rows;
}

/** The sidebar bubble and Dashboard card: how many product × branch pairs are low */
export const lowCount = (data: InventoryData, branchIds: readonly number[]) =>
  stockRows(data, branchIds).filter((r) => r.low).length;

/**
 * What a sale's lines take, added up per product: pieces × qty, rounded up
 * to whole pieces (a 7.5-kilo line at 1 pc per kilo takes 8). Lines with no
 * link take nothing.
 */
export function usesForLines(
  lines: readonly { itemId: string; optionId: string; qty: number }[],
  links: readonly OptionLink[],
): ProductUse[] {
  const total = new Map<string, number>();
  for (const line of lines) {
    const link = links.find((l) => l.itemId === line.itemId && l.optionId === line.optionId);
    for (const use of link?.uses ?? []) {
      total.set(use.productId, (total.get(use.productId) ?? 0) + use.pieces * line.qty);
    }
  }
  return [...total]
    .map(([productId, pieces]) => ({ productId, pieces: Math.ceil(Math.round(pieces * 1000) / 1000) }))
    .filter((u) => u.pieces > 0);
}

/**
 * Link Add-ons for one option: the option must be in the catalog; each row
 * a product (not hidden, unless it was already linked) and whole pieces
 * above 0; each product once.
 */
export function checkOptionLink(
  itemId: unknown,
  optionId: unknown,
  rawUses: unknown,
  catalog: readonly CatalogItem[],
  data: InventoryData,
  steps: readonly RegisterStep[],
): { ok: true; link: OptionLink } | { ok: false; error: string } {
  const item = catalog.find((i) => i.id === itemId);
  const option = item?.options.find((o) => o.id === optionId);
  if (!item || !option) return { ok: false, error: "That item or option was not found. Reload the page." };
  if (!Array.isArray(rawUses)) return { ok: false, error: "Something went wrong. Reload the page and try again." };
  // Its header must be ticked "Link to products" (decision 0044); clearing (no rows) is always allowed
  if (rawUses.length > 0 && !linkableStepIds(steps).has(item.step)) {
    return { ok: false, error: "This item's header isn't set to Link to products. Tick it on Items → headers first." };
  }
  if (rawUses.length > USES_PER_OPTION_MAX)
    return { ok: false, error: `Link up to ${USES_PER_OPTION_MAX} products per option.` };
  const before = data.links.find((l) => l.itemId === item.id && l.optionId === option.id)?.uses ?? [];
  const uses: ProductUse[] = [];
  for (const raw of rawUses) {
    const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    const product = data.products.find((p) => p.id === r.productId);
    if (!product) return { ok: false, error: "Pick a product on every row, or remove the empty row." };
    const label = productLabel(product);
    if (product.hidden && !before.some((u) => u.productId === product.id)) {
      return { ok: false, error: `${label} is hidden. Show it again on Inventory to link it.` };
    }
    if (uses.some((u) => u.productId === product.id))
      return { ok: false, error: `${label} is listed twice. Keep one row.` };
    const pieces = parsePieces(r.pieces);
    if (pieces === null) {
      return {
        ok: false,
        error: `Enter how many pieces of ${label} one ${option.unit === "each" ? "piece" : option.unit} takes, a whole number like 1.`,
      };
    }
    uses.push({ productId: product.id, pieces });
  }
  return { ok: true, link: { itemId: item.id, optionId: option.id, uses } };
}

/** "1 pc Ariel 58ml, 1 pc Downy 20ml" */
export function usesLabel(uses: readonly ProductUse[], products: readonly Product[]): string {
  return uses
    .map((u) => {
      const p = products.find((x) => x.id === u.productId);
      return p ? `${formatPieces(u.pieces)} ${productLabel(p)}` : null;
    })
    .filter(Boolean)
    .join(", ");
}

/**
 * Receipts whose products are back on the shelf: their refund lines add up to
 * more than 0. A reverted refund adds lines that take the pieces off again,
 * so that receipt is not in here.
 */
export function returnedReceipts(changes: readonly StockChange[]): Set<number | undefined> {
  const back = new Map<number | undefined, number>();
  for (const c of changes) if (c.kind === "refund") back.set(c.receiptNo, (back.get(c.receiptNo) ?? 0) + c.change);
  return new Set([...back].filter(([, pieces]) => pieces > 0).map(([receiptNo]) => receiptNo));
}

/**
 * Cost of goods used: sales' pieces × their cost each, for the branches
 * shown, on the shop days from–to (YYYY-MM-DD, the day the sale was paid).
 * Same rule as Total Net Sales on the Dashboard: a refunded sale is left
 * out (its pieces went back on the shelf), so Gross profit = Net Sales −
 * this always matches.
 */
export function costOfGoods(
  changes: readonly StockChange[],
  branchIds: readonly number[] | "all",
  from: string,
  to: string,
): number {
  const refunded = returnedReceipts(changes);
  let total = 0;
  for (const c of changes) {
    if (c.kind !== "sale" || refunded.has(c.receiptNo)) continue;
    if (branchIds !== "all" && !branchIds.includes(c.branchId)) continue;
    const day = getShopToday(new Date(c.at));
    if (day < from || day > to) continue;
    total += -c.change * (c.costEach ?? 0);
  }
  return roundMoney(total);
}

/** A header named like Add-ons (in lib/items.ts now: it starts as "Link to products", decision 0044) */
export { isAddOnsHeader } from "./items";
