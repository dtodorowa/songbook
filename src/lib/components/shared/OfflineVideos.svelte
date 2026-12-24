<script lang="ts">
  import { onMount } from "svelte";
  import { CircleCheck, Download, WifiOff } from "lucide-svelte";
  import { Button } from "$lib/components/ui/button";
  import Card from "$lib/components/shared/Card.svelte";
  import type { Setlist } from "$lib/data/setlist";
  import type { Song } from "$lib/data/song";
  import { offlineVideos } from "$lib/stores/offlineVideos.svelte";
  import { libraryVideoIds } from "$lib/utils/offline-videos";

  // Saves a copy of every video in the library to this computer, for singing without internet.
  type Props = { songs: readonly Song[]; setlists: readonly Setlist[] };
  let { songs, setlists }: Props = $props();

  onMount(() => {
    offlineVideos.check();
  });

  const videoIds = $derived(libraryVideoIds(songs, setlists));
  const missing = $derived(offlineVideos.missing(videoIds));
  const savedCount = $derived(videoIds.length - missing.length);
  const downloading = $derived(offlineVideos.isSaving(missing));
  const failures = $derived(
    missing.flatMap((youtubeId) => {
      const reason = offlineVideos.failureOf([youtubeId]);
      if (reason == null) return [];
      const song = songs.find((candidate) => candidate.youtubeId === youtubeId);
      return [{ youtubeId, title: song?.title ?? "Backdrop video", reason }];
    })
  );
</script>

<Card class="flex items-start gap-4 p-5">
  <WifiOff class="mt-0.5 h-5 w-5 shrink-0 text-ink-muted" />
  <div class="flex min-w-0 flex-1 flex-col gap-1">
    <h2 class="m-0 font-serif text-xl text-ink">Offline videos</h2>
    {#if offlineVideos.available === "checking"}
      <p class="m-0 text-base text-ink-muted">Looking for videos on this computer.</p>
    {:else if offlineVideos.available === "no"}
      <p class="m-0 text-base text-ink-muted">
        Videos can only be saved on your computer. Run the app there with
        <code class="font-mono">npm run dev</code>.
      </p>
    {:else}
      <p class="m-0 text-base text-ink-muted">
        A saved video plays from this computer, so you can sing without internet.
      </p>
      <p class="m-0 flex items-center gap-2 text-sm text-ink-muted" role="status">
        {#if !missing.length}<CircleCheck class="h-4 w-4 text-emerald-500" />{/if}
        {savedCount} of {videoIds.length} saved
      </p>
      {#if missing.length}
        <div class="mt-2">
          <Button loading={downloading} onclick={() => offlineVideos.download(missing)}>
            <Download class="h-4 w-4" />
            Save {missing.length}
            {missing.length === 1 ? "video" : "videos"}
          </Button>
        </div>
      {/if}
      {#each failures as { youtubeId, title, reason } (youtubeId)}
        <p class="m-0 text-sm break-words text-red-500" role="alert">{title}: {reason}</p>
      {/each}
    {/if}
  </div>
</Card>
