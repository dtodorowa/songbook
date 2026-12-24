import { describe, expect, it } from "vitest";
import { fitLines, oneOrTwoLines } from "./text-fit";

describe("oneOrTwoLines", () => {
  it("keeps short text and single words on one line", () => {
    expect(oneOrTwoLines("Xmas songs", 14)).toEqual(["Xmas songs"]);
    expect(oneOrTwoLines("Weihnachtsliederabend", 14)).toEqual(["Weihnachtsliederabend"]);
  });

  it("splits longer text as evenly as it goes", () => {
    expect(oneOrTwoLines("Cheesy Xmas Songs", 14)).toEqual(["Cheesy", "Xmas Songs"]);
  });
});

describe("fitLines", () => {
  const byLength = (line: string) => line.length;

  it("breaks the text when that lets it be bigger", () => {
    const box = { width: 100, height: 100, lineHeight: 1, maxLines: 3 };
    expect(fitLines("Merry Christmas", byLength, box).lines).toEqual(["Merry", "Christmas"]);
  });

  it("stays on one line in a flat box", () => {
    const box = { width: 100, height: 5, lineHeight: 1, maxLines: 3 };
    expect(fitLines("Merry Christmas", byLength, box)).toEqual({
      lines: ["Merry Christmas"],
      size: 5,
    });
  });
});
