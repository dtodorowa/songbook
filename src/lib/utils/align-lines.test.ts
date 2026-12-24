import { describe, expect, it } from "vitest";
import { alignLines } from "./align-lines";

describe("alignLines", () => {
  it("leaves every other line matched when one is inserted", () => {
    expect(alignLines(["one", "two", "three"], ["one", "new", "two", "three"])).toEqual([0, 2, 3]);
  });

  it("gives a split line's match to its first half", () => {
    expect(
      alignLines(
        ["Rockin' around", "At the Christmas party hop", "Mistletoe hung"],
        ["Rockin' around", "At the", "Christmas party hop", "Mistletoe hung"]
      )
    ).toEqual([0, 1, 3]);
  });

  it("keeps the first match when two lines are joined", () => {
    expect(alignLines(["At the", "party hop", "end"], ["At the party hop", "end"])).toEqual([
      0,
      null,
      1,
    ]);
  });

  it("keeps repeated choruses apart", () => {
    const lines = ["chorus", "verse", "chorus", "outro"];
    expect(alignLines(lines, ["chorus", "verse", "new", "chorus", "outro"])).toEqual([0, 1, 3, 4]);
    expect(alignLines(lines, ["verse", "chorus", "outro"])).toEqual([null, 0, 1, 2]);
  });

  it("matches a rewritten line in place, beside an inserted one", () => {
    expect(alignLines(["a", "b", "c"], ["a", "something else", "c"])).toEqual([0, 1, 2]);
    expect(
      alignLines(
        ["start", "Later we'll have some pie", "end"],
        ["start", "brand new", "Later we'll have more pie", "end"]
      )
    ).toEqual([0, 2, 3]);
  });

  it("follows a line that moved", () => {
    expect(alignLines(["a", "b", "c"], ["b", "c", "a"])).toEqual([2, 0, 1]);
  });

  it("never matches a line whose text is unknown", () => {
    expect(alignLines(["", "b"], ["x", "b"])).toEqual([null, 1]);
  });

  it("compares lyrics outside the Latin alphabet", () => {
    expect(alignLines(["Тиха нощ", "Свята нощ"], ["ново", "Тиха нощ", "Свята нощ"])).toEqual([
      1, 2,
    ]);
  });
});
