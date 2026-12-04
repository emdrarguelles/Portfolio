// The Saved Park search rule, in its own file (no file access) so the
// browser can use it too: the Register filters the list as you type,
// instantly, without asking the server.
//   "P-3" or "p3" → only claim P-3 (so a note like "Tower 3" doesn't match)
//   anything else → name, phone or notes containing it (any case), or that
//                   exact claim number
import type { ParkedOrder } from "./data/parked";

export function matchesParkedSearch(order: ParkedOrder, search: string): boolean {
  const q = search.trim().toLowerCase();
  if (!q) return true;

  const claim = q.match(/^p-?(\d+)$/);
  if (claim) return order.claimNo === Number(claim[1]);

  return (
    order.customer.name.toLowerCase().includes(q) ||
    order.customer.phone.toLowerCase().includes(q) ||
    (order.customer.notes ?? "").toLowerCase().includes(q) ||
    String(order.claimNo) === q
  );
}
