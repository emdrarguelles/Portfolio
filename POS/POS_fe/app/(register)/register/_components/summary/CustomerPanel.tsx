"use client";
// CustomerPanel (client): in the Order's place, like Saved Park.
//   - Search by name or phone (asked on the server, so the full customer
//     list never sits on the tablet). Empty search = most recently added.
//   - Tap a customer to link them to the order.
//   - A customer saved without a phone number: asks for it first, and saves
//     it to their details (decision 0050).
//   - New customer: name and phone (required), location, email, notes.
//     Saving adds them and links them straight away.
// Every result shows Orders and Total spent (paid, not refunded).
import { useEffect, useRef, useState, useTransition } from "react";
import { ArrowLeft, ChevronLeft, Footprints, Search, UserPlus } from "lucide-react";
import { useShopWords } from "@/components/shop/ShopWords";
import { customerPhoneProblem, customerRefOf } from "@/lib/cart";
import { checkCustomer, CUSTOMER_FIELD_MAX, customerRef, type Customer, type CustomerWithStats } from "@/lib/customers";
import LocationPicker from "@/components/customers/LocationPicker";
import { formatCount, formatPeso } from "@/lib/format";
import { addCustomerAction, addMissingPhoneAction, searchCustomersAction } from "../../actions";
import { isTouchScreen } from "@/lib/touch-keyboard";
import { useCart } from "../CartProvider";
import { useRegisterView } from "../RegisterView";
import FormField, { focusField } from "./FormField";
import styles from "../register.module.css";

const EMPTY_FORM = { name: "", phone: "", location: "", email: "", notes: "" };
type Form = typeof EMPTY_FORM;

const FIELDS: { key: keyof Form; label: string; placeholder?: string; type?: string; inputMode?: "tel" | "email" }[] = [
  { key: "name", label: "Name (required)" },
  { key: "phone", label: "Phone (required)", placeholder: "e.g. 0917 123 4567", type: "tel", inputMode: "tel" },
  { key: "location", label: "Location (optional)", placeholder: "e.g. Tower 2, unit 12B" },
  { key: "email", label: "Email (optional)", type: "email", inputMode: "email" },
  { key: "notes", label: "Notes (optional)" },
];

/** What linking needs to know about a customer */
type Linkable = Pick<Customer, "id" | "name" | "phone"> & { location?: string };

export default function CustomerPanel({ onShowItems }: { onShowItems: () => void }) {
  const words = useShopWords();
  const { state, dispatch } = useCart();
  const { show } = useRegisterView();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CustomerWithStats[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  // A customer with no phone number yet: asked for before they're linked.
  // Starts with the order's own customer if theirs is missing.
  const [missing, setMissing] = useState<Linkable | null>(() => {
    const linked = customerRefOf(state.customer);
    return linked && !linked.phone ? linked : null;
  });
  const [problem, setProblem] = useState<{ field: string; error: string } | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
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

  function link(customer: Linkable) {
    if (!customer.phone) {
      setForm(EMPTY_FORM);
      clearErrors();
      setMissing(customer);
      return;
    }
    dispatch({ type: "setCustomer", customer: customerRef({ ...customer, location: customer.location ?? "" }) });
    show({ name: "order" });
  }

  function clearErrors() {
    setError(null);
    setProblem(null);
  }

  /** Under its own box when it belongs to one, else above the button */
  function showProblem(p: { error: string; field?: string }) {
    if (p.field && p.field !== "location") {
      setProblem({ field: p.field, error: p.error });
      focusField(formRef.current, p.field);
    } else setError(p.error);
  }

  function backToSearch() {
    setAdding(false);
    setMissing(null);
    clearErrors();
  }

  function savePhone(customer: Linkable) {
    const bad = customerPhoneProblem(form.phone.trim());
    if (bad) {
      showProblem({ field: "phone", error: bad });
      return;
    }
    startTransition(async () => {
      const result = await addMissingPhoneAction(customer.id, form.phone);
      if (!result.ok) showProblem(result);
      else link(result.customer);
    });
  }

  function save() {
    const checked = checkCustomer(form);
    if (!checked.ok) {
      showProblem(checked);
      return;
    }
    startTransition(async () => {
      const result = await addCustomerAction(form);
      if (!result.ok) {
        showProblem(result);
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
        <h2 className={styles.summaryTitle}>{missing ? "Phone number" : adding ? "New customer" : "Customer"}</h2>
        <button
          type="button"
          className={styles.headerButton}
          onClick={() => (adding || missing ? backToSearch() : show({ name: "order" }))}
        >
          <ArrowLeft size={16} aria-hidden="true" />
          {adding || missing ? "Back to search" : "Back to order"}
        </button>
      </div>

      {missing ? (
        <form
          ref={formRef}
          noValidate
          className={styles.customerForm}
          onSubmit={(e) => {
            e.preventDefault();
            savePhone(missing);
          }}
        >
          <p className={styles.panelNote} style={{ margin: 0 }}>
            <strong>{missing.name}</strong> has no phone number yet. Ask for it, so the shop can call them. It is saved to
            their customer details.
          </p>
          <FormField
            name="phone"
            label="Phone (required)"
            type="tel"
            inputMode="tel"
            placeholder="e.g. 0917 123 4567"
            maxLength={CUSTOMER_FIELD_MAX.phone}
            autoFocus={!isTouchScreen()}
            value={form.phone}
            error={problem?.field === "phone" ? problem.error : null}
            onChange={(phone) => {
              setForm({ ...form, phone });
              clearErrors();
            }}
          />
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          <button type="submit" className={styles.buttonPrimary} disabled={pending}>
            {pending ? "Saving…" : "Save and add to order"}
          </button>
        </form>
      ) : adding ? (
        <form
          ref={formRef}
          noValidate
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
              <FormField
                key={f.key}
                name={f.key}
                label={f.label}
                type={f.type ?? "text"}
                inputMode={f.inputMode}
                maxLength={CUSTOMER_FIELD_MAX[f.key]}
                placeholder={f.key === "notes" ? `e.g. ${words.customerNote}` : f.placeholder}
                autoFocus={f.key === "name" && !isTouchScreen()}
                value={form[f.key]}
                error={problem?.field === f.key ? problem.error : null}
                onChange={(value) => {
                  setForm({ ...form, [f.key]: value });
                  clearErrors();
                }}
              />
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
              autoFocus={!isTouchScreen()} // tablet: the keyboard opens when the box is tapped
            />
          </div>
          <div className={styles.customerNew}>
            <button
              type="button"
              className={styles.buttonSecondary}
              onClick={() => show({ name: "walkIn" })}
            >
              <Footprints size={16} aria-hidden="true" />
              Walk-in
            </button>
            <button
              type="button"
              className={styles.buttonSecondary}
              onClick={() => {
                // Typed a name that wasn't found? Start the form with it.
                const typed = query.trim();
                setForm({ ...EMPTY_FORM, ...(/\d{3}/.test(typed) ? { phone: typed } : { name: typed }) });
                clearErrors();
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
                        {[c.phone || "No phone number yet", c.location].filter(Boolean).join(" · ")}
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
