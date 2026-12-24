import { describe, expect, it } from "vitest";
import { openingAfter } from "./part-lyrics";

describe("openingAfter", () => {
  const cut = { outgoingAt: 100, incomingAt: 10 };

  it("waits in the free slot when the singing carries on within a breath", () => {
    const outgoing = { finalSlot: 0, singingEnd: 99 } as const;
    const incoming = { openingLine: 7, openingTime: 12 };
    expect(openingAfter(outgoing, incoming, cut)).toEqual({ lineIndex: 7, slot: 1 });
  });

  it("starts at the top after a long wait, counted from both sides of the cut", () => {
    const outgoing = { finalSlot: 0, singingEnd: 97 } as const;
    const incoming = { openingLine: 7, openingTime: 13 };
    expect(openingAfter(outgoing, incoming, cut)).toEqual({ lineIndex: 7, slot: 0 });
  });

  it("is nothing when either song has no synced lines", () => {
    const incoming = { openingLine: null, openingTime: null };
    expect(openingAfter({ finalSlot: 0, singingEnd: null }, incoming, cut)).toBeNull();
  });
});
