"use client";
// EmptyCart (client): what the order panel shows before anything is added.
import { ShoppingCart } from "lucide-react";
import styles from "../register.module.css";

export default function EmptyCart() {
  return (
    <div className={styles.emptyCart}>
      <div>
        <ShoppingCart size={32} aria-hidden="true" />
        <p>No items yet. Tap a service to start the order.</p>
      </div>
    </div>
  );
}
