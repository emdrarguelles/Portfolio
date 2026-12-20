"use client";
// What the Register's right panel shows: the Order, the Saved Park list, or
// a slip (a receipt after paying, a claim slip after parking). It also
// carries the staff lists the panel's dialogs need.
//
// It's a small Context because the buttons that change it sit deep inside
// the panel (PayButtons, ParkDialog, PrintPanel, SavedParkPanel). Any of
// them can call useRegisterView().show(...).
import { createContext, useContext } from "react";
import type { ParkedOrder } from "@/lib/data/parked";
import type { Sale } from "@/lib/data/sales";
import type { StaffRef } from "@/lib/staff-rules";
import type { PayMethod } from "@/lib/payment-methods";

export type Slip = { kind: "receipt"; sale: Sale } | { kind: "claim"; order: ParkedOrder };

export type PanelView =
  | { name: "order" }
  | { name: "saved" }
  /** Customer button: search, pick or add a customer for this order */
  | { name: "customer" }
  /** Walk-in button: the walk-in's name and phone for this order */
  | { name: "walkIn" }
  /** `back` = where the slip's back button goes: a new order, or Saved Park */
  | { name: "slip"; slip: Slip; back: "order" | "saved" };

type RegisterViewValue = {
  view: PanelView;
  show: (view: PanelView) => void;
  /** Active staff names, for "Handled by" in the option picker */
  staffNames: string[];
  /** Active managers, for approving a parked-order cancel */
  managers: StaffRef[];
  /** The payment methods that are on, in list order (pay buttons, Split) */
  payMethods: PayMethod[];
};

export const RegisterViewContext = createContext<RegisterViewValue | null>(null);

export function useRegisterView(): RegisterViewValue {
  const value = useContext(RegisterViewContext);
  if (!value) throw new Error("useRegisterView() must be used inside RegisterShell");
  return value;
}
