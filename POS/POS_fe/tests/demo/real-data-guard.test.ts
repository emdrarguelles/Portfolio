// The demo's Reset deletes every data file. It must refuse when it would be
// the shop's real folder, however that folder is written (decision 0062).
// Here the "real" folder is a pretend one, inside the test's own folder.
import { mkdirSync, readdirSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const home = process.cwd();
const real = path.join(home, "data");
const link = path.join(home, "link-to-data");

mkdirSync(real);
writeFileSync(path.join(real, "sales.json"), '["real"]');
symlinkSync(real, link, "junction");

beforeEach(() => {
  vi.resetModules(); // the store reads DATA_DIR once, when it is loaded
  vi.stubEnv("DEMO_MODE", "1");
  vi.stubEnv("DEMO_PIN", "2468");
});
afterEach(() => vi.unstubAllEnvs());

test.each([
  ["isn't set", ""],
  ["is only spaces", "   "],
  ["is ./data", "./data"],
  ["is the full path", real],
  ["has a slash at the end", real + path.sep],
  ["is a link to it", link],
])("refused, nothing touched, when DATA_DIR %s", async (_name, folder) => {
  vi.stubEnv("DATA_DIR", folder);
  const { resetDemo, seedDemoIfEmpty } = await import("@/lib/data/demo");
  for (const result of [await seedDemoIfEmpty(), await resetDemo("cafe", "empty")]) {
    expect(result.ok).toBe(false);
    expect(!result.ok && result.error).toMatch(/^Nothing was changed/);
  }
  expect(readdirSync(real)).toEqual(["sales.json"]);
  expect(readFileSync(path.join(real, "sales.json"), "utf8")).toBe('["real"]');
});

test("allowed in a folder of its own, and the real one stays as it was", async () => {
  vi.stubEnv("DATA_DIR", path.join(home, "demo-data"));
  const { resetDemo } = await import("@/lib/data/demo");
  expect((await resetDemo("cafe", "empty")).ok).toBe(true);
  expect(readFileSync(path.join(real, "sales.json"), "utf8")).toBe('["real"]');
});
