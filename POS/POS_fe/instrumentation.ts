// Runs once when the server starts (Next.js instrumentation hook).
// Demo site only (DEMO_MODE=1, lib/demo.ts): if nobody is set up yet, fill
// the demo with its made-up data (lib/data/demo.ts). The shop's own copy
// skips this entirely.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.DEMO_MODE !== "1") return;
  const { seedDemoIfEmpty } = await import("./lib/data/demo");
  const result = await seedDemoIfEmpty();
  if (result.ok) console.log(result.message);
  else console.error(result.error);
}
