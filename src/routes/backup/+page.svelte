<script lang="ts">
  import { invalidate } from "$app/navigation";
  import { Download, Upload } from "lucide-svelte";
  import { Button } from "$lib/components/ui/button";
  import Card from "$lib/components/shared/Card.svelte";
  import LibraryFileStatus from "$lib/components/shared/LibraryFileStatus.svelte";
  import OfflineVideos from "$lib/components/shared/OfflineVideos.svelte";
  import PageColumn from "$lib/components/shared/PageColumn.svelte";
  import PageHeader from "$lib/components/shared/PageHeader.svelte";
  import { importSetlists, SETLISTS_DEPENDENCY } from "$lib/db/setlists";
  import { importSongs, SONGS_DEPENDENCY } from "$lib/db/songs";
  import { backupFileName, buildBackup, parseBackup } from "$lib/utils/backup";
  import type { PageData } from "./$types";

  type Props = { data: PageData };
  let { data }: Props = $props();

  let fileInput = $state<HTMLInputElement | null>(null);
  let message = $state("");
  let error = $state("");

  function download() {
    const now = new Date();
    const json = JSON.stringify(buildBackup(data.songs, data.setlists, now.getTime()), null, 2);
    const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = backupFileName(now);
    link.click();
    URL.revokeObjectURL(url);
  }

  function count(amount: number, singular: string, plural: string): string {
    return `${amount} ${amount === 1 ? singular : plural}`;
  }

  function restoredMessage(songCount: number, setlistCount: number): string {
    const songs = count(songCount, "song", "songs");
    if (!setlistCount) return `Restored ${songs}.`;
    return `Restored ${songs} and ${count(setlistCount, "setlist", "setlists")}.`;
  }

  async function restore(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    message = "";
    error = "";
    const parsed = parseBackup(await file.text());
    if (!parsed.ok) {
      error = parsed.error;
      return;
    }
    await importSongs(parsed.songs);
    await importSetlists(parsed.setlists);
    await Promise.all([invalidate(SONGS_DEPENDENCY), invalidate(SETLISTS_DEPENDENCY)]);
    message = restoredMessage(parsed.songs.length, parsed.setlists.length);
  }
</script>

<svelte:head><title>Backup · songbook</title></svelte:head>

<PageColumn>
  <PageHeader
    title="Backup"
    description="Your songs are saved to a library file: on disk while the app runs with npm run dev, online once it is deployed. A backup file is a copy you can keep anywhere."
  />

  <div class="mt-8 grid max-w-3xl gap-4 sm:grid-cols-2">
    <div class="sm:col-span-2"><LibraryFileStatus /></div>
    <div class="sm:col-span-2">
      <OfflineVideos songs={data.songs} setlists={data.setlists} />
    </div>
    <Card class="flex flex-col gap-3 p-5">
      <h2 class="m-0 font-serif text-xl text-ink">Save a backup</h2>
      <p class="m-0 flex-1 text-base text-ink-muted">
        Every song, with its lyrics, sync and playing notes, and your setlists, in one file.
      </p>
      <div>
        <Button onclick={download} disabled={!data.songs.length}>
          <Download class="h-4 w-4" />
          Download {data.songs.length}
          {data.songs.length === 1 ? "song" : "songs"}
        </Button>
      </div>
    </Card>

    <Card class="flex flex-col gap-3 p-5">
      <h2 class="m-0 font-serif text-xl text-ink">Restore</h2>
      <p class="m-0 flex-1 text-base text-ink-muted">
        Adds the songs and setlists from a backup file. One already here is replaced by its copy in
        the file.
      </p>
      <div>
        <Button variant="outline" onclick={() => fileInput?.click()}>
          <Upload class="h-4 w-4" />
          Choose a backup file
        </Button>
        <input
          bind:this={fileInput}
          type="file"
          accept="application/json,.json"
          onchange={restore}
          class="hidden"
        />
      </div>
      {#if message}<p class="m-0 text-sm text-ink" role="status">{message}</p>{/if}
      {#if error}<p class="m-0 text-sm text-red-500" role="alert">{error}</p>{/if}
    </Card>
  </div>
</PageColumn>
