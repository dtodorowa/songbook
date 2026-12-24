import { describe, expect, it } from "vitest";
import { DEFAULT_START_SCREEN, type StartScreenSettings } from "$lib/data/start-screen";
import { knownStartScreen, startContent, ticketLines } from "./start-screen";

const facts = { title: "Cheesy Xmas", songs: ["Last Christmas", "Santa Baby"] };

describe("startContent", () => {
  it("suggests words from the setlist", () => {
    expect(startContent(DEFAULT_START_SCREEN, facts).words).toEqual({
      top: "Tonight",
      title: "Cheesy Xmas",
      note: "2 songs, 1 mic",
      button: "Start",
    });
  });

  it("uses typed words on their own screen only, and ignores blank ones", () => {
    const texts = {
      marquee: { title: "Office party", note: "  " },
      ribbon: {},
      ticket: {},
      bauble: {},
    };
    const marquee = startContent({ ...DEFAULT_START_SCREEN, texts }, facts).words;
    expect(marquee.title).toBe("Office party");
    expect(marquee.note).toBe("2 songs, 1 mic");
    const ticket = startContent({ ...DEFAULT_START_SCREEN, texts, style: "ticket" }, facts).words;
    expect(ticket.title).toBe("Cheesy Xmas");
  });

  it("keeps the songs secret when asked", () => {
    expect(startContent({ ...DEFAULT_START_SCREEN, showSongs: false }, facts).songs).toEqual([]);
  });
});

describe("knownStartScreen", () => {
  it("adds newer screens and keeps what was typed", () => {
    const texts = { marquee: { title: "Office party" }, ribbon: {}, ticket: {} };
    const saved = { ...DEFAULT_START_SCREEN, texts } as StartScreenSettings;
    const { bauble, marquee } = knownStartScreen(saved).texts;
    expect(bauble).toEqual({});
    expect(marquee.title).toBe("Office party");
  });
});

describe("ticketLines", () => {
  it("lists everything that fits", () => {
    expect(ticketLines(["a", "b"], 2)).toEqual(["a", "b"]);
  });

  it("counts what doesn't", () => {
    expect(ticketLines(["a", "b", "c", "d"], 3)).toEqual(["a", "b", "and 2 more"]);
  });
});
