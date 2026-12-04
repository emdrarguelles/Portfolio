// Grey placeholder shapes shown while data loads (server).
// Used by loading.tsx and by the <Suspense> fallbacks in page.tsx, so the
// first load and a filter change look the same.
import styles from "./dashboard.module.css";

export function StatsSkeleton() {
  return (
    <div className={styles.statsGrid} aria-busy="true" aria-label="Loading sales summary">
      {Array.from({ length: 9 }, (_, i) => (
        <div key={i} className={`${styles.skeleton} ${styles.skeletonCard}`} />
      ))}
    </div>
  );
}

export function PanelSkeleton({ height }: { height: number }) {
  return (
    <div
      className={`${styles.skeleton} ${styles.skeletonPanel}`}
      style={{ height }}
      aria-busy="true"
      aria-label="Loading"
    />
  );
}
