// Services and prices, from the updated menu (reference/Menu/updated_menu.jpeg). The menu's delivery prices are
// left out on purpose: the shop doesn't deliver to the public (Ed, December 2026).
//
// The page never holds a price itself: it asks getCatalog(). When POS_be exists, only the inside of
// getCatalog() changes (a fetch instead of the object below) and the page stays as it is.

export type ServiceId = "wash" | "dry" | "press" | "drop-off";

export type Service = {
  id: ServiceId;
  name: string;
  /** Whole pesos */
  price: number;
  /** What one price covers. "drop-off" is charged once, however many loads the customer leaves */
  per: "load" | "kilo" | "drop-off";
  note: string;
};

/** Sold by the sachet */
export type AddOn = { id: string; name: string; pricePerSachet: number };

export type Catalog = {
  services: Service[];
  addOns: AddOn[];
  maxKilosPerLoad: number;
  /** What a full load works out to for each kilo */
  perKilo: { wash: number; dry: number; washAndDry: number };
  minutes: { wash: number; dry: number };
  /** Added at no charge when a load is still damp after its dry */
  freeExtraDrying: string;
  /** How long drop-off laundry takes, on a usual day and on a busy one (busy can also mean the next day) */
  fullServiceHours: { usual: string; busy: string };
  /** Drop off before sameDay to get it back that day; self-service customers must start by selfService */
  cutOffs: { sameDay: string; selfService: string };
};

const catalog: Catalog = {
  services: [
    { id: "wash", name: "Wash", price: 120, per: "load", note: "Up to 8 kg in one load" },
    { id: "dry", name: "Dry", price: 120, per: "load", note: "Up to 8 kg in one load" },
    { id: "press", name: "Press", price: 75, per: "kilo", note: "Priced by weight" },
    {
      id: "drop-off",
      name: "Drop-off",
      price: 49,
      per: "drop-off",
      note: "Full service, charged once for any number of loads",
    },
  ],
  addOns: [
    { id: "detergent", name: "Laundry detergent", pricePerSachet: 18 },
    { id: "fabcon", name: "Fabcon", pricePerSachet: 15 },
  ],
  maxKilosPerLoad: 8,
  perKilo: { wash: 15, dry: 15, washAndDry: 30 },
  minutes: { wash: 35, dry: 40 },
  freeExtraDrying: "10 to 20 minutes",
  fullServiceHours: { usual: "4 to 6 hours", busy: "about 8 hours" },
  cutOffs: { sameDay: "4:00 PM", selfService: "6:00 PM" },
};

/** Async already, though nothing is waited for yet: a backend call will be. */
export async function getCatalog(): Promise<Catalog> {
  return catalog;
}

export function peso(amount: number): string {
  return `₱${amount.toLocaleString("en-PH")}`;
}

/** Finds one service, for text that mentions its price. */
export function findService(catalog: Catalog, id: ServiceId): Service {
  const service = catalog.services.find((item) => item.id === id);
  if (!service) throw new Error(`The price list has no "${id}" service`);
  return service;
}

/** Wash and dry for each load, plus the drop-off fee once. Add-ons are extra. */
export function fullServicePrice(catalog: Catalog, loads: number): number {
  const perLoad = findService(catalog, "wash").price + findService(catalog, "dry").price;
  return loads * perLoad + findService(catalog, "drop-off").price;
}

/** One sachet of each add-on, what most customers take with a load. */
export function addOnsPrice(catalog: Catalog): number {
  return catalog.addOns.reduce((total, item) => total + item.pricePerSachet, 0);
}
