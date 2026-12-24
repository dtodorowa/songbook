import { describe, expect, it } from "vitest";
import { mixShortcut } from "./mix-shortcuts";

const press = (key: string, held: Partial<Record<"metaKey" | "ctrlKey" | "shiftKey", true>> = {}) =>
  mixShortcut({ key, metaKey: false, ctrlKey: false, shiftKey: false, ...held });

describe("mixShortcut", () => {
  it("plays, splits and removes", () => {
    expect(press(" ")).toBe("toggle-play");
    expect(press("s")).toBe("split");
    expect(press("Backspace")).toBe("remove");
    expect(press("Delete")).toBe("remove");
  });

  it("undoes and redoes with Command or Control", () => {
    expect(press("z", { metaKey: true })).toBe("undo");
    expect(press("z", { ctrlKey: true })).toBe("undo");
    expect(press("Z", { metaKey: true, shiftKey: true })).toBe("redo");
  });

  it("leaves the browser's own shortcuts alone", () => {
    expect(press("s", { metaKey: true })).toBeNull();
    expect(press("a")).toBeNull();
  });
});
