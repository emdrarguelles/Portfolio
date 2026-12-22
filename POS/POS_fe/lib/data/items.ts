// Items — TEMPORARY STORE: data/items.json (git-ignored; see
// lib/data/store.ts). Server only. Rules: lib/items.ts.
//
// The file holds the Register steps (tabs, in order), their change history,
// and the items (each with its history). Before anything is saved, reads
// give the starting lists (SEED_STEPS, lib/items-seed.ts); the first save
// writes everything. Every write keeps all three parts.
// The Register and checkout read readSellableCatalog(), so a change shows
// on the next sale; checkout prices every sale from it, never from what
// the browser sends.
import { formatPeso } from "@/lib/format";
import {
  checkItemDraft,
  checkStepsDraft,
  itemChanges,
  SEED_STEPS,
  sellableCatalog,
  withStepDefaults,
  stepsChanges,
  type CatalogItem,
  type RegisterStep,
} from "@/lib/items";
import { SEED_CATALOG } from "@/lib/items-seed";
import type { StaffRef } from "@/lib/staff-rules";
import { readShopWords } from "./demo-shop";
import { dataFile, readJson, runExclusive, writeJson } from "./store";

export const ITEMS_FILE = dataFile("items.json");

export type ItemEdit = { at: string; by: StaffRef; changes: string[] };

export type StoredItem = CatalogItem & { history: ItemEdit[] };

export type ItemsFile = { steps: RegisterStep[]; stepsHistory: ItemEdit[]; items: StoredItem[] };

/** The whole file, with the starting lists for anything not saved yet */
export async function readItemsFile(): Promise<ItemsFile> {
  const file = await readJson<Partial<ItemsFile> | null>(ITEMS_FILE, null);
  return {
    // Steps saved before "one item per order" existed get its starting value
    steps: withStepDefaults(file?.steps ?? SEED_STEPS),
    stepsHistory: file?.stepsHistory ?? [],
    items: file?.items ?? SEED_CATALOG.map((item) => ({ ...item, history: [] })),
  };
}

/** Every item with its history */
export const readItems = async () => (await readItemsFile()).items;

/** The Register steps, in tab order (hidden ones included) */
export const readSteps = async () => (await readItemsFile()).steps;

const catalogOf = (items: StoredItem[]): CatalogItem[] => items.map(({ history: _history, ...item }) => item);

/** The catalog as saved (hidden ones included) */
export async function readCatalog(): Promise<CatalogItem[]> {
  return catalogOf(await readItems());
}

/** What can be sold: items under a hidden step count as hidden. Register + checkout use this. */
export async function readSellableCatalog(): Promise<CatalogItem[]> {
  const file = await readItemsFile();
  return sellableCatalog(catalogOf(file.items), file.steps);
}

/**
 * The demo's cafe and restaurant start with their own menu (lib/demo-shops.ts)
 * instead of the starting lists. Refuses if there is a menu already.
 */
export function startItems(steps: RegisterStep[], items: readonly CatalogItem[]): Promise<void> {
  return runExclusive(async () => {
    if ((await readJson<unknown>(ITEMS_FILE, null)) !== null) throw new Error("There is a menu already.");
    await writeJson(ITEMS_FILE, { steps, stepsHistory: [], items: items.map((item) => ({ ...item, history: [] })) });
  });
}

export type ItemSaveResult = { ok: true; message: string } | { ok: false; error: string };

/** Add an item (`itemId` null) or change one. */
export function saveItem(itemId: unknown, raw: unknown, by: StaffRef, now: Date = new Date()): Promise<ItemSaveResult> {
  return runExclusive<ItemSaveResult>(async () => {
    if (itemId !== null && typeof itemId !== "string") return { ok: false, error: "Reload the page and try again." };
    const file = await readItemsFile();
    const items = file.items;
    const checked = checkItemDraft(raw, catalogOf(items), itemId, file.steps, await readShopWords());
    if (!checked.ok) return checked;
    const index = itemId === null ? -1 : items.findIndex((i) => i.id === itemId);
    const before = index === -1 ? null : items[index];
    const changes = itemChanges(before && catalogOf([before])[0], checked.item, formatPeso, file.steps);
    if (changes.length === 0) return { ok: false, error: "Nothing was changed." };
    const saved: StoredItem = {
      ...checked.item,
      history: [...(before?.history ?? []), { at: now.toISOString(), by, changes }],
    };
    const updated = items.slice();
    if (index === -1) updated.push(saved); // new items go at the end (end of their step)
    else updated[index] = saved;
    await writeJson(ITEMS_FILE, { ...file, items: updated });
    return { ok: true, message: before ? `${saved.name} was saved.` : `${saved.name} was added.` };
  });
}

/** Hide an item from the Register, or show it again. */
export function setItemHidden(itemId: unknown, hidden: unknown, by: StaffRef, now: Date = new Date()): Promise<ItemSaveResult> {
  return runExclusive<ItemSaveResult>(async () => {
    if (typeof hidden !== "boolean") return { ok: false, error: "Reload the page and try again." };
    const file = await readItemsFile();
    const items = file.items;
    const index = items.findIndex((i) => i.id === itemId);
    if (index === -1) return { ok: false, error: "That item was not found. Reload the page." };
    const item = items[index];
    if (Boolean(item.hidden) === hidden) {
      return { ok: false, error: hidden ? `${item.name} is already hidden.` : `${item.name} is already shown.` };
    }
    const { hidden: _old, ...rest } = item;
    const saved: StoredItem = {
      ...rest,
      ...(hidden ? { hidden: true } : {}),
      history: [
        ...item.history,
        { at: now.toISOString(), by, changes: [hidden ? "Hidden from the Register" : "Shown on the Register again"] },
      ],
    };
    const updated = items.slice();
    updated[index] = saved;
    await writeJson(ITEMS_FILE, { ...file, items: updated });
    return {
      ok: true,
      message: hidden ? `${item.name} is hidden from the Register.` : `${item.name} shows on the Register again.`,
    };
  });
}

/** Save the whole Register steps list (added, renamed, reordered, hidden). */
export function saveSteps(raw: unknown, by: StaffRef, now: Date = new Date()): Promise<ItemSaveResult> {
  return runExclusive<ItemSaveResult>(async () => {
    const file = await readItemsFile();
    const checked = checkStepsDraft(raw, file.steps);
    if (!checked.ok) return checked;
    const changes = stepsChanges(file.steps, checked.steps);
    if (changes.length === 0) return { ok: false, error: "Nothing was changed." };
    await writeJson(ITEMS_FILE, {
      ...file,
      steps: checked.steps,
      stepsHistory: [...file.stepsHistory, { at: now.toISOString(), by, changes }],
    });
    return { ok: true, message: "Register header saved." };
  });
}
