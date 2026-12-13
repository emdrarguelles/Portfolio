// /inventory/link-add-ons (server): Link Add-ons. Which products, and how
// many pieces, each item option takes per kilo, load or piece sold. Every
// paid sale takes them off its branch's stock; a refund puts them back.
// Only items under headers ticked "Link to products" (Items → headers;
// an Add-ons header starts ticked; decision 0044), in Register order.
// Links saved earlier under other headers still take stock: listed apart
// ("Linked under other headers") with Clear. Unlinked options take nothing
// (Wash & Dry: some customers bring their own detergent). Super Admins and roles ticked for Inventory
// (Settings → Access Level). Hidden headers, items and options are left
// out. Rules: lib/inventory.ts; store: lib/data/inventory.ts.
import { connection } from "next/server";
import { requirePermission } from "@/lib/auth";
import { readInventory } from "@/lib/data/inventory";
import { readItemsFile } from "@/lib/data/items";
import { PER_UNIT_SOLD, productLabel } from "@/lib/inventory";
import { linkableStepIds, stepLabel } from "@/lib/items";
import LinkAddOns, { type LinkOptionRow } from "../_components/LinkAddOns";

export const metadata = { title: "Link Add-ons" };

export default async function LinkAddOnsPage() {
  await connection();
  await requirePermission("inventory");
  const [{ items, steps }, data] = await Promise.all([readItemsFile(), readInventory()]);

  const linkable = linkableStepIds(steps);
  // Headers ticked "Link to products", in Register order
  const ordered = steps.filter((s) => !s.hidden && linkable.has(s.id));

  const rows: LinkOptionRow[] = [];
  for (const step of ordered) {
    for (const item of items.filter((i) => i.step === step.id && !i.hidden)) {
      for (const option of item.options.filter((o) => !o.hidden)) {
        rows.push({
          key: `${item.id}:${option.id}`,
          itemId: item.id,
          optionId: option.id,
          title: item.options.length > 1 || option.label ? `${item.name} – ${option.label || "default"}` : item.name,
          header: step.label,
          perUnit: PER_UNIT_SOLD[option.unit],
          uses: data.links.find((l) => l.itemId === item.id && l.optionId === option.id)?.uses ?? [],
        });
      }
    }
  }

  // Saved earlier under a header not ticked: still takes stock, can be cleared
  const oldRows: LinkOptionRow[] = data.links
    .filter((l) => l.uses.length > 0)
    .flatMap((l) => {
      const item = items.find((i) => i.id === l.itemId);
      const option = item?.options.find((o) => o.id === l.optionId);
      if (!item || !option || linkable.has(item.step)) return [];
      return [
        {
          key: `${item.id}:${option.id}`,
          itemId: item.id,
          optionId: option.id,
          title: item.options.length > 1 || option.label ? `${item.name} – ${option.label || "default"}` : item.name,
          header: stepLabel(steps, item.step),
          perUnit: PER_UNIT_SOLD[option.unit],
          uses: l.uses,
        },
      ];
    });

  return (
    <LinkAddOns
      rows={rows}
      oldRows={oldRows}
      products={[...data.products]
        .sort((a, b) => a.sku.localeCompare(b.sku))
        .map((p) => ({ id: p.id, sku: p.sku, label: productLabel(p), hidden: Boolean(p.hidden) }))}
    />
  );
}
