// Shown by Next.js while /dashboard itself is loading, e.g. right after
// clicking "Dashboard" in the sidebar. Same shapes as the real page, so
// nothing jumps when it arrives.
//
// Once the page shell is ready, the <Suspense> boundaries in page.tsx take
// over and show their own skeletons for the parts still loading.
import PageTitle from "@/components/header/PageTitle";
import { PanelSkeleton, StatsSkeleton } from "./_components/Skeletons";
import styles from "./page.module.css";

export default function Loading() {
  return (
    <>
      <PageTitle title="Dashboard" />
      <div className={styles.greetingTop}>
        <PanelSkeleton height={32} />
      </div>
      <StatsSkeleton />
      <div className={styles.greetingRow}>
        <PanelSkeleton height={40} />
      </div>
      <div className={styles.bottomRow}>
        <PanelSkeleton height={420} />
        <PanelSkeleton height={240} />
      </div>
    </>
  );
}
