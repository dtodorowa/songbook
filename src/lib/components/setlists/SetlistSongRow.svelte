<script lang="ts">
  import { ArrowDown, ArrowUp, Play, X } from "lucide-svelte";
  import { Button } from "$lib/components/ui/button";
  import SongArt from "$lib/components/songs/SongArt.svelte";
  import { cn } from "$lib/utils";
  import { PAGE_ROW_INSET, rowStripe } from "$lib/utils/row-stripe";
  import { songHref } from "$lib/utils/song-links";
  import { formatDuration, type SetlistEntry } from "$lib/utils/setlist";

  type Props = {
    entry: SetlistEntry;
    index: number;
    count: number;
    onPlay: () => void;
    onMove: (direction: -1 | 1) => void;
    onRemove: () => void;
  };
  let { entry, index, count, onPlay, onMove, onRemove }: Props = $props();

  const note = $derived.by(() => {
    if (entry.window) return `Sung part ${formatDuration(entry.window.to - entry.window.from)}`;
    if (entry.song.lyrics.trim()) return "Not synced, so it plays in full";
    return "No lyrics yet, so it plays in full";
  });
</script>

<li class={cn("flex items-center gap-3 py-2.5 md:gap-4", PAGE_ROW_INSET, rowStripe(index))}>
  <span class="w-6 shrink-0 text-right text-base text-ink-faint tabular-nums">{index + 1}</span>
  <SongArt youtubeId={entry.song.youtubeId} class="hidden w-20 sm:block md:w-24" />
  <div class="min-w-0 flex-1">
    <a
      href={songHref(entry.song.id)}
      class="block truncate text-base font-semibold text-ink no-underline hover:underline"
    >
      {entry.song.title}
    </a>
    <p class="m-0 truncate text-base text-ink-muted">
      {#if entry.song.artist}<span>{`${entry.song.artist} · `}</span>{/if}<span
        class={cn(!entry.window && "text-ink-faint")}
      >
        {note}
      </span>
    </p>
  </div>
  <div class="flex shrink-0 items-center gap-0.5">
    <Button
      variant="ghost"
      size="sm"
      iconOnly
      onclick={onPlay}
      aria-label="Sing from {entry.song.title}"
      title="Sing from here"
    >
      <Play class="h-4 w-4" />
    </Button>
    <Button
      variant="ghost"
      size="sm"
      iconOnly
      onclick={() => onMove(-1)}
      disabled={index === 0}
      aria-label="Move {entry.song.title} up"
      title="Move up"
    >
      <ArrowUp class="h-4 w-4" />
    </Button>
    <Button
      variant="ghost"
      size="sm"
      iconOnly
      onclick={() => onMove(1)}
      disabled={index === count - 1}
      aria-label="Move {entry.song.title} down"
      title="Move down"
    >
      <ArrowDown class="h-4 w-4" />
    </Button>
    <Button
      variant="ghost"
      size="sm"
      iconOnly
      onclick={onRemove}
      aria-label="Remove {entry.song.title}"
      title="Remove from setlist"
    >
      <X class="h-4 w-4" />
    </Button>
  </div>
</li>
