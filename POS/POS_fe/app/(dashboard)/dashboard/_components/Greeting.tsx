// Greeting (server): "Good afternoon, RLC Tower 1!"
//
// The time is read in Manila (see lib/date.ts), so it is right even when the
// server runs in another time zone.
//
// await connection() tells Next.js to render this on every request. Without
// it, `next build` would bake in the greeting for the moment of the build
// and it would never change.
import { connection } from "next/server";
import { getCurrentBranch } from "@/lib/data/settings";
import { getGreeting, getShopHour } from "@/lib/date";
import styles from "./dashboard.module.css";

export default async function Greeting() {
  await connection();

  const greeting = getGreeting(getShopHour());
  const branch = getCurrentBranch();

  return (
    <p className={styles.greeting}>
      {greeting}, {branch.name}!
    </p>
  );
}
