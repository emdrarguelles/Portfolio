// data/demo-shop.json (server only, demo site only): which type of shop the
// demo shows now (Settings → Demo, decision 0061). Missing or unreadable =
// the laundry. A reset deletes it with everything else and the seed
// (./demo.ts) writes it again.
//
// readBrand(): the name and logos every page shows. The shop's own copy
// (no DEMO_MODE=1) never looks at the file: always The Laundry Butler.
import { SHOP_BRAND, type Brand } from "@/lib/brand";
import { isDemoEnv } from "@/lib/demo";
import { DEMO_SHOPS, isDemoShopType, type DemoShopType } from "@/lib/demo-shops";
import { SHOP_WORDS, type ShopWords } from "@/lib/shop-words";
import { dataFile, readJson, runExclusive, writeJson } from "./store";

const DEMO_SHOP_FILE = dataFile("demo-shop.json");

export async function readDemoShop(): Promise<DemoShopType> {
  if (!isDemoEnv(process.env)) return "laundry";
  const file = await readJson<{ type?: unknown } | null>(DEMO_SHOP_FILE, null);
  return isDemoShopType(file?.type) ? file.type : "laundry";
}

export function saveDemoShop(type: DemoShopType): Promise<void> {
  if (!isDemoEnv(process.env)) throw new Error("This is not the demo site.");
  return runExclusive(() => writeJson(DEMO_SHOP_FILE, { type }));
}

export async function readBrand(): Promise<Brand> {
  return isDemoEnv(process.env) ? DEMO_SHOPS[await readDemoShop()].brand : SHOP_BRAND;
}

/** The words that go with it: role names and examples */
export const readShopWords = async (): Promise<ShopWords> => SHOP_WORDS[(await readBrand()).kind];
