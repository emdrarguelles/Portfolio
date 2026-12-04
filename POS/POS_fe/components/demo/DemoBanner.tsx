// DemoBanner (server): the strip along the bottom of every page on the demo
// site (DEMO_MODE=1). Never on the shop's own copy. It never blocks a tap.
import { DEMO_BANNER } from "@/lib/demo";
import styles from "./demo.module.css";

export default function DemoBanner() {
  return (
    <div className={styles.banner} role="note">
      {DEMO_BANNER}
    </div>
  );
}
