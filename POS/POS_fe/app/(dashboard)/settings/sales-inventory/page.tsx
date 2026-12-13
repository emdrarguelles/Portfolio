// /settings/sales-inventory (server): Payment Methods, for the whole shop.
// Super Admins only (the layout checks; this checks too). Rules:
// lib/payment-methods.ts; store: lib/data/payment-methods.ts
// (data/payment-methods.json).
import { connection } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { readPaymentMethodsFile } from "@/lib/data/payment-methods";
import { formatDateTime } from "@/lib/date";
import PaymentMethodsForm from "../_components/PaymentMethodsForm";

export const metadata = { title: "Sales & Inventory" };

export default async function SalesInventoryPage() {
  await connection();
  await requireAdmin();
  const { methods, history } = await readPaymentMethodsFile();
  // Newest first
  const lines = history
    .slice()
    .reverse()
    .map((e) => `${formatDateTime(e.at)}, ${e.by.name}: ${e.changes.join("; ")}`);
  return <PaymentMethodsForm methods={methods} history={lines} />;
}
