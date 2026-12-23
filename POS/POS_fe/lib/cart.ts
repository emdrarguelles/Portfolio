// Cart rules for the Register, shared by the browser and the server.
//
// Everything here is plain functions with no React and no file access, so:
//   - the cart in the browser (CartProvider) uses them to show totals, and
//   - the checkout Server Action uses the SAME functions to re-check the
//     sale before saving it. The server never trusts prices or totals sent
//     from the browser; it only takes item, option, qty and staff, and
//     prices them again from the saved catalog (data/items.json, read by
//     lib/data/items.ts and passed in; the browser gets the same list from
//     the Register page). Hidden items and options can't be sold.
import { findItem, findOption, type CatalogItem, type CatalogOption, type Unit } from "./items";
import type { CustomerRef } from "./customers";
import type { PaymentMethod } from "./types";
import { CASH_ID, SEED_METHODS, methodById, methodDetail, type PayMethod } from "./payment-methods";

// ---------- Types ----------

export type CartLine = {
  /** Only used to tell lines apart in the browser */
  lineId: string;
  itemId: string;
  optionId: string;
  qty: number;
  /** Who handled it; null when the item doesn't ask */
  staff: string | null;
};

export type Discount = {
  kind: "percent" | "amount";
  value: number;
};

export type SaleLine = {
  itemId: string;
  name: string;
  optionId: string;
  optionLabel: string;
  unit: Unit;
  unitPrice: number;
  qty: number;
  staff: string | null;
  total: number;
};

export type Totals = {
  subtotal: number;
  discount: number;
  total: number;
};

// ---------- Money and quantity ----------

/** Round to centavos, so 6.5 kg × ₱75 = 487.5 stays 487.5, not 487.49999… */
export function roundMoney(amount: number): number {
  return Math.round(amount * 100) / 100;
}

export const QTY_LIMITS: Record<Unit, { min: number; max: number; step: number }> = {
  kilo: { min: 0.1, max: 100, step: 0.1 }, // one decimal, e.g. 6.5 kg
  load: { min: 1, max: 50, step: 1 },
  each: { min: 1, max: 50, step: 1 },
};

const UNIT_LABEL: Record<Unit, [string, string]> = {
  kilo: ["kg", "kg"],
  load: ["load", "loads"],
  each: ["pc", "pcs"],
};

/** 6.5, "kilo" → "6.5 kg"; 2, "load" → "2 loads" */
export function formatQty(qty: number, unit: Unit): string {
  const [one, many] = UNIT_LABEL[unit];
  return `${qty} ${qty === 1 ? one : many}`;
}

function isOnStep(qty: number, unit: Unit): boolean {
  if (unit === "kilo") return Math.abs(qty * 10 - Math.round(qty * 10)) < 1e-9;
  return Number.isInteger(qty);
}

// ---------- One line ----------

type LineInput = Omit<CartLine, "lineId">;

/**
 * Why this line can't be sold, in words staff understand; null if it's fine.
 * staffNames = the active staff, to check "Handled by" against. The server
 * always passes it; the browser passes it too, from the Register.
 */
export function lineProblem(
  line: LineInput,
  catalog: readonly CatalogItem[],
  staffNames?: readonly string[],
): string | null {
  const item = findItem(catalog, line.itemId);
  if (!item || item.hidden)
    return `${item ? item.name : "This item"} is no longer on the menu. Remove it from the order.`;
  const option = findOption(item, line.optionId);
  if (!option) return `Pick an option for ${item.name}.`;
  if (option.hidden)
    return `${item.name}: ${option.label} is no longer on the menu. Tap the line to pick another option.`;
  // "One item per order" header (e.g. Drop-Off / Self-Service): always 1
  if (item.onePerOrder && line.qty !== 1) return `${item.name}: only 1 per order.`;

  const { min, max } = QTY_LIMITS[option.unit];
  if (!Number.isFinite(line.qty) || line.qty < min || line.qty > max) {
    return `Enter a quantity from ${formatQty(min, option.unit)} to ${formatQty(max, option.unit)}.`;
  }
  if (!isOnStep(line.qty, option.unit)) {
    return option.unit === "kilo" ? "Kilos can have one decimal, like 6.5." : "Quantity must be a whole number.";
  }
  if (item.needsStaff && !line.staff) return `Pick who handled ${item.name}.`;
  if (line.staff && (line.staff.length > 40 || (staffNames && !staffNames.includes(line.staff)))) {
    return "Pick a staff member from the list.";
  }
  return null;
}

/** The line with its name and price filled in from the catalog. */
export function priceLine(line: LineInput, catalog: readonly CatalogItem[]): SaleLine | null {
  if (lineProblem(line, catalog)) return null;
  const item = findItem(catalog, line.itemId) as CatalogItem;
  const option = findOption(item, line.optionId) as CatalogOption;
  return {
    itemId: item.id,
    name: item.name,
    optionId: option.id,
    optionLabel: option.label,
    unit: option.unit,
    unitPrice: option.price,
    qty: line.qty,
    staff: item.needsStaff ? line.staff : null,
    total: roundMoney(option.price * line.qty),
  };
}

// ---------- One item per order ----------

/**
 * The line to replace when `itemId` is added: an order holds at most one
 * item from a "one item per order" header, so adding Self-Service replaces
 * a Drop-Off already there. undefined = just add it.
 */
export function lineToReplace<L extends LineInput>(
  lines: readonly L[],
  itemId: string,
  catalog: readonly CatalogItem[],
): L | undefined {
  const item = findItem(catalog, itemId);
  if (!item?.onePerOrder) return undefined;
  return lines.find((l) => {
    const other = findItem(catalog, l.itemId);
    return other?.onePerOrder === true && other.step === item.step;
  });
}

/** "Pick only one of Drop-Off or Self-Service." when an order holds two from one such header; else null */
export function onePerOrderProblem(lines: readonly LineInput[], catalog: readonly CatalogItem[]): string | null {
  const seen = new Set<number>();
  for (const line of lines) {
    const item = findItem(catalog, line.itemId);
    if (!item?.onePerOrder) continue;
    if (seen.has(item.step)) {
      const names = catalog.filter((i) => i.step === item.step && !i.hidden).map((i) => i.name);
      return `Pick only one of ${names.join(" or ")}. Remove the other from the order.`;
    }
    seen.add(item.step);
  }
  return null;
}

// ---------- Whole order ----------

export function discountProblem(discount: Discount, subtotal: number): string | null {
  if (!Number.isFinite(discount.value) || discount.value <= 0) return "Enter a discount above zero.";
  if (discount.kind === "percent" && discount.value > 100) return "A discount can't be more than 100%.";
  if (discount.kind === "amount" && discount.value > subtotal) {
    return "The discount can't be more than the subtotal.";
  }
  return null;
}

export function discountAmount(subtotal: number, discount: Discount | null): number {
  if (!discount || discountProblem(discount, subtotal)) return 0;
  return discount.kind === "percent" ? roundMoney((subtotal * discount.value) / 100) : roundMoney(discount.value);
}

export function totalsFor(lines: SaleLine[], discount: Discount | null): Totals {
  const subtotal = roundMoney(lines.reduce((sum, line) => sum + line.total, 0));
  const off = discountAmount(subtotal, discount);
  return { subtotal, discount: off, total: roundMoney(subtotal - off) };
}

/** Lines that are fine, priced. Lines with a problem are left out. */
export function priceLines(lines: LineInput[], catalog: readonly CatalogItem[]): SaleLine[] {
  return lines.map((line) => priceLine(line, catalog)).filter((line): line is SaleLine => line !== null);
}

// ---------- Cart state (used by CartProvider's useReducer) ----------

/**
 * Order notes: free text the cashier can add to ANY order before charging
 * (e.g. "Bianca, walk-in, no fabric conditioner"). Printed on the receipt
 * as "Notes:" and shown in Transactions. A parked order's notes are the
 * same notes (the Park dialog edits this one field).
 */
export const NOTES_MAX = 150;

/** A walk-in's name and phone number: kept on the sale, not in the Customers list */
export type WalkInContact = { name: string; phone: string };
export type WalkIn = WalkInContact & { walkIn: true };

/**
 * Who the order is for. Every order needs one, WITH a phone number, before
 * it can be paid or parked (decision 0050): a saved customer (Customer
 * button) or a walk-in (name and phone typed at the Register).
 */
export type OrderCustomer = CustomerRef | WalkIn;

export const isWalkIn = (c: OrderCustomer | null | undefined): c is WalkIn => !!c && "walkIn" in c;
/** The saved customer, or null for Walk-in / none */
export const customerRefOf = (c: OrderCustomer | null | undefined): CustomerRef | null =>
  c && !isWalkIn(c) ? c : null;
/** The walk-in's name and phone, or null for a saved customer / none */
export const walkInContactOf = (c: OrderCustomer | null | undefined): WalkInContact | null =>
  isWalkIn(c) ? { name: c.name, phone: c.phone } : null;

/** "Ana Cruz", or "Ana Cruz (Walk-in)"; null = nobody picked */
export const orderCustomerName = (c: OrderCustomer | null | undefined): string | null =>
  !c ? null : isWalkIn(c) ? (c.name ? `${c.name} (Walk-in)` : "Walk-in") : c.name;

/**
 * Why this order can't be paid or parked yet because of who it is for, or
 * null. Parked orders and customers saved before phone numbers were
 * required can still be missing one.
 */
export function orderCustomerProblem(c: OrderCustomer | null | undefined): string | null {
  if (!c) return "Pick a customer or Walk-in first";
  if (isWalkIn(c)) return buildWalkIn(c).ok ? null : "Add the walk-in's name and phone number first";
  return c.phone ? null : "Add the customer's phone number first";
}

export const CUSTOMER_REQUIRED = "Pick a customer or Walk-in first (the person or feet icon beside Order).";

/** Turns a saved parked order back into cart lines (Saved Park → Open). */
export function cartFromParked(order: {
  claimNo: number;
  customer: { name: string; phone: string; notes?: string };
  lines: SaleLine[];
  discountRule: Discount | null;
  linkedCustomer?: CustomerRef;
  walkIn?: boolean;
}): CartState {
  return {
    lines: order.lines.map((line, i) => ({
      lineId: `parked-${order.claimNo}-${i}`,
      itemId: line.itemId,
      optionId: line.optionId,
      qty: line.qty,
      staff: line.staff,
    })),
    discount: order.discountRule,
    cashReceived: 0,
    notes: order.customer.notes ?? "",
    // Parked before customers were required: neither → pick one before paying
    // Parked walk-ins carry the name and phone typed when parking (an old one may have no phone: asked before paying)
    customer:
      order.linkedCustomer ??
      (order.walkIn ? { walkIn: true, name: order.customer.name, phone: order.customer.phone } : null),
    parked: {
      claimNo: order.claimNo,
      name: order.customer.name,
      phone: order.customer.phone,
    },
  };
}

/** The parked order this cart was opened from (Saved Park → Open). Its notes are CartState.notes. */
export type CartParked = {
  claimNo: number;
  name: string;
  phone: string;
};

export type CartState = {
  lines: CartLine[];
  discount: Discount | null;
  /** Cash handed over, for the Change tab */
  cashReceived: number;
  /** Order notes (may be ""); see NOTES_MAX */
  notes: string;
  /** A saved customer or Walk-in; null = not picked yet (can't pay or park) */
  customer: OrderCustomer | null;
  /** Set when editing or paying a parked order; null for a new order */
  parked: CartParked | null;
};

export const EMPTY_CART: CartState = {
  lines: [],
  discount: null,
  cashReceived: 0,
  notes: "",
  customer: null,
  parked: null,
};

export type CartAction =
  | { type: "addLine"; line: CartLine }
  | { type: "updateLine"; lineId: string; changes: Partial<Omit<CartLine, "lineId">> }
  | { type: "removeLine"; lineId: string }
  | { type: "setDiscount"; discount: Discount | null }
  | { type: "addCash"; amount: number }
  | { type: "setCash"; amount: number }
  | { type: "setNotes"; notes: string }
  | { type: "setCustomer"; customer: OrderCustomer | null }
  /** Replace the whole cart, e.g. with a parked order opened from Saved Park */
  | { type: "load"; state: CartState }
  | { type: "clear" };

export function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case "addLine":
      return { ...state, lines: [...state.lines, action.line] };
    case "updateLine":
      return {
        ...state,
        lines: state.lines.map((line) => (line.lineId === action.lineId ? { ...line, ...action.changes } : line)),
      };
    case "removeLine":
      return { ...state, lines: state.lines.filter((line) => line.lineId !== action.lineId) };
    case "setDiscount":
      return { ...state, discount: action.discount };
    case "addCash":
      return { ...state, cashReceived: roundMoney(state.cashReceived + action.amount) };
    case "setCash":
      return { ...state, cashReceived: Math.max(0, roundMoney(action.amount)) };
    case "setNotes":
      return { ...state, notes: action.notes.slice(0, NOTES_MAX) };
    case "setCustomer":
      return { ...state, customer: action.customer };
    case "load":
      return action.state;
    case "clear":
      return EMPTY_CART;
  }
}

// ---------- Checking orders sent to the server ----------
//
// Inputs are `unknown` on purpose: a Server Action can be called with
// anything, so every field is checked before it is used.

export type CheckoutInput = {
  lines: LineInput[];
  discount: Discount | null;
  method: PaymentMethod;
  cashReceived: number;
  /** Set when paying a parked order */
  claimNo?: number;
};

export type OrderDraft = Totals & {
  lines: SaleLine[];
  discountRule: Discount | null;
};

/**
 * How a sale was paid: one method, or "Split" = two parts (two different
 * methods) under one transaction, e.g. ₱40 Cash + ₱400 GCash. Anything that
 * adds up money by method must use salePayments(), never `method` alone.
 */
export type SaleMethod = PaymentMethod | "Split";

/** One part of a split payment */
export type SalePart = {
  /** The method's id (lib/payment-methods.ts) */
  method: PaymentMethod;
  /** Its name when the sale was made (missing on older sales: the id is the name) */
  name?: string;
  amount: number;
  /** A part whose method needs a reference number */
  paymentRef?: string;
  /** Card part */
  cardLast4?: string;
};

export type SaleDraft = OrderDraft & {
  /** One method's id, or "Split" */
  method: SaleMethod;
  /** One method: its name when the sale was made (missing on older sales: the id is the name) */
  methodName?: string;
  /** Split only: the two parts, adding up to the total */
  parts?: SalePart[];
  /**
   * Cash handed over: the total for one-method Cash; for a Split, what was
   * handed over for its Cash part (0 if no Cash part). GCash/Maya/Card alone:
   * the total (paid exactly).
   */
  cashReceived: number;
  change: number;
  /**
   * Order notes ("" = none). Missing on sales made before notes existed;
   * for those, a parked order's notes (parked.notes) are shown instead.
   */
  notes?: string;
  /** Reference number, for a method that needs one (missing on older sales) */
  paymentRef?: string;
  /** Card: last 4 digits of the card (required for Card; missing on older sales) */
  cardLast4?: string;
};

export type CheckResult = { ok: true; sale: SaleDraft } | { ok: false; error: string };
export type OrderResult = { ok: true; order: OrderDraft } | { ok: false; error: string };

const MAX_LINES = 100;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** A positive whole number from the browser (receipt or claim number), or null. */
export function toPositiveInt(value: unknown): number | null {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 ? n : null;
}

/** Checks the lines and discount, and prices them from the catalog. Used by checkout and Park. */
export function buildOrder(
  input: unknown,
  catalog: readonly CatalogItem[],
  staffNames?: readonly string[],
): OrderResult {
  if (!isRecord(input) || !Array.isArray(input.lines)) {
    return { ok: false, error: "The order could not be read. Please try again." };
  }
  if (input.lines.length === 0) return { ok: false, error: "Add at least one item." };
  if (input.lines.length > MAX_LINES) return { ok: false, error: `An order can have up to ${MAX_LINES} lines.` };

  const lines: SaleLine[] = [];
  for (const raw of input.lines) {
    if (!isRecord(raw)) return { ok: false, error: "The order could not be read. Please try again." };
    const line: LineInput = {
      itemId: String(raw.itemId ?? ""),
      optionId: String(raw.optionId ?? ""),
      qty: Number(raw.qty),
      staff: typeof raw.staff === "string" ? raw.staff : null,
    };
    const problem = lineProblem(line, catalog, staffNames);
    if (problem) return { ok: false, error: problem };
    lines.push(priceLine(line, catalog) as SaleLine);
  }
  const single = onePerOrderProblem(lines, catalog);
  if (single) return { ok: false, error: single };

  let discountRule: Discount | null = null;
  if (input.discount !== null && input.discount !== undefined) {
    const d = input.discount;
    if (!isRecord(d) || (d.kind !== "percent" && d.kind !== "amount")) {
      return { ok: false, error: "The discount could not be read." };
    }
    discountRule = { kind: d.kind, value: Number(d.value) };
  }

  const subtotalOnly = totalsFor(lines, null).subtotal;
  if (discountRule) {
    const problem = discountProblem(discountRule, subtotalOnly);
    if (problem) return { ok: false, error: problem };
  }

  return { ok: true, order: { ...totalsFor(lines, discountRule), lines, discountRule } };
}

/** Checks a sale (order + payment) sent from the browser. Used by checkout. */
export function buildSale(
  input: unknown,
  catalog: readonly CatalogItem[],
  staffNames?: readonly string[],
  /** The saved payment method list (only methods that are on can be used) */
  methods: readonly PayMethod[] = SEED_METHODS,
): CheckResult {
  const checked = buildOrder(input, catalog, staffNames);
  if (!checked.ok) return checked;
  const order = checked.order;
  const raw = input as Record<string, unknown>;

  const notes = tidy(raw.notes);
  if (notes.length > NOTES_MAX) return { ok: false, error: `Keep the notes under ${NOTES_MAX} characters.` };

  if (raw.method === "Split") {
    const split = buildSplit(raw.parts, order.total, raw.cashReceived, methods);
    if (!split.ok) return split;
    return {
      ok: true,
      sale: {
        ...order,
        method: "Split",
        parts: split.parts,
        cashReceived: split.cashReceived,
        change: split.change,
        notes,
      },
    };
  }

  const picked = usableMethod(methods, raw.method);
  if (!picked.ok) return picked;
  const method = picked.method;

  // Only cash needs money handed over; every other method pays the exact total.
  let cashReceived = order.total;
  if (method.id === CASH_ID) {
    cashReceived = roundMoney(Number(raw.cashReceived));
    if (!Number.isFinite(cashReceived) || cashReceived < order.total) {
      return { ok: false, error: "Cash received is less than the total." };
    }
  }

  // Reference number, or Card's last 4 digits
  const detail = paymentDetail(method, raw);
  if (!detail.ok) return detail;

  return {
    ok: true,
    sale: {
      ...order,
      method: method.id,
      methodName: method.name,
      cashReceived,
      change: roundMoney(cashReceived - order.total),
      notes,
      ...detail.detail,
    },
  };
}

/**
 * A method from the browser, checked against the saved list: it must be in
 * it and turned on (one turned off since the page loaded is refused).
 */
function usableMethod(
  methods: readonly PayMethod[],
  raw: unknown,
  missing = "Pick a payment method.",
): { ok: true; method: PayMethod } | { ok: false; error: string } {
  const method = typeof raw === "string" ? methodById(methods, raw) : undefined;
  if (!method) return { ok: false, error: missing };
  if (method.off) return { ok: false, error: `${method.name} was turned off. Pick another way to pay.` };
  return { ok: true, method };
}

/**
 * The detail a method needs, checked: "Needs a reference number" → the
 * reference number, Card → last 4 digits (never the full number), others →
 * nothing.
 */
function paymentDetail(
  method: PayMethod,
  raw: Record<string, unknown>,
): { ok: true; detail: { paymentRef?: string; cardLast4?: string } } | { ok: false; error: string } {
  const kind = methodDetail(method);
  if (kind === "ref") {
    const paymentRef = tidyPaymentRef(raw.paymentRef);
    const problem = paymentRefProblem(paymentRef, method.name);
    return problem ? { ok: false, error: problem } : { ok: true, detail: { paymentRef } };
  }
  if (kind === "card") {
    const cardLast4 = tidyCardLast4(raw.cardLast4);
    const problem = cardLast4Problem(cardLast4);
    return problem ? { ok: false, error: problem } : { ok: true, detail: { cardLast4 } };
  }
  return { ok: true, detail: {} };
}

// ---------- Split payment ----------

/** A money amount from the browser: a number with at most 2 decimals, or null */
function toMoney(value: unknown): number | null {
  const n =
    typeof value === "string" && value.trim() !== ""
      ? Number(value.replace(/,/g, ""))
      : typeof value === "number"
        ? value
        : NaN;
  if (!Number.isFinite(n) || Math.abs(roundMoney(n) - n) > 1e-9) return null;
  return roundMoney(n);
}

/**
 * Checks a split: exactly 2 parts, two different methods, each more than ₱0,
 * adding up to the total exactly. Both methods must be on. Each part
 * needs its method's detail (reference number, card digits). With a Cash part, the cash handed over must cover it (change is
 * worked out on the Cash part only).
 */
export function buildSplit(
  rawParts: unknown,
  total: number,
  rawCashReceived: unknown,
  methods: readonly PayMethod[] = SEED_METHODS,
): { ok: true; parts: SalePart[]; cashReceived: number; change: number } | { ok: false; error: string } {
  if (!Array.isArray(rawParts) || rawParts.length !== 2 || !rawParts.every(isRecord)) {
    return { ok: false, error: "A split payment has two parts. Please try again." };
  }
  const parts: SalePart[] = [];
  for (const raw of rawParts as Record<string, unknown>[]) {
    const picked = usableMethod(methods, raw.method, "Pick a payment method for each part.");
    if (!picked.ok) return picked;
    const method = picked.method;
    const amount = toMoney(raw.amount);
    if (amount === null || amount <= 0) return { ok: false, error: `Enter the ${method.name} amount (more than ₱0).` };
    const detail = paymentDetail(method, raw);
    if (!detail.ok) return detail;
    parts.push({ method: method.id, name: method.name, amount, ...detail.detail });
  }
  if (parts[0].method === parts[1].method) return { ok: false, error: "Pick two different payment methods." };
  const sum = roundMoney(parts[0].amount + parts[1].amount);
  if (sum !== total) {
    return { ok: false, error: `The two parts add up to ${sum.toFixed(2)}, but the total is ${total.toFixed(2)}.` };
  }

  const cashPartAmount = parts.find((p) => p.method === CASH_ID)?.amount ?? 0;
  if (cashPartAmount === 0) return { ok: true, parts, cashReceived: 0, change: 0 };
  const cashReceived = toMoney(rawCashReceived);
  if (cashReceived === null || cashReceived < cashPartAmount) {
    return { ok: false, error: "Cash received is less than the Cash part." };
  }
  return { ok: true, parts, cashReceived, change: roundMoney(cashReceived - cashPartAmount) };
}

/** A part with its name filled in (the name it had when the sale was made) */
export type PaidPart = SalePart & { name: string };

/**
 * What a sale was paid with, as parts: a one-method sale is one part (its
 * total). Each part carries the method's name from the sale itself, so a
 * method renamed since doesn't change it; older sales' ids are their names.
 */
export function salePayments(sale: {
  method: SaleMethod;
  methodName?: string;
  total: number;
  parts?: SalePart[];
  paymentRef?: string;
  cardLast4?: string;
}): PaidPart[] {
  if (sale.method === "Split" && sale.parts?.length) return sale.parts.map((p) => ({ ...p, name: p.name ?? p.method }));
  const method = sale.method as PaymentMethod;
  return [
    {
      method,
      name: sale.methodName ?? method,
      amount: sale.total,
      paymentRef: sale.paymentRef,
      cardLast4: sale.cardLast4,
    },
  ];
}

/** "Cash" or "Cash + GCash" (names as saved on the sale) */
export function saleMethodLabel(sale: Parameters<typeof salePayments>[0]): string {
  return salePayments(sale)
    .map((p) => p.name)
    .join(" + ");
}

/** The Cash part of a sale (its total for a one-method Cash sale; 0 if none) */
export function cashPart(sale: Parameters<typeof salePayments>[0]): number {
  return roundMoney(
    salePayments(sale)
      .filter((p) => p.method === CASH_ID)
      .reduce((t, p) => t + p.amount, 0),
  );
}

// ---------- Card: last 4 digits ----------

/** Digits only: " 12 34 " → "1234" */
export function tidyCardLast4(value: unknown): string {
  return typeof value === "string" ? value.replace(/\s+/g, "") : "";
}

/** Exactly 4 digits. Anything longer is refused, so a full card number is never saved. */
export function cardLast4Problem(digits: string): string | null {
  if (!digits) return "Enter the last 4 digits of the card.";
  return /^\d{4}$/.test(digits) ? null : "Enter only the last 4 digits of the card (4 numbers).";
}

// ---------- Payment reference (methods with "Needs a reference number") ----------

export const PAYMENT_REF_MIN = 4;
export const PAYMENT_REF_MAX = 30;

/** Spaces removed, letters in capitals: "1234 5678 90" → "1234567890" */
export function tidyPaymentRef(value: unknown): string {
  return typeof value === "string" ? value.replace(/\s+/g, "").toUpperCase() : "";
}

/**
 * Why a reference number can't be used, or null. Kept loose on purpose
 * (GCash and Maya numbers differ in length): letters, numbers and dashes.
 */
export function paymentRefProblem(ref: string, method: string): string | null {
  if (!ref) return `Enter the ${method} reference number.`;
  if (ref.length < PAYMENT_REF_MIN || ref.length > PAYMENT_REF_MAX || !/^[A-Z0-9-]+$/.test(ref)) {
    return `Check the ${method} reference number: ${PAYMENT_REF_MIN}–${PAYMENT_REF_MAX} letters or numbers, as shown on the payment screen.`;
  }
  return null;
}

// ---------- Parking ----------

export const CUSTOMER_NAME_MIN = 2;
export const CUSTOMER_NAME_MAX = 60;
/** Characters allowed in the phone box (digits, spaces, + and -) */
export const CUSTOMER_PHONE_MAX = 20;
export const PHONE_DIGITS_MIN = 7;
export const PHONE_DIGITS_MAX = 15;
/** Parked notes are the order notes, so the same limit */
export const CUSTOMER_NOTES_MAX = NOTES_MAX;

export type Customer = { name: string; phone: string; notes: string };
/** `field` = the box the problem is in, so the form can show it there */
export type CustomerResult =
  { ok: true; customer: Customer } | { ok: false; error: string; field: "name" | "phone" | "notes" };

const tidy = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "");

function looksLikePhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, "").length;
  return /^[0-9+\-\s]+$/.test(phone) && digits >= PHONE_DIGITS_MIN && digits <= PHONE_DIGITS_MAX;
}

/** Why an OPTIONAL phone number isn't valid, or null. Empty is fine (Business Details only). */
export function phoneProblem(phone: string): string | null {
  return !phone || looksLikePhone(phone) ? null : "Enter a valid phone number, like 0917 123 4567, or leave it empty.";
}

/** Why a customer's phone number can't be used, or null. Required for every customer (decision 0050). */
export function customerPhoneProblem(phone: string): string | null {
  if (!phone) return "Enter the customer's phone number.";
  return phone.length <= CUSTOMER_PHONE_MAX && looksLikePhone(phone)
    ? null
    : "Enter a valid phone number, like 0917 123 4567.";
}

export type WalkInResult =
  { ok: true; contact: WalkInContact } | { ok: false; error: string; field: "name" | "phone" | "notes" };

/** Checks a walk-in's name and phone (both required). Used by the form and again on the server. */
export function buildWalkIn(input: unknown): WalkInResult {
  const raw = isRecord(input) ? input : {};
  const checked = buildCustomer({ name: raw.name, phone: raw.phone });
  if (!checked.ok) return checked;
  return { ok: true, contact: { name: checked.customer.name, phone: checked.customer.phone } };
}

/** Checks the name and phone (both required) and notes (optional) typed when parking. */
export function buildCustomer(input: unknown): CustomerResult {
  const raw = isRecord(input) ? input : {};
  const name = tidy(raw.name);
  const phone = tidy(raw.phone);
  const notes = tidy(raw.notes);
  if (name.length < CUSTOMER_NAME_MIN) return { ok: false, field: "name", error: "Enter the customer's name." };
  if (name.length > CUSTOMER_NAME_MAX)
    return { ok: false, field: "name", error: `Keep the name under ${CUSTOMER_NAME_MAX} characters.` };
  const problem = customerPhoneProblem(phone);
  if (problem) return { ok: false, field: "phone", error: problem };
  if (notes.length > CUSTOMER_NOTES_MAX)
    return { ok: false, field: "notes", error: `Keep the notes under ${CUSTOMER_NOTES_MAX} characters.` };
  return { ok: true, customer: { name, phone, notes } };
}
