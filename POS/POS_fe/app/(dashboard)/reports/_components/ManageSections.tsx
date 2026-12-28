"use client";
// ManageSections (client): Reports → Expenses → Manage sections (decision
// 0041). Rename a section (Save), add one, remove one. "Other" can be
// renamed but never removed; a section with expenses in it can't be
// removed until they're moved (the message says how many).
import { useState, useTransition } from "react";
import type { ExpenseSection } from "@/lib/other-expenses";
import { OTHER_SECTION_ID, SECTION_NAME_MAX } from "@/lib/other-expenses";
import { addSectionAction, removeSectionAction, renameSectionAction } from "../actions";
import styles from "./reports.module.css";

export default function ManageSections({
  sections,
  inUse,
}: {
  sections: ExpenseSection[];
  inUse: Record<string, number>;
}) {
  const [names, setNames] = useState<Record<string, string>>({});
  const [newName, setNewName] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  const run = (task: () => Promise<{ ok: true; message: string } | { ok: false; error: string }>, after?: () => void) =>
    start(async () => {
      const r = await task();
      setMessage(r.ok ? { ok: true, text: r.message } : { ok: false, text: r.error });
      if (r.ok) after?.();
    });

  return (
    <div className={styles.upload}>
      <h3 className={styles.asideTitle}>Sections</h3>
      <p className={styles.asideHint}>
        Each expense sits in one section. Other can be renamed but not removed. A section with expenses in it can&apos;t
        be removed until they&apos;re moved.
      </p>
      {message && (
        <p className={message.ok ? styles.done : styles.error} role={message.ok ? "status" : "alert"}>
          {message.text}
        </p>
      )}
      <ul className={styles.sectionList}>
        {sections.map((x) => {
          const value = names[x.id] ?? x.name;
          return (
            <li key={x.id} className={styles.sectionRow}>
              <input
                className={styles.input}
                maxLength={SECTION_NAME_MAX}
                value={value}
                aria-label={`Name of section ${x.name}`}
                onChange={(e) => setNames((n) => ({ ...n, [x.id]: e.target.value }))}
              />
              <span className={styles.otherMeta}>
                {inUse[x.id] ?? 0} expense{(inUse[x.id] ?? 0) === 1 ? "" : "s"}
              </span>
              <div className={styles.formButtons}>
                <button
                  type="button"
                  className={styles.button}
                  disabled={pending || value.trim() === x.name}
                  onClick={() => run(() => renameSectionAction(x.id, value))}
                >
                  Save
                </button>
                {x.id !== OTHER_SECTION_ID && (
                  <button
                    type="button"
                    className={`${styles.button} ${styles.buttonDanger}`}
                    disabled={pending}
                    onClick={() => {
                      if (window.confirm(`Remove the section ${x.name}?`)) run(() => removeSectionAction(x.id));
                    }}
                  >
                    Remove
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <div className={styles.sectionRow}>
        <input
          className={styles.input}
          maxLength={SECTION_NAME_MAX}
          placeholder="New section, e.g. Marketing"
          value={newName}
          aria-label="New section name"
          onChange={(e) => setNewName(e.target.value)}
        />
        <span />
        <div className={styles.formButtons}>
          <button
            type="button"
            className={styles.buttonPrimary}
            disabled={pending || !newName.trim()}
            onClick={() =>
              run(
                () => addSectionAction(newName),
                () => setNewName(""),
              )
            }
          >
            Add section
          </button>
        </div>
      </div>
    </div>
  );
}
