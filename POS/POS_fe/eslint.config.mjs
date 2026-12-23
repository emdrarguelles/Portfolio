// `npm run lint`: finds likely mistakes. How the code looks is Prettier's job (`npm run format`).
import next from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";
import { defineConfig, globalIgnores } from "eslint/config";

export default defineConfig([
  ...next,
  ...typescript,
  {
    rules: {
      // A name starting with _ says "not used, on purpose" (e.g. leaving a field out of a copy)
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" },
      ],
    },
  },
  {
    // The older check scripts moved into tests/ are loosely typed
    files: ["tests/**"],
    rules: { "@typescript-eslint/no-explicit-any": "off", "@typescript-eslint/ban-ts-comment": "off" },
  },
  prettier, // last: switches off the rules Prettier takes care of
  globalIgnores([".next/**", "node_modules/**", "data/**", "public/**", "next-env.d.ts"]),
]);
