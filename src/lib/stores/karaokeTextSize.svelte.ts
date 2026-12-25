import { getContext, setContext } from "svelte";
import { innerHeight, innerWidth } from "svelte/reactivity/window";
import { KARAOKE_FONT_FACES, type KaraokeFont } from "$lib/data/karaoke-font";
import { lyricLines } from "$lib/data/lyrics-sync";
import type { Song } from "$lib/data/song";
import { resolveKaraokeFont } from "$lib/utils/karaoke-font";
import {
  parseTextScales,
  RECOMMENDED_TEXT_SCALE,
  recommendedTextSize,
  twoRowWidth,
} from "$lib/utils/karaoke-text-size";
import { karaokeFontState } from "./karaokeFont.svelte";

const STORAGE_KEY = "karaoke-text-scales";
const MEASURED_AT = 100;

/**
 * How far each setlist or song is tweaked from its recommended size. Remembered per device,
 * since the right size depends on the screen.
 */
class KaraokeTextScales {
  private byKey = $state<Record<string, number>>({});

  init() {
    this.byKey = parseTextScales(localStorage.getItem(STORAGE_KEY));
  }

  of(key: string): number {
    return this.byKey[key] ?? RECOMMENDED_TEXT_SCALE;
  }

  choose(key: string, scale: number) {
    if (scale === RECOMMENDED_TEXT_SCALE) delete this.byKey[key];
    else this.byKey[key] = scale;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.byKey));
  }
}

export const karaokeTextScales = new KaraokeTextScales();

function fontAt(font: KaraokeFont): string {
  return `700 ${MEASURED_AT}px ${KARAOKE_FONT_FACES[font].family}`;
}

function measurer(font: KaraokeFont): (text: string) => number {
  const context = document.createElement("canvas").getContext("2d");
  if (!context) return () => 0;
  context.font = fontAt(font);
  const spacing = parseFloat(KARAOKE_FONT_FACES[font].letterSpacing);
  return (text) => context.measureText(text).width / MEASURED_AT + text.length * spacing;
}

type Input = {
  /** What a tweak is remembered under: the setlist's id, or the song's. */
  key: () => string;
  /** The songs that share one size. */
  songs: () => readonly Song[];
  isSetlist?: boolean;
};

function createKaraokeTextSize({ key, songs, isSetlist = false }: Input) {
  let fontsLoaded = $state(0);

  const texts = $derived(
    songs().map((song) => ({
      lyrics: song.lyrics,
      font: resolveKaraokeFont(song.karaokeFont, karaokeFontState.everySong),
    }))
  );

  // A font measures wrong until it has loaded, so the widths are taken again after.
  $effect(() => {
    const loads = texts.map(({ font, lyrics }) => document.fonts.load(fontAt(font), lyrics));
    Promise.allSettled(loads).then(() => (fontsLoaded += 1));
  });

  const twoRowWidths = $derived.by(() => {
    void fontsLoaded;
    return texts.flatMap(({ font, lyrics }) => {
      const widthAt1 = measurer(font);
      return lyricLines(lyrics).map((line) => twoRowWidth(line, widthAt1));
    });
  });
  const recommended = $derived(
    recommendedTextSize(twoRowWidths, {
      width: innerWidth.current ?? 0,
      height: innerHeight.current ?? 0,
    })
  );
  const scale = $derived(karaokeTextScales.of(key()));

  return {
    isSetlist,
    get scale() {
      return scale;
    },
    get pixels() {
      return recommended * scale;
    },
    choose(next: number) {
      karaokeTextScales.choose(key(), next);
    },
  };
}

export type KaraokeTextSize = ReturnType<typeof createKaraokeTextSize>;

const CONTEXT_KEY = Symbol("karaoke-text-size");

/** Sets one lyric size for all the karaoke screens under this component. */
export function provideKaraokeTextSize(input: Input) {
  setContext(CONTEXT_KEY, createKaraokeTextSize(input));
}

export function useKaraokeTextSize(): KaraokeTextSize {
  return getContext<KaraokeTextSize>(CONTEXT_KEY);
}
