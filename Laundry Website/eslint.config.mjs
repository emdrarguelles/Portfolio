// `npm run lint`: finds likely mistakes. How the code looks is Prettier's job (`npm run format`).
import next from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";
import { defineConfig, globalIgnores } from "eslint/config";

export default defineConfig([
  ...next,
  ...typescript,
  prettier, // last: switches off the rules Prettier takes care of
  globalIgnores([".next/**", "out/**", "node_modules/**", "public/**", "next-env.d.ts"]),
]);
