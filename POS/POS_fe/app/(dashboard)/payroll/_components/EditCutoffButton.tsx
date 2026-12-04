"use client";
// EditCutoffButton (client): "Edit Cut-off" at the right end of the Payroll
// tab row (TabNav's action), shown on the Cut-off tab only. It opens / closes the Edit
// Cut-off panel by adding / removing ?edit=cutoff (other params kept), so
// the Cut-off page (server) decides whether to show the panel.
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import styles from "./cutoff.module.css";
import { EDIT_PARAM, EDIT_VALUE } from "./edit-param";

export default function EditCutoffButton() {
  const pathname = usePathname();
  const params = useSearchParams();
  if (pathname !== "/payroll") return null;
  const open = params.get(EDIT_PARAM) === EDIT_VALUE;
  const next = new URLSearchParams(params.toString());
  if (open) next.delete(EDIT_PARAM);
  else next.set(EDIT_PARAM, EDIT_VALUE);
  const query = next.toString();
  return (
    <Link
      className={`${styles.buttonPrimary} ${styles.buttonLink}`}
      href={query ? `/payroll?${query}` : "/payroll"}
      aria-expanded={open}
      scroll={false}
    >
      Edit Cut-off
    </Link>
  );
}
