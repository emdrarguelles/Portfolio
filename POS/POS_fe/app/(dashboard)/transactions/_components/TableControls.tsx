"use client";
// TableControls (client): "11–20 of 43", Previous / Next, rows per page.
// All of it lives in the URL (?page=2&size=25), so Back and refresh keep it.
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { PAGE_SIZES } from "@/lib/transactions";
import styles from "./transactions.module.css";

type TableControlsProps = {
  page: number;
  pageCount: number;
  total: number;
  size: number;
};

export default function TableControls({ page, pageCount, total, size }: TableControlsProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function hrefFor(changes: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value === null) params.delete(key);
      else params.set(key, value);
    }
    return `${pathname}?${params.toString()}`;
  }

  const first = total === 0 ? 0 : (page - 1) * size + 1;
  const last = Math.min(page * size, total);

  return (
    <div className={styles.controls}>
      <span>{total === 0 ? "No sales" : `${first}–${last} of ${total} ${total === 1 ? "sale" : "sales"}`}</span>

      <div className={styles.pager}>
        <label>
          Rows per page{" "}
          <select
            className={styles.select}
            value={size}
            onChange={(e) => router.replace(hrefFor({ size: e.target.value, page: null }), { scroll: false })}
          >
            {PAGE_SIZES.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>

        {page > 1 ? (
          <Link href={hrefFor({ page: String(page - 1) })} className={styles.pageLink} scroll={false}>
            Previous
          </Link>
        ) : (
          <span className={styles.pageLinkDisabled} aria-disabled="true">
            Previous
          </span>
        )}
        <span>
          Page {page} of {pageCount}
        </span>
        {page < pageCount ? (
          <Link href={hrefFor({ page: String(page + 1) })} className={styles.pageLink} scroll={false}>
            Next
          </Link>
        ) : (
          <span className={styles.pageLinkDisabled} aria-disabled="true">
            Next
          </span>
        )}
      </div>
    </div>
  );
}
