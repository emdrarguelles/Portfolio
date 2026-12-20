// The demo site's seed and reset (server only). Only ever runs with
// DEMO_MODE=1 (lib/demo.ts); the shop's own copy refuses both.
//
// Seed: fills an EMPTY demo (no staff yet) with the made-up data in
// lib/demo.ts, through the normal stores, so every file has the right
// shape: branches, Business Details, staff (all with DEMO_PIN), products
// with stock and Low at, Link Add-ons. Items and Register headers come from
// the sample catalog on their own (lib/items-seed.ts). Then about two months
// of test data on top (./demo-history.ts, decision 0060), so the shop "opened"
// on its first day; Reset can leave that part out ("empty"). Runs when the server starts (instrumentation.ts).
//
// Reset (Settings → Demo, Super Admin): deletes every data file of the demo,
// then seeds again. Everyone is signed out (sessions are a data file too).
// Each store call queues itself (runExclusive), so none is nested.
import { readdir, unlink } from "node:fs/promises";
import path from "node:path";
import { DEMO_BRANCHES, DEMO_BUSINESS, DEMO_LINKS, DEMO_PRODUCTS, DEMO_SETUP, DEMO_STAFF, demoPin, isDemoEnv, type DemoStartWith } from "@/lib/demo";
import { shopTime } from "@/lib/demo-history";
import { saveBranches } from "./branches";
import { saveBusinessDetails } from "./company";
import { demoStart, seedDemoHistory } from "./demo-history";
import { addProduct, readInventory, recordStock, saveOptionLink, setLowAt } from "./inventory";
import { readItemsFile } from "./items";
import { addStaff, createFirstManager, hasAnyStaff } from "./staff";
import { DATA_DIR, runExclusive } from "./store";

export type DemoResult = { ok: true; message: string } | { ok: false; error: string };

export const isDemo = () => isDemoEnv(process.env);

const NOT_DEMO: DemoResult = { ok: false, error: "This is not the demo site." };

/** At server start: seed only if demo mode is on and nobody has been set up yet */
export async function seedDemoIfEmpty(now: Date = new Date()): Promise<DemoResult> {
  if (!isDemo()) return NOT_DEMO;
  if (await hasAnyStaff()) return { ok: true, message: "Demo already set up." };
  return seedDemo("testData", now);
}

/** Deletes every demo data file, then seeds again */
export async function resetDemo(startWith: DemoStartWith, now: Date = new Date()): Promise<DemoResult> {
  if (!isDemo()) return NOT_DEMO;
  // Check the PIN first, so a bad DEMO_PIN never leaves an empty demo
  const pin = demoPin(process.env);
  if (!pin.ok) return pin;
  await runExclusive(async () => {
    const names = await readdir(DATA_DIR).catch(() => [] as string[]);
    await Promise.all(names.filter((n) => n.endsWith(".json")).map((n) => unlink(path.join(DATA_DIR, n))));
  });
  return seedDemo(startWith, now);
}

async function seedDemo(startWith: DemoStartWith, now: Date): Promise<DemoResult> {
  const pin = demoPin(process.env);
  if (!pin.ok) return pin;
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

  const business = await saveBusinessDetails(DEMO_BUSINESS, DEMO_SETUP, opened);
  if (!business.ok) return fail("Business Details", business.error);

  for (const [i, s] of DEMO_STAFF.entries()) {
    const made =
      i === 0
        ? await createFirstManager(s.name, s.username, pin.pin, at)
        : await addStaff(s.name, s.username, s.role, s.homeBranchId, pin.pin, at);
    if (!made.ok) return fail(s.name, made.error);
  }

  for (const p of DEMO_PRODUCTS) {
    const added = await addProduct({ name: p.name, variant: p.variant, cost: p.cost });
    if (!added.ok) return fail(`${p.name} ${p.variant}`, added.error);
  }
  const { products } = await readInventory();
  for (const [i, p] of DEMO_PRODUCTS.entries()) {
    const id = products[i]?.id;
    for (const b of DEMO_BRANCHES) {
      const counted = await recordStock({ kind: "count", productId: id, pieces: p.stock[b.id] ?? 0, reason: "Demo starting stock" }, b, DEMO_SETUP, opened);
      if (!counted.ok) return fail(`${p.name} stock`, counted.error);
      const low = await setLowAt(id, b, p.lowAt[b.id] ?? 0);
      if (!low.ok) return fail(`${p.name} Low at`, low.error);
    }
  }

  const { items, steps } = await readItemsFile();
  for (const l of DEMO_LINKS) {
    const linked = await saveOptionLink(l.itemId, l.optionId, [{ productId: products[l.product]?.id, pieces: String(l.pieces) }], items, steps);
    if (!linked.ok) return fail(`Link Add-ons ${l.itemId}`, linked.error);
  }

  let history = "no test data";
  try {
    if (startWith === "testData") history = await seedDemoHistory(now);
  } catch (error) {
    console.error("Demo seed: the test data stopped halfway", error);
    return fail("test data", `${error instanceof Error ? error.message : "unknown problem"} Press Reset demo data to try again.`);
  }

  return {
    ok: true,
    message: `Demo set up: ${DEMO_STAFF.length} staff (${DEMO_STAFF.map((s) => s.username).join(", ")}), ${DEMO_BRANCHES.length} branches, ${DEMO_PRODUCTS.length} products; ${history}.`,
  };
}
