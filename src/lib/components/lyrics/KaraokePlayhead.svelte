<script lang="ts">
  import { formatSyncTime } from "$lib/utils/lyrics-sync-timeline";

  type Props = {
    currentTime: number;
    start: number;
    end: number;
    onSeek: (seconds: number) => void;
  };
  let { currentTime, start, end, onSeek }: Props = $props();

  // The video moves on release: YouTube stalls when it's sent a jump for every pixel.
  let draggedTo = $state<number | null>(null);
  const shown = $derived(Math.min(end, Math.max(start, draggedTo ?? currentTime)));

  function drop(seconds: number) {
    onSeek(seconds);
    draggedTo = null;
  }

  // The arrows also step through lyrics that aren't synced.
  function keepArrows(event: KeyboardEvent) {
    if (event.key.startsWith("Arrow")) event.stopPropagation();
  }
</script>

<div class="flex items-center gap-4 text-base text-stage-ink/80 tabular-nums">
  <span class="w-14 text-right">{formatSyncTime(shown)}</span>
  <input
    type="range"
    min={start}
    max={end}
    step={0.1}
    value={shown}
    oninput={(event) => (draggedTo = event.currentTarget.valueAsNumber)}
    onchange={(event) => drop(event.currentTarget.valueAsNumber)}
    onkeydown={keepArrows}
    aria-label="Playhead"
    aria-valuetext={formatSyncTime(shown)}
    class="h-11 min-w-0 flex-1 cursor-pointer accent-stage-ink"
  />
  <span class="w-14">{formatSyncTime(end)}</span>
</div>
