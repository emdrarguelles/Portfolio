"use client";
// CustomerPanel (client): in the Order's place, like Saved Park.
//   - Search by name or phone (asked on the server, so the full customer
//     list never sits on the tablet). Empty search = most recently added.
//   - Tap a customer to link them to the order.
//   - New customer: name (required), phone, location, email, notes. Saving
//     adds them and links them straight away.
// Every result shows Orders and Total spent (paid, not refunded).
import { useEffect, useState, useTransition } from "react";
import { ArrowLeft, ChevronLeft, Footprints, Search, UserPlus } from "lucide-react";
import { customerRefOf, WALK_IN } from "@/lib/cart";
import { checkCustomer, CUSTOMER_FIELD_MAX, customerRef, type Customer, type CustomerWithStats } from "@/lib/customers";
import LocationPicker from "@/components/customers/LocationPicker";
import { formatCount, formatPeso } from "@/lib/format";
import { addCustomerAction, searchCustomersAction } from "../../actions";
import { useCart } from "../CartProvider";
import { useRegisterView } from "../RegisterView";
import styles from "../register.module.css";

const EMPTY_FORM = { name: "", phone: "", location: "", email: "", notes: "" };
type Form = typeof EMPTY_FORM;

const FIELDS: { key: keyof Form; label: string; placeholder?: string; type?: string; inputMode?: "tel" | "email" }[] = [
  { key: "name", label: "Name" },
  { key: "phone", label: "Phone (optional)", placeholder: "e.g. 0917 123 4567", type: "tel", inputMode: "tel" },
  { key: "location", label: "Location (optional)", placeholder: "e.g. Tower 2, unit 12B" },
  { key: "email", label: "Email (optional)", type: "email", inputMode: "email" },
  { key: "notes", label: "Notes (optional)", placeholder: "e.g. Prefers no fabric conditioner" },
];

export default function CustomerPanel({ onShowItems }: { onShowItems: () => void }) {
  const { state, dispatch } = useCart();
  const { show } = useRegisterView();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CustomerWithStats[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState<Form>(EMPTY_FORM);
  const [pending, startTransition] = useTransition();

  // Ask the server a moment after typing stops
  useEffect(() => {
    let current = true;
    const timer = setTimeout(async () => {
      const result = await searchCustomersAction(query);
      if (!current) return;
      if (result.ok) {
        setResults(result.customers);
        setError(null);
      } else setError(result.error);
    }, 250);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [query]);

  function link(customer: Pick<Customer, "id" | "name" | "phone" | "location">) {
    dispatch({ type: "setCustomer", customer: customerRef(customer) });
    show({ name: "order" });
  }

  function save() {
    const checked = checkCustomer(form);
    if (!checked.ok) {
      setError(checked.error);
      return;
    }
    startTransition(async () => {
      const result = await addCustomerAction(form);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      link(result.customer);
    });
  }

  return (
    <>
      <div className={styles.summaryHeader}>
        <button type="button" className={styles.backToItems} onClick={onShowItems}>
          <ChevronLeft size={18} aria-hidden="true" />
          Back
        </button>
        <h2 className={styles.summaryTitle}>{adding ? "New customer" : "Customer"}</h2>
        <button
          type="button"
          className={styles.headerButton}
          onClick={() => (adding ? (setAdding(false), setError(null)) : show({ name: "order" }))}
        >
          <ArrowLeft size={16} aria-hidden="true" />
          {adding ? "Back to search" : "Back to order"}
        </button>
      </div>

      {adding ? (
        <form
          className={styles.customerForm}
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          {FIELDS.map((f) =>
            f.key === "location" ? (
              // Tower picker: RLC Tower 1–3 + unit → "T1 14C", or Other
              <div key={f.key}>
                <span className={styles.fieldLabel}>{f.label}</span>
                <LocationPicker
                  value={form.location}
                  inputClassName={styles.amountInput}
                  onChange={(location) => {
                    setForm({ ...form, location });
                    setError(null);
                  }}
                />
              </div>
            ) : (
            <label key={f.key}>
              <span className={styles.fieldLabel}>{f.label}</span>
              <input
                className={styles.amountInput}
                style={{ width: "100%" }}
                type={f.type ?? "text"}
                inputMode={f.inputMode}
                maxLength={CUSTOMER_FIELD_MAX[f.key]}
                autoComplete="off"
                placeholder={f.placeholder}
                autoFocus={f.key === "name"}
                value={form[f.key]}
                onChange={(e) => {
                  setForm({ ...form, [f.key]: e.target.value });
                  setError(null);
                }}
              />
            </label>
            ),
          )}
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          <button type="submit" className={styles.buttonPrimary} disabled={pending}>
            {pending ? "Saving…" : "Save and add to order"}
          </button>
        </form>
      ) : (
        <>
          <div className={styles.parkSearch} role="search">
            <Search size={16} className={styles.searchIcon} aria-hidden="true" />
            <input
              type="search"
              className={styles.searchInput}
              placeholder="Name or phone"
              aria-label="Search customers"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
            />
          </div>
          <div className={styles.customerNew}>
            <button
              type="button"
              className={styles.buttonSecondary}
              onClick={() => {
                dispatch({ type: "setCustomer", customer: WALK_IN });
                show({ name: "order" });
              }}
            >
              <Footprints size={16} aria-hidden="true" />
              Walk-in (no details)
            </button>
            <button
              type="button"
              className={styles.buttonSecondary}
              onClick={() => {
                // Typed a name that wasn't found? Start the form with it.
                const typed = query.trim();
                setForm({ ...EMPTY_FORM, ...(/\d{3}/.test(typed) ? { phone: typed } : { name: typed }) });
                setError(null);
                setAdding(true);
              }}
            >
              <UserPlus size={16} aria-hidden="true" />
              New customer
            </button>
          </div>

          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          {results === null ? (
            <p className={styles.emptyCart}>Loading…</p>
          ) : results.length === 0 ? (
            <p className={styles.emptyCart}>
              {query.trim() ? `No customer matches “${query.trim()}”. Use New customer to add them.` : "No customers yet. Use New customer to add one."}
            </p>
          ) : (
            <ul className={styles.parkList}>
              {!query.trim() && <li className={styles.panelNote}>Most recently added:</li>}
              {results.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    className={`${styles.customerCard} ${customerRefOf(state.customer)?.id === c.id ? styles.customerCardLinked : ""}`}
                    onClick={() => link(c)}
                  >
                    <span className={styles.customerWho}>
                      <span className={styles.cartLineName}>{c.name}</span>
                      <span className={styles.cartLineDetail}>
                        {[c.phone, c.location].filter(Boolean).join(" · ") || "No phone or location"}
                      </span>
                    </span>
                    <span className={styles.customerStats}>
                      {formatCount(c.orders)} order{c.orders === 1 ? "" : "s"}
                      <br />
                      {formatPeso(c.spent)} spent
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </>
  );
}
