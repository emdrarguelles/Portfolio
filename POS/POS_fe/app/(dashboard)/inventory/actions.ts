"use server";
// Server Actions for Inventory. Anyone signed in can record a restock at
// their branch; used / waste, stock counts, Low at, adding / editing /
// hiding products and Link Add-ons need the Inventory tick
// (Settings → Access Level) or a Super Admin. The branch is checked with
// stockBranchFor (lib/data/branches.ts), like the Cash Drawer.
//
// (A "use server" file may only export async functions; types are fine.)
import { revalidatePath } from "next/cache";
import { NOT_TICKED_ERROR, SIGNED_OUT_ERROR, staffForAction, staffWithPermission } from "@/lib/auth";
import { stockBranchFor } from "@/lib/data/branches";
import {
  addProduct,
  editProduct,
  recordStock,
  saveOptionLink,
  setProductHidden,
  setLowAt,
  type InventoryResult,
} from "@/lib/data/inventory";
import { readItemsFile } from "@/lib/data/items";

const refresh = (result: InventoryResult) => {
  // The whole back office: the sidebar's low-stock bubble is on every page
  if (result.ok) revalidatePath("/", "layout");
  return result;
};

export async function restockAction(
  branchId: unknown,
  productId: unknown,
  pieces: unknown,
  paid: unknown,
): Promise<InventoryResult> {
  const me = await staffForAction();
  if (!me) return { ok: false, error: SIGNED_OUT_ERROR };
  const to = await stockBranchFor(branchId, me);
  if (!to.ok) return to;
  return refresh(
    await recordStock({ kind: "restock", productId, pieces, paid }, to.branch, { id: me.id, name: me.name }),
  );
}

export async function takeStockAction(
  branchId: unknown,
  productId: unknown,
  pieces: unknown,
  reason: unknown,
): Promise<InventoryResult> {
  const me = await staffWithPermission("inventory");
  if (!me) return { ok: false, error: NOT_TICKED_ERROR };
  const to = await stockBranchFor(branchId, me);
  if (!to.ok) return to;
  return refresh(
    await recordStock({ kind: "use", productId, pieces, reason }, to.branch, { id: me.id, name: me.name }),
  );
}

export async function countStockAction(
  branchId: unknown,
  productId: unknown,
  counted: unknown,
  reason: unknown,
): Promise<InventoryResult> {
  const me = await staffWithPermission("inventory");
  if (!me) return { ok: false, error: NOT_TICKED_ERROR };
  const to = await stockBranchFor(branchId, me);
  if (!to.ok) return to;
  return refresh(
    await recordStock({ kind: "count", productId, pieces: counted, reason }, to.branch, { id: me.id, name: me.name }),
  );
}

export async function setLowAtAction(branchId: unknown, productId: unknown, lowAt: unknown): Promise<InventoryResult> {
  const me = await staffWithPermission("inventory");
  if (!me) return { ok: false, error: NOT_TICKED_ERROR };
  const to = await stockBranchFor(branchId, me);
  if (!to.ok) return to;
  return refresh(await setLowAt(productId, to.branch, lowAt));
}

export async function addProductAction(raw: unknown): Promise<InventoryResult> {
  if (!(await staffWithPermission("inventory"))) return { ok: false, error: NOT_TICKED_ERROR };
  return refresh(await addProduct(raw));
}

export async function editProductAction(id: unknown, raw: unknown): Promise<InventoryResult> {
  if (!(await staffWithPermission("inventory"))) return { ok: false, error: NOT_TICKED_ERROR };
  return refresh(await editProduct(id, raw));
}

export async function hideProductAction(id: unknown, hidden: unknown): Promise<InventoryResult> {
  if (!(await staffWithPermission("inventory"))) return { ok: false, error: NOT_TICKED_ERROR };
  if (typeof hidden !== "boolean") return { ok: false, error: "Something went wrong. Reload the page and try again." };
  return refresh(await setProductHidden(id, hidden));
}

/** Link Add-ons: the products and pieces one item option takes per kilo, load or piece sold */
export async function saveLinkAction(itemId: unknown, optionId: unknown, uses: unknown): Promise<InventoryResult> {
  if (!(await staffWithPermission("inventory"))) return { ok: false, error: NOT_TICKED_ERROR };
  const { items, steps } = await readItemsFile();
  return refresh(await saveOptionLink(itemId, optionId, uses, items, steps));
}
