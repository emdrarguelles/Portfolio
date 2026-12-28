// Payment methods (shared rules, no file access): the list edited in
// Settings → Sales & Inventory → Payment Methods. Store:
// lib/data/payment-methods.ts (data/payment-methods.json).
//
// - Every method has an id that never changes. The built-in ones use the
//   names sales were saved with before the list existed ("Cash", "GCash",
//   "Maya", "Card"), so older sales need nothing changed.
// - Sales save the method id AND its name at that moment (lib/cart.ts), so
//   a rename never changes an old sale; totals add up by id.
// - Methods are never deleted (old sales point at them), only turned off.
//   New ones go at the end; the order can't be changed.
// - Cash is always on and can't be renamed (it is the drawer). Card always
//   asks for the last 4 digits. Every other method has a "Needs a reference
//   number" tick.

export type PayMethod = {
  id: string;
  name: string;
  /** Turned off: not on the Register; old sales still show it */
  off?: boolean;
  /** The reference number must be typed before the sale is saved (never on Cash or Card) */
  needsRef: boolean;
};

export const CASH_ID = "Cash";
export const CARD_ID = "Card";

/** Before anything is saved */
export const SEED_METHODS: PayMethod[] = [
  { id: CASH_ID, name: "Cash", needsRef: false },
  { id: "GCash", name: "GCash", needsRef: true },
  { id: "Maya", name: "Maya", needsRef: true },
  { id: CARD_ID, name: "Card", needsRef: false },
  { id: "BankTransfer", name: "Bank Transfer", needsRef: true, off: true },
];

export const METHODS_MAX = 10;
export const METHOD_NAME_MIN = 2;
export const METHOD_NAME_MAX = 20;

const tidy = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "");

/** The methods the Register offers, in list order */
export const onMethods = (list: readonly PayMethod[]) => list.filter((m) => !m.off);

export const methodById = (list: readonly PayMethod[], id: string) => list.find((m) => m.id === id);

/** A method's name now (an id no longer in the list shows as itself) */
export const currentName = (list: readonly PayMethod[], id: string) => methodById(list, id)?.name ?? id;

/** What the method asks for when paying */
export type MethodDetail = "cash" | "card" | "ref" | "none";
export function methodDetail(m: PayMethod): MethodDetail {
  if (m.id === CASH_ID) return "cash";
  if (m.id === CARD_ID) return "card";
  return m.needsRef ? "ref" : "none";
}

/**
 * Amounts by method id in list order; ids not in the list (shouldn't
 * happen) last, in the order given.
 */
export function inListOrder<T extends { method: string }>(items: readonly T[], list: readonly PayMethod[]): T[] {
  const at = (id: string) => {
    const i = list.findIndex((m) => m.id === id);
    return i === -1 ? list.length : i;
  };
  return items
    .map((item, i) => ({ item, i }))
    .sort((a, b) => at(a.item.method) - at(b.item.method) || a.i - b.i)
    .map(({ item }) => item);
}

/** A saved file → methods; null = use the starting list. Built-ins missing from the file are put back. */
export function methodsFromFile(raw: unknown): PayMethod[] | null {
  const list = (raw as { methods?: unknown } | null)?.methods;
  if (!Array.isArray(list)) return null;
  const out: PayMethod[] = [];
  for (const m of list) {
    const r = (typeof m === "object" && m !== null ? m : {}) as Record<string, unknown>;
    if (typeof r.id !== "string" || !r.id || typeof r.name !== "string" || out.some((o) => o.id === r.id)) continue;
    out.push(
      fixBuiltIn({ id: r.id, name: r.name, needsRef: r.needsRef === true, ...(r.off === true ? { off: true } : {}) }),
    );
  }
  if (out.length === 0) return null;
  for (const seed of SEED_METHODS) if (!out.some((m) => m.id === seed.id)) out.push({ ...seed });
  return out;
}

/** Cash: always on, named Cash, no reference. Card: no reference tick (asks the last 4 digits). */
function fixBuiltIn(m: PayMethod): PayMethod {
  if (m.id === CASH_ID) return { id: CASH_ID, name: "Cash", needsRef: false };
  if (m.id === CARD_ID) return { ...m, needsRef: false };
  return m;
}

/** One row of the editor: id null = new */
export type MethodDraft = { id: string | null; name: string; on: boolean; needsRef: boolean };

type Checked = { ok: true; methods: PayMethod[] } | { ok: false; error: string };

const RELOAD = "Reload the page and try again.";

/**
 * Checks the whole list (the page saves it in one go). Every saved method
 * must still be there, in the same order; new ones come after them, start
 * on and get the next free id ("m6", "m7", …). Names are unique.
 */
export function checkMethodsDraft(raw: unknown, before: readonly PayMethod[]): Checked {
  if (!Array.isArray(raw)) return { ok: false, error: RELOAD };
  if (raw.length > METHODS_MAX) return { ok: false, error: `Up to ${METHODS_MAX} payment methods.` };
  const out: PayMethod[] = [];
  let next = Math.max(before.length, ...before.map((m) => (/^m\d+$/.test(m.id) ? Number(m.id.slice(1)) : 0))) + 1;
  for (const [i, rawRow] of raw.entries()) {
    const r = (typeof rawRow === "object" && rawRow !== null ? rawRow : {}) as Record<string, unknown>;
    if (typeof r.on !== "boolean" || typeof r.needsRef !== "boolean") return { ok: false, error: RELOAD };
    const isNew = r.id === null || r.id === undefined;
    if (!isNew) {
      // Saved methods keep their places: row i is saved method i
      if (typeof r.id !== "string" || before[i]?.id !== r.id) return { ok: false, error: RELOAD };
    } else if (i < before.length) {
      return { ok: false, error: RELOAD };
    }
    const id = isNew ? `m${next++}` : (r.id as string);
    if (id === CASH_ID) {
      out.push({ id: CASH_ID, name: "Cash", needsRef: false });
      continue;
    }
    const name = tidy(r.name);
    if (name.length < METHOD_NAME_MIN || name.length > METHOD_NAME_MAX) {
      return {
        ok: false,
        error: `Payment method ${i + 1}: type a name of ${METHOD_NAME_MIN} to ${METHOD_NAME_MAX} characters.`,
      };
    }
    if (name.toLowerCase() === "split") {
      return { ok: false, error: `"Split" is the Register's button for paying two ways. Pick another name.` };
    }
    if (out.some((m) => m.name.toLowerCase() === name.toLowerCase())) {
      return { ok: false, error: `Two payment methods are called "${name}". Give each a different name.` };
    }
    if (isNew && !r.on) return { ok: false, error: `${name}: a new payment method starts on; remove it instead.` };
    out.push(fixBuiltIn({ id, name, needsRef: r.needsRef, ...(r.on ? {} : { off: true }) }));
  }
  if (out.length < before.length) return { ok: false, error: RELOAD };
  return { ok: true, methods: out };
}

/** What changed, in words, for the history */
export function methodsChanges(before: readonly PayMethod[], after: readonly PayMethod[]): string[] {
  const out: string[] = [];
  for (const m of after) {
    const old = before.find((o) => o.id === m.id);
    if (!old) {
      out.push(`Added ${m.name}${m.needsRef ? " (needs a reference number)" : ""}`);
      continue;
    }
    if (old.name !== m.name) out.push(`${old.name} renamed to ${m.name}`);
    if (!old.off && m.off) out.push(`${m.name} turned off`);
    if (old.off && !m.off) out.push(`${m.name} turned on`);
    if (!old.needsRef && m.needsRef) out.push(`${m.name} now needs a reference number`);
    if (old.needsRef && !m.needsRef) out.push(`${m.name} no longer needs a reference number`);
  }
  return out;
}
