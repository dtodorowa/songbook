import {
  DEFAULT_START_SCREEN,
  type StartScreenSettings,
  type StartStyle,
  type StartText,
} from "$lib/data/start-screen";
import { songCount } from "./setlist";

export type StartWords = Record<StartText, string>;

/** What a start screen draws: its words, and the songs when it lists them. */
export type StartContent = { words: StartWords; songs: string[] };

/** The setlist details the suggested words are made from. */
export type StartFacts = { title: string; songs: string[] };

/** The words a screen shows until others are typed. */
export function suggestedStartWords(style: StartStyle, { title, songs }: StartFacts): StartWords {
  const notes: Record<StartStyle, string> = {
    marquee: `${songCount(songs.length)}, 1 mic`,
    ribbon: `To everyone, from ${title}`,
    ticket: "Admits everyone",
    bauble: `${songCount(songs.length)} tonight`,
  };
  return { top: "Tonight", title, note: notes[style], button: "Start" };
}

export function startContent(settings: StartScreenSettings, facts: StartFacts): StartContent {
  const typed = settings.texts[settings.style];
  const suggested = suggestedStartWords(settings.style, facts);
  const wordFor = (text: StartText) => typed[text]?.trim() || suggested[text];
  return {
    words: {
      top: wordFor("top"),
      title: wordFor("title"),
      note: wordFor("note"),
      button: wordFor("button"),
    },
    songs: settings.showSongs ? facts.songs : [],
  };
}

/** A saved start screen, with room for the words of screens added since. */
export function knownStartScreen(saved: StartScreenSettings): StartScreenSettings {
  return { ...saved, texts: { ...DEFAULT_START_SCREEN.texts, ...saved.texts } };
}

/** The songs that fit on the ticket, with the last line counting the ones that don't. */
export function ticketLines(songs: readonly string[], room: number): string[] {
  if (songs.length <= room) return [...songs];
  const listed = songs.slice(0, room - 1);
  return [...listed, `and ${songs.length - listed.length} more`];
}
