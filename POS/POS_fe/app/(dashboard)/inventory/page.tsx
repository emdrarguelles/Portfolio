// /inventory (server): stock per branch. Everyone signed in sees it and can
// record a restock; costs, stock value, used / waste, stock counts, Low at
// and the product list need the Inventory tick (Settings → Access Level)
// or a Super Admin. Branch: Super Admin picks a branch or All branches
// (then a Branch column, look only); Branch Supervisor: home branch;
// Laundry Attendant: this tablet's branch. ?low=1 shows low rows only.
// Rules: lib/inventory.ts; store: lib/data/inventory.ts.
import { Download } from "lucide-react";
import { connection } from "next/server";
import Link from "next/link";
import BranchPicker from "@/components/filters/BranchPicker";
import NoBranchNotice from "@/components/branch/NoBranchNotice";
import { requireStaff } from "@/lib/auth";
import { branchIdsFor, branchViewLabel, branchViewOptions, picksBranch } from "@/lib/branch-view";
import { readBranchView } from "@/lib/data/branches";
import { readShopWords } from "@/lib/data/demo-shop";
import { readInventory } from "@/lib/data/inventory";
import { readGrants } from "@/lib/data/permissions";
import { formatDateTime } from "@/lib/date";
import { formatPeso } from "@/lib/format";
import { STOCK_KIND_LABEL, formatPieces, nextSku, productLabel, stockRows, type StockChange } from "@/lib/inventory";
import { can } from "@/lib/permissions";
import CreateProductForm from "./_components/CreateProductForm";
import InventoryTable, { type InventoryRow } from "./_components/InventoryTable";
import styles from "./_components/inventory.module.css";

export const metadata = { title: "Inventory" };

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const HISTORY_MAX = 30;

export default async function InventoryPage({ searchParams }: PageProps) {
  await connection();
  const me = await requireStaff();
  const words = await readShopWords();
  const raw = await searchParams;
  const shown = await readBranchView(raw.branch, me);
  if (shown.view === null) return <NoBranchNotice isAdmin={false} what="Inventory" />;
  const branch = shown.view;
  const manage = can(me, await readGrants(), "inventory");
  const lowOnly = raw.low === "1";

  const data = await readInventory();
  const branchIds = branchIdsFor(branch, shown.branches, []);
  const viewed = branch === "all" ? undefined : shown.branches.find((b) => b.id === branch);

  // Where restocks and counts go (the branch shown), or why not here
  let writeTo: number | null = null;
  let note: string | null = null;
  if (shown.tabletBranchId === null) note = "Pick this tablet's branch first (Settings → Branches) to record stock.";
  else if (me.role !== "admin" && branch !== shown.tabletBranchId)
    note = "This tablet is another branch's. Record stock on a tablet of your branch.";
  else if (branch === "all") note = "All branches: look only. Pick one branch to record stock or set Low at.";
  else if (viewed?.hidden) note = `${viewed.name} is hidden. Show it again in Settings → Branches to record its stock.`;
  else writeTo = branch;

  const line = (c: StockChange) => {
    const sign = c.change >= 0 ? "+" : "";
    const amount =
      c.kind === "count"
        ? `counted ${formatPieces(c.counted ?? 0)} (${sign}${c.change})`
        : `${sign}${formatPieces(c.change)}`;
    const extra = [
      c.receiptNo !== undefined ? `Receipt No. ${c.receiptNo}` : null,
      c.by ? `by ${c.by.name}` : null,
      c.paid !== undefined && manage ? `paid ${formatPeso(c.paid)}` : null,
      c.costEach !== undefined && manage ? `cost ${formatPeso(c.costEach)} each` : null,
      c.reason ? `Reason: ${c.reason}` : null,
    ].filter(Boolean);
    return `${formatDateTime(c.at)}: ${STOCK_KIND_LABEL[c.kind]} ${amount}${extra.length ? ` · ${extra.join(" · ")}` : ""}`;
  };

  const all = stockRows(data, branchIds, manage);
  const rows: InventoryRow[] = all
    .filter((r) => !lowOnly || r.low)
    .map((r) => ({
      key: `${r.product.id}-${r.branchId}`,
      productId: r.product.id,
      sku: r.product.sku,
      name: r.product.name,
      variant: r.product.variant,
      label: productLabel(r.product),
      hidden: Boolean(r.product.hidden),
      branchId: r.branchId,
      branchName: branchViewLabel(r.branchId, shown.branches),
      stock: r.stock,
      lowAt: r.lowAt,
      low: r.low,
      cost: manage ? r.product.cost : null,
      value: manage ? r.value : null,
      history: data.changes
        .filter((c) => c.productId === r.product.id && c.branchId === r.branchId)
        .slice(-HISTORY_MAX)
        .reverse()
        .map(line),
    }));
  const lowTotal = all.filter((r) => r.low).length;
  const totalValue = manage ? all.reduce((sum, r) => sum + r.value, 0) : null;

  const keep = new URLSearchParams({ branch: String(branch) });
  const lowHref = `/inventory?${new URLSearchParams({ ...Object.fromEntries(keep), ...(lowOnly ? {} : { low: "1" }) })}`;

  return (
    <>
      <div className={styles.toolbar}>
        {picksBranch(me) && (
          <BranchPicker value={String(branch)} options={branchViewOptions(shown.branches, shown.tabletBranchId)} />
        )}
        <div className={styles.toolbarEnd}>
          <Link
            href={lowHref}
            className={`${styles.link} ${lowOnly ? styles.linkActive : ""}`}
            aria-pressed={lowOnly}
            scroll={false}
          >
            Low stock only ({lowTotal})
          </Link>
          <a href={`/inventory/export?${keep}`} className={styles.link} download>
            <Download size={16} aria-hidden="true" /> Download CSV
          </a>
        </div>
      </div>

      {note && <p className={styles.note}>{note}</p>}
      {totalValue !== null && (
        <p className={styles.note}>
          Stock value{branch === "all" ? " (all branches)" : ""}: <strong>{formatPeso(totalValue)}</strong> (pieces ×
          cost per piece; below zero counts as 0).
        </p>
      )}

      {manage && <CreateProductForm nextSku={nextSku(data.products)} />}

      <InventoryTable
        rows={rows}
        showBranch={branch === "all"}
        writeTo={writeTo}
        manage={manage}
        empty={
          lowOnly
            ? "Nothing is low here."
            : data.products.length === 0
              ? manage
                ? `No products yet. Add the first one above, e.g. ${words.product}, variant ${words.variant}.`
                : "No products yet. Someone with the Inventory tick adds them."
              : "No products to show."
        }
      />
    </>
  );
}
