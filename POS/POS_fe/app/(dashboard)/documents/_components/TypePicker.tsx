"use client";
// TypePicker (client): the "Document type" dropdown at the top of Documents
// (developer, 2026-12-03: one page with a dropdown instead of tabs).
// Picking one opens /documents?type=…; the page (server) draws that type.
import { useRouter } from "next/navigation";
import { DOC_TYPES, type DocType } from "@/lib/documents";
import styles from "./documents.module.css";

export default function TypePicker({ value }: { value: DocType }) {
  const router = useRouter();
  return (
    <label className={styles.typePicker}>
      <span className={styles.label}>Document type</span>
      <select
        className={styles.input}
        value={value}
        onChange={(e) => router.push(`/documents?type=${e.target.value}`)}
      >
        {DOC_TYPES.map((t) => (
          <option key={t.key} value={t.key}>
            {t.label}
          </option>
        ))}
      </select>
    </label>
  );
}
