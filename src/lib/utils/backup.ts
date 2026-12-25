import { z } from "zod";
import type { Setlist } from "$lib/data/setlist";

// Relative, not $lib: vite.config.ts loads this file before $lib exists.
import { DEFAULT_KARAOKE_FONT, KARAOKE_FONT_CHOICES, KARAOKE_FONTS } from "../data/karaoke-font";
import { KARAOKE_LOOKS } from "../data/karaoke-look";
import { DEFAULT_FINALE, FINALE_INTENSITIES, FINALE_STYLES } from "../data/finale";
import { DEFAULT_PARTY_CUES } from "../data/party-cues";
import { DEFAULT_START_SCREEN, START_STYLES } from "../data/start-screen";
import {
  DEFAULT_OPENING,
  DEFAULT_TRANSITION,
  TRANSITION_LOOKS,
  TRANSITION_SOUNDS,
} from "../data/transition";
import type { Song } from "$lib/data/song";

const syncEventSchema = z.union([
  z.object({
    kind: z.literal("line"),
    lineIndex: z.number().int(),
    lineText: z.string(),
    t: z.number(),
    together: z.boolean().optional(),
  }),
  z.object({ kind: z.literal("silence"), t: z.number() }),
]);

const songSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  artist: z.string().default(""),
  youtubeId: z.string(),
  lyrics: z.string().default(""),
  syncEvents: z.array(syncEventSchema).default([]),
  syncHash: z.string().nullable().default(null),
  categories: z.array(z.string()).default([]),
  musicalKey: z.string().default(""),
  capo: z.number().nullable().default(null),
  tempo: z.number().nullable().default(null),
  chords: z.string().default(""),
  notes: z.string().default(""),
  karaokeLook: z.enum(KARAOKE_LOOKS).default("auto"),
  karaokeVideo: z.boolean().default(false),
  karaokeFont: z.enum(KARAOKE_FONT_CHOICES).catch("default"),
  createdAt: z.number(),
  updatedAt: z.number(),
  lastPlayedAt: z.number().nullable().default(null),
});

const playRangeSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("sung") }),
  z.object({ kind: z.literal("full") }),
  z.object({ kind: z.literal("custom"), start: z.number(), end: z.number().nullable() }),
]);

const transitionSchema = z.object({
  look: z.enum([...TRANSITION_LOOKS, "surprise"]).catch("none"),
  // A sound since retired (church bells, the air horn) falls back to the look's own.
  sound: z.enum([...TRANSITION_SOUNDS, "match"]).catch("match"),
  fadeSongs: z.boolean().optional(),
  mixSeconds: z.number().optional(),
});

const backdropSchema = z.object({
  youtubeId: z.string().min(1),
  label: z.string(),
  volume: z.number().min(0).max(100).optional(),
  start: z.number().min(0).optional(),
  end: z.number().nullable().optional(),
});

const mixSchema = z.object({
  clips: z.record(
    z.string(),
    z.object({
      gap: z.number(),
      fadeIn: z.number().min(0),
      fadeOut: z.number().min(0),
      fadeInMiddle: z.number().min(0).max(1).optional(),
      fadeOutMiddle: z.number().min(0).max(1).optional(),
      volume: z.number().min(0),
      firstLineAt: z.number().min(0).optional(),
    })
  ),
  sounds: z.array(
    z.object({
      id: z.string().min(1),
      sound: z.enum(TRANSITION_SOUNDS).exclude(["none"]),
      clipKey: z.string(),
      offset: z.number(),
      length: z.number().positive().optional(),
      volume: z.number().min(0),
    })
  ),
  rangesBefore: z.record(z.string(), playRangeSchema).default({}),
});

const startTextsSchema = z
  .object({
    top: z.string().optional(),
    title: z.string().optional(),
    note: z.string().optional(),
    button: z.string().optional(),
  })
  .default({});

const startScreenSchema = z.object({
  style: z.enum(START_STYLES).catch("marquee"),
  texts: z.object({
    marquee: startTextsSchema,
    ribbon: startTextsSchema,
    ticket: startTextsSchema,
    bauble: startTextsSchema,
  }),
  showSongs: z.boolean().default(true),
});

const partyCuesSchema = z.object({
  on: z.boolean().default(false),
  words: z.array(z.string()).default([]),
});

const finaleSchema = z.object({
  style: z.enum(FINALE_STYLES).catch("party"),
  intensity: z.enum(FINALE_INTENSITIES).catch("festive"),
  parts: z.object({
    lights: z.boolean().default(true),
    snow: z.boolean().default(true),
    snowdrift: z.boolean().default(true),
    fireworks: z.boolean().default(true),
    sleigh: z.boolean().default(true),
  }),
  message: z.string().default(""),
  note: z.string().default(""),
  overLastSong: z.boolean().default(true),
  sound: z.enum(TRANSITION_SOUNDS).catch("ho-ho-ho"),
});

const sharedLookSchema = z.object({
  font: z.enum(KARAOKE_FONTS).catch(DEFAULT_KARAOKE_FONT),
});

const setlistSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  songIds: z.array(z.string()).default([]),
  ranges: z.record(z.string(), playRangeSchema).default({}),
  transition: transitionSchema.default(DEFAULT_TRANSITION),
  transitions: z.record(z.string(), transitionSchema).default({}),
  opening: transitionSchema.default(DEFAULT_OPENING),
  startScreen: startScreenSchema.default(DEFAULT_START_SCREEN),
  partyCues: partyCuesSchema.default(DEFAULT_PARTY_CUES),
  finale: finaleSchema.default(DEFAULT_FINALE),
  lobby: backdropSchema.nullable().default(null),
  ending: backdropSchema.nullable().default(null),
  mix: mixSchema.nullable().optional(),
  christmas: z.boolean().optional(),
  shared: sharedLookSchema.nullable().optional(),
  createdAt: z.number(),
  updatedAt: z.number(),
});

const backupSchema = z.object({
  app: z.literal("songbook"),
  version: z.literal(1),
  exportedAt: z.number(),
  songs: z.array(songSchema),
  setlists: z.array(setlistSchema).default([]),
});

export type Backup = z.infer<typeof backupSchema>;

export function buildBackup(songs: Song[], setlists: Setlist[], now: number): Backup {
  return { app: "songbook", version: 1, exportedAt: now, songs, setlists };
}

export type ParsedBackup =
  { ok: true; songs: Song[]; setlists: Setlist[] } | { ok: false; error: string };

/** Read a backup file's text. Fields added after a backup was made fall back to defaults. */
export function parseBackup(text: string): ParsedBackup {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, error: "That file isn't valid JSON." };
  }
  const result = backupSchema.safeParse(json);
  if (!result.success) return { ok: false, error: "That file isn't a songbook backup." };
  return { ok: true, songs: result.data.songs, setlists: result.data.setlists };
}

export function backupFileName(now: Date): string {
  return `songbook-${now.toISOString().slice(0, 10)}.json`;
}
