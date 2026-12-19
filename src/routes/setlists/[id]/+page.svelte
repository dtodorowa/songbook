<script lang="ts">
  import { goto, invalidate } from "$app/navigation";
  import { Mic } from "lucide-svelte";
  import { Button } from "$lib/components/ui/button";
  import BackLink from "$lib/components/shared/BackLink.svelte";
  import ConfirmDeleteDialog from "$lib/components/shared/ConfirmDeleteDialog.svelte";
  import EmptyState from "$lib/components/shared/EmptyState.svelte";
  import PageColumn from "$lib/components/shared/PageColumn.svelte";
  import SetlistRun from "$lib/components/setlists/SetlistRun.svelte";
  import SetlistSongPicker from "$lib/components/setlists/SetlistSongPicker.svelte";
  import SetlistSongRow from "$lib/components/setlists/SetlistSongRow.svelte";
  import SetlistTitle from "$lib/components/setlists/SetlistTitle.svelte";
  import { primeWhoosh } from "$lib/audio/whoosh";
  import {
    deleteSetlist,
    renameSetlist,
    saveSetlistSongs,
    SETLISTS_DEPENDENCY,
  } from "$lib/db/setlists";
  import { cn } from "$lib/utils";
  import { PAGE_ROWS_BLEED } from "$lib/utils/row-stripe";
  import {
    appendSongIds,
    formatDuration,
    moveSongId,
    runSeconds,
    setlistEntries,
  } from "$lib/utils/setlist";
  import type { PageData } from "./$types";

  type Props = { data: PageData };
  let { data }: Props = $props();

  const setlist = $derived(data.setlist);
  const entries = $derived(setlistEntries(setlist.songIds, data.songs));
  const songIds = $derived(entries.map((entry) => entry.song.id));
  const seconds = $derived(runSeconds(entries));
  const summary = $derived.by(() => {
    const count = `${entries.length} ${entries.length === 1 ? "song" : "songs"}`;
    if (seconds == null) return `${count}. Songs that aren't synced play in full.`;
    return `${count}, ${formatDuration(seconds)} of singing.`;
  });

  /** The index the fullscreen run starts from while it's on. */
  let runFrom = $state<number | null>(null);

  function sing(fromIndex: number) {
    primeWhoosh();
    runFrom = fromIndex;
  }

  async function saveSongs(next: string[]) {
    await saveSetlistSongs(setlist.id, next);
    await invalidate(SETLISTS_DEPENDENCY);
  }

  async function rename(title: string) {
    await renameSetlist(setlist.id, title);
    await invalidate(SETLISTS_DEPENDENCY);
  }

  async function remove() {
    await deleteSetlist(setlist.id);
    await invalidate(SETLISTS_DEPENDENCY);
    await goto("/setlists");
  }
</script>

<svelte:head><title>{setlist.title} · songbook</title></svelte:head>

<PageColumn>
  <BackLink href="/setlists" label="Setlists" />

  <header class="@container mt-4">
    <div class="flex flex-col gap-4 @3xl:flex-row @3xl:items-end @3xl:justify-between">
      <div class="min-w-0 flex-1">
        <SetlistTitle title={setlist.title} onRename={rename} />
        {#if entries.length}
          <p class="mt-2 text-lg leading-relaxed text-ink-muted">{summary}</p>
        {/if}
      </div>
      <div class="flex shrink-0 items-center gap-2">
        <Button size="lg" onclick={() => sing(0)} disabled={!entries.length}>
          <Mic class="h-4.5 w-4.5" />
          Sing
        </Button>
        <ConfirmDeleteDialog
          thing="setlist"
          title={setlist.title}
          description="Only the setlist goes. Its songs stay in your library."
          ondelete={remove}
        />
      </div>
    </div>
  </header>

  {#if entries.length}
    <ol class={cn("mt-8 list-none p-0", PAGE_ROWS_BLEED)}>
      {#each entries as entry, index (entry.song.id)}
        <SetlistSongRow
          {entry}
          {index}
          count={entries.length}
          onPlay={() => sing(index)}
          onMove={(direction) => saveSongs(moveSongId(songIds, index, index + direction))}
          onRemove={() => saveSongs(songIds.filter((id) => id !== entry.song.id))}
        />
      {/each}
    </ol>
  {:else}
    <EmptyState title="No songs yet" hint="Add some below, in the order you want to sing them." />
  {/if}

  <SetlistSongPicker
    songs={data.songs}
    inSetlist={songIds}
    onAdd={(added) => saveSongs(appendSongIds(songIds, added))}
  />
</PageColumn>

{#if runFrom != null}
  <SetlistRun {entries} startIndex={runFrom} onExit={() => (runFrom = null)} />
{/if}
