"use client";
// ShopWordsProvider (client): tells every client component which type of
// shop's words to use (lib/shop-words.ts). app/layout.tsx wraps the whole
// app in it; useShopWords() reads them. Without it: the laundry's.
import { createContext, useContext } from "react";
import type { ShopKind } from "@/lib/brand";
import { SHOP_WORDS } from "@/lib/shop-words";

const ShopKindContext = createContext<ShopKind>("laundry");

export default function ShopWordsProvider({ kind, children }: { kind: ShopKind; children: React.ReactNode }) {
  return <ShopKindContext.Provider value={kind}>{children}</ShopKindContext.Provider>;
}

export const useShopWords = () => SHOP_WORDS[useContext(ShopKindContext)];
