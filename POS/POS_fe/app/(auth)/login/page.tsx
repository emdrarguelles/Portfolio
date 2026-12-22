// /login (server): where the app starts.
//   - no staff at all yet → "Create the first manager" (one time only)
//   - already signed in   → straight to your home (Dashboard or Staff)
//   - otherwise           → username + PIN
// Behind the card: light blue with rising bubbles like the logo's (Bubbles).
import Image from "next/image";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentStaff, HOME_FOR } from "@/lib/auth";
import { readBrand } from "@/lib/data/demo-shop";
import { hasAnyStaff } from "@/lib/data/staff";
import Bubbles from "./Bubbles";
import FirstManagerForm from "./FirstManagerForm";
import SignInForm from "./SignInForm";
import styles from "./login.module.css";

export const metadata = { title: "Sign in" };

export default async function LoginPage() {
  await connection();
  const firstRun = !(await hasAnyStaff());
  if (!firstRun) {
    const signedIn = await getCurrentStaff();
    if (signedIn) redirect(HOME_FOR[signedIn.role]);
  }

  const brand = await readBrand();

  return (
    <main className={styles.page}>
      <Bubbles />
      <div className={styles.card}>
        <div className={styles.brand}>
          <Image src={brand.logo} alt="" width={72} height={72} priority />
          <p className={styles.brandName}>{brand.name}</p>
        </div>
        {firstRun ? <FirstManagerForm /> : <SignInForm />}
      </div>
    </main>
  );
}
