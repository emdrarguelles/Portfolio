// Company details printed on payslips (P5c): name, TIN, address lines and
// the two "Prepared and Authorized by" signatories. Kept in data/company.json
// (git-ignored, like the other data files: it holds a tax ID and people's
// names), edited by hand until a Settings → Business Details page exists.
export type Company = {
  name: string;
  tin: string;
  /** Printed one per line under the TIN */
  address: string[];
  /** Two names, printed over "(Signature over Printed Name)" */
  signatories: string[];
};

const isText = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";

/** The file's content if it has every part, else null (the payslip says what's missing). */
export function readCompanyFields(raw: unknown): Company | null {
  const c = raw as Partial<Company> | null;
  if (!c || !isText(c.name) || !isText(c.tin)) return null;
  if (!Array.isArray(c.address) || !c.address.every(isText)) return null;
  if (!Array.isArray(c.signatories) || !c.signatories.every(isText)) return null;
  return { name: c.name, tin: c.tin, address: c.address, signatories: c.signatories };
}
