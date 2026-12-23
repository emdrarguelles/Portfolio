// Each shop's colors exist in globals.css and match its theme color.
import { ok } from "@/tests/helpers/story";
import { readFileSync } from "node:fs";
import { DEMO_SHOPS, DEMO_SHOP_TYPES } from "@/lib/demo-shops";
const css = readFileSync(process.env.POS_ROOT + "/app/globals.css", "utf8");
const names = (b: string) => [...b.matchAll(/^\s+(--[\w-]+):/gm)].map((m) => m[1]);
const root = css.match(/:root \{[\s\S]*?\n\}/)![0];
for (const t of DEMO_SHOP_TYPES) {
  const b = DEMO_SHOPS[t].brand;
  const block =
    t === "laundry" ? root : (css.match(new RegExp(`html\\[data-shop="${b.kind}"\\] \\{[\\s\\S]*?\\n\\}`))?.[0] ?? "");
  ok(`${t}: colors key`, b.kind === t && block);
  const rgb = block
    .match(/--navy-rgb: (\d+) (\d+) (\d+)/)!
    .slice(1)
    .map((n) => Number(n).toString(16).padStart(2, "0"))
    .join("");
  ok(`${t}: theme colour = navy`, `#${rgb}` === b.themeColor);
  ok(
    `${t}: only sets names that exist`,
    names(block).every((n) => names(root).includes(n)),
  );
}
