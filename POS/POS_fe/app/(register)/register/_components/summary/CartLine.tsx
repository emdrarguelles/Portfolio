"use client";
// CartLine (client): one line of the order. Tap it to change option, qty or
// staff; the bin removes it.
import { Trash2 } from "lucide-react";
import { formatQty, lineProblem, priceLine, type CartLine as CartLineType } from "@/lib/cart";
import { formatPeso } from "@/lib/format";
import { useCart } from "../CartProvider";
import styles from "../register.module.css";

type CartLineProps = {
  line: CartLineType;
  onEdit?: () => void;
};

export default function CartLine({ line, onEdit }: CartLineProps) {
  const { dispatch, catalog } = useCart();
  const priced = priceLine(line, catalog);

  return (
    <li className={styles.cartLine}>
      <button type="button" className={styles.cartLineMain} onClick={onEdit} disabled={!onEdit}>
        {priced ? (
          <>
            <span className={styles.cartLineName}>
              {priced.name}
              {/* "Regular" (Drop-Off, Self-Service) adds nothing, so it's left out */}
              {priced.optionLabel !== "Regular" && ` · ${priced.optionLabel}`}
            </span>
            <span className={styles.cartLineDetail}>
              {formatQty(priced.qty, priced.unit)} × {formatPeso(priced.unitPrice)}
              {priced.staff && ` · ${priced.staff}`}
            </span>
          </>
        ) : (
          // Only if the catalog changed under an open order (e.g. the item was hidden)
          <span className={styles.cartLineDetail}>{lineProblem(line, catalog)}</span>
        )}
      </button>
      <span className={styles.cartLineTotal}>{priced ? formatPeso(priced.total) : "—"}</span>
      <button
        type="button"
        className={styles.iconButton}
        onClick={() => dispatch({ type: "removeLine", lineId: line.lineId })}
        aria-label={`Remove ${priced?.name ?? "line"}`}
      >
        <Trash2 size={16} />
      </button>
    </li>
  );
}
