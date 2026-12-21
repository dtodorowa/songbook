import { createHash, timingSafeEqual } from "node:crypto";

const BEARER = /^Bearer\s+(.+)$/;

function digest(text: string): Buffer {
  return createHash("sha256").update(text).digest();
}

/** Compares hashes so neither the length nor the content leaks through timing. */
export function passphraseMatches(authorization: string | null, expected: string): boolean {
  const given = authorization?.match(BEARER)?.[1] ?? "";
  return given.length > 0 && timingSafeEqual(digest(given), digest(expected));
}
