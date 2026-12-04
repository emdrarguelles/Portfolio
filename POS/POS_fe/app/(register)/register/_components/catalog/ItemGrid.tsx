"use client";
// ItemGrid (client): the tiles for the current step or search.
import type { CatalogItem } from "@/lib/items";
import ItemTile from "./ItemTile";
import styles from "../register.module.css";

type ItemGridProps = {
  items: CatalogItem[];
  query: string;
  onPickItem: (item: CatalogItem) => void;
};

export default function ItemGrid({ items, query, onPickItem }: ItemGridProps) {
  return (
    <div className={styles.itemGrid}>
      {items.length === 0 ? (
        <p className={styles.noResults}>
          {query ? `Nothing matches “${query}”.` : "No items in this step."}
        </p>
      ) : (
        items.map((item) => <ItemTile key={item.id} item={item} onPick={onPickItem} />)
      )}
    </div>
  );
}
