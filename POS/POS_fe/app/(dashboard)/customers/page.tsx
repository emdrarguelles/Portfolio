// /customers (server): the Customers page. Everyone signed in may look
// (developer, 2026-12-13); Super Admins and roles ticked for Customers edit,
// archive and set totals; everyone else asks with Request change (change
// requests, lib/requests.ts). A spreadsheet of every customer
// (CustomersSheet), with Orders and Total spent from their linked,
// non-refunded sales. Cashiers still add and link customers at the Register.
import PageTitle from "@/components/header/PageTitle";
import { requireStaff } from "@/lib/auth";
import { readGrants } from "@/lib/data/permissions";
import { can } from "@/lib/permissions";
import { lastChange, listCustomersWithStats } from "@/lib/data/customers";
import { formatDateTime } from "@/lib/date";
import CustomersSheet, { type CustomerSheetRow } from "./_components/CustomersSheet";

export const metadata = { title: "Customers" };

export default async function CustomersPage() {
  const me = await requireStaff();
  const canEdit = can(me, await readGrants(), "customers");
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
        canEdit={canEdit}
        canUpload={me.role === "admin"}
      />
    </>
  );
}
