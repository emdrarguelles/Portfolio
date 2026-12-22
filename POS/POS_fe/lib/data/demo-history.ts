// Saves the demo site's test data (what is made up: lib/demo-history.ts,
// and per type of shop lib/demo-stories.ts; decisions 0060, 0063). Server only, called by the demo's seed and reset
// (lib/data/demo.ts) right after the sample staff, branches and products.
// It refuses to run anywhere but the demo, or where there are sales.
//
// The many sales, parked orders and time records are written in one go (one
// by one would rewrite the files hundreds of times). Everything else goes
// through the normal stores with the date it "happened", so refunds, edits,
// requests and closed cut-offs have the same shape and checks as real ones.
import { cutoffFor, type CutoffPeriod } from "@/lib/cutoff-settings";
import { addDays, getShopToday, toShopDateTimeInput } from "@/lib/date";
import { DEMO_BRANCHES, isDemoEnv } from "@/lib/demo";
import {
  buildDemoHistory,
  DEMO_WEEKS,
  demoPay,
  demoPhone,
  shopTime,
  weekDays,
} from "@/lib/demo-history";
import { DEMO_ARCHIVED, type DemoStory } from "@/lib/demo-stories";
import { formatClaimNo, formatPeso } from "@/lib/format";
import { lowAtFor, usesForLines, type StockChange } from "@/lib/inventory";
import type { RequestTarget } from "@/lib/requests";
import { weekdayOf } from "@/lib/schedule";
import type { StaffRef } from "@/lib/staff-rules";
import { addEntry, deleteEntry, editEntry, getDrawerView, setStartingCash } from "./cash-drawer";
import { addCustomer, readCustomers, saveCustomerChanges, setCustomerArchived, setCustomerPrior } from "./customers";
import { readCutoffRules } from "./cutoff-settings";
import { INVENTORY_FILE, readInventory, recordStock, returnSaleToStock, takeSaleBackOffStock } from "./inventory";
import { readSellableCatalog } from "./items";
import { addOtherExpense, removeOtherExpense, saveExpenseSheet } from "./other-expenses";
import { cancelParked, readParked, writeParked } from "./parked";
import { savePayInfo } from "./pay-info";
import { readPaymentMethods } from "./payment-methods";
import { approveOt, closeCutoff, loadCutoff, markDay, saveExtra } from "./payroll";
import { addRequest, closeRequest, markReverted } from "./requests";
import { readSales, refundSale, revertRefund, type Sale } from "./sales";
import { addHolidays, readSchedules, saveUsualWeek, setDayChange } from "./schedule";
import { listStaffAccounts } from "./staff";
import { dataFile, runExclusive, writeJson } from "./store";
import { addShift, correctShift, removeShift } from "./timeclock";

/** How far back the test data goes, at least (it starts on a cut-off's first day) */
const DAYS_BACK = 60;

/** The first made-up day */
export async function demoStart(now: Date): Promise<string> {
  return cutoffFor(addDays(getShopToday(now), -DAYS_BACK), await readCutoffRules()).from;
}

/** A store's answer. A refusal stops the seed and says what was refused */
function must<T extends { ok: boolean }>(what: string, result: T): Extract<T, { ok: true }> {
  if (!result.ok) throw new Error(`${what}: ${(result as { error?: string }).error ?? JSON.stringify(result)}`);
  return result as Extract<T, { ok: true }>;
}

/** Philippine holidays on a fixed date (the others are announced each year) */
const HOLIDAYS: [string, string, "regular" | "special"][] = [
  ["01-01", "New Year's Day", "regular"],
  ["04-09", "Araw ng Kagitingan", "regular"],
  ["05-01", "Labor Day", "regular"],
  ["06-12", "Independence Day", "regular"],
  ["08-21", "Ninoy Aquino Day", "special"],
  ["11-01", "All Saints' Day", "special"],
  ["11-30", "Bonifacio Day", "regular"],
  ["12-08", "Immaculate Conception", "special"],
  ["12-25", "Christmas Day", "regular"],
  ["12-30", "Rizal Day", "regular"],
  ["12-31", "Last Day of the Year", "special"],
];

/** Fills the demo with its test data; returns what was made, for the log. Throws if anything is refused */
export async function seedDemoHistory(story: DemoStory, now: Date): Promise<string> {
  if (!isDemoEnv(process.env)) throw new Error("This is not the demo site.");
  if ((await readSales()).length > 0) throw new Error("There are sales already.");

  const today = getShopToday(now);
  const from = await demoStart(now);
  const rules = await readCutoffRules();
  const accounts = await listStaffAccounts();
  const people: Record<string, StaffRef> = Object.fromEntries(
    DEMO_WEEKS.map(({ username }) => {
      const { id, name } = accounts.find((a) => a.username === username)!;
      return [username, { id, name }];
    }),
  );
  const { alex, bea, carlo, dina, eli } = people;
  const [north, south] = DEMO_BRANCHES.map(({ id, name }) => ({ id, name }));
  const when = (date: string, hour: number, minute = 0) => new Date(shopTime(date, hour * 60 + minute));
  const ago = (days: number, hour: number, minute = 0) => when(addDays(today, -days), hour, minute);
  const opening = when(from, 6, 30);

  // ---------- Schedules, holidays, pay ----------
  for (const w of DEMO_WEEKS) must("Schedule", await saveUsualWeek(people[w.username].id, weekDays(w), alex, opening));
  const years = [...new Set([from, today, addDays(today, 60)].map((d) => d.slice(0, 4)))];
  const holidays = years.flatMap((y) => HOLIDAYS.map(([day, name, type]) => ({ date: `${y}-${day}`, name, type })));
  must("Holidays", await addHolidays(holidays, alex, opening));
  for (const [username, fields] of Object.entries(demoPay(story.position))) must("Pay info", await savePayInfo(people[username].id, fields, alex, opening));

  // Cut-offs that are over, oldest first. The last one stays open, for a tester to finish and close
  const ended: CutoffPeriod[] = [];
  for (let c = cutoffFor(from, rules); c.to < today; c = cutoffFor(addDays(c.to, 1), rules)) ended.push(c);
  const closing = ended.slice(0, -1);
  const toFinish = ended[ended.length - 1];
  /** The first Sunday (0), Monday (1)… on or after a date */
  const first = (date: string, weekday: number) => addDays(date, (weekday - weekdayOf(date) + 7) % 7);

  // Dina swapped a rest day with the next day; Eli has a day off still to come
  const swapped = first(closing[1].from, 3);
  must("Changed day", await setDayChange(dina.id, swapped, { start: "10:00" }, "Swapped with Thursday", carlo, when(swapped, 9)));
  must("Changed day", await setDayChange(dina.id, addDays(swapped, 1), { rest: true }, "Swapped with Wednesday", carlo, when(swapped, 9, 1)));
  must("Changed day", await setDayChange(eli.id, first(addDays(today, 2), 2), { rest: true }, "Family event", bea, ago(1, 11)));

  // ---------- Customers ----------
  const regulars = 22; // there from the start; the rest came one by one
  for (const [i, c] of story.customers.entries()) {
    const at = i < regulars ? when(from, 6, 35) : when(addDays(from, (i - regulars + 1) * 5), 7);
    const email = i % 3 === 0 ? `${c.name.toLowerCase().replace(/\s+/g, ".")}@example.com` : "";
    const { customer } = must(c.name, await addCustomer({ name: c.name, phone: demoPhone(i), location: c.location, email, notes: c.notes ?? "" }, carlo, at));
    if (c.prior) must(c.name, await setCustomerPrior(customer.id, c.prior.orders, c.prior.spent, alex, new Date(at.getTime() + 60_000)));
  }
  const customers = await readCustomers();

  // ---------- Sales, parked orders, time records ----------
  const away = closing.map((c, i) =>
    i % 2 ? { username: "dina", date: first(c.from, 5), value: "leave" } : { username: "eli", date: first(c.from, 2), value: "absent" },
  );
  const tabletOff = first(closing[0].from, 1); // Dina worked, but couldn't clock in
  const missed = new Set([...away.map((m) => `${m.username} ${m.date}`), `dina ${tabletOff}`, `eli ${first(toFinish.from, 2)}`]);
  const { weeks, changes } = await readSchedules();
  const made = buildDemoHistory({
    story,
    now,
    from,
    today,
    branches: [north, south],
    people,
    customers,
    catalog: await readSellableCatalog(),
    methods: await readPaymentMethods(),
    weeks,
    changes,
    missed,
  });

  // Two wrong time records, fixed below the way a manager would
  const forgotDay = first(closing[1].from, 1);
  const forgotOut = made.shifts.find((s) => s.staff.id === carlo.id && getShopToday(new Date(s.clockIn)) === forgotDay)!;
  const rightOut = forgotOut.clockOut!;
  forgotOut.clockOut = when(forgotDay, 22, 40).toISOString();
  const twiceDay = first(toFinish.from, 1);
  const twice = {
    id: "demo-shift-twice",
    staff: eli,
    branchId: south.id,
    branchName: south.name,
    clockIn: when(twiceDay, 19, 30).toISOString(),
    clockOut: when(twiceDay, 19, 31).toISOString(),
    edits: [],
  };
  const shifts = [...made.shifts, twice].sort((a, b) => a.clockIn.localeCompare(b.clockIn));

  const stock = await readInventory();
  const taken = made.sales.flatMap((s) =>
    usesForLines(s.lines, stock.links).map(
      (u): StockChange => ({
        id: `demo-sale-${s.receiptNo}-${u.productId}`,
        at: s.createdAt,
        branchId: s.branchId,
        branchName: s.branchName,
        productId: u.productId,
        kind: "sale",
        change: -u.pieces,
        receiptNo: s.receiptNo,
        costEach: stock.products.find((p) => p.id === u.productId)!.cost,
        by: null,
      }),
    ),
  );
  await runExclusive(async () => {
    await writeJson(dataFile("sales.json"), made.sales);
    await writeParked(made.parked);
    await writeJson(dataFile("timeclock.json"), shifts);
    await writeJson(INVENTORY_FILE, { ...stock, changes: [...stock.changes, ...taken] });
  });

  // ---------- Time Records fixes, then Payroll ----------
  must(
    "Time fix",
    await correctShift(forgotOut.id, toShopDateTimeInput(forgotOut.clockIn), toShopDateTimeInput(rightOut), "Forgot to clock out", alex, when(addDays(forgotDay, 1), 9, 30)),
  );
  must("Time added", await addShift(dina.id, `${tabletOff}T10:00`, `${tabletOff}T19:05`, "Tablet was off", carlo, north, when(addDays(tabletOff, 1), 8)));
  must("Time removed", await removeShift(twice.id, "Clocked in twice by mistake", bea, when(addDays(twiceDay, 1), 10, 30)));
  for (const [i, c] of closing.entries()) {
    const at = (minute: number) => when(addDays(c.to, 1), 19, minute);
    must("Mark", await markDay(people[away[i].username].id, away[i].date, away[i].value, alex, at(30)));
    for (const p of (await loadCutoff(c, at(31))).people) {
      for (const d of p.days) if (d.otHours > 0) must("Overtime", await approveOt(p.id, d.date, d.otHours, alex, at(32)));
    }
    must("Incentives", await saveExtra(dina.id, c.from, "incentives", "500", alex, at(35)));
    must("Close cut-off", await closeCutoff(c.from, alex, at(40)));
  }

  // ---------- Refunds ----------
  const usedSales = new Set<number>();
  /** A sale made that many days ago at a branch (or the nearest day before); each is used once */
  const saleAgo = (days: number, branch: { id: number }): Sale => {
    const latest = addDays(today, -days);
    const found = made.sales.findLast((s) => !usedSales.has(s.receiptNo) && s.branchId === branch.id && getShopToday(new Date(s.createdAt)) <= latest);
    if (!found) throw new Error("No made-up sale left to use.");
    usedSales.add(found.receiptNo);
    return found;
  };
  const refund = async (no: number, reason: string, by: StaffRef, at: Date) => {
    must("Refund", await refundSale(no, { at: at.toISOString(), reason, approvedBy: by }));
    await returnSaleToStock(no, at.toISOString());
  };
  const revert = async (no: number, refundedAt: Date, reason: string, by: StaffRef, at: Date) => {
    must("Revert refund", await revertRefund(no, refundedAt.toISOString(), by, reason, at));
    await takeSaleBackOffStock(no, at.toISOString());
  };
  for (const [i, reason] of story.reasons.refunds.entries()) {
    const days = 12 + i * 9;
    await refund(saleAgo(days, i % 2 ? south : north).receiptNo, reason, i % 2 ? bea : alex, ago(days - 1, 10, 10 + i));
  }
  // Refunded, reverted, refunded again: Transactions lists every step (decision 0059)
  const loop = saleAgo(10, north).receiptNo;
  await refund(loop, "Customer said it was paid twice", alex, ago(9, 10));
  await revert(loop, ago(9, 10), "Only one payment was found", alex, ago(9, 14));
  await refund(loop, "Second payment found in GCash", alex, ago(8, 10));

  // ---------- Cash Drawer (bank deposits come last, from what is really in it) ----------
  type Entry = { amount: number; name: string; paidWith: "cash" | "nonCash" };
  const enter = async (branch: typeof north, kind: "expense" | "cashAdded", entry: Entry, by: StaffRef, at: Date) =>
    must("Cash Drawer", await addEntry(kind, entry, by, branch, at)).entry;
  for (const b of [north, south]) must("Starting Cash", await setStartingCash(from, "2000", "Opening cash", alex, b.id, when(from, 6, 45)));
  let turn = 0;
  for (let day = from; day < today; day = addDays(day, 2)) {
    for (const b of [north, south]) {
      turn += 1;
      await enter(b, "expense", story.drawerExpenses[turn % story.drawerExpenses.length], b === north ? dina : eli, when(day, 13, (turn * 7) % 60));
      if (turn % 11 === 0) await enter(b, "cashAdded", { amount: 500, name: "Coins for change", paidWith: "cash" }, b === north ? carlo : bea, when(day, 10, 20));
    }
  }
  const typo = await enter(north, "expense", { ...story.typo, amount: story.typo.amount * 10, paidWith: "cash" }, dina, ago(15, 12));
  must("Edit", await editEntry(typo.id, { ...story.typo, paidWith: "cash" }, "One zero too many", alex, ago(15, 13)));
  const double = await enter(south, "expense", { ...story.twice, paidWith: "cash" }, eli, ago(20, 12));
  must("Delete", await deleteEntry(double.id, "Entered twice", bea, ago(20, 13)));

  // ---------- Saved Park: one cancelled on the spot ----------
  const oldestOpen = async (branch: { id: number }) => (await readParked()).find((o) => o.status === "open" && o.branchId === branch.id)!;
  const tookBack = { at: ago(1, 19, 10).toISOString(), reason: story.reasons.parkedCancelled, approvedBy: alex };
  must("Cancel", await cancelParked(north.id, (await oldestOpen(north)).claimNo, tookBack));

  // ---------- Requests: completed (one reverted), declined, pending ----------
  const ask = async (target: RequestTarget, summary: string, branch: typeof north, by: StaffRef, reason: string, at: Date) =>
    must("Request", await addRequest({ target, summary, branchId: branch.id, branchName: branch.name, reason, requestedBy: by }, at)).request.id;
  const askRefund = (s: Sale, branch: typeof north, by: StaffRef, reason: string, at: Date) =>
    ask({ kind: "refund", receiptNo: s.receiptNo }, `Receipt No. ${s.receiptNo} · ${formatPeso(s.total)}`, branch, by, reason, at);
  const expenseLabel = (e: { name: string; amount: number }) => `Expense "${e.name}" · ${formatPeso(e.amount)}`;
  const personLabel = (c: { name: string; phone: string }) => `${c.name} · ${c.phone}`;

  const overcharged = saleAgo(6, north);
  let id = await askRefund(overcharged, north, dina, story.reasons.refundDone, ago(5, 11));
  await refund(overcharged.receiptNo, story.reasons.refundDone, alex, ago(5, 12));
  must("Completed", await closeRequest(id, "done", alex, "", ago(5, 12)));

  const paidOnce = saleAgo(5, south);
  id = await askRefund(paidOnce, south, eli, "Paid twice", ago(4, 11));
  await refund(paidOnce.receiptNo, "Paid twice", bea, ago(4, 12));
  must("Completed", await closeRequest(id, "done", bea, "", ago(4, 12)));
  await revert(paidOnce.receiptNo, ago(4, 12), "It was paid only once", bea, ago(3, 12));
  must("Reverted", await markReverted(id, bea, "It was paid only once", ago(3, 12)));

  const soap = await enter(north, "expense", { amount: 95, name: "Hand soap", paidWith: "cash" }, dina, ago(3, 12));
  const rightSoap: Entry = { amount: 59, name: "Hand soap", paidWith: "cash" };
  const swappedDigits = "Typed the numbers the wrong way round";
  id = await ask({ kind: "drawerEdit", entryId: soap.id, ...rightSoap }, expenseLabel(soap), north, dina, swappedDigits, ago(3, 12, 10));
  must("Edit", await editEntry(soap.id, rightSoap, swappedDigits, alex, ago(3, 13)));
  must("Completed", await closeRequest(id, "done", alex, "", ago(3, 13)));

  const detailsOf = ({ name, phone, location, email, notes }: (typeof customers)[number]) => ({ name, phone, location, email, notes });
  const moved = customers[3];
  const newPlace = { ...detailsOf(moved), location: "T1 99D" };
  id = await ask({ kind: "customerEdit", customerId: moved.id, details: newPlace }, personLabel(moved), north, dina, "Moved to another tower", ago(2, 11));
  must("Customer", await saveCustomerChanges([{ key: moved.id, id: moved.id, fields: newPlace }], alex, ago(2, 12)));
  must("Completed", await closeRequest(id, "done", alex, "", ago(2, 12), { kind: "customerEdit", details: detailsOf(moved) }));

  id = await askRefund(saleAgo(4, south), south, eli, story.reasons.refundDeclined, ago(3, 11));
  must("Declined", await closeRequest(id, "declined", bea, story.reasons.declinedBecause, ago(3, 14)));
  const water = await enter(south, "expense", { amount: 60, name: "Drinking water", paidWith: "cash" }, eli, ago(2, 12));
  id = await ask({ kind: "drawerDelete", entryId: water.id }, expenseLabel(water), south, eli, "Not sure this was needed", ago(2, 12, 30));
  must("Declined", await closeRequest(id, "declined", bea, "The receipt is in the drawer, so it stays", ago(2, 15)));

  // Pending: the ones testers can approve or decline
  await askRefund(saleAgo(2, north), north, dina, story.reasons.refundPending, ago(1, 14));
  const notComing = await oldestOpen(south);
  const notComingLabel = `${formatClaimNo(notComing.claimNo)} · ${notComing.customer.name} · ${formatPeso(notComing.total)}`;
  await ask({ kind: "cancelParked", claimNo: notComing.claimNo }, notComingLabel, south, eli, story.reasons.cancelPending, ago(1, 15));
  const again = await enter(north, "expense", { ...story.twice, paidWith: "cash" }, dina, ago(1, 12));
  await ask({ kind: "drawerDelete", entryId: again.id }, expenseLabel(again), north, dina, "Entered twice", ago(1, 12, 15));
  const writer = customers[1];
  const newEmail = { ...detailsOf(writer), email: "ben.new@example.com" };
  await ask({ kind: "customerEdit", customerId: writer.id, details: newEmail }, personLabel(writer), north, carlo, "Customer gave an email", ago(1, 12, 40));

  for (const c of customers.slice(-DEMO_ARCHIVED)) must("Archive", await setCustomerArchived(c.id, true, alex, ago(5, 9)));

  // Cash goes to the bank every third evening, leaving about ₱2,000
  for (let day = addDays(from, 2); day < today; day = addDays(day, 3)) {
    for (const b of [north, south]) {
      const { cashInDrawer } = (await getDrawerView(day, day, b.id)).summary;
      const amount = Math.floor((cashInDrawer - 2000) / 100) * 100;
      if (amount >= 1000) await enter(b, "expense", { amount, name: "Deposit to bank", paidWith: "cash" }, b === north ? alex : bea, when(day, 18, 55));
    }
  }

  // ---------- Stock: used, bought again in the mornings, three products left low ----------
  const { products } = await readInventory();
  const taking = ({ product, pieces, reason }: DemoStory["used"]) => ({ kind: "use" as const, productId: products[product].id, pieces, reason });
  for (let day = addDays(from, 6), n = 0; day < today; day = addDays(day, 9), n++) {
    const [b, by] = n % 2 ? [south, eli] : [north, dina];
    must("Used", await recordStock(taking(story.used), b, by, when(day, 15)));
    if (n === 2) must("Waste", await recordStock(taking(story.wasted), b, by, when(day, 16)));
  }
  await runExclusive(async () => {
    const data = await readInventory();
    const bought = [north, south].flatMap((b) =>
      data.products.flatMap((p, i) => {
        const mine = data.changes.filter((c) => c.branchId === b.id && c.productId === p.id);
        const restocks: StockChange[] = [];
        // Bought again before it gets low: a busy day must not empty the shelf
        const spare = Math.max(10, Math.round(story.restock[i] / 6));
        const stockAt = (at: string) => [...mine, ...restocks].reduce((n, c) => (c.at < at ? n + c.change : n), 0);
        for (let day = from; day <= today; day = addDays(day, 1)) {
          const at = when(day, 7, 5).toISOString();
          if (at > now.toISOString() || stockAt(at) > lowAtFor(p, b.id) + spare) continue;
          restocks.push({
            id: `demo-restock-${b.id}-${p.sku}-${day}`,
            at,
            branchId: b.id,
            branchName: b.name,
            productId: p.id,
            kind: "restock",
            change: story.restock[i],
            paid: story.restock[i] * p.cost,
            by: b === north ? carlo : eli,
          });
        }
        // Bought less the last time, so this one ends low (if even 1 piece is too many, the time before that)
        const low = story.low.find((l) => l.product === i && l.branchId === b.id);
        while (low && restocks.length) {
          const last = restocks[restocks.length - 1];
          const pieces = last.change - (stockAt("9999") - low.pieces);
          if (pieces >= 1) {
            Object.assign(last, { change: pieces, paid: pieces * p.cost });
            break;
          }
          restocks.pop();
        }
        return restocks;
      }),
    );
    const all = [...data.changes, ...bought].sort((a, b) => a.at.localeCompare(b.at));
    await writeJson(INVENTORY_FILE, { ...data, changes: all });
  });

  // ---------- Reports → Expenses ----------
  const rows: { key: string; id: null; fields: Record<string, string> }[] = [];
  for (let day = from; day <= today; day = addDays(day, 1)) {
    for (const { amount, day: dueDay, ...e } of story.monthly) {
      if (dueDay !== Number(day.slice(8))) continue;
      rows.push({ key: `new-${rows.length}`, id: null, fields: { ...e, amount: String(amount), date: day, tag: rows.length % 2 ? "Cash" : "Non-Cash" } });
    }
  }
  must("Expenses", await saveExpenseSheet(rows, alex, now));
  const { expense } = must("Expense", await addOtherExpense({ date: addDays(today, -7), branch: "1", name: "Signboard repair", amount: "750" }, alex, ago(7, 12)));
  must("Expense", await removeOtherExpense(expense.id, "Entered twice", alex, ago(7, 13)));

  return `${made.sales.length} sales since ${from}, ${customers.length} customers, ${made.parked.length} parked orders, ${shifts.length + 1} time records, ${closing.length} closed cut-offs`;
}
