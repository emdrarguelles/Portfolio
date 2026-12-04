// SlipBrand: the parts every slip shares (receipt, claim slip, the Receipts
// settings preview), laid out like the shop's printed slips (developer's
// example, 2026-12-04). Each part prints only when it's set.
// - SlipTop: dark logo (logo-receipt.jpg: receipts print black only),
//   business name, "Owned and Operated By" / owner, tax type, address
//   lines (the branch's own address when it has one, else Business
//   Details), branch name (as saved on the sale / parked order).
// - SlipTitle: "*** RECEIPT ***" / "*** BILL REQUEST ***".
// - SlipRow: a label (right-aligned) and an amount, e.g. SUBTOTAL 240.00.
// - SlipBottom: dashed line, the notice, then the message.
// No hooks, so it works anywhere.
import Image from "next/image";
import { slipAddress } from "@/lib/branches";
import type { ReceiptHeader } from "@/lib/receipt-settings";
import styles from "./receipt.module.css";

export function SlipTop({
  header,
  branchId,
  branchName,
}: {
  header: ReceiptHeader;
  /** The sale's / parked order's branch (picks its address); undefined = Business Details address */
  branchId?: number;
  branchName: string;
}) {
  const address = slipAddress(header.address, branchId === undefined ? undefined : header.branchAddresses[branchId]);
  return (
    <header className={styles.top}>
      <Image src="/logo-receipt.jpg" alt="" width={96} height={96} className={styles.logo} />
      <div className={styles.block}>
        {header.businessName && <p>{header.businessName}</p>}
        {header.ownerName && (
          <>
            <p>Owned and Operated By</p>
            <p>{header.ownerName}</p>
          </>
        )}
        {header.taxLine && <p>{header.taxLine}</p>}
      </div>
      {(address.length > 0 || branchName) && (
        <div className={styles.block}>
          {address.map((line, i) => (
            <p key={i}>{line}</p>
          ))}
          {branchName && <p>{branchName}</p>}
        </div>
      )}
    </header>
  );
}

export function SlipTitle({ children }: { children: React.ReactNode }) {
  return <p className={styles.title}>*** {children} ***</p>;
}

/** One row under the lines: label right-aligned, amount at the right edge */
export function SlipRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`${styles.row} ${strong ? styles.rowStrong : ""}`}>
      <span className={styles.rowLabel}>{label}</span>
      <span className={styles.amount}>{value}</span>
    </div>
  );
}

/** Dashed line, notice, then `before` (a slip's own line) and the message */
export function SlipBottom({ header, before }: { header: ReceiptHeader; before?: string }) {
  return (
    <footer className={styles.bottom}>
      <hr className={styles.dash} />
      {header.notice.length > 0 && (
        <div className={styles.notice}>
          {header.notice.map((line, i) =>
            line === "" ? <p key={i} className={styles.gap} aria-hidden="true" /> : <p key={i}>{line}</p>,
          )}
        </div>
      )}
      {(before || header.message.length > 0) && (
        <div className={styles.message}>
          {before && <p>{before}</p>}
          {header.message.map((line, i) => (
            <p key={i}>{line}</p>
          ))}
        </div>
      )}
    </footer>
  );
}
