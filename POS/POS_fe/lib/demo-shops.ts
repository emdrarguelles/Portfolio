// The demo site's types of shop (decision 0061): Settings → Demo → Type of
// shop. Each has its own name, logos, colours, menu, Register headers, products and
// Link Add-ons. Staff, branches and PIN are the same for all (lib/demo.ts); what the
// test data is about: lib/demo-stories.ts.
// Pure (no files), so the check scripts can test it; lib/data/demo.ts saves it.
//
// Everything is made up: names, prices, logos. The laundry is the demo as it
// always was: its menu is the starting catalog (lib/items-seed.ts), its
// products are in lib/demo.ts.
//
// Header ids: the laundry has 1 to 5. The others start at 11 and 21, so the
// Register's per-header icons for the laundry (ItemTile.tsx) never show here.
import { SHOP_BRAND, type Brand, type ShopKind } from "./brand";
import { DEMO_BUSINESS, DEMO_LINKS, DEMO_PRODUCTS } from "./demo";
import { SEED_STEPS, slug, type CatalogItem, type RegisterStep, type StepId } from "./items";
import { SEED_CATALOG } from "./items-seed";

export type DemoShopType = ShopKind;

export type DemoShop = {
  /** On the Type of shop choice */
  label: string;
  hint: string;
  brand: Brand;
  /** Business Details, in the form that page sends */
  business: typeof DEMO_BUSINESS;
  steps: RegisterStep[];
  catalog: CatalogItem[];
  products: typeof DEMO_PRODUCTS;
  /** `product` = index in products; an option may be listed more than once (a cup and its lid) */
  links: typeof DEMO_LINKS;
};

/** One menu item: its options as [name, price], all sold by the piece */
const item = (step: StepId, name: string, options: [string, number][]): CatalogItem => ({
  id: slug(name),
  name,
  step,
  needsStaff: false,
  options: options.map(([label, price]) => ({ id: slug(label), label, price, unit: "each" })),
});

const header = (id: StepId, label: string, more: Partial<RegisterStep> = {}): RegisterStep => ({
  id,
  label,
  onePerOrder: false,
  linkable: false,
  ...more,
});

const COFFEE = { drinks: 11, food: 12, addOns: 13, orderType: 14 };
const FOOD = { mains: 21, sides: 22, drinks: 23, addOns: 24, orderType: 25 };

export const DEMO_SHOPS: Record<DemoShopType, DemoShop> = {
  laundry: {
    label: "Laundry",
    hint: "The Laundry Butler: wash, dry, press and add-ons.",
    brand: SHOP_BRAND,
    business: DEMO_BUSINESS,
    steps: SEED_STEPS,
    catalog: SEED_CATALOG,
    products: DEMO_PRODUCTS,
    links: DEMO_LINKS,
  },

  cafe: {
    label: "Cafe",
    hint: "The Coffee Butler: coffee, pastries and extras.",
    brand: {
      name: "The Coffee Butler",
      shortName: "Coffee POS",
      logo: "/demo/coffee-butler.png",
      receiptLogo: "/demo/coffee-receipt.png",
      kind: "cafe",
      themeColor: "#1f0f07",
    },
    business: { ...DEMO_BUSINESS, name: "Demo Coffee Services", tradingName: "The Coffee Butler" },
    steps: [
      header(COFFEE.drinks, "Drinks", { linkable: true }),
      header(COFFEE.food, "Food", { linkable: true }),
      header(COFFEE.addOns, "Add-ons"),
      header(COFFEE.orderType, "Order type", { onePerOrder: true }),
    ],
    catalog: [
      item(COFFEE.drinks, "Americano", [
        ["Hot 12oz", 100],
        ["Iced 16oz", 120],
      ]),
      item(COFFEE.drinks, "Latte", [
        ["Hot 12oz", 120],
        ["Iced 16oz", 140],
      ]),
      item(COFFEE.drinks, "Cappuccino", [["Hot 12oz", 125]]),
      item(COFFEE.drinks, "Caramel Latte", [
        ["Hot 12oz", 145],
        ["Iced 16oz", 165],
      ]),
      item(COFFEE.drinks, "Mocha", [
        ["Hot 12oz", 145],
        ["Iced 16oz", 165],
      ]),
      item(COFFEE.drinks, "Matcha Latte", [
        ["Hot 12oz", 150],
        ["Iced 16oz", 170],
      ]),
      item(COFFEE.drinks, "Hot Chocolate", [["Hot 12oz", 130]]),
      item(COFFEE.drinks, "Bottled Water", [["500ml", 30]]),
      item(COFFEE.food, "Croissant", [
        ["Butter", 95],
        ["Chocolate", 115],
      ]),
      item(COFFEE.food, "Ensaymada", [
        ["Classic", 75],
        ["Ube", 85],
      ]),
      item(COFFEE.food, "Cookie", [
        ["Chocolate Chip", 60],
        ["Oatmeal", 60],
      ]),
      item(COFFEE.food, "Cheesecake", [["Slice", 160]]),
      item(COFFEE.food, "Ham and Cheese Sandwich", [["Regular", 150]]),
      item(COFFEE.addOns, "Extra Shot", [["Espresso", 30]]),
      item(COFFEE.addOns, "Milk Swap", [
        ["Oat Milk", 40],
        ["Soy Milk", 35],
      ]),
      item(COFFEE.addOns, "Syrup", [
        ["Vanilla", 20],
        ["Caramel", 20],
        ["Hazelnut", 20],
      ]),
      item(COFFEE.addOns, "Whipped Cream", [["Regular", 25]]),
      item(COFFEE.orderType, "Dine-in", [["Regular", 0]]),
      item(COFFEE.orderType, "Take-out", [["Regular", 0]]),
    ],
    products: [
      { name: "Paper cup", variant: "12oz", cost: "4", stock: { 1: 200, 2: 150 }, lowAt: { 1: 50, 2: 50 } },
      { name: "Plastic cup", variant: "16oz", cost: "5", stock: { 1: 180, 2: 40 }, lowAt: { 1: 50, 2: 50 } },
      { name: "Cup lid", variant: "Fits both sizes", cost: "2", stock: { 1: 400, 2: 220 }, lowAt: { 1: 80, 2: 80 } },
      { name: "Bottled water", variant: "500ml", cost: "12", stock: { 1: 48, 2: 36 }, lowAt: { 1: 12, 2: 12 } },
      { name: "Croissant", variant: "Butter", cost: "45", stock: { 1: 24, 2: 5 }, lowAt: { 1: 8, 2: 8 } },
    ],
    links: [
      ...["americano", "latte", "cappuccino", "caramel-latte", "mocha", "matcha-latte", "hot-chocolate"].flatMap(
        (itemId) => [
          { itemId, optionId: "hot-12oz", product: 0, pieces: 1 },
          { itemId, optionId: "hot-12oz", product: 2, pieces: 1 },
        ],
      ),
      ...["americano", "latte", "caramel-latte", "mocha", "matcha-latte"].flatMap((itemId) => [
        { itemId, optionId: "iced-16oz", product: 1, pieces: 1 },
        { itemId, optionId: "iced-16oz", product: 2, pieces: 1 },
      ]),
      { itemId: "bottled-water", optionId: "500ml", product: 3, pieces: 1 },
      { itemId: "croissant", optionId: "butter", product: 4, pieces: 1 },
    ],
  },

  restaurant: {
    label: "Restaurant",
    hint: "The Hungry Butler: Filipino mains, sides and drinks.",
    brand: {
      name: "The Hungry Butler",
      shortName: "Food POS",
      logo: "/demo/hungry.png",
      receiptLogo: "/demo/hungry-receipt.png",
      kind: "restaurant",
      themeColor: "#1f2427",
    },
    business: { ...DEMO_BUSINESS, name: "Demo Food Services", tradingName: "The Hungry Butler" },
    steps: [
      header(FOOD.mains, "Mains"),
      header(FOOD.sides, "Sides"),
      header(FOOD.drinks, "Drinks", { linkable: true }),
      header(FOOD.addOns, "Add-ons", { linkable: true }),
      header(FOOD.orderType, "Order type", { onePerOrder: true }),
    ],
    catalog: [
      item(FOOD.mains, "Chicken Adobo", [
        ["Solo", 180],
        ["Good for 3", 480],
      ]),
      item(FOOD.mains, "Pork Sinigang", [
        ["Solo", 220],
        ["Good for 3", 580],
      ]),
      item(FOOD.mains, "Beef Kare-Kare", [
        ["Solo", 280],
        ["Good for 3", 750],
      ]),
      item(FOOD.mains, "Sizzling Sisig", [["Regular", 210]]),
      item(FOOD.mains, "Grilled Bangus", [["Whole", 260]]),
      item(FOOD.mains, "Pancit Canton", [
        ["Solo", 150],
        ["Good for 3", 390],
      ]),
      item(FOOD.sides, "Rice", [
        ["Plain", 25],
        ["Garlic", 35],
      ]),
      item(FOOD.sides, "Lumpia", [
        ["6 pieces", 95],
        ["12 pieces", 180],
      ]),
      item(FOOD.sides, "Ensaladang Talong", [["Regular", 85]]),
      item(FOOD.sides, "Leche Flan", [["Slice", 70]]),
      item(FOOD.sides, "Halo-Halo", [["Regular", 120]]),
      item(FOOD.drinks, "Iced Tea", [
        ["Glass", 60],
        ["Pitcher", 160],
      ]),
      item(FOOD.drinks, "Calamansi Juice", [
        ["Glass", 65],
        ["Pitcher", 175],
      ]),
      item(FOOD.drinks, "Canned Soda", [
        ["Cola", 55],
        ["Lemon-Lime", 55],
      ]),
      item(FOOD.drinks, "Bottled Water", [["500ml", 30]]),
      item(FOOD.addOns, "Fried Egg", [["Regular", 25]]),
      item(FOOD.addOns, "Extra Sauce", [
        ["Soy and Calamansi", 10],
        ["Spiced Vinegar", 10],
      ]),
      item(FOOD.addOns, "Take-out Box", [["Regular", 10]]),
      item(FOOD.orderType, "Dine-in", [["Regular", 0]]),
      item(FOOD.orderType, "Take-out", [["Regular", 0]]),
      item(FOOD.orderType, "Delivery", [
        ["Up to 3 km", 50],
        ["Over 3 km", 90],
      ]),
    ],
    products: [
      { name: "Take-out box", variant: "Regular", cost: "6", stock: { 1: 150, 2: 120 }, lowAt: { 1: 40, 2: 40 } },
      { name: "Cola", variant: "330ml can", cost: "32", stock: { 1: 48, 2: 9 }, lowAt: { 1: 12, 2: 12 } },
      { name: "Lemon-lime soda", variant: "330ml can", cost: "32", stock: { 1: 36, 2: 30 }, lowAt: { 1: 12, 2: 12 } },
      { name: "Bottled water", variant: "500ml", cost: "12", stock: { 1: 60, 2: 48 }, lowAt: { 1: 12, 2: 12 } },
      { name: "Eggs", variant: "Piece", cost: "9", stock: { 1: 60, 2: 15 }, lowAt: { 1: 24, 2: 24 } },
    ],
    links: [
      { itemId: "take-out-box", optionId: "regular", product: 0, pieces: 1 },
      { itemId: "canned-soda", optionId: "cola", product: 1, pieces: 1 },
      { itemId: "canned-soda", optionId: "lemon-lime", product: 2, pieces: 1 },
      { itemId: "bottled-water", optionId: "500ml", product: 3, pieces: 1 },
      { itemId: "fried-egg", optionId: "regular", product: 4, pieces: 1 },
    ],
  },
};

export const DEMO_SHOP_TYPES = Object.keys(DEMO_SHOPS) as DemoShopType[];

export const isDemoShopType = (v: unknown): v is DemoShopType => typeof v === "string" && Object.hasOwn(DEMO_SHOPS, v);

/** Why a reset can't start like this, in words; null = fine */
export function demoResetProblem(shop: unknown, startWith: unknown): string | null {
  if (!isDemoShopType(shop)) return "Pick the type of shop.";
  if (startWith !== "testData" && startWith !== "empty") return "Pick Test data or Empty.";
  return null;
}
