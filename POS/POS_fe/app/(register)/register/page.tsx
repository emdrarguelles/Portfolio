// /register (server): the till. Anyone signed in may use it (requireStaff;
// signed-out visitors go to the sign-in page). Everything happens on this
// one page: receipts, claim slips, Saved Park and Switch all show in the
// right panel.
//
// The server reads what's saved: the catalog and the Register steps
// (data/items.json, edited on the Items page; passed to the browser
// through CartProvider), the last
// receipt number, the unpaid parked orders, the active staff (for
// "Handled by", manager approvals and Switch), and the receipt header
// (Settings → Receipts + Business Details) for receipts and claim slips,
// and the payment methods that are on (Settings → Sales & Inventory).
//
// await connection(): render on every visit, so nothing saved is stale.
// Paying, parking, cancelling and switching re-run this page; the cart
// stays as it is.
import { approversFor } from "@/lib/permissions";
import { readGrants } from "@/lib/data/permissions";
import { connection } from "next/server";
import NoBranchNotice from "@/components/branch/NoBranchNotice";
import { requireStaff } from "@/lib/auth";
import { readBranches, readTabletBranch } from "@/lib/data/branches";
import { branchViewOptions, picksBranch } from "@/lib/branch-view";
import { listOpenParked } from "@/lib/data/parked";
import { getLastReceiptNo } from "@/lib/data/sales";
import { readItemsFile } from "@/lib/data/items";
import { sellableCatalog, type CatalogItem } from "@/lib/items";
import { listActiveStaff } from "@/lib/data/staff";
import { readReceiptHeader } from "@/lib/data/receipt-settings";
import { readPaymentMethods } from "@/lib/data/payment-methods";
import { onMethods } from "@/lib/payment-methods";
import ReceiptHeaderProvider from "@/components/receipts/ReceiptHeaderProvider";
import CartProvider from "./_components/CartProvider";
import RegisterShell from "./_components/RegisterShell";

export const metadata = { title: "Register" };

export default async function RegisterPage() {
  await connection();
  const me = await requireStaff();
  // No branch on this tablet: no selling or parking until a Super Admin picks one
  const tablet = await readTabletBranch();
  if (!tablet) {
    return (
      <div style={{ padding: 24 }}>
        <NoBranchNotice isAdmin={me.role === "admin"} what="Selling and parking orders" />
      </div>
    );
  }
  const [lastReceiptNo, openParked, staff, itemsFile, receiptHeader, grants, methods] = await Promise.all([
    getLastReceiptNo(),
    // Saved Park: this branch's open orders; Super Admins also get the others' (look only)
    listOpenParked("", picksBranch(me) ? null : [tablet.id]),
    listActiveStaff(),
    readItemsFile(),
    readReceiptHeader(),
    readGrants(),
    readPaymentMethods(),
  ]);
  // Items under a hidden step count as hidden (neither shown nor sold)
  const catalog: CatalogItem[] = sellableCatalog(
    itemsFile.items.map(({ history: _history, ...item }) => item),
    itemsFile.steps,
  );

  return (
    <CartProvider catalog={catalog} steps={itemsFile.steps}>
      <ReceiptHeaderProvider header={receiptHeader}>
        <RegisterShell
          cashier={me}
          switchStaff={staff.filter((s) => s.id !== me.id)}
          lastReceiptNo={lastReceiptNo}
          openParked={openParked}
          tabletBranchId={tablet.id}
          parkBranchOptions={picksBranch(me) ? branchViewOptions(await readBranches(), tablet.id) : null}
          staffNames={staff.map((s) => s.name)}
          payMethods={onMethods(methods)}
          managers={approversFor(staff, grants, tablet.id).map(({ id, name }) => ({ id, name }))}
        />
      </ReceiptHeaderProvider>
    </CartProvider>
  );
}
