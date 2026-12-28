// /settings/receipts (server): what receipts and claim slips print besides
// the sale itself: tax type line, notice, receipt message. Managers only
// (the layout checks; this checks too). The names (trading + registered)
// and address come from Business Details; the logo is fixed for now. Rules:
// lib/receipt-settings.ts; saved in data/receipts.json
// (lib/data/receipt-settings.ts). Title and side nav: settings/layout.tsx.
import { requireAdmin } from "@/lib/auth";
import { readBusinessDetails } from "@/lib/data/company";
import { readBrand } from "@/lib/data/demo-shop";
import { readReceiptSettings } from "@/lib/data/receipt-settings";
import { formatDateTime } from "@/lib/date";
import ReceiptSettingsForm from "../_components/ReceiptSettingsForm";

export const metadata = { title: "Receipts" };

export default async function ReceiptsPage() {
  await requireAdmin();
  const [{ settings, history }, { details }, brand] = await Promise.all([
    readReceiptSettings(),
    readBusinessDetails(),
    readBrand(),
  ]);
  // Newest first
  const lines = history
    .slice()
    .reverse()
    .map((e) => `${formatDateTime(e.at)}, ${e.by.name}: ${e.changes.join("; ")}`);
  return (
    <ReceiptSettingsForm
      settings={settings}
      logo={brand.receiptLogo}
      businessName={details.name}
      tradingName={details.tradingName}
      address={details.address}
      history={lines}
    />
  );
}
