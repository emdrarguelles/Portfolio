// The demo site's test data (decision 0060): about two months of made-up
// days for testers to play with. Pure (no files, its own repeatable "dice"),
// so the check scripts can test it; lib/data/demo-history.ts saves it.
//
// Everything is invented. Phone numbers start with 0900 000 or 0900 111 and
// tower units are on floor 99, so nobody real can be called or visited.
// Orders go through the Register's own checks (buildSale / buildOrder), so a
// made-up sale always looks exactly like a real one.
import { buildOrder, buildSale, type OrderDraft, type SaleDraft } from "./cart";
import { customerRef, type Customer } from "./customers";
import type { ParkedOrder } from "./data/parked";
import type { Sale } from "./data/sales";
import { addDays } from "./date";
import type { CatalogItem } from "./items";
import type { PayFields } from "./pay-info";
import type { PayMethod } from "./payment-methods";
import { scheduleFor, type DayChange, type DayPlan, type UsualWeek } from "./schedule";
import type { StaffRef } from "./staff-rules";
import type { Shift } from "./timeclock";

// ---------- What is made up ----------

/** The last three customers get archived near the end */
export const DEMO_ARCHIVED = 3;
export const DEMO_CUSTOMERS: { name: string; location: string; notes?: string; prior?: { orders: number; spent: number } }[] = [
  { name: "Ana Sample", location: "T1 99A", notes: "No fabric conditioner", prior: { orders: 42, spent: 15800 } },
  { name: "Ben Sample", location: "T1 99B", prior: { orders: 18, spent: 6240 } },
  { name: "Cora Example", location: "T2 99C", prior: { orders: 31, spent: 11950.5 } },
  { name: "Dan Example", location: "T3 99D" },
  { name: "Ella Testa", location: "T2 99E", notes: "Call before delivery", prior: { orders: 9, spent: 2870 } },
  { name: "Felix Testa", location: "T1 99F" },
  { name: "Gina Demo", location: "T3 99G", prior: { orders: 64, spent: 24400 } },
  { name: "Hugo Demo", location: "Sample Residences 5B" },
  { name: "Iris Placeholder", location: "T1 99H" },
  { name: "Jun Placeholder", location: "T2 99J", prior: { orders: 5, spent: 1500 } },
  { name: "Kara Trial", location: "T3 99K" },
  { name: "Leo Trial", location: "" },
  { name: "Mia Sandbox", location: "T1 99L", notes: "Fold shirts, hang polos" },
  { name: "Nico Sandbox", location: "T2 99M" },
  { name: "Olive Mockup", location: "Sample Residences 7A", prior: { orders: 12, spent: 4100 } },
  { name: "Paolo Mockup", location: "T3 99N" },
  { name: "Queenie Draft", location: "T1 99P" },
  { name: "Rico Draft", location: "T2 99Q" },
  { name: "Sol Pretend", location: "" },
  { name: "Tess Pretend", location: "T3 99R", prior: { orders: 22, spent: 8330 } },
  { name: "Sample Cafe", location: "Sample Arcade, ground floor", notes: "Napkins and table cloths" },
  { name: "Example Spa", location: "Sample Arcade, 2nd floor", notes: "Towels, weekly" },
  { name: "Uly Imaginary", location: "T1 99S" },
  { name: "Vina Imaginary", location: "T2 99T" },
  { name: "Wado Makebelieve", location: "T3 99U" },
  { name: "Xena Makebelieve", location: "T1 99V" },
  { name: "Yani Fictional", location: "T2 99W" },
  { name: "Zeny Fictional", location: "" },
  { name: "Amy Invented", location: "T3 99X" },
  { name: "Bong Invented", location: "T1 99Y" },
  { name: "Cathy Formerly", location: "T2 99Z", prior: { orders: 3, spent: 900 } },
  { name: "Dodong Formerly", location: "" },
];
export const demoPhone = (i: number) => `0900 000 ${String(101 + i).padStart(4, "0")}`;

const WALK_INS = ["Al Passerby", "Bea Passerby", "Carl Visitor", "Dee Visitor", "Ed Onetime", "Fay Onetime", "Gab Nearby", "Hana Nearby"];
const NOTES = ["Separate the whites", "No fabric conditioner", "Pick up after 5 PM", "Fragile buttons", "Cold wash only"];

/** Usual weeks (rest: 0 = Sunday) and where each person clocks in */
export const DEMO_WEEKS: { username: string; branchId: number; start: string; rest: number[] }[] = [
  { username: "alex", branchId: 1, start: "09:00", rest: [0, 6] },
  { username: "bea", branchId: 2, start: "10:00", rest: [0] },
  { username: "carlo", branchId: 1, start: "07:00", rest: [0] },
  { username: "dina", branchId: 1, start: "10:00", rest: [3] },
  { username: "eli", branchId: 2, start: "07:00", rest: [4] },
];
export const weekDays = (w: { start: string; rest: number[] }): DayPlan[] =>
  Array.from({ length: 7 }, (_, d) => (w.rest.includes(d) ? { rest: true } : { start: w.start }));

/** Made-up pay. Alex and Bea have none, like owners who aren't on the payroll */
export const DEMO_PAY: Record<string, PayFields> = {
  carlo: { fullName: "Carlo Demo Supervisor", position: "Branch Supervisor", monthlyRate: 15000, sss: 750, philhealth: 375, pagibig: 200 },
  dina: { fullName: "Dina Demo Attendant", position: "Laundry Attendant", monthlyRate: 12000, sss: 600, philhealth: 300, pagibig: 200 },
  eli: { fullName: "Eli Demo Attendant", position: "Laundry Attendant", monthlyRate: 12000, sss: 600, philhealth: 300, pagibig: 200 },
};

/** Reports → Expenses: every month, on that day */
export const DEMO_MONTHLY: { day: number; section: string; branch: string; name: string; amount: number }[] = [
  { day: 5, section: "rent-utilities", branch: "1", name: "Rent", amount: 18000 },
  { day: 5, section: "rent-utilities", branch: "2", name: "Rent", amount: 15000 },
  { day: 8, section: "professional-fees", branch: "whole", name: "Bookkeeping fee", amount: 3000 },
  { day: 12, section: "repairs", branch: "1", name: "Dryer maintenance", amount: 1500 },
  { day: 15, section: "rent-utilities", branch: "1", name: "Electricity", amount: 8450.75 },
  { day: 15, section: "rent-utilities", branch: "2", name: "Electricity", amount: 6120.4 },
  { day: 18, section: "rent-utilities", branch: "1", name: "Water", amount: 3280 },
  { day: 18, section: "rent-utilities", branch: "2", name: "Water", amount: 2410 },
  { day: 20, section: "rent-utilities", branch: "whole", name: "Internet", amount: 1899 },
  { day: 22, section: "transport", branch: "whole", name: "Delivery fuel", amount: 1200 },
];

/** Cash Drawer expenses, in turn */
export const DEMO_DRAWER_EXPENSES: { name: string; amount: number; paidWith: "cash" | "nonCash" }[] = [
  { name: "Drinking water", amount: 60, paidWith: "cash" },
  { name: "Plastic bags", amount: 185, paidWith: "cash" },
  { name: "Tricycle fare", amount: 50, paidWith: "cash" },
  { name: "Tablet internet load", amount: 299, paidWith: "nonCash" },
  { name: "Cleaning supplies", amount: 240, paidWith: "cash" },
  { name: "Receipt paper", amount: 350, paidWith: "nonCash" },
  { name: "Light bulb", amount: 120, paidWith: "cash" },
];

/** Products left at or under their Low at: index in DEMO_PRODUCTS, branch, pieces left */
export const DEMO_LOW: { product: number; branchId: number; pieces: number }[] = [
  { product: 0, branchId: 2, pieces: 6 },
  { product: 2, branchId: 1, pieces: 12 },
  { product: 3, branchId: 2, pieces: 3 },
];

// ---------- Helpers ----------

/** The same "dice" every time, so the same day's reset always gives the same shop */
function demoDice(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A Manila date + minutes after midnight → ISO */
export const shopTime = (date: string, minutes: number): string =>
  new Date(Date.parse(`${date}T00:00:00+08:00`) + Math.round(minutes * 60) * 1000).toISOString();

const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

// ---------- The days ----------

type Branch = { id: number; name: string };

export type DemoHistoryInput = {
  now: Date;
  /** First day (Manila), and today */
  from: string;
  today: string;
  branches: readonly Branch[];
  /** By username */
  people: Record<string, StaffRef>;
  /** As saved, in DEMO_CUSTOMERS order */
  customers: readonly Customer[];
  catalog: readonly CatalogItem[];
  methods: readonly PayMethod[];
  weeks: UsualWeek[];
  changes: DayChange[];
  /** Days somebody didn't clock in: "eli 2026-12-01" */
  missed: ReadonlySet<string>;
};

export type DemoHistory = { shifts: Shift[]; sales: Sale[]; parked: ParkedOrder[] };

type Who = Pick<Sale, "customer" | "walkIn" | "walkInContact"> & { name: string; phone: string; tower: boolean; shop: boolean };

export function buildDemoHistory(input: DemoHistoryInput): DemoHistory {
  const { from, today, branches, people, customers, catalog, methods } = input;
  const nowIso = input.now.toISOString();
  const dice = demoDice(20261220);
  const int = (min: number, max: number) => min + Math.floor(dice() * (max - min + 1));
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(dice() * list.length)];
  const staffNames = Object.values(people).map((p) => p.name);

  // Time records, from the schedules. Nothing is later than now.
  const shifts: Shift[] = [];
  for (let day = from; day <= today; day = addDays(day, 1)) {
    for (const w of DEMO_WEEKS) {
      const person = people[w.username];
      const plan = scheduleFor(person.id, day, input.weeks, input.changes).plan;
      const [early, overtime, extra] = [dice(), dice(), dice()];
      if (!plan || !("start" in plan) || input.missed.has(`${w.username} ${day}`)) continue;
      const start = toMinutes(plan.start);
      // Mostly a few minutes early; now and then 10 to 22 minutes late, or two hours of overtime
      const clockIn = shopTime(day, start + (early < 0.08 ? 10 + early * 150 : early * 13 - 9));
      const clockOut = shopTime(day, start + 541 + extra * 12 + (overtime < 0.1 && w.username in DEMO_PAY ? 135 : 0));
      if (clockIn > nowIso) continue;
      const branch = branches.find((b) => b.id === w.branchId)!;
      shifts.push({
        id: `demo-shift-${shifts.length + 1}`,
        staff: person,
        branchId: branch.id,
        branchName: branch.name,
        clockIn,
        clockOut: clockOut > nowIso ? null : clockOut,
        edits: [],
      });
    }
  }

  /** A random moment that day when somebody was at work there, and who */
  const moment = (branchId: number, day: string): { at: string; by: StaffRef } | null => {
    for (let tries = 0; tries < 12; tries++) {
      const at = shopTime(day, 7 * 60 + 15 + dice() * 690); // 7:15 AM to 6:45 PM
      if (at > nowIso) continue;
      const there = shifts.filter((s) => s.branchId === branchId && s.clockIn <= at && (s.clockOut === null || s.clockOut >= at));
      if (there.length) return { at, by: pick(there).staff };
    }
    return null;
  };

  const archiveFrom = shopTime(addDays(today, -6), 0);
  const someone = (at: string): Who => {
    if (dice() < 0.25) {
      const i = int(0, WALK_INS.length - 1);
      const contact = { name: WALK_INS[i], phone: `0900 111 ${String(201 + i).padStart(4, "0")}` };
      return { walkIn: true, walkInContact: contact, ...contact, tower: false, shop: false };
    }
    const known = customers.filter((c, i) => c.createdAt <= at && (i < customers.length - DEMO_ARCHIVED || at < archiveFrom));
    const c = known[Math.floor(dice() ** 1.6 * known.length)]; // a few regulars, the rest now and then
    return { customer: customerRef(c), name: c.name, phone: c.phone, tower: /^T\d/.test(c.location), shop: /Arcade/.test(c.location) };
  };

  /** What they bring, as the Register would send it */
  const orderFor = (who: Who, staff: string, card: boolean) => {
    const loads = pick([1, 1, 2, 2, 2, 3, 4]);
    const line = (itemId: string, optionId: string, qty = 1, handled = false) => ({ itemId, optionId, qty, staff: handled ? staff : null });
    const washing = !who.shop && dice() < 0.85;
    const self = washing && dice() < 0.3;
    const lines = who.shop
      ? [line(pick(["napkins-wash-dry-press-fold", "table-cloth-wash-dry-press-fold"]), "per-kilo", int(30, 90) / 10, true)]
      : washing
        ? [line("wash", "per-load", loads, true), line("dry", "per-load", loads, true)]
        : [line(pick(["press", "handwash-wash-dry-fold"]), "per-kilo", int(20, 75) / 10, true)];
    lines.push(line(self ? "self-service" : "drop-off", "regular", 1, true));
    if (washing) {
      lines.push(dice() < 0.2 ? line("laundry-detergent", "own-detergent") : line("laundry-detergent", pick(["detergent-a", "detergent-a", "detergent-b", "detergent-c"]), loads));
      lines.push(dice() < 0.25 ? line("fabric-conditioner", "no-fabric-conditioner") : line("fabric-conditioner", pick(["conditioner-a", "conditioner-a", "conditioner-b"]), loads));
      if (dice() < 0.15) lines.push(line("bleach", "regular"));
    }
    if (!self && who.tower) lines.push(line("resident", pick(["lobby-a", "lobby-b", "lobby-c", "door-to-door", "pick-up"])));
    if (!self && !who.tower) lines.push(line("walk-in", dice() < 0.7 ? "pick-up" : loads >= 3 ? "deliver-3-or-more-loads" : "deliver-less-than-3-loads"));
    if (card) lines.push(line("credit-debit-card", "per-load", washing ? loads : 1, true));
    const off = dice();
    const discount = off < 0.06 ? { kind: "percent", value: 10 } : off < 0.1 ? { kind: "amount", value: 50 } : null;
    return { lines, discount };
  };

  const order = (raw: unknown): OrderDraft => {
    const checked = buildOrder(raw, catalog, staffNames);
    if (!checked.ok) throw new Error(`A made-up order was refused: ${checked.error}`);
    return checked.order;
  };

  let refs = 0;
  const pay = (raw: object, total: number, card: boolean): SaleDraft => {
    const paymentRef = `DEMO-${String(++refs).padStart(6, "0")}`;
    const roll = dice();
    const cash = Math.floor(total / 200) * 100;
    const payment = card
      ? { method: "Card", cardLast4: String(int(1000, 9999)) }
      : roll < 0.08 && cash > 0
        ? {
            method: "Split",
            parts: [{ method: "Cash", amount: cash }, { method: pick(["GCash", "Maya"]), amount: Math.round((total - cash) * 100) / 100, paymentRef }],
            cashReceived: cash,
          }
        : roll < 0.62
          ? { method: "Cash", cashReceived: dice() < 0.3 ? total : Math.ceil(total / 100) * 100 }
          : { method: roll < 0.9 ? "GCash" : "Maya", paymentRef };
    const checked = buildSale({ ...raw, ...payment }, catalog, staffNames, methods);
    if (!checked.ok) throw new Error(`A made-up sale was refused: ${checked.error}`);
    return checked.sale;
  };

  // Orders: paid at once, or parked the day before. Numbers come after, in time order.
  const sold: { sale: Omit<Sale, "receiptNo">; parked: ParkedOrder | null }[] = [];
  const parked: ParkedOrder[] = [];
  const park = (who: Who, at: string, by: StaffRef, branch: Branch, raw: unknown, notes: string): ParkedOrder => {
    const o: ParkedOrder = {
      ...order(raw),
      claimNo: 0,
      status: "open",
      customer: { name: who.name, phone: who.phone, notes },
      parkedAt: at,
      updatedAt: at,
      branchId: branch.id,
      branchName: branch.name,
      parkedBy: by,
      ...(who.customer ? { linkedCustomer: who.customer } : { walkIn: true }),
    };
    parked.push(o);
    return o;
  };

  for (let day = from; day <= today; day = addDays(day, 1)) {
    const weekend = [0, 6].includes(new Date(`${day}T00:00:00Z`).getUTCDay());
    for (const branch of branches) {
      const count = int(4, 8) + (branch.id === 1 ? 2 : 0) + (weekend ? 2 : 0);
      for (let n = 0; n < count; n++) {
        const paid = moment(branch.id, day);
        if (!paid) continue;
        const dropped = day > from && dice() < 0.15 ? moment(branch.id, addDays(day, -1)) : null;
        const who = someone(dropped?.at ?? paid.at);
        const card = dice() < 0.1;
        const raw = orderFor(who, (dropped ?? paid).by.name, card);
        const notes = dice() < 0.12 ? pick(NOTES) : "";
        sold.push({
          sale: {
            ...pay({ ...raw, notes }, order(raw).total, card),
            createdAt: paid.at,
            branchId: branch.id,
            branchName: branch.name,
            cashier: paid.by,
            ...(who.customer ? { customer: who.customer } : { walkIn: true, walkInContact: who.walkInContact }),
          },
          parked: dropped && park(who, dropped.at, dropped.by, branch, raw, notes),
        });
      }
    }
  }
  // Still unpaid in Saved Park, dropped off in the last few days (not today, so it never depends on the hour)
  for (const branch of branches) {
    for (const ago of [5, 4, 3, 2, 2, 1, 1]) {
      const at = moment(branch.id, addDays(today, -ago));
      if (!at) continue;
      const who = someone(at.at);
      park(who, at.at, at.by, branch, orderFor(who, at.by.name, false), dice() < 0.4 ? pick(NOTES) : "");
    }
  }

  // Claim numbers per branch, receipt numbers for the whole shop, both in time order
  parked.sort((a, b) => a.parkedAt.localeCompare(b.parkedAt));
  const claims = new Map<number, number>();
  for (const o of parked) {
    o.claimNo = (claims.get(o.branchId) ?? 0) + 1;
    claims.set(o.branchId, o.claimNo);
  }
  sold.sort((a, b) => a.sale.createdAt.localeCompare(b.sale.createdAt));
  const sales = sold.map(({ sale, parked: o }, i): Sale => {
    const receiptNo = i + 1;
    if (!o) return { receiptNo, ...sale };
    o.status = "paid";
    o.paid = { at: sale.createdAt, receiptNo };
    const { name, phone, notes = "" } = o.customer;
    return { receiptNo, ...sale, parked: { claimNo: o.claimNo, name, phone, notes, parkedAt: o.parkedAt } };
  });
  return { shifts, sales, parked };
}
