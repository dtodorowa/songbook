<script lang="ts">
  import { untrack } from "svelte";
  import YouTubePlayer from "$lib/components/player/YouTubePlayer.svelte";
  import SegmentedToggle from "$lib/components/shared/SegmentedToggle.svelte";
  import { Button } from "$lib/components/ui/button";
  import type { PlayRange } from "$lib/data/setlist";
  import { cn } from "$lib/utils";
  import {
    lineSpan,
    previewClip,
    spanBetween,
    sungLines,
    type PreviewClip,
    type RangeEdge,
  } from "$lib/utils/play-range";
  import {
    formatClock,
    parseClock,
    playedStretch,
    type OtherPart,
    type SetlistEntry,
  } from "$lib/utils/setlist";
  import SetlistPartLines from "./SetlistPartLines.svelte";
  import SetlistRangeEdge from "./SetlistRangeEdge.svelte";

  type Props = {
    entry: SetlistEntry;
    others: OtherPart[];
    onSave: (range: PlayRange) => void;
    onCancel: () => void;
  };
  let { entry, others, onSave, onCancel }: Props = $props();

  type Kind = PlayRange["kind"];
  const OPTIONS: { value: Kind; label: string }[] = [
    { value: "sung", label: "Sung part" },
    { value: "full", label: "Whole song" },
    { value: "custom", label: "Custom" },
  ];

  // Everything here is a draft until Save.
  const initial = untrack(() => playedStretch(entry));
  let kind = $state<Kind>(untrack(() => entry.range.kind));
  let startText = $state(formatClock(initial.from));
  let endText = $state(initial.to == null ? "" : formatClock(initial.to));
  /** The line tapped first, while the other end is still to be tapped. */
  let anchor = $state<number | null>(null);
  /** What is playing: one end of the part, or a line by its index. */
  let previewing = $state<RangeEdge | number | null>(null);
  /** The player stays once it's loaded, so going from line to line doesn't wait for it. */
  let playerWanted = $state(false);
  let previewStartedAt = 0;
  let currentTime = $state(0);
  let seekTo = $state<(seconds: number) => void>(() => {});
  let play = $state(() => {});
  let pause = $state(() => {});

  const start = $derived(parseClock(startText));
  const end = $derived(endText.trim() ? parseClock(endText) : null);
  const error = $derived.by(() => {
    if (kind !== "custom") return "";
    if (start == null) return "Start needs a time like 0:45.";
    if (endText.trim() && end == null)
      return "End needs a time like 2:10, or leave it empty to play to the end.";
    if (end != null && end <= start) return "End has to come after start.";
    return "";
  });
  const range = $derived.by<PlayRange | null>(() => {
    if (kind !== "custom") return { kind };
    if (error || start == null) return null;
    return { kind, start, end };
  });

  const lines = $derived(sungLines(entry.song));
  const picked = $derived(range && lineSpan(lines, playedStretch({ ...entry, range })));
  const clip = $derived.by<PreviewClip | null>(() => {
    if (previewing == null) return null;
    if (typeof previewing === "number") return lines[previewing];
    return range?.kind === "custom" ? previewClip(previewing, range) : null;
  });
  const hint = $derived.by(() => {
    if (!lines.length) return "This song isn't synced yet, so choose Custom and type the times.";
    if (anchor != null) return "Now tap the last line.";
    return "Tap the first line of the part, then the last.";
  });

  function choose(next: Kind) {
    kind = next;
    anchor = null;
    previewing = null;
  }

  function tapLine(index: number) {
    const span = spanBetween(anchor ?? index, index);
    anchor = anchor == null ? index : null;
    kind = "custom";
    startText = formatClock(lines[span.first].from);
    endText = formatClock(lines[span.last].to);
    if (typeof previewing !== "number") replayPreview();
  }

  function replayPreview() {
    if (!clip) return;
    previewStartedAt = performance.now();
    seekTo(clip.from);
  }

  function togglePreview(target: RangeEdge | number) {
    previewing = previewing === target ? null : target;
    playerWanted = true;
    replayPreview();
  }

  $effect(() => {
    if (clip) play();
    else pause();
  });

  // Right after a jump the player can still report where it was before.
  const JUMP_MS = 800;

  // An end of the part loops while it's tuned. A line plays once.
  $effect(() => {
    if (typeof previewing !== "number" || !clip || currentTime < clip.to) return;
    if (performance.now() - previewStartedAt > JUMP_MS) previewing = null;
  });
</script>

<div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
  <SegmentedToggle label="Part to play" options={OPTIONS} value={kind} onchange={choose} />
  <p class="m-0 text-base text-ink-muted" aria-live="polite">{hint}</p>
</div>

{#if lines.length}
  <SetlistPartLines
    {lines}
    {picked}
    {others}
    previewing={typeof previewing === "number" ? previewing : null}
    onTap={tapLine}
    onTogglePreview={togglePreview}
  />
{:else}
  <div class="flex-1"></div>
{/if}

{#if error}
  <p class="m-0 text-base text-red-500" role="alert">{error}</p>
{/if}

<div class="flex flex-wrap items-center gap-x-6 gap-y-3">
  {#if kind === "custom"}
    <SetlistRangeEdge
      label="Start"
      bind:text={startText}
      placeholder="0:45"
      invalid={error.startsWith("Start")}
      previewing={previewing === "start"}
      onNudge={replayPreview}
      onTogglePreview={() => togglePreview("start")}
    />
    <SetlistRangeEdge
      label="End"
      bind:text={endText}
      placeholder="To the end"
      invalid={error.startsWith("End")}
      previewing={previewing === "end"}
      onNudge={replayPreview}
      onTogglePreview={() => togglePreview("end")}
    />
  {/if}
  {#if playerWanted}
    <YouTubePlayer
      youtubeId={entry.song.youtubeId}
      start={clip?.from ?? 0}
      loopEnd={clip?.to ?? null}
      autoplay
      loop={typeof previewing === "string"}
      hideCaptions
      class={cn("w-24 rounded-lg", !clip && "invisible")}
      bind:currentTime
      bind:seekTo
      bind:play
      bind:pause
      onPlay={() => !clip && pause()}
      onEnd={() => (previewing = null)}
    />
  {/if}
  <div class="ml-auto flex items-center gap-2">
    <Button variant="ghost" onclick={onCancel}>Cancel</Button>
    <Button onclick={() => range && onSave(range)} disabled={!range}>Save part</Button>
  </div>
</div>
