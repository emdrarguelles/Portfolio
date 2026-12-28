"use client";
// AccessLevelForm (client): Settings → Access Level. A table of what each role may do:
// Super Admin always ticked (can't be changed); Branch Supervisor and
// Laundry Attendant ticked by a Super Admin, saved in one go. The last rows
// (Payroll and Pay info, Documents, Items, Settings) are Super Admin only
// and greyed out. Checked again on the server (lib/permissions.ts).
import { useState, useTransition } from "react";
import { useShopWords } from "@/components/shop/ShopWords";
import { ADMIN_ONLY_AREAS, GRANTED_ROLES, PERMISSIONS, type Grants, type Permission } from "@/lib/permissions";
import { saveGrantsAction } from "../actions";
import styles from "./settings.module.css";

type Message = { ok: boolean; text: string } | null;

const same = (a: Grants, b: Grants) => GRANTED_ROLES.every((r) => [...a[r]].sort().join() === [...b[r]].sort().join());

export default function AccessLevelForm({ grants, history }: { grants: Grants; history: string[] }) {
  const { roleLabel } = useShopWords();
  const [pending, startTransition] = useTransition();
  const [ticks, setTicks] = useState<Grants>(grants);
  const [message, setMessage] = useState<Message>(null);
  const [showHistory, setShowHistory] = useState(false);
  // After a save the page sends the saved ticks: start from them
  const [lastGrants, setLastGrants] = useState(grants);
  if (lastGrants !== grants) {
    setLastGrants(grants);
    setTicks(grants);
  }
  const changed = !same(ticks, grants);

  function toggle(role: (typeof GRANTED_ROLES)[number], key: Permission) {
    setTicks((t) => ({ ...t, [role]: t[role].includes(key) ? t[role].filter((k) => k !== key) : [...t[role], key] }));
  }

  function save() {
    setMessage(null);
    startTransition(async () => {
      const result = await saveGrantsAction(ticks);
      setMessage(result.ok ? { ok: true, text: result.message } : { ok: false, text: result.error });
    });
  }

  return (
    <section className={styles.section}>
      <h2 className={styles.sectionTitle}>Access Level</h2>
      <p className={styles.sectionHint}>
        What each role can do. A Super Admin can do everything, on every branch. Tick a box to let Branch Supervisors or{" "}
        {roleLabel.attendant}s do it too; a Branch Supervisor only ever sees their home branch. Everyone can use the
        Register, Cash Drawer, Transactions, clock in on Staff, and see Inventory stock and record a restock without a
        tick. Nothing changes until you press Save. Roles and home branches are set per person in Settings → Password
        &amp; PIN Codes.
      </p>

      <div className={styles.card}>
        <table className={styles.permTable}>
          <thead>
            <tr>
              <th scope="col">What they can do</th>
              <th scope="col">{roleLabel.admin}</th>
              {GRANTED_ROLES.map((r) => (
                <th key={r} scope="col">
                  {roleLabel[r]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {PERMISSIONS.map((p) => (
              <tr key={p.key}>
                <th scope="row">{p.label}</th>
                {/* Phones: each row is a card; the role name shows beside its tick (permRole) */}
                <td>
                  <label className={styles.permTick}>
                    <input type="checkbox" checked disabled aria-label={`${roleLabel.admin}: ${p.label} (always)`} />
                    <span className={styles.permRole} aria-hidden="true">
                      {roleLabel.admin}
                    </span>
                  </label>
                </td>
                {GRANTED_ROLES.map((r) => (
                  <td key={r}>
                    <label className={styles.permTick}>
                      <input
                        type="checkbox"
                        disabled={pending}
                        checked={ticks[r].includes(p.key)}
                        aria-label={`${roleLabel[r]}: ${p.label}`}
                        onChange={() => toggle(r, p.key)}
                      />
                      <span className={styles.permRole} aria-hidden="true">
                        {roleLabel[r]}
                      </span>
                    </label>
                  </td>
                ))}
              </tr>
            ))}
            {ADMIN_ONLY_AREAS.map((area) => (
              <tr key={area} className={styles.permAdminOnly}>
                <th scope="row">{area} (Super Admin only)</th>
                <td>
                  <label className={styles.permTick}>
                    <input type="checkbox" checked disabled aria-label={`${roleLabel.admin}: ${area} (always)`} />
                    <span className={styles.permRole} aria-hidden="true">
                      {roleLabel.admin}
                    </span>
                  </label>
                </td>
                {GRANTED_ROLES.map((r) => (
                  <td key={r}>
                    <label className={styles.permTick}>
                      <input
                        type="checkbox"
                        checked={false}
                        disabled
                        aria-label={`${roleLabel[r]}: ${area} (not allowed)`}
                      />
                      <span className={styles.permRole} aria-hidden="true">
                        {roleLabel[r]}
                      </span>
                    </label>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>

        <div className={styles.branchActions}>
          <span />
          <button type="button" className={styles.buttonPrimary} disabled={pending || !changed} onClick={save}>
            {pending ? "Saving…" : "Save"}
          </button>
        </div>
        {message && (
          <p className={message.ok ? styles.done : styles.error} role={message.ok ? "status" : "alert"}>
            {message.text}
          </p>
        )}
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
