// Pay info — TEMPORARY STORE: data/pay-info.json (see lib/data/store.ts;
// data/ is git-ignored). Server only; Payroll actions check the manager.
// Rules: lib/pay-info.ts.
import { checkPayFields, payChanges, type PayInfo } from "@/lib/pay-info";
import type { StaffRef } from "@/lib/staff-rules";
import { readShopWords } from "./demo-shop";
import { listActiveStaff } from "./staff";
import { dataFile, readJson, runExclusive, writeJson } from "./store";

const PAY_FILE = dataFile("pay-info.json");

export const readPayInfo = () => readJson<PayInfo[]>(PAY_FILE, []);

export type PayInfoResult = { ok: true; message: string } | { ok: false; error: string };

/** Save one person's pay info; keeps who, when and what changed. */
export async function savePayInfo(staffId: unknown, raw: unknown, by: StaffRef, now: Date = new Date()): Promise<PayInfoResult> {
  const person = (await listActiveStaff()).find((s) => s.id === staffId);
  if (!person) return { ok: false, error: "That staff member was not found. Reload the page." };
  const checked = checkPayFields(raw, await readShopWords());
  if (!checked.ok) return checked;
  const fields = checked.fields;

  return runExclusive<PayInfoResult>(async () => {
    const all = await readPayInfo();
    const index = all.findIndex((p) => p.staffId === person.id);
    const before = index === -1 ? null : all[index];
    const changes = payChanges(before, fields);
    if (changes.length === 0) return { ok: false, error: "Nothing was changed." };
    const saved: PayInfo = {
      staffId: person.id,
      ...fields,
      history: [...(before?.history ?? []), { at: now.toISOString(), by, changes }],
    };
    const updated = all.slice();
    if (index === -1) updated.push(saved);
    else updated[index] = saved;
    await writeJson(PAY_FILE, updated);
    return { ok: true, message: `${person.name}'s pay info was saved.` };
  });
}
