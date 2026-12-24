<script lang="ts">
  import type { SyncEvent } from "$lib/data/lyrics-sync";
  import type { MixEditor } from "$lib/stores/mixEditor.svelte";
  import type { Waveform } from "$lib/stores/songAudio.svelte";
  import { cn } from "$lib/utils";
  import { dragHandle } from "$lib/utils/drag-handle";
  import type { SongBeats } from "$lib/utils/mix-beats";
  import { EVEN_MIDDLE, fadeLine } from "$lib/utils/mix-levels";
  import type { PlacedClip } from "$lib/utils/mix-timeline";
  import { wordsOnClip } from "$lib/utils/mix-view";
  import MixBeats from "./MixBeats.svelte";
  import MixWaveform from "./MixWaveform.svelte";

  // One part of a song on the timeline. Drag the middle to move it, an edge to trim
  // it, and the round handles on the line to fade it: the top one for
  // how long, the one on the slope for how fast. The handles
  // only show on the clip that's selected or under the pointer.
  type Props = {
    editor: MixEditor;
    clip: PlacedClip;
    title: string;
    events: readonly SyncEvent[];
    waveform: Waveform;
    beats: SongBeats | undefined;
    zoom: number;
    hue: number;
    /** The stretch of the timeline on screen, in seconds. */
    view: { from: number; to: number };
  };
  let { editor, clip, title, events, waveform, beats, zoom, hue, view }: Props = $props();

  const TITLE_PX = 24;
  const WAVEFORM_PX = 56;
  const SNAP_PX = 8;
  /** Any narrower and the handles would cover the clip. */
  const HANDLES_MIN_PX = 48;

  const width = $derived(clip.length * zoom);
  const selected = $derived(editor.selectedClip?.key === clip.key);
  /** Any narrower and only a letter or two would show. */
  const TITLE_MIN_PX = 44;
  const hasHandles = $derived(width >= HANDLES_MIN_PX);
  const visible = $derived({
    from: Math.max(0, (view.from - clip.at) * zoom),
    to: Math.min(width, (view.to - clip.at) * zoom),
  });
  const words = $derived(
    wordsOnClip(events, clip, zoom).filter(
      ({ left, width: wordsWidth }) => left + wordsWidth > visible.from && left < visible.to
    )
  );

  /** Where the lyrics start showing, when lines before that are left out. */
  const lyricsFromPx = $derived(((clip.firstLineAt ?? clip.start) - clip.start) * zoom);

  const snapReach = (free: boolean) => (free ? 0 : SNAP_PX / zoom);
  const select = () => editor.select({ kind: "clip", key: clip.key });
  const landing = { onDrop: () => editor.drop(), onCancel: () => editor.cancelDrag() };

  const move = dragHandle({
    onPress: select,
    onDrag: (pixels, free) => editor.dragClip(clip.key, pixels / zoom, snapReach(free)),
    ...landing,
  });
  const trim = (edge: "start" | "end") =>
    dragHandle({
      onPress: select,
      onDrag: (pixels, free) => editor.dragEdge(clip.key, edge, pixels / zoom, snapReach(free)),
      ...landing,
    });
  /** Any closer together and the two handles of a fade would overlap. */
  const FADE_MIDDLE_MIN_PX = 44;

  const fadeDrags = (edge: "fadeIn" | "fadeOut") => ({
    lengthDrag: dragHandle({
      onPress: select,
      onDrag: (pixels) => editor.dragFade(clip.key, edge, pixels / zoom),
      ...landing,
    }),
    middleDrag: dragHandle({
      axis: "y",
      onPress: select,
      onDrag: (pixels) => editor.dragFadeMiddle(clip.key, edge, -pixels / WAVEFORM_PX),
      ...landing,
    }),
  });
  const fadeInDrags = fadeDrags("fadeIn");
  const fadeOutDrags = fadeDrags("fadeOut");
  const handleColor = $derived(`oklch(0.6 0.15 ${hue})`);
  const fadeHandles = $derived([
    {
      edge: "fadeIn" as const,
      label: "Fade in",
      seconds: clip.fadeIn,
      x: Math.max(18, clip.fadeIn * zoom),
      middleX: (clip.fadeIn * zoom) / 2,
      middle: clip.fadeInMiddle ?? EVEN_MIDDLE,
      hasMiddle: clip.fadeIn * zoom >= FADE_MIDDLE_MIN_PX,
      ...fadeInDrags,
    },
    {
      edge: "fadeOut" as const,
      label: "Fade out",
      seconds: clip.fadeOut,
      x: Math.min(width - 20, (clip.length - clip.fadeOut) * zoom),
      middleX: width - (clip.fadeOut * zoom) / 2,
      middle: clip.fadeOutMiddle ?? EVEN_MIDDLE,
      hasMiddle: clip.fadeOut * zoom >= FADE_MIDDLE_MIN_PX,
      ...fadeOutDrags,
    },
  ]);
  const trimsStart = trim("start");
  const trimsEnd = trim("end");

  const TRIM_HANDLE =
    "absolute inset-y-0 z-10 w-2.5 cursor-ew-resize touch-none border-none bg-ink/25 p-0 hover:bg-ink/50";
  const FADE_HANDLE =
    "absolute z-20 h-4 w-4 -translate-1/2 touch-none rounded-full border-2 border-white p-0 shadow hover:scale-125";
  const SHOWN_WHEN_NEEDED =
    "transition-opacity duration-150 group-hover/clip:opacity-100 group-focus-within/clip:opacity-100";
  const handleShown = $derived(cn(SHOWN_WHEN_NEEDED, !selected && "opacity-0"));
</script>

<div
  class={cn(
    "group/clip absolute overflow-hidden rounded-lg border bg-card",
    selected ? "z-10 border-accent-purple ring-2 ring-accent-purple/40" : "border-ink/20"
  )}
  style="left: {clip.at * zoom}px; width: {width}px; height: {TITLE_PX + WAVEFORM_PX + 20}px;"
>
  <button
    type="button"
    class="absolute inset-0 cursor-grab touch-none border-none p-0 text-left font-sans active:cursor-grabbing"
    style="background: oklch(0.68 0.13 {hue} / 0.16);"
    aria-label="Move {title}"
    {title}
    aria-pressed={selected}
    {@attach move}
  >
    {#if width >= TITLE_MIN_PX}
      <span
        class="absolute top-0 left-0 max-w-full truncate px-3 text-sm font-semibold text-ink"
        style="line-height: {TITLE_PX}px; transform: translateX({visible.from}px);"
      >
        {title}
      </span>
    {/if}
    <span class="absolute inset-x-0 block" style="top: {TITLE_PX}px; height: {WAVEFORM_PX}px;">
      {#if visible.to > visible.from}
        <MixWaveform {clip} {waveform} {zoom} {visible} {hue} height={WAVEFORM_PX} />
        <MixBeats {clip} song={beats} {zoom} {visible} height={WAVEFORM_PX} minGapPx={SNAP_PX} />
      {/if}
      <svg
        class="absolute inset-0 overflow-visible"
        {width}
        height={WAVEFORM_PX}
        aria-hidden="true"
      >
        <polyline
          points={fadeLine(clip, width, WAVEFORM_PX)}
          fill="none"
          stroke="currentColor"
          stroke-width="1.5"
          class="text-ink/60"
        />
      </svg>
    </span>
    {#each words as line (line.left)}
      <span
        class={cn(
          "absolute bottom-0 truncate border-l border-ink/30 pl-1 text-sm leading-5 text-ink-muted",
          line.left < lyricsFromPx && "line-through opacity-50"
        )}
        style="left: {line.left}px; width: {line.width}px;"
      >
        {line.text}
      </span>
    {/each}
  </button>

  {#if hasHandles}
    <button
      type="button"
      class={cn(TRIM_HANDLE, handleShown, "left-0")}
      aria-label="Trim the start of {title}"
      title="Trim the start"
      {@attach trimsStart}
    ></button>
    <button
      type="button"
      class={cn(TRIM_HANDLE, handleShown, "right-0")}
      aria-label="Trim the end of {title}"
      title="Trim the end"
      {@attach trimsEnd}
    ></button>
    {#each fadeHandles as fade (fade.edge)}
      <button
        type="button"
        class={cn(FADE_HANDLE, handleShown, "cursor-ew-resize")}
        style="left: {fade.x}px; top: {TITLE_PX}px; background: {handleColor};"
        aria-label="{fade.label} {title}, {fade.seconds.toFixed(1)} seconds"
        title="{fade.label}: drag sideways for how long"
        {@attach fade.lengthDrag}
      ></button>
      {#if fade.hasMiddle}
        <button
          type="button"
          class={cn(FADE_HANDLE, handleShown, "cursor-ns-resize")}
          style="left: {fade.middleX}px; top: {TITLE_PX +
            (1 - fade.middle) * WAVEFORM_PX}px; background: {handleColor};"
          aria-label="{fade.label} shape of {title}, {Math.round(fade.middle * 100)}% halfway"
          title="Drag up or down for how fast it fades. Double-click to even it out."
          ondblclick={() => editor.evenOutFade(clip.key, fade.edge)}
          {@attach fade.middleDrag}
        ></button>
      {/if}
      {#if selected && fade.hasMiddle}
        <span
          class="pointer-events-none absolute bottom-0 z-20 -translate-x-1/2 rounded-full bg-card px-2 text-sm leading-5 whitespace-nowrap text-ink tabular-nums"
          style="left: {fade.middleX}px;"
        >
          {fade.seconds.toFixed(1)}s, {Math.round(fade.middle * 100)}%
        </span>
      {/if}
    {/each}
  {/if}
</div>
