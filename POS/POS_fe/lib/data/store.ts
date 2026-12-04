// The temporary JSON-file store under POS_fe/data/ (git-ignored).
// Server only. Replaced by a real database in Phase 9.
//
// Every change to ANY data file runs through one queue, one after another.
// That matters when one action touches two files: paying a parked order
// adds a sale (sales.json) AND marks the order paid (parked.json). Nothing
// else can read or write in between, so the two always agree.
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

// DATA_DIR on the server overrides it (the demo on Railway keeps its data on
// a volume, e.g. /data); otherwise POS_fe/data/ as always.
export const DATA_DIR = process.env.DATA_DIR?.trim() || path.join(process.cwd(), "data");

export function dataFile(name: string): string {
  return path.join(DATA_DIR, name);
}

/** Reads a JSON file; a file that doesn't exist yet gives `fallback`. */
export async function readJson<T>(file: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await readFile(file, "utf8")) as T;
  } catch (error) {
    // Missing = nothing saved yet. Anything else (e.g. a broken file) is a
    // real problem and must not be silently treated as empty.
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return fallback;
    throw error;
  }
}

/** Writes to a temporary file, then swaps it in, so a crash can't leave half a file. */
export async function writeJson(file: string, value: unknown): Promise<void> {
  await mkdir(DATA_DIR, { recursive: true });
  const tmp = `${file}.tmp`;
  await writeFile(tmp, JSON.stringify(value, null, 2), "utf8");
  await rename(tmp, file);
}

let queue: Promise<unknown> = Promise.resolve();

/** Runs `task` after every earlier change has finished. */
export function runExclusive<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task);
  queue = run.catch(() => undefined); // one failed change shouldn't block the next
  return run;
}
