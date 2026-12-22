// data/inventory.json (server only): products, Link Add-ons and every stock
// change (restock, used / waste, stock count, sale, refund). Stock is never
// saved as a number: it is the sum of a branch's changes, so the history
// always explains it. Rules: lib/inventory.ts.
//
// Sales: the Register saves the sale first, then calls applySaleToStock
// (a separate write, never inside the sales queue). Refunds call
// returnSaleToStock, which puts back exactly what that sale took, at the
// same cost each.
//
// The first version (2026-12-04) kept "ingredients" with units. A file
// without a `products` list is that old one: it reads as empty.
import { randomBytes } from "node:crypto";
import type { Branch } from "@/lib/branches";
import type { CatalogItem, RegisterStep } from "@/lib/items";
import {
  REASON_MAX,
  checkOptionLink,
  checkProduct,
  formatPieces,
  nextSku,
  parseCost,
  parsePieces,
  productLabel,
  returnedReceipts,
  stockOf,
  usesForLines,
  type InventoryData,
  type Product,
  type StockChange,
} from "@/lib/inventory";
import type { StaffRef } from "@/lib/staff-rules";
import { readShopWords } from "./demo-shop";
import { dataFile, readJson, runExclusive, writeJson } from "./store";

export const INVENTORY_FILE = dataFile("inventory.json");

export async function readInventory(): Promise<InventoryData> {
  const raw = await readJson<Partial<InventoryData> | null>(INVENTORY_FILE, null);
  if (!raw || !Array.isArray(raw.products)) return { products: [], links: [], changes: [] };
  return {
    products: raw.products,
    links: Array.isArray(raw.links) ? raw.links : [],
    changes: Array.isArray(raw.changes) ? raw.changes : [],
  };
}

const newId = () => randomBytes(8).toString("hex");

export type InventoryResult = { ok: true; message: string } | { ok: false; error: string };

const NOT_FOUND: InventoryResult = { ok: false, error: "That product was not found. Reload the page." };

/** Read, change, write, all inside the write queue */
function change(fn: (data: InventoryData) => InventoryResult | { save: InventoryData; message: string }): Promise<InventoryResult> {
  return runExclusive<InventoryResult>(async () => {
    const data = await readInventory();
    const out = fn(data);
    if ("save" in out) {
      await writeJson(INVENTORY_FILE, out.save);
      return { ok: true, message: out.message };
    }
    return out;
  });
}

// ---------- Products ----------

export async function addProduct(raw: unknown): Promise<InventoryResult> {
  const words = await readShopWords();
  return change((data) => {
    const checked = checkProduct(raw, data.products, null, words);
    if (!checked.ok) return checked;
    const product: Product = { id: newId(), sku: nextSku(data.products), ...checked.draft, lowAt: {} };
    return {
      save: { ...data, products: [...data.products, product] },
      message: `${productLabel(product)} was added as ${product.sku}.`,
    };
  });
}

/** Name, variant and cost (the SKU never changes; past sales keep their cost) */
export async function editProduct(id: unknown, raw: unknown): Promise<InventoryResult> {
  const words = await readShopWords();
  return change((data) => {
    if (typeof id !== "string") return NOT_FOUND;
    const checked = checkProduct(raw, data.products, id, words);
    if (!checked.ok) return checked;
    const products = data.products.map((p) => (p.id === id ? { ...p, ...checked.draft } : p));
    return { save: { ...data, products }, message: `${productLabel(checked.draft)} was saved.` };
  });
}

export function setProductHidden(id: unknown, hidden: boolean): Promise<InventoryResult> {
  return change((data) => {
    const product = data.products.find((p) => p.id === id);
    if (!product) return NOT_FOUND;
    const products = data.products.map((p) => (p.id === product.id ? { ...p, hidden: hidden || undefined } : p));
    const label = productLabel(product);
    return {
      save: { ...data, products },
      message: hidden
        ? `${label} is hidden: off the list and the low-stock count. Sales still take it off stock while it is linked.`
        : `${label} is shown again.`,
    };
  });
}

/** "Low at" for one branch, in pieces (0 = no warning) */
export function setLowAt(id: unknown, branch: Pick<Branch, "id" | "name">, raw: unknown): Promise<InventoryResult> {
  return change((data) => {
    const product = data.products.find((p) => p.id === id);
    if (!product) return NOT_FOUND;
    const lowAt = parsePieces(raw, { allowZero: true });
    if (lowAt === null) return { ok: false, error: `Enter "Low at" in whole pieces, like 5 (0 for no warning).` };
    const products = data.products.map((p) =>
      p.id === product.id ? { ...p, lowAt: { ...p.lowAt, [String(branch.id)]: lowAt } } : p,
    );
    return {
      save: { ...data, products },
      message: `${productLabel(product)} at ${branch.name}: low at ${formatPieces(lowAt)}.`,
    };
  });
}

// ---------- Restock, used / waste, stock count ----------

export type StockEntry = {
  kind: "restock" | "use" | "count";
  productId: unknown;
  pieces: unknown;
  /** Restock: what was paid (optional) */
  paid?: unknown;
  /** Used / waste: required; stock count: optional */
  reason?: unknown;
};

export function recordStock(
  entry: StockEntry,
  branch: Pick<Branch, "id" | "name">,
  by: StaffRef,
  now: Date = new Date(),
): Promise<InventoryResult> {
  return change((data) => {
    const product = data.products.find((p) => p.id === entry.productId);
    if (!product) return NOT_FOUND;
    const label = productLabel(product);
    if (product.hidden) return { ok: false, error: `${label} is hidden. Show it again first.` };
    const pieces = parsePieces(entry.pieces, { allowZero: entry.kind === "count" });
    if (pieces === null) {
      return {
        ok: false,
        error:
          entry.kind === "count"
            ? "Enter how many pieces are on the shelf now, a whole number (0 if none)."
            : "Enter how many pieces, a whole number more than 0.",
      };
    }
    const reason = typeof entry.reason === "string" ? entry.reason.trim().replace(/\s+/g, " ") : "";
    if (reason.length > REASON_MAX) return { ok: false, error: `Keep the reason under ${REASON_MAX} characters.` };
    if (entry.kind === "use" && reason.length < 3) return { ok: false, error: "Write a short reason, like \"spilled\" or \"used for cleaning\"." };
    let paid: number | undefined;
    if (entry.kind === "restock" && entry.paid !== undefined && entry.paid !== "") {
      const p = parseCost(entry.paid);
      if (p === null) return { ok: false, error: "Enter what was paid in pesos, like 1250, or leave it empty." };
      paid = p;
    }

    const before = stockOf(data.changes, branch.id, product.id);
    const delta = entry.kind === "restock" ? pieces : entry.kind === "use" ? -pieces : pieces - before;
    const record: StockChange = {
      id: newId(),
      at: now.toISOString(),
      branchId: branch.id,
      branchName: branch.name,
      productId: product.id,
      kind: entry.kind,
      change: delta,
      ...(entry.kind === "count" ? { counted: pieces } : {}),
      ...(paid !== undefined ? { paid } : {}),
      ...(reason ? { reason } : {}),
      by,
    };
    const after = before + delta;
    const message =
      entry.kind === "count"
        ? `${label} counted: ${formatPieces(after)} (${delta >= 0 ? "+" : ""}${delta}).`
        : `${label}: ${entry.kind === "restock" ? "+" : "−"}${formatPieces(pieces)}, now ${formatPieces(after)}.`;
    return { save: { ...data, changes: [...data.changes, record] }, message };
  });
}

// ---------- Link Add-ons ----------

export function saveOptionLink(
  itemId: unknown,
  optionId: unknown,
  uses: unknown,
  catalog: readonly CatalogItem[],
  steps: readonly RegisterStep[],
): Promise<InventoryResult> {
  return change((data) => {
    const checked = checkOptionLink(itemId, optionId, uses, catalog, data, steps);
    if (!checked.ok) return checked;
    const { link } = checked;
    const others = data.links.filter((l) => !(l.itemId === link.itemId && l.optionId === link.optionId));
    const item = catalog.find((i) => i.id === link.itemId)!;
    const option = item.options.find((o) => o.id === link.optionId)!;
    return {
      save: { ...data, links: link.uses.length ? [...others, link] : others },
      message: `${item.name} – ${option.label}: ${link.uses.length ? "saved" : "takes nothing from stock now"}.`,
    };
  });
}

// ---------- Sales and refunds ----------

type SaleForStock = {
  receiptNo: number;
  createdAt: string;
  branchId: number;
  branchName: string;
  lines: readonly { itemId: string; optionId: string; qty: number }[];
};

/**
 * Takes a paid sale's linked products off its branch's stock (once per
 * receipt), with each product's cost per piece right now. Returns how many
 * products changed.
 */
export function applySaleToStock(sale: SaleForStock): Promise<number> {
  return runExclusive<number>(async () => {
    const data = await readInventory();
    if (data.changes.some((c) => c.kind === "sale" && c.receiptNo === sale.receiptNo)) return 0;
    const uses = usesForLines(sale.lines, data.links);
    if (uses.length === 0) return 0;
    const records: StockChange[] = uses.map((u) => ({
      id: newId(),
      at: sale.createdAt,
      branchId: sale.branchId,
      branchName: sale.branchName,
      productId: u.productId,
      kind: "sale",
      change: -u.pieces,
      receiptNo: sale.receiptNo,
      costEach: data.products.find((p) => p.id === u.productId)?.cost ?? 0,
      by: null,
    }));
    await writeJson(INVENTORY_FILE, { ...data, changes: [...data.changes, ...records] });
    return records.length;
  });
}

/** A refund puts back exactly what that sale took, at the same cost each (not twice, unless the first refund was reverted) */
export function returnSaleToStock(receiptNo: number, at: string): Promise<number> {
  return runExclusive<number>(async () => {
    const data = await readInventory();
    if (returnedReceipts(data.changes).has(receiptNo)) return 0;
    const taken = data.changes.filter((c) => c.kind === "sale" && c.receiptNo === receiptNo);
    if (taken.length === 0) return 0;
    const records: StockChange[] = taken.map((c) => ({
      ...c,
      id: newId(),
      at,
      kind: "refund",
      change: -c.change,
    }));
    await writeJson(INVENTORY_FILE, { ...data, changes: [...data.changes, ...records] });
    return records.length;
  });
}

/** A reverted refund: takes the sale's products off stock again (decision 0058) */
export function takeSaleBackOffStock(receiptNo: number, at: string): Promise<number> {
  return runExclusive<number>(async () => {
    const data = await readInventory();
    if (!returnedReceipts(data.changes).has(receiptNo)) return 0;
    const taken = data.changes.filter((c) => c.kind === "sale" && c.receiptNo === receiptNo);
    const records: StockChange[] = taken.map((c) => ({ ...c, id: newId(), at, kind: "refund", reason: "Refund reverted" }));
    await writeJson(INVENTORY_FILE, { ...data, changes: [...data.changes, ...records] });
    return records.length;
  });
}
