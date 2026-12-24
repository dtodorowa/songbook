import { KARAOKE_PALETTES, type KaraokeLook, type KaraokePalette } from "$lib/data/karaoke-look";
import type { SetlistEntry } from "./setlist";
import { transitionInto, type TransitionSettings } from "./transitions";

function hashOf(text: string): number {
  let hash = 0;
  for (const character of text) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  return hash;
}

/** A song sung on its own: its chosen palette, or one fixed by its id so it never changes. */
export function lookForSong(songId: string, look: KaraokeLook): KaraokePalette {
  if (look !== "auto") return look;
  return KARAOKE_PALETTES[hashOf(songId) % KARAOKE_PALETTES.length];
}

/**
 * A setlist's palettes in running order. Chosen ones stay; `auto` songs rotate by
 * position, stepping past a colour that would match the song before or a chosen one after,
 * so no two songs in a row look the same unless both were picked that way. An `auto` song
 * that `carriesOver` keeps the colour of the one before it.
 */
export function resolveLooks(
  looks: readonly KaraokeLook[],
  carriesOver: readonly boolean[] = []
): KaraokePalette[] {
  const resolved: KaraokePalette[] = [];
  looks.forEach((look, index) => {
    if (look !== "auto") {
      resolved.push(look);
      return;
    }
    const previous = resolved[index - 1];
    if (previous && carriesOver[index]) {
      resolved.push(previous);
      return;
    }
    const next = looks[index + 1];
    for (let step = 0; step < KARAOKE_PALETTES.length; step++) {
      const candidate = KARAOKE_PALETTES[(index + step) % KARAOKE_PALETTES.length];
      if (candidate !== previous && candidate !== next) {
        resolved.push(candidate);
        return;
      }
    }
  });
  return resolved;
}

/** The palettes of a setlist. Songs mixed together share one, so a mix has no visible seam. */
export function setlistPalettes(
  entries: readonly SetlistEntry[],
  transitions: TransitionSettings
): KaraokePalette[] {
  return resolveLooks(
    entries.map((entry) => entry.song.karaokeLook),
    entries.map((entry) => transitionInto(transitions, entry.key).look === "mix")
  );
}

/** The setting after this one, for a control that cycles through them. */
export function nextLook(look: KaraokeLook): KaraokeLook {
  const order: KaraokeLook[] = ["auto", ...KARAOKE_PALETTES];
  return order[(order.indexOf(look) + 1) % order.length];
}
