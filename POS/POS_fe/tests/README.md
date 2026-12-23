# Automatic checks

From `POS_fe`:

| Command | What it does |
|---|---|
| `npm test` | Runs every test once (about a minute) |
| `npm test -- tests/register` | Only that folder (or one file) |
| `npm run test:watch` | Runs again each time a file is saved; `q` stops it |
| `npm run typecheck` | The type-check (separate from the tests) |
| `npm run lint` | Finds likely mistakes in the code (ESLint) |

**Your real data is safe.** `setup.ts` gives every test file its own empty
folder and deletes it after; `POS_fe/data/` is never read or written.

## Where things are

One folder per part of the POS (`register`, `customers`, `requests`, ...).

- **Copy this one for a new test:** `register/cart.test.ts`. It uses Vitest's
  own `test` and `expect`.
- **Files with `ok`, `same` or `step`** (from `helpers/story.ts`) are the older
  check scripts, moved here. Their steps run in order and build on each other,
  so running one step alone isn't possible: run the file.
- **`helpers/signed-in.ts`** lets a test call the real Server Actions as if
  someone was signed in.

## What makes a good test

1. It checks what the POS does (a total, a refusal), not how the code is written.
2. The expected number is worked out by hand.
3. It covers a refusal too, with the message staff would read.
4. You have seen it fail once: break the rule, watch it go red, put it back.
5. Made-up names and numbers only.

## Not covered

How screens look, tapping through the app, printing, signing in and PINs, and
the payroll sums (late, overtime, holidays). The first three stay on the
browser checklists.
