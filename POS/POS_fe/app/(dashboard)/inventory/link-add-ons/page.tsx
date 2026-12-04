// /inventory/link-add-ons (server): Link Add-ons. Which products, and how
// many pieces, each item option takes per kilo, load or piece sold. Every
// paid sale takes them off its branch's stock; a refund puts them back.
// Items under the Add-ons header come first; any other item can be linked
// too. Unlinked options take nothing (Wash & Dry: some customers bring
// their own detergent). Super Admins and roles ticked for Inventory
// (Settings → Access Level). Hidden headers, items and options are left
// out. Rules: lib/inventory.ts; store: lib/data/inventory.ts.
import { connection } from "next/server";
import { requirePermission } from "@/lib/auth";
import { readInventory } from "@/lib/data/inventory";
import { readItemsFile } from "@/lib/data/items";
import { PER_UNIT_SOLD, isAddOnsHeader, productLabel } from "@/lib/inventory";
import LinkAddOns, { type LinkOptionRow } from "../_components/LinkAddOns";

export const metadata = { title: "Link Add-ons" };

export default async function LinkAddOnsPage() {
  await connection();
  await requirePermission("inventory");
  const [{ items, steps }, data] = await Promise.all([readItemsFile(), readInventory()]);

  const shownSteps = steps.filter((s) => !s.hidden);
  // Add-ons first, then the other headers in Register order
  const ordered = [...shownSteps.filter((s) => isAddOnsHeader(s.label)), ...shownSteps.filter((s) => !isAddOnsHeader(s.label))];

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

  return (
    <LinkAddOns
      rows={rows}
      products={[...data.products]
        .sort((a, b) => a.sku.localeCompare(b.sku))
        .map((p) => ({ id: p.id, sku: p.sku, label: productLabel(p), hidden: Boolean(p.hidden) }))}
    />
  );
}
