"use client";
// BranchPicker (client, managers only): which branch the Cash Drawer,
// Dashboard or Transactions shows. Writes ?branch=<id>|all to the URL, like
// DateRangePicker writes the dates; the page reads it again (rules:
// lib/branch-view.ts). Other URL params are kept, except ?page, which goes
// back to 1. Cashiers get no picker: they always see this tablet's branch.
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import styles from "./DateRangePicker.module.css";

type BranchPickerProps = {
  /** The branch the page shows now: an id, or "all" */
  value: string;
  options: { value: string; label: string }[];
};

export default function BranchPicker({ value, options }: BranchPickerProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function update(next: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("branch", next);
    params.delete("page");
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  return (
    <fieldset className={styles.picker}>
      <legend className={styles.legend}>Branch</legend>
      <label className={styles.field}>
        Showing
        <select className={styles.input} value={value} onChange={(e) => update(e.target.value)}>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
    </fieldset>
  );
}
