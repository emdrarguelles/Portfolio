"use client";
// CartProvider (client): holds the order while staff build it.
// Context + useReducer: any component inside can read the cart with
// useCart() and change it with dispatch({ type: ... }). The rules for each
// change live in cartReducer (lib/cart.ts), so they can be tested alone.
// It also holds the catalog the page read (hidden items included, so a line
// whose item was hidden still shows why it can't be sold; items under a
// hidden step count as hidden) and the Register steps.
import { createContext, useContext, useMemo, useReducer } from "react";
import {
  cartReducer,
  EMPTY_CART,
  priceLines,
  totalsFor,
  type CartAction,
  type CartState,
  type SaleLine,
  type Totals,
} from "@/lib/cart";
import type { CatalogItem, RegisterStep } from "@/lib/items";

type CartContextValue = {
  state: CartState;
  dispatch: React.Dispatch<CartAction>;
  /** Lines with names and prices filled in */
  pricedLines: SaleLine[];
  totals: Totals;
  /** The saved catalog, hidden ones included (lib/items.ts visibleCatalog for the tiles) */
  catalog: CatalogItem[];
  /** The Register steps (tabs) in order, hidden ones included */
  steps: RegisterStep[];
};

const CartContext = createContext<CartContextValue | null>(null);

type CartProviderProps = { catalog: CatalogItem[]; steps: RegisterStep[]; children: React.ReactNode };

export default function CartProvider({ catalog, steps, children }: CartProviderProps) {
  const [state, dispatch] = useReducer(cartReducer, EMPTY_CART);

  const value = useMemo(() => {
    const pricedLines = priceLines(state.lines, catalog);
    return { state, dispatch, pricedLines, totals: totalsFor(pricedLines, state.discount), catalog, steps };
  }, [state, catalog, steps]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const value = useContext(CartContext);
  if (!value) throw new Error("useCart() must be used inside <CartProvider>");
  return value;
}

// Line ids only need to be unique in this browser tab. (crypto.randomUUID
// is avoided on purpose: it is missing when the tablet opens the app over
// plain http on the shop's network.)
let nextLineNumber = 1;
export function newLineId(): string {
  return `line-${Date.now()}-${nextLineNumber++}`;
}
