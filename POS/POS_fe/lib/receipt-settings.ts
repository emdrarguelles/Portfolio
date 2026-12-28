// Receipt settings (shared rules, no file access): what Settings → Receipts
// edits for the printed receipt and claim slip: the tax type line, the
// notice under the dashed line (BIR wording) and the message at the bottom.
// The names (trading name on top, "Owned and Operated By" + registered
// name) and the address come from Business Details (lib/company.ts,
// slipNames); the logo is the
// fixed dark file (lib/brand.ts). Store: lib/data/receipt-settings.ts (data/receipts.json).

import { SHOP_BRAND } from "./brand";

export type TaxType = "" | "nonvat" | "vat";

/** What prints for each tax type ("" = no tax line) */
export const TAX_TYPE_TEXT: Record<TaxType, string> = {
  "": "Not shown",
  nonvat: "NON-VAT Registered",
  vat: "VAT Registered",
};
export const TAX_TYPES: TaxType[] = ["", "nonvat", "vat"];

export type ReceiptSettings = {
  taxType: TaxType;
  /** Under the dashed line, one per line; "" = a blank line between parts; [] = none */
  notice: string[];
  /** Printed one per line at the very bottom; [] = no message */
  message: string[];
};

/** The wording on the shop's printed slips (developer's example, 2026-12-04) */
export const DEFAULT_NOTICE = [
  "THIS DOCUMENT IS NOT VALID FOR CLAIM OF INPUT TAX",
  "",
  "This is a request for payment.",
  "This is not a Sales Invoice.",
  "",
  "Please ask for your Sales Invoice.",
];

/** Before anything is saved */
export const DEFAULT_RECEIPT_SETTINGS: ReceiptSettings = {
  taxType: "",
  notice: DEFAULT_NOTICE,
  message: ["Thank you!"],
};

/** What a slip's top and bottom show, ready to draw */
export type ReceiptHeader = {
  /** The black-only logo at the very top (lib/brand.ts) */
  logo: string;
  /** Top line: the trading name, else the registered name (Business Details); "" = no name line */
  businessName: string;
  /** From Business Details, one per line; [] = none */
  address: string[];
  /** Branch id → its own address (Settings → Branches), printed instead of `address`; only branches that have one */
  branchAddresses: Record<number, string[]>;
  /** The registered name, under "Owned and Operated By" (only with a different trading name); "" = neither line */
  ownerName: string;
  /** "NON-VAT Registered", or "" */
  taxLine: string;
  notice: string[];
  message: string[];
};

/**
 * The slip's top names (Business Details): the trading name on top and the
 * registered name under "Owned and Operated By"; with no trading name (or
 * the same one), just the registered name.
 */
export function slipNames(business: { name: string; tradingName: string }): {
  businessName: string;
  ownerName: string;
} {
  const trading = business.tradingName.trim();
  const registered = business.name.trim();
  if (!trading || trading.toLowerCase() === registered.toLowerCase())
    return { businessName: registered, ownerName: "" };
  return { businessName: trading, ownerName: registered };
}

export function receiptHeader(
  business: { name: string; tradingName: string; address: string[] },
  s: ReceiptSettings,
  branches: readonly { id: number; address: string[] }[] = [],
  logo: string = SHOP_BRAND.receiptLogo,
): ReceiptHeader {
  return {
    logo,
    ...slipNames(business),
    address: business.address,
    branchAddresses: Object.fromEntries(branches.filter((b) => b.address.length > 0).map((b) => [b.id, b.address])),
    taxLine: s.taxType ? TAX_TYPE_TEXT[s.taxType] : "",
    notice: s.notice,
    message: s.message,
  };
}

export const isTaxType = (v: unknown): v is TaxType => TAX_TYPES.includes(v as TaxType);

const isLines = (v: unknown): v is string[] => Array.isArray(v) && v.every((l) => typeof l === "string");

/** The file's content as settings; anything missing or unreadable = the default */
export function settingsFromFile(raw: unknown): ReceiptSettings {
  const r = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  const d = DEFAULT_RECEIPT_SETTINGS;
  return {
    taxType: isTaxType(r.taxType) ? r.taxType : d.taxType,
    notice: isLines(r.notice) ? r.notice : d.notice,
    message: isLines(r.message) ? r.message : d.message,
  };
}

// ---------- Checking the form ----------

export const MESSAGE_LINES_MAX = 4;
export const MESSAGE_LINE_MAX = 60;
export const NOTICE_LINES_MAX = 8;
export const NOTICE_LINE_MAX = 60;

const tidy = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "");
const boxLines = (v: unknown) => (typeof v === "string" ? v.split(/\r?\n/) : []).map(tidy);

/** The notice box → lines: blank lines kept as one gap, none at the start or end */
export function noticeLines(text: unknown): string[] {
  const out: string[] = [];
  for (const line of boxLines(text)) {
    if (line === "" && (out.length === 0 || out[out.length - 1] === "")) continue;
    out.push(line);
  }
  while (out.length > 0 && out[out.length - 1] === "") out.pop();
  return out;
}

/** The message box → lines, blanks dropped */
export const messageLines = (text: unknown) => boxLines(text).filter((l) => l !== "");

type Checked = { ok: true; settings: ReceiptSettings } | { ok: false; error: string };

/** `raw` = { taxType, notice (the box's text), message (the box's text) } */
export function checkReceiptSettings(raw: unknown): Checked {
  const r = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  if (!isTaxType(r.taxType)) return { ok: false, error: "Pick the tax type (or Not shown)." };

  const notice = noticeLines(r.notice);
  if (notice.length > NOTICE_LINES_MAX) {
    return { ok: false, error: `Keep the notice to ${NOTICE_LINES_MAX} lines or fewer (blank lines count).` };
  }
  const longNotice = notice.findIndex((l) => l.length > NOTICE_LINE_MAX);
  if (longNotice !== -1)
    return { ok: false, error: `Notice line ${longNotice + 1}: keep it under ${NOTICE_LINE_MAX} characters.` };

  const message = messageLines(r.message);
  if (message.length > MESSAGE_LINES_MAX) {
    return { ok: false, error: `Keep the receipt message to ${MESSAGE_LINES_MAX} lines or fewer.` };
  }
  const long = message.findIndex((l) => l.length > MESSAGE_LINE_MAX);
  if (long !== -1)
    return { ok: false, error: `Message line ${long + 1}: keep it under ${MESSAGE_LINE_MAX} characters.` };
  return { ok: true, settings: { taxType: r.taxType, notice, message } };
}

// ---------- History lines ----------

const shown = (v: string) => (v === "" ? "(empty)" : v);
const joined = (lines: string[]) => lines.filter((l) => l !== "").join(" / ");

/** What changed, in words, for the Receipts history */
export function receiptChanges(before: ReceiptSettings, after: ReceiptSettings): string[] {
  const out: string[] = [];
  if (before.taxType !== after.taxType)
    out.push(`Tax type: ${TAX_TYPE_TEXT[before.taxType]} → ${TAX_TYPE_TEXT[after.taxType]}`);
  if (before.notice.join("\n") !== after.notice.join("\n")) {
    out.push(`Notice: ${shown(joined(before.notice))} → ${shown(joined(after.notice))}`);
  }
  const b = before.message.join(" / ");
  const a = after.message.join(" / ");
  if (b !== a) out.push(`Receipt message: ${shown(b)} → ${shown(a)}`);
  return out;
}
