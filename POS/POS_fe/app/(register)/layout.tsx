// (register) layout (server): full-screen, no sidebar, so the Register has
// the whole screen for the catalog and the cart.
//
// Anyone signed in may use it (requireStaff; signed-out visitors go to the
// sign-in page). Top bar: the same white, lifted bar as the Dashboard, with:
//   left  → "Back office" and who is signed in (Back office opens the
//           Dashboard for managers, Staff for cashiers)
//   right → the logo
// Switch (sign out) lives in the right panel, next to "Hello, <name>".
import Image from "next/image";
import Link from "next/link";
import { LayoutGrid, UserRound } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { readBrand, readShopWords } from "@/lib/data/demo-shop";
import { BACK_OFFICE_HOME } from "@/components/sidebar/nav-links";
import styles from "./layout.module.css";

export default async function RegisterLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const staff = await requireStaff();
  const brand = await readBrand();
  const { roleLabel } = await readShopWords();

  return (
    <div className={styles.screen}>
      <header className={`${styles.topBar} no-print`}>
        <div className={styles.left}>
          <Link href={BACK_OFFICE_HOME[staff.role]} className={styles.backOffice}>
            <LayoutGrid size={18} aria-hidden="true" />
            Back office
          </Link>
          <span className={styles.who}>
            <UserRound size={18} aria-hidden="true" />
            <span className={styles.whoText}>
              <span className={styles.whoName}>{staff.name}</span>
              <span className={styles.whoRole}>{roleLabel[staff.role]}</span>
            </span>
          </span>
        </div>
        {/* Not a link on purpose: a mis-tap mustn't throw away an open order */}
        <div className={styles.logo}>
          <Image src={brand.logo} alt={`${brand.name} logo`} width={64} height={64} priority />
          <span className={styles.logoText}>{brand.name}</span>
        </div>
      </header>
      {children}
    </div>
  );
}
