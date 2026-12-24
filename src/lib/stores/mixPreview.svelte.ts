import { createLyricHandover } from "$lib/stores/lyricHandover.svelte";
import { setlistPalettes } from "$lib/utils/karaoke-look";
import {
  currentClipIndex,
  cutInto,
  firstLineOf,
  handoverAt,
  lyricsEndAt,
  mixesInto,
  mixMoment,
} from "$lib/utils/mix-run";
import type { PlacedClip } from "$lib/utils/mix-timeline";
import { chainedOpenings } from "$lib/utils/part-lyrics";
import type { SetlistEntry } from "$lib/utils/setlist";
import { resolveTransition, type TransitionSettings } from "$lib/utils/transitions";
import { transitionsOf } from "$lib/utils/mix-screens";

type Input = {
  clips: () => readonly PlacedClip[];
  time: () => number;
  entries: () => readonly SetlistEntry[];
  transitions: () => TransitionSettings;
};

/** A surprise handover rolls when it's sung, so the preview always shows the same one. */
const SAME_SURPRISE = () => 0;

/** What the karaoke screen shows at a moment of the timeline, wherever it is dragged to. */
export function createMixPreview({ clips, time, entries, transitions }: Input) {
  const placed = $derived(clips());
  // A clip just split off has no entry until it's saved, but it sings the same song.
  const clipEntries = $derived(
    placed.flatMap((clip): SetlistEntry[] => {
      const known = entries();
      const entry =
        known.find(({ key }) => key === clip.key) ??
        known.find(({ song }) => song.youtubeId === clip.youtubeId);
      return entry ? [{ ...entry, key: clip.key }] : [];
    })
  );
  const intoClips = $derived(transitionsOf(placed, transitions()));
  const openings = $derived(
    chainedOpenings(
      placed.map((clip, index) => ({
        song: clipEntries[index].song,
        startsAt: clip.start,
        endsAt: lyricsEndAt(clip, placed[index + 1]),
        firstLine: firstLineOf(clip),
        cutIn: index > 0 && mixesInto(intoClips[index]) ? cutInto(placed, index) : null,
      }))
    )
  );
  const palettes = $derived(setlistPalettes(clipEntries, transitions()));

  const index = $derived(currentClipIndex(placed, time()));
  const moment = $derived(mixMoment(placed, index, time()));
  const entry = $derived(clipEntries[index]);
  const next = $derived(clipEntries.at(index + 1));

  const lyrics = createLyricHandover({
    run: {
      get entry() {
        return entry;
      },
      get next() {
        return next;
      },
      get playhead() {
        return moment.playhead;
      },
      get segment() {
        return moment.segment;
      },
      get lyricsEnd() {
        return moment.lyricsEnd;
      },
      get firstLine() {
        return moment.firstLine;
      },
      get nextStart() {
        return moment.nextStart;
      },
      get nextPlayhead() {
        return moment.nextPlayhead;
      },
      get nextLyricsEnd() {
        return moment.nextLyricsEnd;
      },
      get nextFirstLine() {
        return moment.nextFirstLine;
      },
      get secondsToCut() {
        return moment.secondsToCut;
      },
    },
    mixesNext: () => next != null && mixesInto(intoClips[index + 1]),
    opening: () => openings[index],
  });

  const handover = $derived(handoverAt(placed, intoClips, time()));
  const handoverIndex = $derived(handover?.index ?? null);
  const handoverLook = $derived(
    handoverIndex == null ? null : resolveTransition(intoClips[handoverIndex], SAME_SURPRISE).look
  );

  return {
    lyrics,
    get entry() {
      return entry;
    },
    get playhead() {
      return moment.playhead;
    },
    get palette() {
      return palettes[lyrics.showingNext ? index + 1 : index];
    },
    /** The look playing over the screen, and which cut it belongs to. */
    get handoverLook() {
      return handoverLook;
    },
    get handoverIndex() {
      return handoverIndex;
    },
    /** The look is still coming in, so the lyrics are off the screen. */
    get handingOver() {
      return handover != null && handover.covering && lyrics.current.activeLine == null;
    },
  };
}
