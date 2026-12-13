// The icon for a payment method (Register pay buttons, Dashboard Payment
// Types). Built-in methods keep their own; Bank Transfer a bank; methods
// added in Settings → Sales & Inventory a wallet.
import { Banknote, CreditCard, Landmark, Smartphone, Wallet, type LucideIcon } from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  Cash: Banknote,
  GCash: Smartphone,
  Maya: Smartphone,
  Card: CreditCard,
  BankTransfer: Landmark,
};

export const methodIcon = (id: string): LucideIcon => ICONS[id] ?? Wallet;
