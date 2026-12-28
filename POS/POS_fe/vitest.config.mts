// `npm test`: the POS's automatic checks. See tests/README.md.
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  root,
  // The same "@/lib/..." imports as the app (tsconfig.json → paths)
  resolve: { alias: [{ find: /^@\//, replacement: root.replace(/\\/g, "/") }] },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    // Runs before each test file: gives it an empty data folder of its own
    setupFiles: ["tests/setup.ts"],
    // A separate process per file, one file after another
    pool: "forks",
    fileParallelism: false,
    env: { POS_ROOT: root },
    // The demo tests make two months of sales, which takes a few seconds
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
});
