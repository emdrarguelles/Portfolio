// What the demo's made-up days are about, per type of shop (decision 0063):
// what people order and when, their notes, the expenses, the reasons typed
// for refunds. Pure (no files). lib/demo-history.ts turns a story into days;
// lib/data/demo-history.ts saves them. Item, option and product names must
// match the shop's own menu (lib/demo-shops.ts).
//
// Everything is invented: see lib/demo-history.ts for the phone numbers.
import type { DemoShopType } from "./demo-shops";

/** Who is ordering: `tower` = lives in one of the towers; `shop` = a business, orders in bulk */
export type Who = { tower: boolean; shop: boolean };
/** The repeatable dice: `roll` gives 0 up to (not including) 1 */
export type Dice = {
  roll: () => number;
  int: (min: number, max: number) => number;
  pick: <T>(list: readonly T[]) => T;
};

type StoryCustomer = { name: string; location: string; notes?: string; prior?: { orders: number; spent: number } };
type OrderLine = { itemId: string; optionId: string; qty: number; staff: string | null };
type StoryOrder = { lines: OrderLine[]; discount: { kind: string; value: number } | null };
type NamedAmount = { name: string; amount: number };

export type DemoStory = {
  customers: StoryCustomer[];
  orderNotes: string[];
  /** Orders per branch per day, from and to (the first branch and weekends get 2 more) */
  ordersADay: [number, number];
  /** A roll → minutes after midnight, between 7:15 AM and 6:45 PM: when the shop is busy */
  minute: (roll: number) => number;
  /** How often an order is parked the day before it is paid */
  aheadChance: number;
  /** Per branch, the orders still in Saved Park: how many days ago each was parked */
  openDaysAgo: number[];
  /** What one order holds, as the Register would send it */
  order: (who: Who, staff: string, card: boolean, dice: Dice) => StoryOrder;
  /** The attendants' job title on payslips */
  position: string;
  /** Reports → Expenses: every month, on that day */
  monthly: { day: number; section: string; branch: string; name: string; amount: number }[];
  /** Cash Drawer expenses, in turn */
  drawerExpenses: (NamedAmount & { paidWith: "cash" | "nonCash" })[];
  /** Typed with one zero too many, then fixed; and one entered twice */
  typo: NamedAmount;
  twice: NamedAmount;
  /** Products (index in the shop's list) left at or under their Low at */
  low: { product: number; branchId: number; pieces: number }[];
  /** Pieces bought at a time, per product */
  restock: number[];
  /** Taken from stock without a sale: every 9 days, and once */
  used: { product: number; pieces: number; reason: string };
  wasted: { product: number; pieces: number; reason: string };
  reasons: {
    /** Five refunds, oldest last */
    refunds: string[];
    parkedCancelled: string;
    refundDone: string;
    /** Declined, and the manager's answer */
    refundDeclined: string;
    declinedBecause: string;
    refundPending: string;
    cancelPending: string;
  };
};

/** The last three customers get archived near the end */
export const DEMO_ARCHIVED = 3;
const LAUNDRY_CUSTOMERS: StoryCustomer[] = [
  { name: "Ana Sample", location: "T1 99A", notes: "No fabric conditioner", prior: { orders: 42, spent: 15800 } },
  { name: "Ben Sample", location: "T1 99B", prior: { orders: 18, spent: 6240 } },
  { name: "Cora Example", location: "T2 99C", prior: { orders: 31, spent: 11950.5 } },
  { name: "Dan Example", location: "T3 99D" },
  { name: "Ella Testa", location: "T2 99E", notes: "Call before delivery", prior: { orders: 9, spent: 2870 } },
  { name: "Felix Testa", location: "T1 99F" },
  { name: "Gina Demo", location: "T3 99G", prior: { orders: 64, spent: 24400 } },
  { name: "Hugo Demo", location: "Sample Residences 5B" },
  { name: "Iris Placeholder", location: "T1 99H" },
  { name: "Jun Placeholder", location: "T2 99J", prior: { orders: 5, spent: 1500 } },
  { name: "Kara Trial", location: "T3 99K" },
  { name: "Leo Trial", location: "" },
  { name: "Mia Sandbox", location: "T1 99L", notes: "Fold shirts, hang polos" },
  { name: "Nico Sandbox", location: "T2 99M" },
  { name: "Olive Mockup", location: "Sample Residences 7A", prior: { orders: 12, spent: 4100 } },
  { name: "Paolo Mockup", location: "T3 99N" },
  { name: "Queenie Draft", location: "T1 99P" },
  { name: "Rico Draft", location: "T2 99Q" },
  { name: "Sol Pretend", location: "" },
  { name: "Tess Pretend", location: "T3 99R", prior: { orders: 22, spent: 8330 } },
  { name: "Sample Cafe", location: "Sample Arcade, ground floor", notes: "Napkins and table cloths" },
  { name: "Example Spa", location: "Sample Arcade, 2nd floor", notes: "Towels, weekly" },
  { name: "Uly Imaginary", location: "T1 99S" },
  { name: "Vina Imaginary", location: "T2 99T" },
  { name: "Wado Makebelieve", location: "T3 99U" },
  { name: "Xena Makebelieve", location: "T1 99V" },
  { name: "Yani Fictional", location: "T2 99W" },
  { name: "Zeny Fictional", location: "" },
  { name: "Amy Invented", location: "T3 99X" },
  { name: "Bong Invented", location: "T1 99Y" },
  { name: "Cathy Formerly", location: "T2 99Z", prior: { orders: 3, spent: 900 } },
  { name: "Dodong Formerly", location: "" },
];

/** The same made-up people, with notes that suit the shop; the two businesses become offices */
const customersWith = (notes: Record<string, string>): StoryCustomer[] =>
  LAUNDRY_CUSTOMERS.map(({ name: known, location, prior }) => {
    const name = known === "Sample Cafe" ? "Sample Office" : known === "Example Spa" ? "Example Studio" : known;
    return { name, location, ...(notes[name] ? { notes: notes[name] } : {}), ...(prior ? { prior } : {}) };
  });

/** Collects an order's lines; the same item and option twice becomes one line */
function basket() {
  const lines: OrderLine[] = [];
  const add = (itemId: string, optionId: string, qty = 1) => {
    const same = lines.find((l) => l.itemId === itemId && l.optionId === optionId);
    if (same) same.qty += qty;
    else lines.push({ itemId, optionId, qty, staff: null });
  };
  return { lines, add };
}

const RENT_AND_BILLS: DemoStory["monthly"] = [
  { day: 5, section: "rent-utilities", branch: "1", name: "Rent", amount: 25000 },
  { day: 5, section: "rent-utilities", branch: "2", name: "Rent", amount: 21000 },
  { day: 8, section: "professional-fees", branch: "whole", name: "Bookkeeping fee", amount: 3000 },
  { day: 15, section: "rent-utilities", branch: "1", name: "Electricity", amount: 9870.25 },
  { day: 15, section: "rent-utilities", branch: "2", name: "Electricity", amount: 7440.6 },
  { day: 18, section: "rent-utilities", branch: "1", name: "Water", amount: 1650 },
  { day: 18, section: "rent-utilities", branch: "2", name: "Water", amount: 1380 },
  { day: 20, section: "rent-utilities", branch: "whole", name: "Internet", amount: 1899 },
];

const laundry: DemoStory = {
  customers: LAUNDRY_CUSTOMERS,
  orderNotes: [
    "Separate the whites",
    "No fabric conditioner",
    "Pick up after 5 PM",
    "Fragile buttons",
    "Cold wash only",
  ],
  ordersADay: [4, 8],
  minute: (roll) => 7 * 60 + 15 + roll * 690,
  aheadChance: 0.15,
  openDaysAgo: [5, 4, 3, 2, 2, 1, 1],
  order: (who, staff, card, { roll, int, pick }) => {
    const loads = pick([1, 1, 2, 2, 2, 3, 4]);
    const line = (itemId: string, optionId: string, qty = 1, handled = false) => ({
      itemId,
      optionId,
      qty,
      staff: handled ? staff : null,
    });
    const washing = !who.shop && roll() < 0.85;
    const self = washing && roll() < 0.3;
    const lines = who.shop
      ? [
          line(
            pick(["napkins-wash-dry-press-fold", "table-cloth-wash-dry-press-fold"]),
            "per-kilo",
            int(30, 90) / 10,
            true,
          ),
        ]
      : washing
        ? [line("wash", "per-load", loads, true), line("dry", "per-load", loads, true)]
        : [line(pick(["press", "handwash-wash-dry-fold"]), "per-kilo", int(20, 75) / 10, true)];
    lines.push(line(self ? "self-service" : "drop-off", "regular", 1, true));
    if (washing) {
      lines.push(
        roll() < 0.2
          ? line("laundry-detergent", "own-detergent")
          : line("laundry-detergent", pick(["detergent-a", "detergent-a", "detergent-b", "detergent-c"]), loads),
      );
      lines.push(
        roll() < 0.25
          ? line("fabric-conditioner", "no-fabric-conditioner")
          : line("fabric-conditioner", pick(["conditioner-a", "conditioner-a", "conditioner-b"]), loads),
      );
      if (roll() < 0.15) lines.push(line("bleach", "regular"));
    }
    if (!self && who.tower)
      lines.push(line("resident", pick(["lobby-a", "lobby-b", "lobby-c", "door-to-door", "pick-up"])));
    if (!self && !who.tower)
      lines.push(
        line(
          "walk-in",
          roll() < 0.7 ? "pick-up" : loads >= 3 ? "deliver-3-or-more-loads" : "deliver-less-than-3-loads",
        ),
      );
    if (card) lines.push(line("credit-debit-card", "per-load", washing ? loads : 1, true));
    const off = roll();
    const discount = off < 0.06 ? { kind: "percent", value: 10 } : off < 0.1 ? { kind: "amount", value: 50 } : null;
    return { lines, discount };
  },
  position: "Laundry Attendant",
  monthly: [
    { day: 5, section: "rent-utilities", branch: "1", name: "Rent", amount: 18000 },
    { day: 5, section: "rent-utilities", branch: "2", name: "Rent", amount: 15000 },
    { day: 8, section: "professional-fees", branch: "whole", name: "Bookkeeping fee", amount: 3000 },
    { day: 12, section: "repairs", branch: "1", name: "Dryer maintenance", amount: 1500 },
    { day: 15, section: "rent-utilities", branch: "1", name: "Electricity", amount: 8450.75 },
    { day: 15, section: "rent-utilities", branch: "2", name: "Electricity", amount: 6120.4 },
    { day: 18, section: "rent-utilities", branch: "1", name: "Water", amount: 3280 },
    { day: 18, section: "rent-utilities", branch: "2", name: "Water", amount: 2410 },
    { day: 20, section: "rent-utilities", branch: "whole", name: "Internet", amount: 1899 },
    { day: 22, section: "transport", branch: "whole", name: "Delivery fuel", amount: 1200 },
  ],
  drawerExpenses: [
    { name: "Drinking water", amount: 60, paidWith: "cash" },
    { name: "Plastic bags", amount: 185, paidWith: "cash" },
    { name: "Tricycle fare", amount: 50, paidWith: "cash" },
    { name: "Tablet internet load", amount: 299, paidWith: "nonCash" },
    { name: "Cleaning supplies", amount: 240, paidWith: "cash" },
    { name: "Receipt paper", amount: 350, paidWith: "nonCash" },
    { name: "Light bulb", amount: 120, paidWith: "cash" },
  ],
  typo: { name: "Hangers", amount: 180 },
  twice: { name: "Plastic bags", amount: 185 },
  low: [
    { product: 0, branchId: 2, pieces: 6 },
    { product: 2, branchId: 1, pieces: 12 },
    { product: 3, branchId: 2, pieces: 3 },
  ],
  restock: [60, 60, 60, 60, 60],
  used: { product: 4, pieces: 6, reason: "Given to customers" },
  wasted: { product: 1, pieces: 2, reason: "Pack leaked" },
  reasons: {
    refunds: [
      "Charged twice",
      "Wrong customer",
      "Customer changed their mind",
      "Wrong number of loads",
      "Stain not removed",
    ],
    parkedCancelled: "Customer took the laundry back",
    refundDone: "Customer was charged for an extra load",
    refundDeclined: "Customer didn't like the scent",
    declinedBecause: "We offered a free rewash instead",
    refundPending: "Wrong number of loads",
    cancelPending: "Customer picked it up unwashed",
  },
};

/** Hot or iced, and only the drinks that come that way */
const HOT = ["americano", "latte", "latte", "cappuccino", "caramel-latte", "mocha", "matcha-latte", "hot-chocolate"];
const ICED = ["americano", "latte", "latte", "caramel-latte", "caramel-latte", "mocha", "matcha-latte"];
const PASTRIES: [string, string][] = [
  ["croissant", "butter"],
  ["croissant", "chocolate"],
  ["ensaymada", "classic"],
  ["ensaymada", "ube"],
  ["cookie", "chocolate-chip"],
  ["cookie", "oatmeal"],
  ["cheesecake", "slice"],
  ["ham-and-cheese-sandwich", "regular"],
];

const cafe: DemoStory = {
  customers: customersWith({
    "Ana Sample": "Oat milk, always",
    "Ella Testa": "Allergic to nuts",
    "Mia Sandbox": "Less sweet",
    "Sample Office": "Morning meetings, call before 8 AM",
    "Example Studio": "Take-out only",
  }),
  orderNotes: ["Less ice", "Less sweet", "Extra hot", "Name on the cup, please", "Warm up the pastry"],
  ordersADay: [10, 16],
  minute: (roll) => 7 * 60 + 15 + roll ** 1.5 * 690, // busiest in the morning
  aheadChance: 0.04,
  openDaysAgo: [2, 1, 1, 1],
  order: (who, _staff, _card, { roll, int, pick }) => {
    const { lines, add } = basket();
    const drinks = who.shop ? int(5, 10) : pick([1, 1, 1, 2, 2, 3]);
    for (let n = 0; n < drinks; n++) {
      if (roll() < 0.05) {
        add("bottled-water", "500ml");
        continue;
      }
      if (roll() < 0.6) add(pick(ICED), "iced-16oz");
      else add(pick(HOT), "hot-12oz");
      const extra = roll();
      if (extra < 0.12) add("extra-shot", "espresso");
      else if (extra < 0.22) add("milk-swap", pick(["oat-milk", "oat-milk", "soy-milk"]));
      else if (extra < 0.3) add("syrup", pick(["vanilla", "caramel", "hazelnut"]));
      else if (extra < 0.34) add("whipped-cream", "regular");
    }
    const food = who.shop ? int(3, 6) : roll() < 0.45 ? pick([1, 1, 2]) : 0;
    for (let n = 0; n < food; n++) add(...pick(PASTRIES));
    add(who.shop || roll() < 0.55 ? "take-out" : "dine-in", "regular");
    const off = roll();
    return {
      lines,
      discount: off < 0.05 ? { kind: "percent", value: 10 } : off < 0.08 ? { kind: "amount", value: 20 } : null,
    };
  },
  position: "Barista",
  monthly: [
    ...RENT_AND_BILLS,
    { day: 3, section: "direct-materials", branch: "whole", name: "Coffee beans", amount: 24500 },
    { day: 17, section: "direct-materials", branch: "whole", name: "Coffee beans", amount: 21000 },
    { day: 4, section: "direct-materials", branch: "whole", name: "Milk and syrups", amount: 16800 },
    { day: 16, section: "direct-materials", branch: "whole", name: "Milk and syrups", amount: 15200 },
    { day: 10, section: "direct-materials", branch: "whole", name: "Pastries from the bakery", amount: 28600 },
    { day: 12, section: "repairs", branch: "1", name: "Espresso machine cleaning", amount: 2500 },
  ],
  drawerExpenses: [
    { name: "Ice", amount: 150, paidWith: "cash" },
    { name: "Fresh milk", amount: 390, paidWith: "cash" },
    { name: "Paper napkins", amount: 120, paidWith: "cash" },
    { name: "Tablet internet load", amount: 299, paidWith: "nonCash" },
    { name: "Dish soap and sponges", amount: 145, paidWith: "cash" },
    { name: "Receipt paper", amount: 350, paidWith: "nonCash" },
    { name: "Paper straws", amount: 210, paidWith: "cash" },
  ],
  typo: { name: "Wooden stirrers", amount: 180 },
  twice: { name: "Ice", amount: 150 },
  low: [
    { product: 1, branchId: 2, pieces: 32 },
    { product: 3, branchId: 1, pieces: 8 },
    { product: 4, branchId: 2, pieces: 5 },
  ],
  restock: [200, 200, 300, 48, 24],
  used: { product: 2, pieces: 5, reason: "Lids that didn't fit" },
  wasted: { product: 4, pieces: 2, reason: "Not sold by closing time" },
  reasons: {
    refunds: ["Charged twice", "Wrong drink served", "Customer changed their mind", "Wrong size", "Drink was spilled"],
    parkedCancelled: "Customer cancelled the pick-up order",
    refundDone: "Customer was charged for an extra shot",
    refundDeclined: "Customer found it too sweet",
    declinedBecause: "We made a new drink instead",
    refundPending: "Hot was charged, iced was served",
    cancelPending: "Customer never came for the order",
  },
};

/** Mains with a sharing size, and the option for one person */
const MAINS: [string, string, string?][] = [
  ["chicken-adobo", "solo", "good-for-3"],
  ["chicken-adobo", "solo", "good-for-3"],
  ["pork-sinigang", "solo", "good-for-3"],
  ["beef-kare-kare", "solo", "good-for-3"],
  ["sizzling-sisig", "regular"],
  ["sizzling-sisig", "regular"],
  ["grilled-bangus", "whole"],
  ["pancit-canton", "solo", "good-for-3"],
];
const SIDES: [string, string][] = [
  ["lumpia", "6-pieces"],
  ["lumpia", "12-pieces"],
  ["ensaladang-talong", "regular"],
  ["leche-flan", "slice"],
  ["halo-halo", "regular"],
];

const restaurant: DemoStory = {
  customers: customersWith({
    "Ana Sample": "Table by the window",
    "Ella Testa": "Allergic to shrimp",
    "Mia Sandbox": "No onions",
    "Sample Office": "Team lunches, call before 10 AM",
    "Example Studio": "Food trays on Fridays",
  }),
  orderNotes: ["Not too salty", "Extra rice later", "No onions", "Birthday, bring a candle", "Sauce on the side"],
  ordersADay: [8, 13],
  // Six in ten between 11 AM and 1:30 PM, the rest from 10 AM to 6:30 PM
  minute: (roll) => (roll < 0.6 ? 660 + (roll / 0.6) * 150 : 600 + ((roll - 0.6) / 0.4) * 510),
  aheadChance: 0.05,
  openDaysAgo: [2, 1, 1, 1],
  order: (who, _staff, _card, { roll, int, pick }) => {
    const { lines, add } = basket();
    const guests = who.shop ? int(6, 10) : pick([1, 1, 2, 2, 3, 4]);
    let mains = 0;
    for (let left = guests; left > 0; mains++) {
      const [itemId, one, sharing] = pick(MAINS);
      const share = sharing !== undefined && left >= 3 && roll() < 0.7;
      add(itemId, share ? sharing : one);
      left -= share ? 3 : 1;
    }
    add("rice", roll() < 0.5 ? "garlic" : "plain", guests);
    if (roll() < 0.2) add("fried-egg", "regular", guests);
    if (roll() < 0.15) add("extra-sauce", pick(["soy-and-calamansi", "spiced-vinegar"]));
    if (guests > 1 || roll() < 0.3) add(...pick(SIDES));
    const thirst = roll();
    if (guests >= 3 && thirst < 0.5) add(pick(["iced-tea", "calamansi-juice"]), "pitcher");
    else if (thirst < 0.55) add(pick(["iced-tea", "calamansi-juice"]), "glass", guests);
    else if (thirst < 0.75) add("canned-soda", pick(["cola", "cola", "lemon-lime"]), guests);
    else if (thirst < 0.85) add("bottled-water", "500ml", guests);
    const how = who.shop ? 0.9 : roll();
    if (how >= 0.65) add("take-out-box", "regular", mains + 1); // one more for the rice
    if (how < 0.65) add("dine-in", "regular");
    else if (how < 0.85) add("take-out", "regular");
    else add("delivery", who.tower || roll() < 0.6 ? "up-to-3-km" : "over-3-km");
    const off = roll();
    return {
      lines,
      discount: off < 0.06 ? { kind: "percent", value: 10 } : off < 0.09 ? { kind: "amount", value: 50 } : null,
    };
  },
  position: "Server",
  monthly: [
    ...RENT_AND_BILLS,
    ...[2, 9, 16, 23].map((day, i) => ({
      day,
      section: "direct-materials",
      branch: "whole",
      name: "Meat and fish",
      amount: 27500 + i * 850,
    })),
    ...[3, 10, 17, 24].map((day, i) => ({
      day,
      section: "direct-materials",
      branch: "whole",
      name: "Vegetables and fruit",
      amount: 9200 + i * 340,
    })),
    { day: 6, section: "direct-materials", branch: "whole", name: "Rice, 10 sacks", amount: 24000 },
    { day: 11, section: "direct-materials", branch: "whole", name: "Cooking gas", amount: 7600 },
    { day: 12, section: "repairs", branch: "1", name: "Kitchen exhaust cleaning", amount: 2800 },
    { day: 22, section: "transport", branch: "whole", name: "Delivery fuel", amount: 2600 },
  ],
  drawerExpenses: [
    { name: "Ice", amount: 200, paidWith: "cash" },
    { name: "Calamansi from the market", amount: 160, paidWith: "cash" },
    { name: "Paper napkins", amount: 120, paidWith: "cash" },
    { name: "Tablet internet load", amount: 299, paidWith: "nonCash" },
    { name: "Dish soap and sponges", amount: 190, paidWith: "cash" },
    { name: "Receipt paper", amount: 350, paidWith: "nonCash" },
    { name: "Charcoal", amount: 240, paidWith: "cash" },
  ],
  typo: { name: "Banana leaves", amount: 180 },
  twice: { name: "Ice", amount: 200 },
  low: [
    { product: 0, branchId: 1, pieces: 25 },
    { product: 1, branchId: 2, pieces: 7 },
    { product: 4, branchId: 2, pieces: 12 },
  ],
  restock: [200, 48, 48, 48, 60],
  used: { product: 0, pieces: 5, reason: "For leftovers of dine-in guests" },
  wasted: { product: 4, pieces: 3, reason: "Cracked" },
  reasons: {
    refunds: [
      "Charged twice",
      "Wrong dish served",
      "Customer changed their mind",
      "Dish was sold out",
      "Food came late",
    ],
    parkedCancelled: "Customer cancelled the advance order",
    refundDone: "Customer was charged for an extra dish",
    refundDeclined: "Customer found it too salty",
    declinedBecause: "We cooked a new one instead",
    refundPending: "Sharing size was charged, solo was served",
    cancelPending: "Customer never came for the order",
  },
};

export const DEMO_STORIES: Record<DemoShopType, DemoStory> = { laundry, cafe, restaurant };
