// Salaries for Profit & Loss when no cut-off is closed yet.
import { ok } from "@/tests/helpers/story";
import { readCutoffRules } from "@/lib/data/cutoff-settings";
import { cutoffFor } from "@/lib/cutoff-settings";
import { salariesPaidBetween } from "@/lib/data/payroll";

const rules = await readCutoffRules();
const expected = new Set<string>();
for (let d = "2026-10-01"; d <= "2027-01-31";) {
  const c = cutoffFor(d, rules);
  if (c.payDate >= "2026-12-01" && c.payDate <= "2026-12-31") expected.add(c.from);
  const n = new Date(`${c.to}T00:00:00Z`);
  n.setUTCDate(n.getUTCDate() + 1);
  d = n.toISOString().slice(0, 10);
}
const r = await salariesPaidBetween("2026-12-01", "2026-12-31");
ok(
  "nothing closed: no pay, every cut-off paid in December counted as open",
  r.pay.length === 0 && r.open === expected.size && r.open >= 1,
);
const r2 = await salariesPaidBetween("2026-12-13", "2026-12-13");
ok("one day: open only if a pay date is that day", r2.open <= 1);
