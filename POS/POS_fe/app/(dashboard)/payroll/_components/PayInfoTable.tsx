"use client";
// PayInfoTable (client): Payroll → Pay info, drawn with the shared
// DataTable (sortable headers, draggable widths, Staff column pinned).
// One row per active staff member; "Set pay info" / "Edit" opens a form
// under the row, "History (n)" lists every save. A person not set yet keeps
// every column ("—"), so the grid never breaks. The server checks
// everything again (savePayInfoAction → savePayInfo).
import { useState, useTransition } from "react";
import { useShopWords } from "@/components/shop/ShopWords";
import DataTable, { type DataColumn } from "@/components/table/DataTable";
import { formatPeso } from "@/lib/format";
import { dailyRate, FULL_NAME_MAX, moneyTyping, POSITION_MAX, type PayFields } from "@/lib/pay-info";
import { savePayInfoAction } from "../actions";
import styles from "./cutoff.module.css";

export type PayInfoRow = {
  staffId: string;
  /** The POS name (sign-in, cards) */
  name: string;
  /** null = not set yet */
  fields: PayFields | null;
  /** One line per save, newest first */
  history: string[];
};

type Draft = Record<keyof PayFields, string>;

const EMPTY: Draft = { fullName: "", position: "", monthlyRate: "", sss: "", philhealth: "", pagibig: "" };

const toDraft = (f: PayFields | null, name: string): Draft =>
  f
    ? {
        fullName: f.fullName,
        position: f.position,
        monthlyRate: String(f.monthlyRate),
        sss: String(f.sss),
        philhealth: String(f.philhealth),
        pagibig: String(f.pagibig),
      }
    : { ...EMPTY, fullName: name };

const DASH = "—";

/** A money column: amount, or "—" when not set (sorts not-set first) */
const moneyColumn = (key: keyof PayFields, label: string, value: (f: PayFields) => number): DataColumn<PayInfoRow> => ({
  key,
  label,
  width: 130,
  cell: (r) => (r.fields ? formatPeso(value(r.fields)) : DASH),
  sortValue: (r) => (r.fields ? value(r.fields) : -1),
});

export default function PayInfoTable({ rows }: { rows: PayInfoRow[] }) {
  const words = useShopWords();
  const [editing, setEditing] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const set = (field: keyof PayFields) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setDraft((d) => ({ ...d, [field]: e.target.value }));

  const moneyInput = (field: keyof PayFields, label: string) => (
    <label>
      <span className={styles.label}>{label}</span>
      <input
        className={styles.input}
        inputMode="decimal"
        autoComplete="off"
        required
        placeholder="0.00"
        value={draft[field]}
        // Only digits and one dot (2 decimals) get in; letters are dropped as typed
        onChange={(e) => setDraft((d) => ({ ...d, [field]: moneyTyping(e.target.value) }))}
      />
    </label>
  );

  const typedMonthly = Number(draft.monthlyRate);

  const columns: DataColumn<PayInfoRow>[] = [
    {
      key: "name",
      label: "Staff",
      width: 150,
      sortValue: (r) => r.name.toLowerCase(),
      cell: (r) => (
        <>
          {r.name}
          {r.history.length > 0 && (
            <button
              type="button"
              className={styles.linkButtonCentered}
              aria-expanded={showHistory === r.staffId}
              onClick={() => setShowHistory((v) => (v === r.staffId ? null : r.staffId))}
            >
              History ({r.history.length})
            </button>
          )}
        </>
      ),
    },
    {
      key: "fullName",
      label: "Full name (on payslip)",
      width: 200,
      sortValue: (r) => r.fields?.fullName.toLowerCase() ?? "",
      cell: (r) =>
        r.fields ? r.fields.fullName : <span className={`${styles.badge} ${styles.att_not_marked}`}>Not set yet</span>,
    },
    {
      key: "position",
      label: "Position",
      width: 170,
      sortValue: (r) => r.fields?.position.toLowerCase() ?? "",
      cell: (r) => r.fields?.position ?? DASH,
    },
    moneyColumn("monthlyRate", "Monthly rate", (f) => f.monthlyRate),
    { ...moneyColumn("monthlyRate", "Daily rate", (f) => dailyRate(f.monthlyRate)), key: "dailyRate" },
    moneyColumn("sss", "SSS", (f) => f.sss),
    moneyColumn("philhealth", "PhilHealth", (f) => f.philhealth),
    moneyColumn("pagibig", "Pag-IBIG", (f) => f.pagibig),
    {
      key: "edit",
      label: "Edit",
      hideLabel: true,
      width: 150,
      cell: (r) =>
        editing === r.staffId ? null : (
          <button
            type="button"
            className={`${styles.buttonSecondary} ${styles.rowButton}`}
            onClick={() => {
              setEditing(r.staffId);
              setDraft(toDraft(r.fields, r.name));
              setMessage(null);
            }}
          >
            {r.fields ? "Edit" : "Set pay info"}
          </button>
        ),
    },
  ];

  const editForm = (r: PayInfoRow) => (
    <form
      className={styles.payForm}
      onSubmit={(e) => {
        e.preventDefault();
        setMessage(null);
        startTransition(async () => {
          const result = await savePayInfoAction(r.staffId, draft);
          setMessage(result.ok ? { ok: true, text: result.message } : { ok: false, text: result.error });
          if (result.ok) setEditing(null);
        });
      }}
    >
      <label className={styles.payWide}>
        <span className={styles.label}>Full name (as printed on the payslip)</span>
        <input
          className={styles.input}
          required
          maxLength={FULL_NAME_MAX}
          value={draft.fullName}
          onChange={set("fullName")}
        />
      </label>
      <label className={styles.payWide}>
        <span className={styles.label}>Position</span>
        <input
          className={styles.input}
          required
          maxLength={POSITION_MAX}
          placeholder={`e.g. ${words.position}`}
          value={draft.position}
          onChange={set("position")}
        />
      </label>
      {moneyInput("monthlyRate", "Monthly rate (₱)")}
      {moneyInput("sss", "SSS a month (₱)")}
      {moneyInput("philhealth", "PhilHealth a month (₱)")}
      {moneyInput("pagibig", "Pag-IBIG a month (₱)")}
      <p className={styles.payNote}>
        {typedMonthly > 0
          ? `Daily rate: ${formatPeso(dailyRate(typedMonthly))} (monthly × 12 ÷ 313).`
          : "Type 0 for a deduction that doesn't apply."}
      </p>
      <div className={styles.payActions}>
        <button type="submit" className={styles.buttonPrimary} disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </button>
        <button type="button" className={styles.buttonSecondary} onClick={() => setEditing(null)}>
          Cancel
        </button>
      </div>
    </form>
  );

  return (
    <section className={styles.section} aria-label="Pay info">
      <h2 className={styles.title}>Pay info</h2>
      <p className={styles.hint}>
        Used for payslips. Only Super Admins can see this page. Amounts are monthly; SSS, PhilHealth and Pag-IBIG are
        the employee&apos;s share for the month. Daily rate = monthly rate × 12 ÷ 313, shown only for checking. Tap a
        heading to sort.
      </p>
      {message && (
        <p className={message.ok ? styles.done : styles.errorBox} role={message.ok ? "status" : "alert"}>
          {message.text}
        </p>
      )}
      <DataTable
        label="Pay info"
        columns={columns}
        rows={rows}
        rowKey={(r) => r.staffId}
        empty="There are no active staff yet."
        sortable
        initialSort={{ key: "name", dir: "asc" }}
        resizable
        pinFirst
        panel={(r) => {
          const history = showHistory === r.staffId;
          const form = editing === r.staffId;
          if (!history && !form) return null;
          return (
            <>
              {history && (
                <ul className={styles.closeHistory}>
                  {r.history.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              )}
              {form && editForm(r)}
            </>
          );
        }}
      />
    </section>
  );
}
