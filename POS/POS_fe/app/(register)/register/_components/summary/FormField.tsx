"use client";
// FormField (client): one labelled box of a Register form, with its error
// right under it (CLAUDE.md §11). Used by WalkInPanel, CustomerPanel and
// ParkDialog, so required marks and errors look the same in all three.
// `name` lets the form put the cursor in the box with the problem
// (focusField).
import { useId } from "react";
import styles from "../register.module.css";

type FormFieldProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value" | "name"> & {
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string | null;
};

/** Puts the cursor in the form's box with this name */
export function focusField(form: HTMLFormElement | null, name: string) {
  form?.querySelector<HTMLInputElement>(`[name="${name}"]`)?.focus();
}

export default function FormField({ name, label, value, onChange, error, ...input }: FormFieldProps) {
  const id = useId();
  return (
    <div>
      <label className={styles.fieldLabel} htmlFor={id}>
        {label}
      </label>
      <input
        {...input}
        id={id}
        name={name}
        className={styles.amountInput}
        style={{ width: "100%" }}
        autoComplete="off"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {error && (
        <p id={`${id}-error`} className={styles.error} style={{ marginTop: 6 }} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
