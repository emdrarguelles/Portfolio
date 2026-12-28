// The demo site (Railway, 2026-12-04): what is made up for it and how it is
// switched on. Pure (no files), so the check scripts can test it; the seed
// and reset that use it are in lib/data/demo.ts.
//
// Demo mode is ON only when the server has DEMO_MODE=1 (set on Railway).
// The shop's own copy never has it, so the banner, the seed and "Reset demo
// data" can never touch real data. Everything below is invented: no real
// staff, customers, sales, addresses or TIN. The made-up sales and the rest
// of the test data: lib/demo-history.ts.
import { pinProblem } from "./staff-rules";

/** Demo mode on? (`env` = process.env on the server) */
export const isDemoEnv = (env: Record<string, string | undefined>) => env.DEMO_MODE === "1";

/** The strip on every page */
export const DEMO_BANNER = "Demo: made-up data, nothing here is real.";

/**
 * The demo PIN (DEMO_PIN on Railway, never in the repo): every demo staff
 * member signs in with it. null + why when it is missing or not a valid PIN.
 */
export function demoPin(
  env: Record<string, string | undefined>,
): { ok: true; pin: string } | { ok: false; error: string } {
  const pin = (env.DEMO_PIN ?? "").trim();
  if (!pin)
    return {
      ok: false,
      error: "DEMO_PIN is not set. Add it on Railway (4 digits, not starting with 0), then redeploy.",
    };
  const problem = pinProblem(pin);
  return problem ? { ok: false, error: `DEMO_PIN: ${problem}` } : { ok: true, pin };
}

/** Reset demo data: with two months of made-up days, or only the sample setup */
export type DemoStartWith = "testData" | "empty";

/** Who the seed says made its changes (in History lines) */
export const DEMO_SETUP = { id: "demo-setup", name: "Demo setup" };

/** Replaces the two starting branches (same ids 1 and 2) */
export const DEMO_BRANCHES = [
  { id: 1, name: "Demo Branch North", address: ["Unit 1, Sample Tower North", "Cebu City"] },
  { id: 2, name: "Demo Branch South", address: ["Unit 2, Sample Tower South", "Cebu City"] },
];

/** Business Details, in the form the Business Details page sends */
export const DEMO_BUSINESS = {
  name: "Demo Laundry Services",
  tradingName: "The Laundry Butler",
  tin: "000-000-000-000",
  address: "123 Sample Street\nCebu City 6000",
  signatory1: "Demo Owner",
  signatory2: "Demo Manager",
  email: "demo@example.com",
  phone: "",
  contactPerson: "Demo Owner",
};

/** First one = the first Super Admin. homeBranchId: Supervisors and Attendants only. */
export const DEMO_STAFF: {
  name: string;
  username: string;
  role: "admin" | "supervisor" | "attendant";
  homeBranchId: number | null;
}[] = [
  { name: "Alex Admin", username: "alex", role: "admin", homeBranchId: null },
  { name: "Bea Admin", username: "bea", role: "admin", homeBranchId: null },
  { name: "Carlo Supervisor", username: "carlo", role: "supervisor", homeBranchId: 1 },
  { name: "Dina Attendant", username: "dina", role: "attendant", homeBranchId: 1 },
  { name: "Eli Attendant", username: "eli", role: "attendant", homeBranchId: 2 },
];

/** Products (SKUs INV-0001… in this order), stock on the shelf and Low at, per branch id */
export const DEMO_PRODUCTS: {
  name: string;
  variant: string;
  cost: string;
  stock: Record<number, number>;
  lowAt: Record<number, number>;
}[] = [
  { name: "Ariel", variant: "58ml", cost: "12", stock: { 1: 40, 2: 6 }, lowAt: { 1: 10, 2: 10 } },
  { name: "Tide", variant: "60ml", cost: "11", stock: { 1: 30, 2: 25 }, lowAt: { 1: 10, 2: 10 } },
  { name: "Downy", variant: "20ml", cost: "8", stock: { 1: 50, 2: 35 }, lowAt: { 1: 15, 2: 15 } },
  { name: "Zonrox", variant: "60ml", cost: "6", stock: { 1: 20, 2: 3 }, lowAt: { 1: 5, 2: 5 } },
  { name: "Laundry bag", variant: "Large", cost: "5", stock: { 1: 100, 2: 80 }, lowAt: { 1: 20, 2: 20 } },
];

/**
 * Link Add-ons on the sample catalog (lib/items-seed.ts): item, option, and
 * which product (index in DEMO_PRODUCTS) and how many pieces. "Own
 * Detergent" and the rest stay unlinked (they take nothing).
 */
export const DEMO_LINKS: { itemId: string; optionId: string; product: number; pieces: number }[] = [
  { itemId: "laundry-detergent", optionId: "detergent-a", product: 0, pieces: 1 },
  { itemId: "laundry-detergent", optionId: "detergent-b", product: 1, pieces: 1 },
  { itemId: "fabric-conditioner", optionId: "conditioner-a", product: 2, pieces: 1 },
  { itemId: "bleach", optionId: "regular", product: 3, pieces: 1 },
];
