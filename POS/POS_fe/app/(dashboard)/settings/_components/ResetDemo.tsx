"use client";
// ResetDemo (client): Settings → Demo → Reset demo data. Pick the type of
// shop (laundry, cafe, restaurant) and what to start with (test data or an
// empty shop), then it asks once more, resets the demo and signs everyone
// out. Changing the type always resets: old sales would point at items the
// new shop doesn't have.
// The server checks again: Super Admin, and the demo site only.
import { useState, useTransition } from "react";
import type { DemoStartWith } from "@/lib/demo";
import type { DemoShopType } from "@/lib/demo-shops";
import { resetDemoAction } from "../actions";
import styles from "./settings.module.css";

type ShopChoice = { type: DemoShopType; label: string; hint: string };

export default function ResetDemo({ now, shops }: { now: DemoShopType; shops: ShopChoice[] }) {
  const [type, setType] = useState<DemoShopType>(now);
  const [startWith, setStartWith] = useState<DemoStartWith>("testData");
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const shop = shops.find((s) => s.type === type)!;

  return (
    <section className={styles.card}>
      <h2 className={styles.sectionTitle}>Reset demo data</h2>
      <p className={styles.sectionHint}>
        Starts the demo over as the type of shop you pick, with its sample staff, branches, items and products.
        Everything else in the demo is deleted, and everyone is signed out. Sign in again with the same usernames and
        PIN.
      </p>
      <fieldset className={styles.choices} disabled={pending}>
        <legend>Type of shop</legend>
        {shops.map((s) => (
          <label key={s.type}>
            <input type="radio" name="shop" checked={type === s.type} onChange={() => setType(s.type)} />
            <span>
              {s.label}
              {s.type === now && " (showing now)"}
              <small>{s.hint}</small>
            </span>
          </label>
        ))}
      </fieldset>
      <fieldset className={styles.choices} disabled={pending}>
        <legend>Start with</legend>
        <label>
          <input
            type="radio"
            name="startWith"
            checked={startWith === "testData"}
            onChange={() => setStartWith("testData")}
          />
          <span>
            Test data
            <small>About two months of made-up sales, customers, clock-ins and requests, up to today.</small>
          </span>
        </label>
        <label>
          <input type="radio" name="startWith" checked={startWith === "empty"} onChange={() => setStartWith("empty")} />
          <span>
            Empty
            <small>No sales, customers or clock-ins yet, like a new shop on its first day.</small>
          </span>
        </label>
      </fieldset>
      {!asking ? (
        <button type="button" className={styles.buttonDanger} onClick={() => setAsking(true)}>
          Reset demo data
        </button>
      ) : (
        <div className={styles.branchActions}>
          <p className={styles.warning}>
            Delete everything in the demo and start again as a {shop.label.toLowerCase()},{" "}
            {startWith === "empty" ? "empty" : "with test data"}?
          </p>
          <button
            type="button"
            className={styles.buttonDanger}
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                setError(null);
                const result = await resetDemoAction(type, startWith);
                // On success the server sends everyone to the sign-in page
                if (result && !result.ok) setError(result.error);
              })
            }
          >
            {pending ? "Resetting…" : "Yes, reset everything"}
          </button>
          <button type="button" className={styles.button} disabled={pending} onClick={() => setAsking(false)}>
            Cancel
          </button>
        </div>
      )}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
