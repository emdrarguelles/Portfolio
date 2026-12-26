import { MenuBoard } from "./MenuBoard";
import { WaysToWash } from "./WaysToWash";
import type { Catalog } from "@/lib/catalog";
import styles from "./Services.module.css";

// A corner of the shop: the menu board floating off the wall, and notes taped beside it that explain it.
export function Services({ catalog }: { catalog: Catalog }) {
  return (
    <section id="prices" className={styles.shop}>
      <div className={`container ${styles.scene}`}>
        <div className={styles.menu}>
          <MenuBoard catalog={catalog} />
        </div>
        <WaysToWash catalog={catalog} />
      </div>
    </section>
  );
}
