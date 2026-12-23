"use client";
// CatalogPanel (client): step tabs, search, the tiles, and (on phones) the
// total bar. Typing in search looks across ALL steps; clearing it goes back
// to the step that was open.
import { useMemo, useState } from "react";
import { visibleCatalog, visibleSteps, type CatalogItem, type StepId } from "@/lib/items";
import { useCart } from "../CartProvider";
import StepTabs from "./StepTabs";
import CatalogSearch from "./CatalogSearch";
import ItemGrid from "./ItemGrid";
import TotalBar from "./TotalBar";
import styles from "../register.module.css";

type CatalogPanelProps = {
  onPickItem: (item: CatalogItem) => void;
  onShowOrder: () => void;
};

export default function CatalogPanel({ onPickItem, onShowOrder }: CatalogPanelProps) {
  const { catalog, steps } = useCart();
  const tabs = useMemo(() => visibleSteps(steps), [steps]);
  // Opens on the first shown step
  const [step, setStep] = useState<StepId>(() => tabs[0]?.id ?? 0);
  const [query, setQuery] = useState("");
  // Hidden items and options never show here
  const shown = useMemo(() => visibleCatalog(catalog), [catalog]);

  const q = query.trim().toLowerCase();
  const items = q
    ? shown.filter(
        (item) =>
          item.name.toLowerCase().includes(q) || item.options.some((option) => option.label.toLowerCase().includes(q)),
      )
    : shown.filter((item) => item.step === step);

  return (
    <>
      <div className={styles.catalogTop}>
        <StepTabs
          steps={tabs}
          active={q ? null : step}
          onSelect={(s) => {
            setStep(s);
            setQuery("");
          }}
        />
        <CatalogSearch value={query} onChange={setQuery} />
      </div>
      <ItemGrid items={items} query={q} onPickItem={onPickItem} />
      <TotalBar onClick={onShowOrder} />
    </>
  );
}
