import { describe, expect, it } from "vitest";
import { passphraseMatches } from "./passphrase";

describe("passphraseMatches", () => {
  it("accepts the right passphrase as a bearer token", () => {
    expect(passphraseMatches("Bearer open sesame", "open sesame")).toBe(true);
  });

  it("rejects a wrong or missing passphrase", () => {
    expect(passphraseMatches("Bearer nope", "open sesame")).toBe(false);
    expect(passphraseMatches(null, "open sesame")).toBe(false);
    expect(passphraseMatches("open sesame", "open sesame")).toBe(false);
    expect(passphraseMatches("Bearer ", "open sesame")).toBe(false);
  });
});
