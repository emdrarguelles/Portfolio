// Runs before every test file, before any of the app's code is loaded.
//
// The real sales, customers and salaries are in POS_fe/data/. No test may
// touch them, so each file gets a new empty folder, twice over:
//   1. DATA_DIR points at it (lib/data/store.ts reads and writes there);
//   2. the tests also run FROM it, so if a test ever loses DATA_DIR, the
//      store's fallback ("data" in the current folder) is still a throwaway one.
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll } from "vitest";

const home = mkdtempSync(path.join(tmpdir(), "pos-test-"));
const before = process.cwd();
process.chdir(home);
process.env.DATA_DIR = path.join(home, "test-data");
mkdirSync(process.env.DATA_DIR);
delete process.env.DEMO_MODE;
delete process.env.DEMO_PIN;

afterAll(() => {
  process.chdir(before); // Windows can't delete the folder we are standing in
  rmSync(home, { recursive: true, force: true });
});
