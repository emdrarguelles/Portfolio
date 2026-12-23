// For test files that tell one story: each step builds on what the step
// before saved (sell, refund, take the refund back, ...).
//
// Vitest normally reads a whole file first and runs its tests after. Here
// each step runs right away, in the order written, and is then reported as
// a test of its own. For checks that don't depend on each other, use
// Vitest's own test() and expect() (example: tests/register/cart.test.ts).
import { expect, test } from "vitest";

/** One step of the story. It fails if `run` throws. */
export async function step(name: string, run: () => unknown): Promise<void> {
  let problem: unknown = null;
  try {
    await run();
  } catch (error) {
    problem = error ?? new Error("The step failed.");
  }
  test(name, () => {
    if (problem) throw problem;
  });
}

/** Passes when `value` is true (or anything that counts as true). `got` is shown when it isn't. */
export function ok(name: string, value: unknown, got?: unknown): void {
  test(name, () => {
    expect(Boolean(value), got === undefined ? name : `${name}. Got: ${JSON.stringify(got)}`).toBe(true);
  });
}

/** Passes when `actual` is the same as `expected`, compared as saved JSON. */
export function same(name: string, actual: unknown, expected: unknown): void {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  test(name, () => expect(a).toBe(b));
}
