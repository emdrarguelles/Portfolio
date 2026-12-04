"use client";
// LocationPicker (client): where the customer lives. Most are RLC Tower
// 1–3 residents, so: pick the tower, type the unit → saved as "T1 14C".
// "Other" = type the place in full. Used by the Register's New customer form
// and Transactions → Make customer, so locations are always written the
// same way. The value it hands back is the finished text (formatLocation).
import { useState } from "react";
import { CUSTOMER_FIELD_MAX, formatLocation, parseLocation, TOWERS, type LocationChoice } from "@/lib/customers";
import styles from "./LocationPicker.module.css";

type LocationPickerProps = {
  /** The finished text, e.g. "T1 14C" */
  value: string;
  onChange: (location: string) => void;
  /** Class for the select and the input, to match the form around it */
  inputClassName?: string;
};

export default function LocationPicker({ value, onChange, inputClassName }: LocationPickerProps) {
  const start = parseLocation(value);
  const [choice, setChoice] = useState<LocationChoice>(start.choice);
  const [text, setText] = useState(start.text);

  const emit = (c: LocationChoice, t: string) => onChange(formatLocation(c, t));

  return (
    <div className={styles.row}>
      <select
        className={inputClassName}
        aria-label="Building"
        value={choice}
        onChange={(e) => {
          const c = e.target.value as LocationChoice;
          setChoice(c);
          emit(c, text);
        }}
      >
        <option value="">Building…</option>
        {TOWERS.map((t) => (
          <option key={t.code} value={t.code}>
            {t.label}
          </option>
        ))}
        <option value="other">Other</option>
      </select>
      <input
        className={inputClassName}
        aria-label={choice === "other" ? "Location" : "Unit"}
        maxLength={CUSTOMER_FIELD_MAX.location - 3}
        autoComplete="off"
        placeholder={choice === "other" ? "e.g. Partner Building 2B" : "Unit, e.g. 14C"}
        disabled={choice === ""}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          emit(choice, e.target.value);
        }}
      />
    </div>
  );
}
