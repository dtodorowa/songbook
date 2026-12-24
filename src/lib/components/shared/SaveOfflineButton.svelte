<script lang="ts">
  import { onMount } from "svelte";
  import { CircleCheck, Download, LoaderCircle } from "lucide-svelte";
  import { Button } from "$lib/components/ui/button";
  import { offlineVideos } from "$lib/stores/offlineVideos.svelte";

  // Saves a song's or a setlist's videos to this computer. Shows nothing where they
  // can't be saved, such as the deployed app.
  type Props = { youtubeIds: readonly string[] };
  let { youtubeIds }: Props = $props();

  onMount(() => {
    offlineVideos.check();
  });

  const missing = $derived(offlineVideos.missing(youtubeIds));
  const saving = $derived(offlineVideos.isSaving(youtubeIds));
  const failure = $derived(offlineVideos.failureOf(youtubeIds));
  const savedCount = $derived(youtubeIds.length - missing.length);
</script>

{#if offlineVideos.available === "yes" && youtubeIds.length}
  {#if !missing.length}
    <span class="flex items-center gap-2 px-2 text-base text-ink-muted" role="status">
      <CircleCheck class="h-4.5 w-4.5 text-emerald-500" />
      Saved offline
    </span>
  {:else}
    <Button
      variant="outline"
      size="lg"
      disabled={saving}
      title={failure ?? undefined}
      onclick={() => offlineVideos.download(missing)}
    >
      {#if saving}
        <LoaderCircle class="h-4.5 w-4.5 animate-spin motion-reduce:animate-none" />
        Saving{youtubeIds.length > 1 ? ` ${savedCount + 1} of ${youtubeIds.length}` : ""}
      {:else}
        <Download class="h-4.5 w-4.5" />
        {failure ? "Couldn't save, try again" : "Save for offline"}
      {/if}
    </Button>
  {/if}
{/if}
