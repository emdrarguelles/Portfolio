// /register (server): the till. Anyone signed in may use it (requireStaff;
// signed-out visitors go to the sign-in page). Everything happens on this
// one page: receipts, claim slips, Saved Park and Switch all show in the
// right panel.
//
// The server reads what's saved: the catalog and the Register steps
// (data/items.json, edited on the Items page; passed to the browser
// through CartProvider), the last
// receipt number, the unpaid parked orders, and the active staff (for
// "Handled by", manager approvals and Switch).
//
// await connection(): render on every visit, so nothing saved is stale.
// Paying, parking, cancelling and switching re-run this page; the cart
// stays as it is.
import { connection } from "next/server";
import { requireStaff } from "@/lib/auth";
import { listOpenParked } from "@/lib/data/parked";
import { getLastReceiptNo } from "@/lib/data/sales";
import { readItemsFile } from "@/lib/data/items";
import { sellableCatalog, type CatalogItem } from "@/lib/items";
import { listActiveStaff } from "@/lib/data/staff";
import CartProvider from "./_components/CartProvider";
import RegisterShell from "./_components/RegisterShell";

export const metadata = { title: "Register" };

export default async function RegisterPage() {
  await connection();
  const me = await requireStaff();
  const [lastReceiptNo, openParked, staff, itemsFile] = await Promise.all([
    getLastReceiptNo(),
    listOpenParked(),
    listActiveStaff(),
    readItemsFile(),
  ]);
  // Items under a hidden step count as hidden (neither shown nor sold)
  const catalog: CatalogItem[] = sellableCatalog(
    itemsFile.items.map(({ history: _history, ...item }) => item),
    itemsFile.steps,
  );

  return (
    <CartProvider catalog={catalog} steps={itemsFile.steps}>
      <RegisterShell
        cashier={me}
        switchStaff={staff.filter((s) => s.id !== me.id)}
        lastReceiptNo={lastReceiptNo}
        openParked={openParked}
        staffNames={staff.map((s) => s.name)}
        managers={staff.filter((s) => s.role === "manager").map(({ id, name }) => ({ id, name }))}
      />
    </CartProvider>
  );
}
