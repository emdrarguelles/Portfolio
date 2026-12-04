// PIN hashing — server only.
//
// A PIN is never saved as typed. scrypt turns it into a "hash" that can't be
// turned back into the PIN, with a random "salt" per PIN so two people with
// the same PIN get different hashes. scrypt is deliberately slow, which
// makes trying all 9,000 possible PINs against a copied file take longer.
// (The real protection for 4-digit PINs is the lockout after 5 wrong tries.)
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const KEY_LENGTH = 32;

/** "scrypt$<salt>$<hash>" */
export function hashPin(pin: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(pin, salt, KEY_LENGTH);
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

export function verifyPin(pin: string, stored: string): boolean {
  const [scheme, saltHex, hashHex] = stored.split("$");
  if (scheme !== "scrypt" || !saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = scryptSync(pin, Buffer.from(saltHex, "hex"), expected.length);
  // Same-length compare that takes the same time whether it's close or not
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
