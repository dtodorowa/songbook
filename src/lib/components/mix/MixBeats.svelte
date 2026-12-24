<script lang="ts">
  import { beatsApart, type SongBeats } from "$lib/utils/mix-beats";
  import type { PlacedClip } from "$lib/utils/mix-timeline";

  // Lines over a clip's waveform where the beats fall, taller and darker on the first
  // of each bar.
  type Props = {
    clip: PlacedClip;
    song: SongBeats | undefined;
    zoom: number;
    /** The stretch of the clip on screen, in pixels from its left edge. */
    visible: { from: number; to: number };
    height: number;
    /** Beats closer together than this are left out. */
    minGapPx: number;
  };
  let { clip, song, zoom, visible, height, minGapPx }: Props = $props();

  const shown = $derived(beatsApart(song, minGapPx / zoom));
  const downbeats = $derived(new Set(song?.downbeats));
  const lines = $derived(
    shown
      .map((beat) => ({ x: (beat - clip.start) * zoom, isDownbeat: downbeats.has(beat) }))
      .filter(({ x }) => x >= visible.from && x <= visible.to)
  );

  function pathOf(isDownbeat: boolean, top: number): string {
    return lines
      .filter((line) => line.isDownbeat === isDownbeat)
      .map(({ x }) => `M${x.toFixed(1)} ${top}V${height}`)
      .join("");
  }
</script>

<svg class="absolute inset-0 h-full w-full" aria-hidden="true">
  <path d={pathOf(false, height * 0.6)} stroke="currentColor" class="text-ink/30" />
  <path d={pathOf(true, 0)} stroke="currentColor" class="text-ink/50" />
</svg>
