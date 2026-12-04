// /items (server): Items, managers only (the layout checks; this checks
// too). The Register steps (tabs: add, rename, reorder, hide) and the
// Register's catalog, grouped by Register step; each item with
// its options. Add, edit (name, step, asks who handled it, options: name,
// price, unit), hide / show; a history per item. Rules: lib/items.ts.
// Saved: data/items.json (lib/data/items.ts).
import { requireManager } from "@/lib/auth";
import { readItemsFile } from "@/lib/data/items";
import { formatDateTime } from "@/lib/date";
import ItemsManager, { type ItemRow } from "./_components/ItemsManager";

export const metadata = { title: "Items" };

export default async function ItemsPage() {
  await requireManager();
  const { items, steps, stepsHistory } = await readItemsFile();
  const line = (e: { at: string; by: { name: string }; changes: string[] }) =>
    `${formatDateTime(e.at)}, ${e.by.name}: ${e.changes.join("; ")}`;
  const rows: ItemRow[] = items.map(({ history, ...item }) => ({
    item,
    // Newest first
    history: history
      .slice()
      .reverse()
      .map(line),
  }));
  return <ItemsManager rows={rows} steps={steps} stepsHistory={stepsHistory.slice().reverse().map(line)} />;
}
