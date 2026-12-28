"use client";
// ReceiptSettingsForm (client): Settings → Receipts. Logo (the dark
// receipt logo, fixed for now), the names from Business Details (shown,
// changed there), tax type, notice, receipt
// message, with a preview of a receipt as it will print. One Save; checked
// again on the server (lib/receipt-settings.ts). History (n), newest first.
import { useState, useTransition } from "react";
import Link from "next/link";
import Image from "next/image";
import { SlipBottom, SlipRow, SlipTitle, SlipTop } from "@/components/receipts/SlipBrand";
import receiptStyles from "@/components/receipts/receipt.module.css";
import {
  isTaxType,
  MESSAGE_LINES_MAX,
  messageLines,
  NOTICE_LINES_MAX,
  noticeLines,
  receiptHeader,
  slipNames,
  TAX_TYPE_TEXT,
  TAX_TYPES,
  type ReceiptSettings,
  type TaxType,
} from "@/lib/receipt-settings";
import { saveReceiptSettingsAction } from "../actions";
import styles from "./settings.module.css";

type ReceiptSettingsFormProps = {
  settings: ReceiptSettings;
  /** The black-only logo (lib/brand.ts) */
  logo: string;
  /** From Business Details ("" / [] = not filled in) */
  businessName: string;
  tradingName: string;
  address: string[];
  /** Ready-made lines, newest first */
  history: string[];
};

export default function ReceiptSettingsForm({
  settings,
  logo,
  businessName,
  tradingName,
  address,
  history,
}: ReceiptSettingsFormProps) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  const [taxType, setTaxType] = useState<TaxType>(settings.taxType);
  const [notice, setNotice] = useState(settings.notice.join("\n"));
  const [receiptMessage, setReceiptMessage] = useState(settings.message.join("\n"));

  const names = slipNames({ name: businessName, tradingName });

  // Preview: the same tidying the server does (noticeLines, messageLines)
  const preview = receiptHeader(
    { name: businessName, tradingName, address },
    {
      taxType,
      notice: noticeLines(notice),
      message: messageLines(receiptMessage),
    },
    [],
    logo,
  );

  function save(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    startTransition(async () => {
      const result = await saveReceiptSettingsAction({ taxType, notice, message: receiptMessage });
      setMessage(result.ok ? { ok: true, text: result.message } : { ok: false, text: result.error });
    });
  }

  return (
    <section className={styles.section}>
      <h2 className={styles.sectionTitle}>Receipts</h2>
      <p className={styles.sectionHint}>
        What receipts and claim slips print above and below the sale (the names and address come from Business Details).
        They always use what is saved now, also when an older receipt is opened or printed again.
      </p>

      <div className={styles.receiptLayout}>
        <form className={styles.card} onSubmit={save}>
          <div className={styles.detailsForm}>
            <div>
              <span className={styles.label}>Logo</span>
              <div className={styles.logoBox}>
                <Image src={logo} alt="The logo printed on receipts" width={64} height={64} />
                <span className={styles.fieldHint}>
                  Receipts print the dark logo (made for black-only printing). Changing it comes later.
                </span>
              </div>
            </div>

            <div>
              <span className={styles.label}>Names (from Business Details)</span>
              {businessName ? (
                <p className={styles.readOnly}>
                  {names.ownerName ? (
                    <>
                      {names.businessName}, then &quot;Owned and Operated By&quot; {names.ownerName}
                    </>
                  ) : (
                    <>{names.businessName} (no trading name, so no &quot;Owned and Operated By&quot; lines)</>
                  )}{" "}
                  <Link href="/settings/business-details" className={styles.inlineLink}>
                    Change in Business Details
                  </Link>
                </p>
              ) : (
                <p className={styles.warning}>
                  No registered business name yet, so receipts show no name.{" "}
                  <Link href="/settings/business-details" className={styles.inlineLink}>
                    Add it in Business Details
                  </Link>
                </p>
              )}
            </div>

            <label className={styles.field}>
              <span className={styles.label}>Tax type</span>
              <select
                className={styles.input}
                value={taxType}
                onChange={(e) => {
                  if (isTaxType(e.target.value)) setTaxType(e.target.value);
                }}
              >
                {TAX_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {TAX_TYPE_TEXT[t]}
                  </option>
                ))}
              </select>
            </label>

            <label className={styles.field}>
              <span className={styles.label}>
                Notice (under the dashed line, up to {NOTICE_LINES_MAX} lines; a blank line leaves a gap; leave empty
                for none)
              </span>
              <textarea
                className={styles.textarea}
                rows={NOTICE_LINES_MAX}
                value={notice}
                onChange={(e) => setNotice(e.target.value)}
              />
            </label>

            <label className={styles.field}>
              <span className={styles.label}>
                Receipt message (printed at the bottom, up to {MESSAGE_LINES_MAX} lines; leave empty for none)
              </span>
              <textarea
                className={styles.textarea}
                rows={MESSAGE_LINES_MAX}
                value={receiptMessage}
                onChange={(e) => setReceiptMessage(e.target.value)}
              />
            </label>

            <div>
              <button type="submit" className={styles.buttonPrimary} disabled={pending}>
                {pending ? "Saving…" : "Save receipt details"}
              </button>
            </div>
          </div>

          {message && (
            <p className={message.ok ? styles.done : styles.error} role={message.ok ? "status" : "alert"}>
              {message.text}
            </p>
          )}
        </form>

        <div>
          <span className={styles.label}>Preview (a receipt; the sale part is an example)</span>
          <div className={receiptStyles.slip} aria-label="Receipt preview">
            <SlipTop header={preview} branchName="Branch name" />
            <SlipTitle>RECEIPT</SlipTitle>
            <p className={styles.previewGap}>… time, cashier, order lines …</p>
            <SlipRow label="TOTAL" value="240.00" strong />
            <SlipBottom header={preview} />
          </div>
        </div>
      </div>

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
