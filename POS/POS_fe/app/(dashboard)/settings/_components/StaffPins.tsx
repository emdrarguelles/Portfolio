"use client";
// StaffPins (client): Settings → Password & PIN Codes → Staff PINs.
// Add staff, edit name, username, role and home branch (Branch Supervisor
// and Laundry Attendant; Super Admin has none), reset a PIN, deactivate or
// reactivate. PINs are never shown: they're stored scrambled, so a forgotten
// PIN is replaced with Reset PIN. Every change is checked again on the server.
import { useState, useTransition } from "react";
import { useShopWords } from "@/components/shop/ShopWords";
import {
  hasHomeBranch,
  pinProblem,
  ROLES,
  STAFF_NAME_MAX,
  tidyUsername,
  USERNAME_MAX,
  usernameProblem,
  type Role,
  type StaffAccount,
} from "@/lib/staff-rules";
import { addStaffAction, resetPinAction, updateStaffAction, type SettingsResult } from "../actions";
import styles from "./settings.module.css";

const digits = (v: string) => v.replace(/\D/g, "").slice(0, 4);

type Editing = { id: string; mode: "edit" | "pin" } | null;

type BranchChoice = { id: number; name: string; hidden?: boolean };

/** Home branch choices: shown branches, plus the person's current one if it was hidden since */
function HomeBranchSelect({
  branches,
  value,
  current,
  onChange,
}: {
  branches: BranchChoice[];
  value: string;
  current: number | null;
  onChange: (v: string) => void;
}) {
  return (
    <select className={styles.input} aria-label="Home branch" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Pick a home branch</option>
      {branches
        .filter((b) => !b.hidden || b.id === current)
        .map((b) => (
          <option key={b.id} value={b.id}>
            {b.name}
            {b.hidden ? " (hidden)" : ""}
          </option>
        ))}
    </select>
  );
}

export default function StaffPins({
  staff,
  currentId,
  branches,
}: {
  staff: StaffAccount[];
  currentId: string;
  branches: BranchChoice[];
}) {
  const { roleLabel } = useShopWords();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [editing, setEditing] = useState<Editing>(null);

  // Add form
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [role, setRole] = useState<Role>("attendant");
  const [home, setHome] = useState("");
  const [pin, setPin] = useState("");
  const [confirm, setConfirm] = useState("");

  // Row edit form
  const [editName, setEditName] = useState("");
  const [editUsername, setEditUsername] = useState("");
  const [editRole, setEditRole] = useState<Role>("attendant");
  const [editHome, setEditHome] = useState("");
  const [newPin, setNewPin] = useState("");
  const [newConfirm, setNewConfirm] = useState("");

  function run(action: () => Promise<SettingsResult>, after?: () => void) {
    setMessage(null);
    startTransition(async () => {
      const result = await action();
      setMessage(result.ok ? { ok: true, text: result.message } : { ok: false, text: result.error });
      if (result.ok) after?.();
    });
  }

  function add(e: React.FormEvent) {
    e.preventDefault();
    const issue =
      usernameProblem(tidyUsername(username)) ??
      (hasHomeBranch(role) && !home ? "Pick a home branch." : null) ??
      pinProblem(pin) ??
      (pin !== confirm ? "The two PINs don't match." : null);
    if (issue) {
      setMessage({ ok: false, text: issue });
      return;
    }
    run(
      () => addStaffAction(name, username, role, hasHomeBranch(role) ? Number(home) : null, pin, confirm),
      () => {
        setName("");
        setUsername("");
        setPin("");
        setConfirm("");
        setRole("attendant");
        setHome("");
      },
    );
  }

  function startEdit(person: StaffAccount, mode: "edit" | "pin") {
    setEditing({ id: person.id, mode });
    setEditName(person.name);
    setEditUsername(person.username);
    setEditRole(person.role);
    setEditHome(person.homeBranchId === null ? "" : String(person.homeBranchId));
    setNewPin("");
    setNewConfirm("");
    setMessage(null);
  }

  return (
    <section className={styles.section}>
      <h2 className={styles.sectionTitle}>Staff PINs</h2>
      <p className={styles.sectionHint}>
        Each person signs in with their username and 4-digit PIN (it can&apos;t start with 0). At the Register, Switch
        still lists names: tap yours, then enter the same PIN. The same PIN will also clock them in and out on the Staff
        page, at their home branch only. Super Admins can open everything on every branch. Branch Supervisors and{" "}
        {roleLabel.attendant}s can use the Register, Cash Drawer, Transactions and Staff, plus what is ticked for their
        role in Settings → Access Level; a Branch Supervisor sees only their home branch.
      </p>

      <form className={`${styles.card} ${styles.addForm}`} onSubmit={add}>
        <label>
          <span className={styles.label}>Staff name</span>
          <input
            className={styles.input}
            maxLength={STAFF_NAME_MAX}
            autoComplete="off"
            placeholder="e.g. Juan Dela Cruz"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label>
          <span className={styles.label}>Username</span>
          <input
            className={styles.input}
            maxLength={USERNAME_MAX}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="e.g. juan.c"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </label>
        <label>
          <span className={styles.label}>Role</span>
          <select className={styles.input} value={role} onChange={(e) => setRole(e.target.value as Role)}>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {roleLabel[r]}
              </option>
            ))}
          </select>
        </label>
        {hasHomeBranch(role) && (
          <label>
            <span className={styles.label}>Home branch</span>
            <HomeBranchSelect branches={branches} value={home} current={null} onChange={setHome} />
          </label>
        )}
        <label>
          <span className={styles.label}>PIN</span>
          <input
            type="password"
            className={`${styles.input} ${styles.pinInput}`}
            inputMode="numeric"
            autoComplete="off"
            value={pin}
            onChange={(e) => setPin(digits(e.target.value))}
          />
        </label>
        <label>
          <span className={styles.label}>PIN again</span>
          <input
            type="password"
            className={`${styles.input} ${styles.pinInput}`}
            inputMode="numeric"
            autoComplete="off"
            value={confirm}
            onChange={(e) => setConfirm(digits(e.target.value))}
          />
        </label>
        <button type="submit" className={styles.buttonPrimary} disabled={pending}>
          Add
        </button>
      </form>

      {message && (
        <p className={message.ok ? styles.done : styles.error} role={message.ok ? "status" : "alert"}>
          {message.text}
        </p>
      )}

      <div className={styles.card}>
        <ul className={styles.staffList}>
          {staff.map((person) => {
            const isEditing = editing?.id === person.id;
            return (
              <li key={person.id} className={`${styles.staffRow} ${person.active ? "" : styles.inactive}`}>
                <span className={styles.staffName}>
                  {person.name}
                  {person.id === currentId && <span className={styles.you}>(you)</span>}
                  <span className={styles.username}>Username: {person.username}</span>
                  {person.active && hasHomeBranch(person.role) && (
                    <span className={styles.username}>
                      {person.homeBranchId === null
                        ? "No home branch yet (shows on every branch's Staff page until one is picked)"
                        : `Home branch: ${branches.find((b) => b.id === person.homeBranchId)?.name ?? `Branch ${person.homeBranchId}`}`}
                    </span>
                  )}
                </span>
                <span
                  className={`${styles.badge} ${
                    !person.active
                      ? styles.badgeOff
                      : person.role === "admin"
                        ? styles.badgeManager
                        : person.role === "supervisor"
                          ? styles.badgeSupervisor
                          : styles.badgeCashier
                  }`}
                >
                  {person.active ? roleLabel[person.role] : "Deactivated"}
                </span>

                {person.active && (
                  <>
                    <button type="button" className={styles.button} onClick={() => startEdit(person, "edit")}>
                      Edit
                    </button>
                    <button type="button" className={styles.button} onClick={() => startEdit(person, "pin")}>
                      Reset PIN
                    </button>
                  </>
                )}
                {person.id !== currentId && (
                  <button
                    type="button"
                    className={person.active ? styles.buttonDanger : styles.button}
                    disabled={pending}
                    onClick={() => {
                      if (
                        person.active &&
                        !window.confirm(
                          `Deactivate ${person.name}? They're signed out and can't sign in until reactivated. Their past sales stay.`,
                        )
                      ) {
                        return;
                      }
                      run(() => updateStaffAction(person.id, { active: !person.active }));
                    }}
                  >
                    {person.active ? "Deactivate" : "Reactivate"}
                  </button>
                )}

                {isEditing && editing.mode === "edit" && (
                  <form
                    className={styles.rowEdit}
                    onSubmit={(e) => {
                      e.preventDefault();
                      const issue = usernameProblem(tidyUsername(editUsername));
                      if (issue) {
                        setMessage({ ok: false, text: issue });
                        return;
                      }
                      run(
                        () =>
                          updateStaffAction(person.id, {
                            name: editName,
                            username: editUsername,
                            role: editRole,
                            homeBranchId: hasHomeBranch(editRole) ? editHome : null,
                          }),
                        () => setEditing(null),
                      );
                    }}
                  >
                    <input
                      className={styles.input}
                      maxLength={STAFF_NAME_MAX}
                      aria-label="Name"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                    />
                    <input
                      className={styles.input}
                      maxLength={USERNAME_MAX}
                      autoComplete="off"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      aria-label="Username"
                      value={editUsername}
                      onChange={(e) => setEditUsername(e.target.value)}
                    />
                    <select
                      className={styles.input}
                      aria-label="Role"
                      value={editRole}
                      onChange={(e) => setEditRole(e.target.value as Role)}
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>
                          {roleLabel[r]}
                        </option>
                      ))}
                    </select>
                    {hasHomeBranch(editRole) && (
                      <HomeBranchSelect
                        branches={branches}
                        value={editHome}
                        current={person.homeBranchId}
                        onChange={setEditHome}
                      />
                    )}
                    <button type="submit" className={styles.buttonPrimary} disabled={pending}>
                      Save
                    </button>
                    <button type="button" className={styles.button} onClick={() => setEditing(null)}>
                      Cancel
                    </button>
                  </form>
                )}

                {isEditing && editing.mode === "pin" && (
                  <form
                    className={styles.rowEdit}
                    onSubmit={(e) => {
                      e.preventDefault();
                      const issue = pinProblem(newPin) ?? (newPin !== newConfirm ? "The two PINs don't match." : null);
                      if (issue) {
                        setMessage({ ok: false, text: issue });
                        return;
                      }
                      run(
                        () => resetPinAction(person.id, newPin, newConfirm),
                        () => setEditing(null),
                      );
                    }}
                  >
                    <input
                      type="password"
                      className={`${styles.input} ${styles.pinInput}`}
                      inputMode="numeric"
                      autoComplete="off"
                      aria-label="New PIN"
                      placeholder="New PIN"
                      value={newPin}
                      onChange={(e) => setNewPin(digits(e.target.value))}
                    />
                    <input
                      type="password"
                      className={`${styles.input} ${styles.pinInput}`}
                      inputMode="numeric"
                      autoComplete="off"
                      aria-label="New PIN again"
                      placeholder="Again"
                      value={newConfirm}
                      onChange={(e) => setNewConfirm(digits(e.target.value))}
                    />
                    <button type="submit" className={styles.buttonPrimary} disabled={pending}>
                      Save PIN
                    </button>
                    <button type="button" className={styles.button} onClick={() => setEditing(null)}>
                      Cancel
                    </button>
                  </form>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
