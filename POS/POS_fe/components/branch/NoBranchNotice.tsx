// NoBranchNotice: shown on the Register, Staff and Cash Drawer while this
// tablet has no branch (Settings → Branches; a cookie on each tablet).
// Nothing can be saved until then (the Server Actions refuse too, with
// NO_BRANCH_ERROR). Super Admins get a link to pick it; everyone else is
// told to ask one.
import Link from "next/link";
import styles from "./no-branch.module.css";

export default function NoBranchNotice({ isAdmin, what }: { isAdmin: boolean; what: string }) {
  return (
    <div className={styles.notice} role="status">
      <p className={styles.title}>This tablet has no branch yet</p>
      <p>
        {what} wait until this tablet is set to a branch, so everything is saved under the right one.
      </p>
      {isAdmin ? (
        <Link href="/settings/branches" className={styles.link}>
          Pick this tablet&apos;s branch in Settings → Branches
        </Link>
      ) : (
        <p>Ask a Super Admin to pick it in Settings → Branches on this tablet.</p>
      )}
    </div>
  );
}
