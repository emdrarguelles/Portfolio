// Documents — TEMPORARY STORE: data/documents.json (git-ignored; see
// lib/data/store.ts). Server only; the Documents actions check the manager.
// Rules: lib/documents.ts. Holds the saved 13th-month payslips (one per
// person per year) and final-pay payslips (one per person), each with who
// made it and who last changed it.
import {
  checkMoneyOrZero,
  checkReleaseDate,
  checkSilDays,
  checkThirteenthLines,
  checkYear,
  closedCutoffsFor,
  cutoffSlip,
  type FinalPayDoc,
  type ThirteenthDoc,
} from "@/lib/documents";
import type { PayFields } from "@/lib/pay-info";
import type { ClosedCutoff } from "@/lib/payroll";
import type { PayExtras, PayslipNumbers } from "@/lib/payslip";
import type { StaffRef } from "@/lib/staff-rules";
import { getShopToday } from "@/lib/date";
import { readPayInfo } from "./pay-info";
import { readPayroll } from "./payroll-file";
import { listStaff } from "./staff";
import { dataFile, readJson, runExclusive, writeJson } from "./store";

export const DOCUMENTS_FILE = dataFile("documents.json");

export type DocumentsFile = { thirteenth: ThirteenthDoc[]; finalPay: FinalPayDoc[] };

export async function readDocuments(): Promise<DocumentsFile> {
  const file = await readJson<Partial<DocumentsFile>>(DOCUMENTS_FILE, {});
  return { thirteenth: file.thirteenth ?? [], finalPay: file.finalPay ?? [] };
}

export type DocPerson = { id: string; name: string; active: boolean; pay: PayFields };

/** Everyone with pay info, deactivated staff included; A–Z by POS name */
export async function documentPeople(): Promise<DocPerson[]> {
  const [staff, payInfo] = await Promise.all([listStaff(), readPayInfo()]);
  return staff
    .flatMap((s) => {
      const info = payInfo.find((p) => p.staffId === s.id);
      if (!info) return [];
      const { fullName, position, monthlyRate, sss, philhealth, pagibig } = info;
      return [{ id: s.id, name: s.name, active: s.active, pay: { fullName, position, monthlyRate, sss, philhealth, pagibig } }];
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Typed payslip amounts of one person in one cut-off (live file) */
function liveExtrasOf(extras: (PayExtras & { staffId: string; from: string })[] | undefined, staffId: string, from: string) {
  const row = extras?.find((e) => e.staffId === staffId && e.from === from);
  return row && { allowance: row.allowance, incentives: row.incentives, miscEarning: row.miscEarning, miscDeduction: row.miscDeduction };
}

export type FinalPayCutoff = {
  closure: ClosedCutoff;
  /** That cut-off's payslip numbers, as its own payslip shows them */
  numbers: PayslipNumbers;
  /** Pay info used (saved at closing, else current) */
  pay: PayFields;
};

/** One person's closed cut-offs (latest first) with their payslip numbers */
export async function finalPayCutoffs(person: DocPerson): Promise<FinalPayCutoff[]> {
  const payroll = await readPayroll();
  return closedCutoffsFor(payroll.closures, person.id).flatMap((closure) => {
    const slip = cutoffSlip(closure, person.id, person.pay, liveExtrasOf(payroll.extras, person.id, closure.from));
    return slip ? [{ closure, ...slip }] : [];
  });
}

export type DocSaveResult = { ok: true; message: string } | { ok: false; error: string };

const record = (raw: unknown) => (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;

/** Make or change one person's 13th-month payslip for a year. */
export async function saveThirteenth(
  staffId: unknown,
  year: unknown,
  raw: unknown,
  by: StaffRef,
  now: Date = new Date(),
): Promise<DocSaveResult> {
  const person = (await documentPeople()).find((p) => p.id === staffId);
  if (!person) return { ok: false, error: "Set this person's pay info first (Payroll → Pay info)." };
  const r = record(raw);
  const checkedYear = checkYear(year, getShopToday(now));
  if (!checkedYear.ok) return checkedYear;
  const date = checkReleaseDate(r.releaseDate);
  if (!date.ok) return date;
  const lines = checkThirteenthLines(r.lines, true);
  if (!lines.ok) return lines;

  return runExclusive<DocSaveResult>(async () => {
    const file = await readDocuments();
    const index = file.thirteenth.findIndex((d) => d.staffId === person.id && d.year === checkedYear.value);
    const stamp = { at: now.toISOString(), by };
    const saved: ThirteenthDoc = {
      staffId: person.id,
      year: checkedYear.value,
      releaseDate: date.value,
      lines: lines.value,
      created: index === -1 ? stamp : file.thirteenth[index].created,
      updated: stamp,
    };
    const thirteenth = file.thirteenth.slice();
    if (index === -1) thirteenth.push(saved);
    else thirteenth[index] = saved;
    await writeJson(DOCUMENTS_FILE, { ...file, thirteenth });
    return { ok: true, message: `${person.name}'s ${checkedYear.value} 13th month payslip was saved.` };
  });
}

/** Make or change one person's final-pay payslip. */
export async function saveFinalPay(staffId: unknown, raw: unknown, by: StaffRef, now: Date = new Date()): Promise<DocSaveResult> {
  const person = (await documentPeople()).find((p) => p.id === staffId);
  if (!person) return { ok: false, error: "Set this person's pay info first (Payroll → Pay info)." };
  const r = record(raw);
  const date = checkReleaseDate(r.releaseDate);
  if (!date.ok) return date;
  const lines = checkThirteenthLines(r.lines, false);
  if (!lines.ok) return lines;
  const sil = checkSilDays(r.silDays);
  if (!sil.ok) return sil;
  const misc = checkMoneyOrZero(r.miscDeduction, "Misc. deduction");
  if (!misc.ok) return misc;
  const cutoffFrom = r.cutoffFrom === null || r.cutoffFrom === "" ? null : r.cutoffFrom;

  return runExclusive<DocSaveResult>(async () => {
    if (cutoffFrom !== null) {
      // Checked inside the queue, so a reopen can't slip in between
      const closed = closedCutoffsFor((await readPayroll()).closures, person.id);
      if (!closed.some((c) => c.from === cutoffFrom)) {
        return { ok: false, error: "That cut-off isn't closed for this person. Pick a closed cut-off, or None." };
      }
    }
    const file = await readDocuments();
    const index = file.finalPay.findIndex((d) => d.staffId === person.id);
    const stamp = { at: now.toISOString(), by };
    const saved: FinalPayDoc = {
      staffId: person.id,
      releaseDate: date.value,
      cutoffFrom: cutoffFrom as string | null,
      lines: lines.value,
      silDays: sil.value,
      miscDeduction: misc.value,
      created: index === -1 ? stamp : file.finalPay[index].created,
      updated: stamp,
    };
    const finalPay = file.finalPay.slice();
    if (index === -1) finalPay.push(saved);
    else finalPay[index] = saved;
    await writeJson(DOCUMENTS_FILE, { ...file, finalPay });
    return { ok: true, message: `${person.name}'s last payslip was saved.` };
  });
}
