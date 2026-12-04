"use client";
// DateRangePicker (client): two native date inputs that write the range to
// the URL as ?from=YYYY-MM-DD&to=YYYY-MM-DD. The page reads the URL and
// fetches again, so the URL is the single source of truth: refresh, Back,
// and bookmarks all keep the chosen range.
//
// Other URL params (like ?view=daily) are kept as they are, except ?page,
// which goes back to 1.
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import styles from "./DateRangePicker.module.css";

type DateRangePickerProps = {
  /** The range the page is showing now (already checked by the page) */
  from: string;
  to: string;
  /** Latest date that can be picked, usually today */
  max?: string;
  legend?: string;
};

export default function DateRangePicker({
  from,
  to,
  max,
  legend = "Date Filter",
}: DateRangePickerProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function update(key: "from" | "to", value: string) {
    if (!value) return; // the input was cleared; keep the current range
    const params = new URLSearchParams(searchParams.toString());
    params.set(key, value);
    // New dates = a new list, so go back to its first page (Transactions)
    params.delete("page");
    // replace, not push: changing a date shouldn't add a Back-button step
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  return (
    <fieldset className={styles.picker}>
      <legend className={styles.legend}>{legend}</legend>
      <label className={styles.field}>
        From
        <input
          type="date"
          className={styles.input}
          value={from}
          max={to}
          onChange={(e) => update("from", e.target.value)}
        />
      </label>
      <span className={styles.dash} aria-hidden="true">
        –
      </span>
      <label className={styles.field}>
        To
        <input
          type="date"
          className={styles.input}
          value={to}
          min={from}
          max={max}
          onChange={(e) => update("to", e.target.value)}
        />
      </label>
    </fieldset>
  );
}
