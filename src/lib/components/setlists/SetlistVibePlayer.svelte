<script lang="ts">
  import { untrack } from "svelte";
  import YouTubePlayer from "$lib/components/player/YouTubePlayer.svelte";
  import { vibeClip } from "$lib/utils/play-range";
  import { formatDuration, playedStretch, type SetlistEntry } from "$lib/utils/setlist";

  // Plays the middle of a song's part once, for as long as it's mounted.
  type Props = { entry: SetlistEntry; onDone: () => void };
  let { entry, onDone }: Props = $props();

  let currentTime = $state(0);
  let duration = $state(0);
  let seekTo = $state<(seconds: number) => void>(() => {});
  let setVolume = $state<(volume: number) => void>(() => {});

  const stretch = untrack(() => playedStretch(entry));
  const clip = $derived(vibeClip(stretch, duration));
  // A part with no set end has no known middle until the video loads, so it opens
  // silently and jumps there.
  const knownStart = vibeClip(stretch, 0)?.from;
  let placed = $state(knownStart != null);

  const secondsLeft = $derived(placed && clip ? clip.to - Math.max(currentTime, clip.from) : null);

  function jumpToMiddle() {
    if (placed || !clip) return;
    seekTo(clip.from);
    setVolume(100);
    placed = true;
  }

  $effect(() => {
    if (secondsLeft != null && secondsLeft <= 0) onDone();
  });
</script>

<YouTubePlayer
  youtubeId={entry.song.youtubeId}
  start={knownStart ?? stretch.from}
  volume={knownStart == null ? 0 : 100}
  autoplay
  hideCaptions
  class="rounded-lg"
  bind:currentTime
  bind:duration
  bind:seekTo
  bind:setVolume
  onPlay={jumpToMiddle}
  onEnd={onDone}
/>
<p class="m-0 flex justify-between gap-3 px-1 pt-2 text-base">
  <span class="truncate font-semibold text-ink">{entry.song.title}</span>
  {#if secondsLeft != null}
    <span class="shrink-0 text-ink-muted tabular-nums">{formatDuration(secondsLeft)}</span>
  {/if}
</p>
