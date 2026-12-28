"use client";
// ColumnSearchRow (client): the search boxes under the column headings.
// They write to the URL (?receipt=…&method=…&staff=…&item=…&notes=…) and the page
// filters on the server. Typing waits 400ms after the last key before
// updating, so the page doesn't reload on every letter.
// On phones (Transactions cards) the row is hidden behind a Search button
// in its first cell; the boxes then stack, each with its label (data-label).
// It starts open while a search is active.
import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useShopWords } from "@/components/shop/ShopWords";
import styles from "./transactions.module.css";

type SearchValues = {
  receipt: string;
  method: string;
  staff: string;
  item: string;
  notes: string;
};

const TYPING_DELAY_MS = 400;

// staffNames: everyone, including deactivated staff, so their past sales
// can still be found.
export default function ColumnSearchRow({
  values,
  staffNames,
  methods,
  extraColumn = false,
}: {
  values: SearchValues;
  staffNames: string[];
  /** Every payment method (on or off, so old sales can be found), names now */
  methods: { id: string; name: string }[];
  /** All branches: an empty cell under the Branch heading */
  extraColumn?: boolean;
}) {
  const words = useShopWords();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [receipt, setReceipt] = useState(values.receipt);
  const [item, setItem] = useState(values.item);
  const [notes, setNotes] = useState(values.notes);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Phones: the boxes show after tapping Search (open from the start while searching)
  const [open, setOpen] = useState(Object.values(values).some((v) => v.trim() !== ""));

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  function update(key: keyof SearchValues, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value.trim()) params.set(key, value.trim());
    else params.delete(key);
    params.delete("page"); // a new search starts on page 1
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  function updateAfterTyping(key: keyof SearchValues, value: string) {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => update(key, value), TYPING_DELAY_MS);
  }

  return (
    <tr className={styles.searchRow} data-open={open ? "true" : "false"}>
      <th className={styles.searchToggleCell}>
        <button type="button" className={styles.searchToggle} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <Search size={16} aria-hidden="true" />
          Search
        </button>
      </th>
      <th data-label="Receipt No.">
        <input
          className={styles.searchInput}
          inputMode="numeric"
          placeholder="Receipt no."
          aria-label="Search receipt number"
          value={receipt}
          onChange={(e) => {
            setReceipt(e.target.value);
            updateAfterTyping("receipt", e.target.value);
          }}
        />
      </th>
      <th />
      <th data-label="Customer or notes">
        <input
          className={styles.searchInput}
          placeholder="Notes or customer"
          aria-label="Search notes or customer name"
          value={notes}
          onChange={(e) => {
            setNotes(e.target.value);
            updateAfterTyping("notes", e.target.value);
          }}
        />
      </th>
      <th data-label="Items">
        <input
          className={styles.searchInput}
          placeholder={`Item, e.g. ${words.soldItem}`}
          aria-label="Search item"
          value={item}
          onChange={(e) => {
            setItem(e.target.value);
            updateAfterTyping("item", e.target.value);
          }}
        />
      </th>
      <th />
      <th data-label="Method">
        <select
          className={styles.searchInput}
          aria-label="Filter by payment method"
          defaultValue={values.method}
          onChange={(e) => update("method", e.target.value)}
        >
          <option value="">All</option>
          {methods.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </th>
      <th data-label="Staff">
        <select
          className={styles.searchInput}
          aria-label="Filter by staff"
          defaultValue={values.staff}
          onChange={(e) => update("staff", e.target.value)}
        >
          <option value="">All</option>
          {staffNames.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </th>
      <th />
      {extraColumn && <th />}
    </tr>
  );
}
