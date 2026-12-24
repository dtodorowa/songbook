<script lang="ts">
  import { Mic, Plus } from "lucide-svelte";
  import { Button } from "$lib/components/ui/button";
  import SearchBar from "$lib/components/shared/SearchBar.svelte";
  import SongArt from "$lib/components/songs/SongArt.svelte";
  import { isSynced, type Song } from "$lib/data/song";
  import { cn } from "$lib/utils";
  import { FILTER_PILL, FILTER_PILL_OFF, FILTER_PILL_ON } from "$lib/utils/filter-pill";
  import { PRESS } from "$lib/utils/press";
  import { PAGE_ROW_INSET, PAGE_ROWS_BLEED, ROW_HOVER, rowStripe } from "$lib/utils/row-stripe";
  import { categoryCounts, filterSongs } from "$lib/utils/song-library";

  // The library to add from. A song can go in more than once, to sing different parts
  // of it. A category narrows the list, and Add all takes what isn't in yet.
  type Props = {
    songs: Song[];
    /** Ids of the songs already in the setlist. */
    inSetlist: string[];
    onAdd: (songIds: string[]) => void;
  };
  let { songs, inSetlist, onAdd }: Props = $props();

  let query = $state("");
  let category = $state<string | null>(null);

  const categories = $derived(categoryCounts(songs));
  const present = $derived(new Set(inSetlist));
  const matches = $derived(filterSongs(songs, { query, category, sort: "title" }));
  const missing = $derived(matches.filter((song) => !present.has(song.id)));
  const narrowed = $derived(!!query.trim() || category != null);
</script>

<section aria-labelledby="add-songs">
  <div class="flex flex-wrap items-end justify-between gap-3">
    <h2 id="add-songs" class="m-0 font-serif text-2xl text-ink">Add songs</h2>
    {#if narrowed && missing.length > 1}
      <Button variant="outline" onclick={() => onAdd(missing.map((song) => song.id))}>
        <Plus class="h-4 w-4" />
        Add all {missing.length}
      </Button>
    {/if}
  </div>

  <div class="mt-4 flex flex-col gap-3">
    <SearchBar bind:value={query} placeholder="Search your songs" class="sm:max-w-md" />
    {#if categories.length}
      <div class="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
        <button
          type="button"
          onclick={() => (category = null)}
          aria-pressed={category === null}
          class={cn(FILTER_PILL, PRESS, category === null ? FILTER_PILL_ON : FILTER_PILL_OFF)}
        >
          All
        </button>
        {#each categories as option (option.name)}
          {@const on = category === option.name}
          <button
            type="button"
            onclick={() => (category = on ? null : option.name)}
            aria-pressed={on}
            class={cn(FILTER_PILL, PRESS, on ? FILTER_PILL_ON : FILTER_PILL_OFF)}
          >
            {option.name}
            <span class="tabular-nums opacity-60">{option.count}</span>
          </button>
        {/each}
      </div>
    {/if}
  </div>

  {#if matches.length}
    <ul class={cn("mt-4 list-none p-0", PAGE_ROWS_BLEED)}>
      {#each matches as song, index (song.id)}
        <li>
          <button
            type="button"
            onclick={() => onAdd([song.id])}
            class={cn(
              "flex w-full cursor-pointer items-center gap-4 border-none bg-transparent py-2 text-left text-ink",
              PAGE_ROW_INSET,
              rowStripe(index),
              ROW_HOVER
            )}
          >
            <SongArt youtubeId={song.youtubeId} class="w-20" />
            <span class="min-w-0 flex-1">
              <span class="block truncate text-base font-semibold">{song.title}</span>
              {#if song.artist}
                <span class="block truncate text-base text-ink-muted">{song.artist}</span>
              {/if}
            </span>
            {#if present.has(song.id)}
              <span class="shrink-0 text-sm text-ink-muted">In setlist</span>
            {/if}
            {#if isSynced(song)}
              <span title="Lyrics synced" class="text-ink-muted">
                <Mic class="h-4.5 w-4.5" aria-label="Lyrics synced" />
              </span>
            {/if}
            <span
              class="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink/[0.06] text-ink"
              aria-hidden="true"
            >
              <Plus class="h-4 w-4" />
            </span>
            <span class="sr-only">Add {song.title}{present.has(song.id) ? " again" : ""}</span>
          </button>
        </li>
      {/each}
    </ul>
  {:else}
    <p class="mt-4 text-base text-ink-muted">
      {songs.length ? "No songs match." : "Add songs to your library first."}
    </p>
  {/if}
</section>
