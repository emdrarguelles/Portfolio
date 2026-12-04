"use client";
// FreshOnShow (client, renders nothing): the Staff page asks the server for
// the latest times every time it is shown, including after the browser's
// Back button, which can otherwise bring back an older copy of the page
// (e.g. cards still showing a record a manager just removed). The page
// stays on screen while the fresh copy loads, so nothing flashes.
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function FreshOnShow() {
  const router = useRouter();
  useEffect(() => {
    router.refresh();
    // A page restored by the browser's own back/forward cache doesn't mount again
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) router.refresh();
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, [router]);
  return null;
}
