<script lang="ts">
  import type { Setlist } from "$lib/data/setlist";
  import type { Song } from "$lib/data/song";
  import SongArt from "$lib/components/songs/SongArt.svelte";
  import { videoLengthsState } from "$lib/stores/videoLengths.svelte";
  import { cn } from "$lib/utils";
  import { PAGE_ROW_INSET, ROW_HOVER, rowStripe } from "$lib/utils/row-stripe";
  import { formatDuration, runSeconds, setlistEntries } from "$lib/utils/setlist";

  type Props = { setlist: Setlist; songs: Song[]; index: number };
  let { setlist, songs, index }: Props = $props();

  const entries = $derived(setlistEntries(setlist.songIds, songs, setlist.ranges));
  const seconds = $derived(runSeconds(entries, videoLengthsState.byId));
  const summary = $derived.by(() => {
    const count = `${entries.length} ${entries.length === 1 ? "song" : "songs"}`;
    if (!entries.length || seconds == null) return count;
    return `${count} · ${formatDuration(seconds)}`;
  });
</script>

<li>
  <a
    href="/setlists/{setlist.id}"
    class={cn(
      "flex items-center gap-4 py-2.5 text-ink no-underline",
      PAGE_ROW_INSET,
      rowStripe(index),
      ROW_HOVER
    )}
  >
    {#if entries.length}
      <SongArt youtubeId={entries[0].song.youtubeId} class="w-24 md:w-28" />
    {:else}
      <div class="aspect-video w-24 shrink-0 rounded-lg bg-ink/[0.06] md:w-28"></div>
    {/if}
    <div class="min-w-0 flex-1">
      <p class="m-0 truncate text-base font-semibold">{setlist.title}</p>
      <p class="m-0 truncate text-base text-ink-muted">{summary}</p>
    </div>
  </a>
</li>
