import { ArrowUpIcon } from "./Icons";
import styles from "./BackToTop.module.css";

// Appears once the first screen has scrolled away. No JavaScript: the link sticks inside a track that
// only begins one screen down, so there is nothing to see before that.
export function BackToTop() {
  return (
    <div className={styles.track}>
      <a href="#top" className={styles.arrow} aria-label="Back to top">
        <ArrowUpIcon />
      </a>
    </div>
  );
}
