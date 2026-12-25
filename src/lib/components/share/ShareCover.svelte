<script lang="ts">
  import { Mic } from "lucide-svelte";
  import KaraokeLights from "$lib/components/lyrics/KaraokeLights.svelte";
  import PageColumn from "$lib/components/shared/PageColumn.svelte";
  import SongArt from "$lib/components/songs/SongArt.svelte";
  import { Button } from "$lib/components/ui/button";
  import { useFestive } from "$lib/stores/festive.svelte";
  import { cn } from "$lib/utils";
  import { PAGE_ROW_INSET, PAGE_ROWS_BLEED, rowStripe } from "$lib/utils/row-stripe";
  import { formatDuration, runSeconds, songCount, type SetlistEntry } from "$lib/utils/setlist";
  import type { PreviewMoment } from "$lib/utils/show-preview";
  import SharePreview from "./SharePreview.svelte";

  // What a guest sees first: what this karaoke is, a taste of it, and the songs in it.
  type Props = {
    title: string;
    entries: SetlistEntry[];
    moments: PreviewMoment[];
    /** The start screen keeps the songs secret, so this page does too. */
    secretSongs: boolean;
    onSing: () => void;
  };
  let { title, entries, moments, secretSongs, onSing }: Props = $props();

  const christmas = useFestive();
  const songs = $derived([
    ...new Map(entries.map((entry) => [entry.song.id, entry.song])).values(),
  ]);
  const seconds = $derived(runSeconds(entries));
</script>

{#if christmas.on}
  <div class="pointer-events-none fixed inset-0"><KaraokeLights /></div>
{/if}

<PageColumn class="relative z-10 max-w-3xl px-10 pt-14 md:px-14 md:pt-16">
  <h1 class="m-0 font-serif text-4xl font-bold tracking-tight text-ink md:text-5xl">{title}</h1>
  <p class="mt-2 text-lg text-ink-muted">
    {songCount(songs.length)} to sing along to{seconds == null
      ? ""
      : `, ${formatDuration(seconds)} in all`}.
  </p>
  {#if moments.length}
    <div class="mt-6"><SharePreview {moments} showTitles={!secretSongs} {onSing} /></div>
  {/if}
  <Button size="lg" class="mt-6" onclick={onSing}>
    <Mic class="h-4.5 w-4.5" />
    Sing
  </Button>

  {#if !secretSongs}
    <h2 class="mt-10 mb-3 font-serif text-2xl text-ink">Songs</h2>
    <ol class={cn("m-0 list-none p-0", PAGE_ROWS_BLEED)}>
      {#each songs as song, index (song.id)}
        <li class={cn("flex items-center gap-4 py-2.5", PAGE_ROW_INSET, rowStripe(index))}>
          <SongArt youtubeId={song.youtubeId} class="w-20" />
          <div class="min-w-0">
            <p class="m-0 truncate text-base font-semibold text-ink">{song.title}</p>
            {#if song.artist}<p class="m-0 truncate text-base text-ink-muted">{song.artist}</p>{/if}
          </div>
        </li>
      {/each}
    </ol>
  {/if}
</PageColumn>
