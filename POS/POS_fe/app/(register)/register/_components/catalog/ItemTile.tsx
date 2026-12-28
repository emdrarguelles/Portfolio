"use client";
// ItemTile (client): one tappable item, styled like the Dashboard's stat
// cards — icon box, soft corner circle. Every tile is light blue with navy
// text (the .tile style in register.module.css); one colour reads cleaner
// than a colour per step.
import {
  Backpack,
  Beef,
  Bike,
  Building2,
  CakeSlice,
  Candy,
  Citrus,
  Coffee,
  Cookie,
  CreditCard,
  Croissant,
  CupSoda,
  Droplets,
  Drumstick,
  EggFried,
  Fish,
  FlaskConical,
  Footprints,
  GlassWater,
  Hand,
  IceCreamBowl,
  Landmark,
  Layers,
  Leaf,
  Milk,
  Package,
  Salad,
  Sandwich,
  Shirt,
  ShoppingBag,
  Soup,
  Sparkles,
  Tag,
  Ticket,
  Truck,
  UserRound,
  Utensils,
  UtensilsCrossed,
  WashingMachine,
  Wind,
  type LucideIcon,
} from "lucide-react";
import type { CatalogItem, StepId, Unit } from "@/lib/items";
import { formatPeso } from "@/lib/format";
import styles from "../register.module.css";

// Icon per item id (ids: lib/items-seed.ts). A new item without an entry
// here falls back to its step's icon, so adding items never breaks a tile.
const ITEM_ICON: Record<string, LucideIcon> = {
  wash: WashingMachine,
  dry: Wind,
  press: Shirt,
  "xmas-voucher-wash-and-dry": Ticket,
  "napkins-wash-dry-press-fold": UtensilsCrossed,
  "other-uniform-apron-bag-rack": Backpack,
  "table-cloth-wash-dry-press-fold": Layers,
  "handwash-wash-dry-fold": Hand,
  "drop-off": Package,
  "self-service": UserRound,
  "laundry-detergent": Droplets,
  "fabric-conditioner": Sparkles,
  bleach: FlaskConical,
  resident: Building2,
  "summit-galleria": Landmark,
  "walk-in": Footprints,
  "credit-debit-card": CreditCard,

  // The demo's cafe and restaurant (ids: lib/demo-shops.ts)
  americano: Coffee,
  latte: Coffee,
  cappuccino: Coffee,
  "caramel-latte": Coffee,
  mocha: Coffee,
  "matcha-latte": Leaf,
  "hot-chocolate": Coffee,
  "bottled-water": GlassWater,
  croissant: Croissant,
  ensaymada: CakeSlice,
  cookie: Cookie,
  cheesecake: CakeSlice,
  "ham-and-cheese-sandwich": Sandwich,
  "extra-shot": Coffee,
  "milk-swap": Milk,
  syrup: Candy,
  "whipped-cream": IceCreamBowl,
  "chicken-adobo": Drumstick,
  "pork-sinigang": Soup,
  "beef-kare-kare": Beef,
  "sizzling-sisig": UtensilsCrossed,
  "grilled-bangus": Fish,
  "pancit-canton": Utensils,
  rice: Soup,
  lumpia: UtensilsCrossed,
  "ensaladang-talong": Salad,
  "leche-flan": CakeSlice,
  "halo-halo": IceCreamBowl,
  "iced-tea": CupSoda,
  "calamansi-juice": Citrus,
  "canned-soda": CupSoda,
  "fried-egg": EggFried,
  "extra-sauce": Droplets,
  "take-out-box": Package,
  "dine-in": Utensils,
  "take-out": ShoppingBag,
  delivery: Bike,
};

// The first five steps; a step added later gets a plain tag icon
const STEP_ICON: Partial<Record<StepId, LucideIcon>> = {
  1: WashingMachine,
  2: Package,
  3: Droplets,
  4: Truck,
  5: CreditCard,
};

const PER: Record<Unit, string> = { kilo: " / kg", load: " / load", each: "" };

function priceText(item: CatalogItem): string {
  if (item.options.length === 1) {
    const [option] = item.options;
    return formatPeso(option.price) + PER[option.unit];
  }
  const prices = item.options.map((o) => o.price);
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  return low === high ? formatPeso(low) : `${formatPeso(low)} – ${formatPeso(high)}`;
}

type ItemTileProps = {
  item: CatalogItem;
  onPick: (item: CatalogItem) => void;
};

export default function ItemTile({ item, onPick }: ItemTileProps) {
  const Icon = ITEM_ICON[item.id] ?? STEP_ICON[item.step] ?? Tag;
  const choices = item.options.length;
  // "₱90.00 – ₱150.00" takes two lines on a small square tile, so the name gets one less
  const range = new Set(item.options.map((o) => o.price)).size > 1;

  return (
    <button
      type="button"
      className={range ? `${styles.tile} ${styles.tileRange}` : styles.tile}
      onClick={() => onPick(item)}
    >
      <span className={styles.tileIcon}>
        <Icon size={18} aria-hidden="true" />
      </span>
      <span className={styles.tileName}>{item.name}</span>
      <span className={styles.tilePrice}>
        {priceText(item)}
        {choices > 1 && <span className={styles.tileMeta}>{choices} choices</span>}
      </span>
    </button>
  );
}
