// NoBranchNotice: shown on the Register, Staff and Cash Drawer while this
// tablet has no branch (Settings → Branches; a cookie on each tablet).
// Nothing can be saved until then (the Server Actions refuse too, with
// NO_BRANCH_ERROR). Managers get a link to pick it; cashiers are told to
// ask one.
import Link from "next/link";
import styles from "./no-branch.module.css";

export default function NoBranchNotice({ isManager, what }: { isManager: boolean; what: string }) {
  return (
    <div className={styles.notice} role="status">
      <p className={styles.title}>This tablet has no branch yet</p>
      <p>
        {what} wait until this tablet is set to a branch, so everything is saved under the right one.
      </p>
      {isManager ? (
        <Link href="/settings/branches" className={styles.link}>
          Pick this tablet&apos;s branch in Settings → Branches
        </Link>
      ) : (
        <p>Ask a manager to pick it in Settings → Branches on this tablet.</p>
      )}
    </div>
  );
}
