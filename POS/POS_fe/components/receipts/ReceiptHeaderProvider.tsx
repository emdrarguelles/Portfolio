"use client";
// ReceiptHeaderProvider (client): hands the receipt header (business name
// and address, owner, tax line, notice, message; Settings → Receipts +
// Business Details) to every slip drawn below it. The Register and Transactions pages read it on
// the server (readReceiptHeader) and wrap their content in this, so
// SlipPanel and ReceiptDrawer don't need it passed through every layer.
import { createContext, useContext } from "react";
import { DEFAULT_RECEIPT_SETTINGS, receiptHeader, type ReceiptHeader } from "@/lib/receipt-settings";

const ReceiptHeaderContext = createContext<ReceiptHeader>(
  receiptHeader({ name: "", tradingName: "", address: [] }, DEFAULT_RECEIPT_SETTINGS),
);

export default function ReceiptHeaderProvider({
  header,
  children,
}: {
  header: ReceiptHeader;
  children: React.ReactNode;
}) {
  return <ReceiptHeaderContext.Provider value={header}>{children}</ReceiptHeaderContext.Provider>;
}

export const useReceiptHeader = () => useContext(ReceiptHeaderContext);
