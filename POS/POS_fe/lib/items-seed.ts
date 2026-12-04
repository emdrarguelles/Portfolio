// The starting catalog: what data/items.json begins as the first time it is
// read (lib/data/items.ts). Sample prices, places and product names: the
// shop's real catalog lives only in data/items.json. Item ids match the tile
// icons in ItemTile.tsx; option ids are made from their labels (slug). After
// that first read, items are edited on the Items page, not here.
import type { CatalogItem } from "./items";

export const SEED_CATALOG: CatalogItem[] = [
  {
    id: "wash",
    name: "Wash",
    step: 1,
    needsStaff: true,
    options: [
      { id: "per-load", label: "Per Load", price: 100, unit: "load" },
    ],
  },
  {
    id: "dry",
    name: "Dry",
    step: 1,
    needsStaff: true,
    options: [
      { id: "per-load", label: "Per Load", price: 100, unit: "load" },
    ],
  },
  {
    id: "press",
    name: "Press",
    step: 1,
    needsStaff: true,
    options: [
      { id: "per-kilo", label: "Per Kilo", price: 80, unit: "kilo" },
    ],
  },
  {
    id: "xmas-voucher-wash-and-dry",
    name: "Xmas Voucher - Wash and Dry",
    step: 1,
    needsStaff: true,
    options: [
      { id: "per-load", label: "Per Load", price: 180, unit: "load" },
    ],
  },
  {
    id: "napkins-wash-dry-press-fold",
    name: "Napkins - Wash Dry Press Fold",
    step: 1,
    needsStaff: true,
    options: [
      { id: "per-kilo", label: "Per Kilo", price: 100, unit: "kilo" },
    ],
  },
  {
    id: "other-uniform-apron-bag-rack",
    name: "Other: Uniform Apron Bag Rack",
    step: 1,
    needsStaff: true,
    options: [
      { id: "per-kilo", label: "Per Kilo", price: 100, unit: "kilo" },
    ],
  },
  {
    id: "table-cloth-wash-dry-press-fold",
    name: "Table Cloth - Wash Dry Press Fold",
    step: 1,
    needsStaff: true,
    options: [
      { id: "per-kilo", label: "Per Kilo", price: 120, unit: "kilo" },
    ],
  },
  {
    id: "handwash-wash-dry-fold",
    name: "Handwash - Wash Dry Fold",
    step: 1,
    needsStaff: true,
    options: [
      { id: "per-kilo", label: "Per Kilo", price: 70, unit: "kilo" },
    ],
  },
  {
    id: "drop-off",
    name: "Drop-Off",
    step: 2,
    needsStaff: true,
    options: [
      { id: "regular", label: "Regular", price: 50, unit: "each" },
    ],
  },
  {
    id: "self-service",
    name: "Self-Service",
    step: 2,
    needsStaff: true,
    options: [
      { id: "regular", label: "Regular", price: 0, unit: "each" },
    ],
  },
  {
    id: "laundry-detergent",
    name: "Laundry Detergent",
    step: 3,
    needsStaff: false,
    options: [
      { id: "detergent-a", label: "Detergent A", price: 20, unit: "each" },
      { id: "detergent-b", label: "Detergent B", price: 20, unit: "each" },
      { id: "detergent-c", label: "Detergent C", price: 20, unit: "each" },
      { id: "own-detergent", label: "Own Detergent", price: 0, unit: "each" },
    ],
  },
  {
    id: "fabric-conditioner",
    name: "Fabric Conditioner",
    step: 3,
    needsStaff: false,
    options: [
      { id: "conditioner-a", label: "Conditioner A", price: 20, unit: "each" },
      { id: "conditioner-b", label: "Conditioner B", price: 20, unit: "each" },
      { id: "conditioner-c", label: "Conditioner C", price: 20, unit: "each" },
      { id: "conditioner-solution", label: "Conditioner Solution", price: 20, unit: "each" },
      { id: "own-fabric-conditioner", label: "Own Fabric Conditioner", price: 0, unit: "each" },
      { id: "no-fabric-conditioner", label: "No Fabric Conditioner", price: 0, unit: "each" },
    ],
  },
  {
    id: "bleach",
    name: "Bleach",
    step: 3,
    needsStaff: false,
    options: [
      { id: "regular", label: "Regular", price: 20, unit: "each" },
    ],
  },
  {
    id: "resident",
    name: "Resident",
    step: 4,
    needsStaff: false,
    options: [
      { id: "lobby-a", label: "Lobby A", price: 0, unit: "each" },
      { id: "lobby-b", label: "Lobby B", price: 0, unit: "each" },
      { id: "lobby-c", label: "Lobby C", price: 0, unit: "each" },
      { id: "door-to-door", label: "Door-to-Door", price: 0, unit: "each" },
      { id: "pick-up", label: "Pick-up", price: 0, unit: "each" },
    ],
  },
  {
    // Id kept from the original list: ItemTile.tsx gives it its icon.
    id: "summit-galleria",
    name: "Partner Building",
    step: 4,
    needsStaff: false,
    options: [
      { id: "partner-building-reception", label: "Partner Building Reception", price: 0, unit: "each" },
    ],
  },
  {
    id: "walk-in",
    name: "Walk-in",
    step: 4,
    needsStaff: false,
    options: [
      { id: "pick-up", label: "Pick-up", price: 0, unit: "each" },
      { id: "deliver-3-or-more-loads", label: "Deliver 3 or more loads", price: 20, unit: "each" },
      { id: "deliver-less-than-3-loads", label: "Deliver less than 3 loads", price: 40, unit: "each" },
    ],
  },
  {
    id: "credit-debit-card",
    name: "Credit Debit Card",
    step: 5,
    needsStaff: true,
    options: [
      { id: "per-load", label: "Per Load", price: 30, unit: "load" },
    ],
  },
];
