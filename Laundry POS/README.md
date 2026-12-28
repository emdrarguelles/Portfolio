# Laundry POS (2026, in progress)

A point-of-sale and back-office system for The Laundry Butler, the laundry shop I co-own in Cebu City. It covers the counter, customers, stock, expenses, staff hours, and payroll in one place.

The full code is private because the system is built for a real business. The staff, customers, and sales in the screenshots are made up.

![Register with an order](screenshots/register.png)

## What it does

* **Register:** build an order, split a payment, or park it to pay later
* **Transactions:** every sale, with receipts, refunds, and a history of changes
* **Reports:** profit and loss for one branch or the whole business
* **Inventory:** stock levels, low-stock alerts, and the cost of products used
* **Staff and payroll:** clock-ins, schedules, overtime, and payslips
* **Access by role:** Super Admin, Branch Supervisor, and Laundry Attendant

| Dashboard | Profit & Loss |
|---|---|
| ![Dashboard](screenshots/dashboard.png) | ![Profit and loss](screenshots/reports.png) |
| **Receipt** | **Inventory** |
| ![Receipt](screenshots/receipt.png) | ![Inventory](screenshots/inventory.png) |
| **Staff** | **Payroll** |
| ![Staff](screenshots/staff.png) | ![Payroll](screenshots/payroll.png) |

It also works on phones and tablets:

<img src="screenshots/phone-register.png" alt="Register on a phone" width="260"> <img src="screenshots/phone-dashboard.png" alt="Dashboard on a phone" width="260">

## My part

I co-own the shop this is built for, so the requirements come from how we really work. I decide what gets built, set the rules, and review the result. The code and its automated tests are written with AI assistance.

## Decisions I made

1. **Staff can ask, and an approver decides.** Staff can request a refund or a correction with their own PIN. An approver then approves or declines it. Mistakes get fixed without giving everyone the power to change records.
2. **A refund never erases anything.** A refund can be a mistake, and so can undoing it. Either can be reversed, and every step stays in the sale's history.
3. **Every customer needs a phone number, even walk-ins.** We once needed to reach a walk-in and had no number to call, so I made it required.
4. **Moving money to the bank is not an expense.** Deposits leave the cash drawer, but they aren't a cost. The profit and loss report lists them separately, so profit isn't understated.
5. **Renaming a payment method doesn't rewrite old sales.** Each sale keeps the name it was paid under, so past records stay true.
6. **Being an employee is separate from a person's role.** An owner and a hired manager can have the same access, but only one of them clocks in and gets a payslip.
7. **The keyboard opens only when a box is tapped.** On the shop's tablet, it kept covering half the screen. I found this by trying the system there myself.

## How a feature gets made

1. **I bring the problem,** usually from something that happened at the shop.
2. **The scope is agreed first:** what it should do, what it should refuse, and what is left out. Nothing is built until I approve it.
3. **The decision is written down** with its reason. There are over 70 so far.
4. **It is built on its own branch,** with automated tests for the rules.
5. **It is checked before it is merged.** Type checks, code checks, and almost 600 tests run on every pull request. Features are also tried in the browser, and I send back what isn't right.

## Code samples

Three short pieces, each behind one of the decisions above. Some are shortened to fit.

### Money moved to the bank is not an expense

```ts
/** "Deposit to bank", "GCash deposit": money moved, not an expense */
export const isDeposit = (name: string) => /deposit/i.test(name);

const expenses = groupByName(input.expenses.filter((e) => !isDeposit(e.name)));
const deposits = groupByName(input.expenses.filter((e) => isDeposit(e.name)));
```

Entries with "deposit" in the name go into their own list. Only `expenses` is subtracted from profit, and the report still shows the deposits separately.

### A refund never erases anything

```ts
/** Every refund and revert of a sale, oldest first; nothing is ever dropped */
export function refundHistory(sale) {
  const events = (sale.revertedRefunds ?? []).flatMap((x) => [
    refunded(x.refund),
    { kind: "reverted", at: x.at, by: x.by.name, reason: x.reason },
  ]);
  return sale.refund ? [...events, refunded(sale.refund)] : events;
}
```

Undoing a refund moves it into a list instead of deleting it. This function turns that list into the history shown on the sale: who did it, when, and why.

### Someone still clocked in can't be set as "not an employee"

```ts
expect((await clockInOut(pip, "in", PIN, BRANCH, NOW)).ok).toBe(true);
expect(await setEmployee("Pip", false)).toEqual({
  ok: false,
  error: "Pip is clocked in. Clock them out first, then set Employee to No.",
});
```

This is one of the automated tests. It clocks in a made-up person, tries to change the setting, and expects a refusal that says what to do next.

## Built with

Next.js · React · TypeScript · Server Actions · CSS Modules · Recharts · Vitest · GitHub Actions

Data is saved in files for now. The next phase is a separate backend with NestJS and PostgreSQL.
