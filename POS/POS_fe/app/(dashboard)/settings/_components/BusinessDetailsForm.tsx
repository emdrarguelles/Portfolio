"use client";
// BusinessDetailsForm (client): Settings → Business Details. Trading name
// (receipts only; optional), registered business name, TIN, address (one printed line per line), the two payslip signatories,
// and contact details (email, phone, contact person; saved, not printed
// yet). One Save; every value is checked again on the server
// (lib/company.ts). History (n) lists who changed what, newest first.
import { useState, useTransition } from "react";
import { useShopWords } from "@/components/shop/ShopWords";
import { ADDRESS_LINES_MAX, BUSINESS_MAX, type BusinessDetails } from "@/lib/company";
import { saveBusinessDetailsAction } from "../actions";
import styles from "./settings.module.css";

type BusinessDetailsFormProps = {
  details: BusinessDetails;
  /** Ready-made lines, newest first: "Dec 4, 2026, 2:05 PM, Ana: TIN: … → …" */
  history: string[];
};

export default function BusinessDetailsForm({ details, history }: BusinessDetailsFormProps) {
  const words = useShopWords();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  const [tradingName, setTradingName] = useState(details.tradingName);
  const [name, setName] = useState(details.name);
  const [tin, setTin] = useState(details.tin);
  const [address, setAddress] = useState(details.address.join("\n"));
  const [signatory1, setSignatory1] = useState(details.signatories[0] ?? "");
  const [signatory2, setSignatory2] = useState(details.signatories[1] ?? "");
  const [email, setEmail] = useState(details.email);
  const [phone, setPhone] = useState(details.phone);
  const [contactPerson, setContactPerson] = useState(details.contactPerson);

  function save(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    startTransition(async () => {
      const result = await saveBusinessDetailsAction({
        name,
        tradingName,
        tin,
        address,
        signatory1,
        signatory2,
        email,
        phone,
        contactPerson,
      });
      setMessage(result.ok ? { ok: true, text: result.message } : { ok: false, text: result.error });
    });
  }

  return (
    <section className={styles.section}>
      <h2 className={styles.sectionTitle}>Business Details</h2>
      <p className={styles.sectionHint}>
        Receipts and claim slips print the trading name, with &quot;Owned and Operated By&quot; and the registered
        business name under it. Payslips and documents (13th Month, Last Payslip) print the registered business name,
        TIN, address and signatories saved here. They always use what is saved now, also when an older payslip is viewed
        or printed again.
      </p>

      <form className={styles.card} onSubmit={save}>
        <div className={styles.detailsForm}>
          <h3 className={styles.formGroup}>Printed on receipts and claim slips</h3>

          <label className={styles.field}>
            <span className={styles.label}>Trading name (optional; the name on your logo and signs)</span>
            <input
              className={styles.input}
              value={tradingName}
              maxLength={BUSINESS_MAX.tradingName}
              placeholder={`e.g. ${words.tradingName}`}
              onChange={(e) => setTradingName(e.target.value)}
            />
          </label>
          <p className={styles.fieldHint}>
            Printed at the top of receipts. Leave it empty if you trade under the registered business name; receipts
            then print that name only.
          </p>

          <h3 className={styles.formGroup}>Printed on payslips and documents</h3>

          <label className={styles.field}>
            <span className={styles.label}>Registered business name (as registered with BIR / DTI / SEC)</span>
            <input
              className={styles.input}
              value={name}
              maxLength={BUSINESS_MAX.name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>

          <label className={styles.field}>
            <span className={styles.label}>TIN with branch code (e.g. 123-456-789-000 or 123-456-789-00000)</span>
            <input
              className={styles.input}
              value={tin}
              maxLength={BUSINESS_MAX.tin}
              inputMode="numeric"
              autoComplete="off"
              onChange={(e) => setTin(e.target.value)}
            />
          </label>

          <label className={styles.field}>
            <span className={styles.label}>Address (one line per printed line, up to {ADDRESS_LINES_MAX} lines)</span>
            <textarea
              className={styles.textarea}
              rows={ADDRESS_LINES_MAX}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </label>

          <div className={styles.fieldPair}>
            <label className={styles.field}>
              <span className={styles.label}>Signatory 1 (full name)</span>
              <input
                className={styles.input}
                value={signatory1}
                maxLength={BUSINESS_MAX.signatory}
                onChange={(e) => setSignatory1(e.target.value)}
              />
            </label>
            <label className={styles.field}>
              <span className={styles.label}>Signatory 2 (full name)</span>
              <input
                className={styles.input}
                value={signatory2}
                maxLength={BUSINESS_MAX.signatory}
                onChange={(e) => setSignatory2(e.target.value)}
              />
            </label>
          </div>
          <p className={styles.fieldHint}>
            Printed under &quot;Prepared and Authorized by&quot;, over &quot;(Signature over Printed Name)&quot;.
          </p>

          <h3 className={styles.formGroup}>Contact (saved here, not printed yet)</h3>

          <div className={styles.fieldPair}>
            <label className={styles.field}>
              <span className={styles.label}>Email (optional)</span>
              <input
                className={styles.input}
                type="email"
                value={email}
                maxLength={BUSINESS_MAX.email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label className={styles.field}>
              <span className={styles.label}>Phone (optional, e.g. 0917 123 4567)</span>
              <input
                className={styles.input}
                type="tel"
                value={phone}
                maxLength={BUSINESS_MAX.phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </label>
          </div>

          <label className={styles.field}>
            <span className={styles.label}>Contact person (optional)</span>
            <input
              className={styles.input}
              value={contactPerson}
              maxLength={BUSINESS_MAX.contactPerson}
              onChange={(e) => setContactPerson(e.target.value)}
            />
          </label>

          <div>
            <button type="submit" className={styles.buttonPrimary} disabled={pending}>
              {pending ? "Saving…" : "Save details"}
            </button>
          </div>
        </div>

        {message && (
          <p className={message.ok ? styles.done : styles.error} role={message.ok ? "status" : "alert"}>
            {message.text}
          </p>
        )}
      </form>

      {history.length > 0 && (
        <>
          <button
            type="button"
            className={styles.linkButton}
            aria-expanded={showHistory}
            onClick={() => setShowHistory((v) => !v)}
          >
            History ({history.length})
          </button>
          {showHistory && (
            <ul className={styles.history}>
              {history.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
