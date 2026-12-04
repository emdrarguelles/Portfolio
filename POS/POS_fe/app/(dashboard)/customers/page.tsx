// /customers (server): the Customers page, managers only. A spreadsheet of
// every customer (CustomersSheet), with Orders and Total spent from their
// linked, non-refunded sales. Cashiers still add and link customers at the
// Register; this page is for looking after the list.
import PageTitle from "@/components/header/PageTitle";
import { requirePermission } from "@/lib/auth";
import { lastChange, listCustomersWithStats } from "@/lib/data/customers";
import { formatDateTime } from "@/lib/date";
import CustomersSheet, { type CustomerSheetRow } from "./_components/CustomersSheet";

export const metadata = { title: "Customers" };

export default async function CustomersPage() {
  await requirePermission("customers");
  const customers = await listCustomersWithStats();
  const last = lastChange(customers);

  // Only what the table shows goes to the browser
  const rows: CustomerSheetRow[] = customers.map((c) => ({
    id: c.id,
    name: c.name,
    phone: c.phone,
    location: c.location,
    email: c.email,
    notes: c.notes,
    orders: c.orders,
    spent: c.spent,
    posOrders: c.posOrders,
    posSpent: c.posSpent,
    priorOrders: c.prior?.orders ?? 0,
    priorSpent: c.prior?.spent ?? 0,
    priorSetBy: c.prior ? `${formatDateTime(c.prior.at)} by ${c.prior.by.name}` : null,
    archived: Boolean(c.archived),
  }));

  return (
    <>
      <PageTitle title="Customers" />
      <CustomersSheet
        customers={rows}
        lastUpdated={last ? `Last updated ${formatDateTime(last.at)} by ${last.by}` : "No changes yet"}
      />
    </>
  );
}
