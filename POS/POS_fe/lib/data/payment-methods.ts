// data/payment-methods.json (server only): the payment method list
// (Settings → Sales & Inventory) and its change history. Rules:
// lib/payment-methods.ts. Before the first save, reads give the starting
// list (Cash, GCash, Maya, Card on; Bank Transfer off).
import {
  SEED_METHODS,
  checkMethodsDraft,
  methodsChanges,
  methodsFromFile,
  type PayMethod,
} from "@/lib/payment-methods";
import type { StaffRef } from "@/lib/staff-rules";
import { dataFile, readJson, runExclusive, writeJson } from "./store";

export const PAYMENT_METHODS_FILE = dataFile("payment-methods.json");

export type MethodEdit = { at: string; by: StaffRef; changes: string[] };

const readFile = () => readJson<unknown>(PAYMENT_METHODS_FILE, null);

const historyOf = (raw: unknown): MethodEdit[] => {
  const h = (raw as { history?: unknown } | null)?.history;
  return Array.isArray(h) ? (h as MethodEdit[]) : [];
};

const seed = () => SEED_METHODS.map((m) => ({ ...m }));

/** Every method (turned-off ones included) and the history, oldest first */
export async function readPaymentMethodsFile(): Promise<{ methods: PayMethod[]; history: MethodEdit[] }> {
  const raw = await readFile();
  return { methods: methodsFromFile(raw) ?? seed(), history: historyOf(raw) };
}

export const readPaymentMethods = async () => (await readPaymentMethodsFile()).methods;

export type MethodSaveResult = { ok: true; message: string } | { ok: false; error: string };

export function savePaymentMethods(raw: unknown, by: StaffRef, now: Date = new Date()): Promise<MethodSaveResult> {
  return runExclusive<MethodSaveResult>(async () => {
    const file = await readFile();
    const before = methodsFromFile(file) ?? seed();
    const checked = checkMethodsDraft(raw, before);
    if (!checked.ok) return checked;
    const changes = methodsChanges(before, checked.methods);
    if (changes.length === 0) return { ok: false, error: "Nothing was changed." };
    await writeJson(PAYMENT_METHODS_FILE, {
      methods: checked.methods,
      history: [...historyOf(file), { at: now.toISOString(), by, changes }],
    });
    return { ok: true, message: "Payment methods saved." };
  });
}
