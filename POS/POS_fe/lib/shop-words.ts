// Words that depend on the type of shop (decision 0064): the role names and
// the examples inside boxes, hints and refusals. Pure (no files).
//
// The shop's own copy always uses the laundry's words. Only the demo's cafe
// and restaurant (lib/demo-shops.ts) use the others. In client components:
// useShopWords() (components/shop/ShopWords.tsx); on the server:
// readShopWords() (lib/data/demo-shop.ts).
import type { ShopKind } from "./brand";
import type { Unit } from "./items";
import { ROLE_LABEL, type Role } from "./staff-rules";

export type ShopWords = {
  roleLabel: Record<Role, string>;
  /** Job title on payslips */
  position: string;
  /** Trading name (Business Details) */
  tradingName: string;
  /** The Register's empty order: "Tap … to start the order." */
  startWith: string;
  /** The Register's item search */
  item: string;
  /** Transactions' Items search */
  soldItem: string;
  /** Items: a new option's name and how it is sold, one that is free, and a header with one item per order */
  option: string;
  unit: Unit;
  freeOption: string;
  onePerOrder: string;
  /** Inventory: a product, its size, another size of it */
  product: string;
  variant: string;
  otherVariant: string;
  /** Link Add-ons: "Options with nothing linked take nothing, e.g. …" */
  nothingLinked: string;
  /** Cash Drawer */
  expense: string;
  refundReason: string;
  customerNote: string;
  orderNote: string;
  parkNote: string;
};

const DEMO_ROLES: Record<Role, string> = { ...ROLE_LABEL, attendant: "Attendant" };

export const SHOP_WORDS: Record<ShopKind, ShopWords> = {
  laundry: {
    roleLabel: ROLE_LABEL,
    position: "Laundry Attendant",
    tradingName: "The Laundry Butler",
    startWith: "a service",
    item: "Detergent",
    soldItem: "Press",
    option: "Per Load",
    unit: "load",
    freeOption: "Own Detergent or Pick-up",
    onePerOrder: "Drop-Off or Self-Service",
    product: "Ariel",
    variant: "58ml",
    otherVariant: "1L",
    nothingLinked: "Wash & Dry when the customer brings their own detergent",
    expense: "Detergent",
    refundReason: "Customer cancelled before washing",
    customerNote: "Prefers no fabric conditioner",
    orderNote: "Bianca, walk-in, no fabric conditioner",
    parkNote: "Tower 2 unit 12B, no fabric conditioner",
  },
  cafe: {
    roleLabel: DEMO_ROLES,
    position: "Barista",
    tradingName: "The Coffee Butler",
    startWith: "an item",
    item: "Latte",
    soldItem: "Croissant",
    option: "Iced 16oz",
    unit: "each",
    freeOption: "Dine-in or Take-out",
    onePerOrder: "Dine-in or Take-out",
    product: "Paper cup",
    variant: "12oz",
    otherVariant: "16oz",
    nothingLinked: "a cookie served on a plate",
    expense: "Fresh milk",
    refundReason: "Wrong drink served",
    customerNote: "Prefers oat milk",
    orderNote: "Bianca, walk-in, less ice",
    parkNote: "Pick up at 8 AM, less sweet",
  },
  restaurant: {
    roleLabel: DEMO_ROLES,
    position: "Server",
    tradingName: "The Hungry Butler",
    startWith: "an item",
    item: "Adobo",
    soldItem: "Sisig",
    option: "Good for 3",
    unit: "each",
    freeOption: "Dine-in or Take-out",
    onePerOrder: "Dine-in or Take-out",
    product: "Cola",
    variant: "330ml can",
    otherVariant: "1.5L",
    nothingLinked: "a glass of iced tea",
    expense: "Ice",
    refundReason: "Wrong dish served",
    customerNote: "Allergic to shrimp",
    orderNote: "Bianca, walk-in, no onions",
    parkNote: "Pick up at 12 noon, sauce on the side",
  },
};
