"use client";
// CartList (client): the lines in the order, newest at the bottom.
import { useMemo } from "react";
import { findItem, visibleCatalog, type CatalogItem } from "@/lib/items";
import type { CartLine as CartLineType } from "@/lib/cart";
import { useCart } from "../CartProvider";
import CartLine from "./CartLine";
import styles from "../register.module.css";

export default function CartList({
  onEditLine,
}: {
  onEditLine: (item: CatalogItem, line: CartLineType) => void;
}) {
  const { state, catalog } = useCart();
  // Editing a line opens the picker with only the shown options
  const shown = useMemo(() => visibleCatalog(catalog), [catalog]);

  return (
    <ul className={styles.cartList}>
      {state.lines.map((line) => {
        const item = findItem(shown, line.itemId);
        return (
          <CartLine
            key={line.lineId}
            line={line}
            onEdit={item ? () => onEditLine(item, line) : undefined}
          />
        );
      })}
    </ul>
  );
}
