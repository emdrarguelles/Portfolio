"use client";
// EmptyCart (client): what the order panel shows before anything is added.
import { ShoppingCart } from "lucide-react";
import { useShopWords } from "@/components/shop/ShopWords";
import styles from "../register.module.css";

export default function EmptyCart() {
  const words = useShopWords();
  return (
    <div className={styles.emptyCart}>
      <div>
        <ShoppingCart size={32} aria-hidden="true" />
        <p>No items yet. Tap {words.startWith} to start the order.</p>
      </div>
    </div>
  );
}
