"use client";
// CatalogSearch (client): filters tiles by item or option name, e.g. "detergent".
import { Search } from "lucide-react";
import { useShopWords } from "@/components/shop/ShopWords";
import styles from "../register.module.css";

type CatalogSearchProps = {
  value: string;
  onChange: (value: string) => void;
};

export default function CatalogSearch({ value, onChange }: CatalogSearchProps) {
  const words = useShopWords();
  return (
    <div className={styles.search}>
      <Search size={18} className={styles.searchIcon} aria-hidden="true" />
      <input
        type="search"
        enterKeyHint="search"
        className={styles.searchInput}
        placeholder={`Search items, e.g. ${words.item}`}
        aria-label="Search items"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
