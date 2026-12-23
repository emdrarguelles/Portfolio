// Which rows the Customers table shows after a refused save. Pure (no files).
//
// A refused save shows only the rows with a problem. The page remembers THOSE
// ROWS (their keys), not "rows that have an error right now": typing in a row
// clears its error, and the row must stay while it is being fixed.
// Used by app/(dashboard)/customers/_components/CustomersSheet.tsx.

/** Keys of the rows the last save refused; empty = show every row */
export type RefusedRows = readonly string[];

/** From the save's answer: the rows with a problem (none = show every row) */
export const refusedFrom = (rowErrors: Record<string, string> | undefined): RefusedRows => Object.keys(rowErrors ?? {});

export const showsRow = (refused: RefusedRows, key: string): boolean => refused.length === 0 || refused.includes(key);

/** A row was removed (or archived). The last one gone = every row shows again. */
export const withoutRow = (refused: RefusedRows, key: string): RefusedRows => refused.filter((k) => k !== key);
