// Reports → Expenses: your own order (2026-12-13, decision 0042). Plain
// rules (no files), shared by the sheet (moving rows), the server (saving
// the order) and the check scripts.
//
// - Rows are grouped by section, in the order of the section list.
// - Inside a section: rows never moved (no `position`) first, oldest date
//   first; then moved / new rows by `position`. New rows get a position
//   after every other row, so they land at the end of their section.
// - Saving a move gives every row of that section a position 1, 2, 3…
// - Moves made while only some rows are shown (dates, branch) keep the
//   hidden rows in their places: the shown rows are put back into the
//   slots the shown rows had (mergeSectionOrder).
import { sectionOf, type ExpenseSection, type OtherExpense } from "./other-expenses";

type Orderable = Pick<OtherExpense, "id" | "date" | "added" | "position" | "sectionId">;

/** Order inside one section */
export function compareInSection(a: Orderable, b: Orderable): number {
  const pa = a.position === undefined ? 0 : 1;
  const pb = b.position === undefined ? 0 : 1;
  if (pa !== pb) return pa - pb;
  if (pa === 1 && a.position !== b.position) return a.position! - b.position!;
  return a.date.localeCompare(b.date) || a.added.at.localeCompare(b.added.at) || a.id.localeCompare(b.id);
}

/** Every row in your order: by section (section list order; unknown sections last), then compareInSection */
export function orderExpenses<T extends Orderable>(list: readonly T[], sections: readonly ExpenseSection[]): T[] {
  const rank = new Map(sections.map((x, i) => [x.id, i]));
  const r = (e: T) => rank.get(sectionOf(e)) ?? sections.length;
  return [...list].sort((a, b) => r(a) - r(b) || compareInSection(a, b));
}

/** The next position for a new row: after every row there is */
export function nextPosition(list: readonly Pick<OtherExpense, "position">[]): number {
  return list.reduce((m, e) => Math.max(m, e.position ?? 0), 0) + 1;
}

/**
 * A section's full order (`full`, every row incl. hidden ones) with the
 * shown rows re-ordered (`shownOrder`): each slot a shown row had is
 * filled, in turn, with the shown rows in their new order. Shown ids that
 * aren't in `full` (moved in from another section) take the slots after
 * the last shown row; hidden rows never move.
 */
export function mergeSectionOrder(full: readonly string[], shownOrder: readonly string[]): string[] {
  const shown = new Set(shownOrder);
  const out: string[] = [];
  let next = 0;
  let lastShownAt = -1;
  for (const id of full) {
    if (shown.has(id)) {
      out.push(shownOrder[next++]);
      lastShownAt = out.length - 1;
    } else out.push(id);
  }
  // Rows new to this section: after the last shown row (or at the end)
  const rest = shownOrder.slice(next);
  out.splice(lastShownAt + 1 || out.length, 0, ...rest);
  return out;
}

// ---------- Moving rows on the sheet (before saving) ----------

/** The sheet's groups: one per section shown, its row keys in order */
export type Groups = { section: string; keys: string[] }[];

const without = (groups: Groups, key: string): Groups =>
  groups.map((g) => ({ ...g, keys: g.keys.filter((k) => k !== key) }));

/**
 * Drag and drop: `key` dropped onto `target` (another row: goes just
 * before it, or just after it when dragged downwards within the same
 * section) or onto a section's heading (goes first in that section).
 * Returns the new groups and the section the row is now in.
 */
export function moveRow(
  groups: Groups,
  key: string,
  target: { row: string } | { heading: string },
): { groups: Groups; section: string } | null {
  const from = groups.find((g) => g.keys.includes(key));
  if (!from) return null;
  if ("heading" in target) {
    if (!groups.some((g) => g.section === target.heading)) return null;
    const out = without(groups, key).map((g) => (g.section === target.heading ? { ...g, keys: [key, ...g.keys] } : g));
    return { groups: out, section: target.heading };
  }
  if (target.row === key) return null;
  const to = groups.find((g) => g.keys.includes(target.row));
  if (!to) return null;
  const downwards = from === to && from.keys.indexOf(key) < from.keys.indexOf(target.row);
  const out = without(groups, key).map((g) => {
    if (g.section !== to.section) return g;
    const at = g.keys.indexOf(target.row) + (downwards ? 1 : 0);
    return { ...g, keys: [...g.keys.slice(0, at), key, ...g.keys.slice(at)] };
  });
  return { groups: out, section: to.section };
}

/**
 * ↑ / ↓: one place up or down; at the top / bottom of a section, into the
 * section above (at its end) / below (at its start). null at the very top
 * or bottom.
 */
export function stepRow(groups: Groups, key: string, dir: -1 | 1): { groups: Groups; section: string } | null {
  const gi = groups.findIndex((g) => g.keys.includes(key));
  if (gi < 0) return null;
  const keys = groups[gi].keys;
  const i = keys.indexOf(key);
  const j = i + dir;
  if (j >= 0 && j < keys.length) {
    const next = [...keys];
    [next[i], next[j]] = [next[j], next[i]];
    return { groups: groups.map((g, x) => (x === gi ? { ...g, keys: next } : g)), section: groups[gi].section };
  }
  const ng = gi + dir;
  if (ng < 0 || ng >= groups.length) return null;
  const out = without(groups, key).map((g, x) =>
    x === ng ? { ...g, keys: dir === -1 ? [...g.keys, key] : [key, ...g.keys] } : g,
  );
  return { groups: out, section: groups[ng].section };
}

/** Insert `newKey` right under `key`, in the same section */
export function insertBelow(groups: Groups, key: string, newKey: string): Groups {
  return groups.map((g) => {
    const i = g.keys.indexOf(key);
    return i < 0 ? g : { ...g, keys: [...g.keys.slice(0, i + 1), newKey, ...g.keys.slice(i + 1)] };
  });
}

/**
 * The sheet's groups now. `rows`: every row in the order the page gave
 * (saved rows in your order, then new rows), each with its current section
 * (edits included). No moves yet (`layout` null): grouped in that order.
 * After moves: the moved layout, with rows whose section was changed in
 * the dropdown taken out and put at the end of their new section, and
 * rows not in it yet (Add Row) at the end of theirs. Groups follow the
 * section list; empty ones are left out.
 */
export function currentGroups(
  layout: Groups | null,
  rows: readonly { key: string; section: string }[],
  sectionOrder: readonly string[],
): Groups {
  const sectionOfKey = new Map(rows.map((r) => [r.key, r.section]));
  const keys = new Map<string, string[]>();
  const put = (section: string, key: string) => keys.set(section, [...(keys.get(section) ?? []), key]);
  const placed = new Set<string>();
  for (const g of layout ?? []) {
    for (const k of g.keys) {
      if (sectionOfKey.get(k) === g.section && !placed.has(k)) {
        put(g.section, k);
        placed.add(k);
      }
    }
  }
  for (const r of rows) if (!placed.has(r.key)) put(r.section, r.key);
  const rank = (s: string) => {
    const i = sectionOrder.indexOf(s);
    return i < 0 ? sectionOrder.length : i;
  };
  return [...keys.entries()]
    .filter(([, k]) => k.length > 0)
    .sort(([a], [b]) => rank(a) - rank(b))
    .map(([section, k]) => ({ section, keys: k }));
}

/**
 * What to send as the order on Save: the sections whose rows (saved ones,
 * plus rows inserted with + where they were put) aren't in the order they
 * were saved in. `keep`: the keys that count (saved rows and + rows).
 */
export function changedOrder(now: Groups, saved: Groups, keep: (key: string) => boolean): Groups {
  const was = new Map(saved.map((g) => [g.section, g.keys.join("|")]));
  return now
    .map((g) => ({ section: g.section, keys: g.keys.filter(keep) }))
    .filter((g) => g.keys.join("|") !== (was.get(g.section) ?? ""));
}
