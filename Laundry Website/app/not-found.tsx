import type { Metadata } from "next";
import Link from "next/link";
import styles from "./not-found.module.css";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className={styles.page}>
      <h1>We can’t find that page</h1>
      <p>The link may be old or mistyped. Our prices, hours and contact details are all on the home page.</p>
      <Link href="/" className="button">
        Go to the home page
      </Link>
    </main>
  );
}
