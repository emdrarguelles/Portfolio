// The demo site's seed and reset (server only). Only ever runs with
// DEMO_MODE=1 (lib/demo.ts); the shop's own copy refuses both.
//
// The demo is one type of shop at a time: laundry, cafe or restaurant
// (lib/demo-shops.ts, decision 0061), picked when it is reset.
//
// Seed: fills an EMPTY demo (no staff yet) with the made-up data in
// lib/demo.ts, through the normal stores, so every file has the right
// shape: branches, Business Details, staff (all with DEMO_PIN), products
// with stock and Low at, Link Add-ons. The laundry's items and Register
// headers come from the sample catalog on their own (lib/items-seed.ts); the
// others' menus are saved first (startItems). Then about two months
// of test data on top (./demo-history.ts, decision 0060), so the shop "opened"
// on its first day; Reset can leave that part out ("empty"). Runs when the server starts (instrumentation.ts).
//
// Reset (Settings → Demo, Super Admin): deletes every data file of the demo,
// then seeds again. Everyone is signed out (sessions are a data file too).
// Each store call queues itself (runExclusive), so none is nested.
import { realpathSync } from "node:fs";
import { readdir, unlink } from "node:fs/promises";
import path from "node:path";
import { DEMO_BRANCHES, DEMO_SETUP, DEMO_STAFF, demoPin, isDemoEnv, type DemoStartWith } from "@/lib/demo";
import { shopTime } from "@/lib/demo-history";
import { demoResetProblem, DEMO_SHOPS, type DemoShopType } from "@/lib/demo-shops";
import { DEMO_STORIES } from "@/lib/demo-stories";
import { saveBranches } from "./branches";
import { saveBusinessDetails } from "./company";
import { demoStart, seedDemoHistory } from "./demo-history";
import { saveDemoShop } from "./demo-shop";
import { addProduct, readInventory, recordStock, saveOptionLink, setLowAt } from "./inventory";
import { readItemsFile, startItems } from "./items";
import { addStaff, createFirstManager, hasAnyStaff } from "./staff";
import { DATA_DIR, runExclusive } from "./store";

export type DemoResult = { ok: true; message: string } | { ok: false; error: string };

export const isDemo = () => isDemoEnv(process.env);

const NOT_DEMO: DemoResult = { ok: false, error: "This is not the demo site." };

/**
 * The demo must have its own data folder: a reset deletes every data file in
 * it. Refuses when DATA_DIR isn't set (the app would use POS_fe/data/, the
 * shop's real data) or points at that folder. null = fine.
 */
function demoFolderProblem(): DemoResult | null {
  // The folder itself, however it is written (a link, or Windows' short names like EDMARC~1)
  const actual = (dir: string) => {
    try {
      return realpathSync.native(dir).toLowerCase();
    } catch {
      return path.resolve(dir).toLowerCase(); // not made yet
    }
  };
  if (process.env.DATA_DIR?.trim() && actual(DATA_DIR) !== actual(path.join(process.cwd(), "data"))) return null;
  return {
    ok: false,
    error: "Nothing was changed: the demo needs its own data folder, or it could delete the shop's real data. Set DATA_DIR to another folder, then start the app again.",
  };
}

/** At server start: seed only if demo mode is on and nobody has been set up yet */
export async function seedDemoIfEmpty(now: Date = new Date()): Promise<DemoResult> {
  if (!isDemo()) return NOT_DEMO;
  const folder = demoFolderProblem();
  if (folder) return folder;
  if (await hasAnyStaff()) return { ok: true, message: "Demo already set up." };
  return seedDemo("laundry", "testData", now);
}

/** Deletes every demo data file, then seeds again as that type of shop */
export async function resetDemo(shop: DemoShopType, startWith: DemoStartWith, now: Date = new Date()): Promise<DemoResult> {
  if (!isDemo()) return NOT_DEMO;
  // Both before anything is deleted
  const folder = demoFolderProblem();
  if (folder) return folder;
  const problem = demoResetProblem(shop, startWith);
  if (problem) return { ok: false, error: problem };
  // Check the PIN first, so a bad DEMO_PIN never leaves an empty demo
  const pin = demoPin(process.env);
  if (!pin.ok) return pin;
  await runExclusive(async () => {
    const names = await readdir(DATA_DIR).catch(() => [] as string[]);
    await Promise.all(names.filter((n) => n.endsWith(".json")).map((n) => unlink(path.join(DATA_DIR, n))));
  });
  return seedDemo(shop, startWith, now);
}

async function seedDemo(type: DemoShopType, startWith: DemoStartWith, now: Date): Promise<DemoResult> {
  const pin = demoPin(process.env);
  if (!pin.ok) return pin;
  const shop = DEMO_SHOPS[type];
  await saveDemoShop(type);
  if (type !== "laundry") await startItems(shop.steps, shop.catalog);
  // With test data: set up early on its first day
  const at = startWith === "testData" ? shopTime(await demoStart(now), 6 * 60) : now.toISOString();
  const opened = new Date(at);
  const fail = (what: string, error: string): DemoResult => ({ ok: false, error: `Demo seed, ${what}: ${error}` });

  const branches = await saveBranches(
    DEMO_BRANCHES.map((b) => ({ id: b.id, name: b.name, address: b.address.join("\n"), hidden: false })),
    DEMO_SETUP,
    opened,
  );
  if (!branches.ok) return fail("branches", branches.error);

  const business = await saveBusinessDetails(shop.business, DEMO_SETUP, opened);
  if (!business.ok) return fail("Business Details", business.error);

  for (const [i, s] of DEMO_STAFF.entries()) {
    const made =
      i === 0
        ? await createFirstManager(s.name, s.username, pin.pin, at)
        : await addStaff(s.name, s.username, s.role, s.homeBranchId, pin.pin, at);
    if (!made.ok) return fail(s.name, made.error);
  }

  for (const p of shop.products) {
    const added = await addProduct({ name: p.name, variant: p.variant, cost: p.cost });
    if (!added.ok) return fail(`${p.name} ${p.variant}`, added.error);
  }
  const { products } = await readInventory();
  for (const [i, p] of shop.products.entries()) {
    const id = products[i]?.id;
    for (const b of DEMO_BRANCHES) {
      const counted = await recordStock({ kind: "count", productId: id, pieces: p.stock[b.id] ?? 0, reason: "Demo starting stock" }, b, DEMO_SETUP, opened);
      if (!counted.ok) return fail(`${p.name} stock`, counted.error);
      const low = await setLowAt(id, b, p.lowAt[b.id] ?? 0);
      if (!low.ok) return fail(`${p.name} Low at`, low.error);
    }
  }

  const { items, steps } = await readItemsFile();
  // One save per option, with everything it uses (a cup and its lid)
  for (const [i, { itemId, optionId }] of shop.links.entries()) {
    const same = (l: (typeof shop.links)[number]) => l.itemId === itemId && l.optionId === optionId;
    if (shop.links.findIndex(same) !== i) continue; // saved with the first one
    const rows = shop.links.filter(same).map((l) => ({ productId: products[l.product]?.id, pieces: String(l.pieces) }));
    const linked = await saveOptionLink(itemId, optionId, rows, items, steps);
    if (!linked.ok) return fail(`Link Add-ons ${itemId}`, linked.error);
  }

  let history = "no test data";
  try {
    if (startWith === "testData") history = await seedDemoHistory(DEMO_STORIES[type], now);
  } catch (error) {
    console.error("Demo seed: the test data stopped halfway", error);
    return fail("test data", `${error instanceof Error ? error.message : "unknown problem"} Press Reset demo data to try again.`);
  }

  return {
    ok: true,
    message: `Demo set up as ${shop.label}: ${DEMO_STAFF.length} staff (${DEMO_STAFF.map((s) => s.username).join(", ")}), ${DEMO_BRANCHES.length} branches, ${shop.products.length} products; ${history}.`,
  };
}
