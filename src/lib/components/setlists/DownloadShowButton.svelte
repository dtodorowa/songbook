<script lang="ts">
  import { onMount } from "svelte";
  import { Clapperboard, Download, LoaderCircle, X } from "lucide-svelte";
  import { Button } from "$lib/components/ui/button";
  import { showVideoState } from "$lib/stores/showVideo.svelte";
  import { formatDuration } from "$lib/utils/setlist";
  import { videoFileName } from "$lib/utils/video-file-name";

  // Makes one video of the whole show, lyrics, transitions and sound included. It's
  // recorded as it plays, so it takes as long as the setlist does.
  type Props = {
    setlistId: string;
    title: string;
    /** How long the show is, or null while a song's length isn't known. */
    totalSeconds: number | null;
    youtubeIds: readonly string[];
    disabled?: boolean;
    /** Only shows how a video is coming along, for where a menu starts it. */
    hiddenWhenIdle?: boolean;
  };
  let {
    setlistId,
    title,
    totalSeconds,
    youtubeIds,
    disabled = false,
    hiddenWhenIdle = false,
  }: Props = $props();

  onMount(() => {
    showVideoState.check();
  });

  const preparing = $derived(showVideoState.preparing === setlistId);
  const current = $derived(showVideoState.current);
  const status = $derived(current.setlistId === setlistId ? current.status : "idle");
  const recorded = $derived(formatDuration(Math.min(current.seconds, totalSeconds ?? Infinity)));
</script>

{#if showVideoState.available}
  {#if preparing || status === "recording" || status === "finishing"}
    <span
      class="flex items-center gap-2 pl-2 text-base text-ink-muted tabular-nums"
      title="Made in the background. Keep the dev server running."
    >
      <LoaderCircle class="h-4.5 w-4.5 animate-spin motion-reduce:animate-none" />
      {#if preparing}
        Getting the songs
      {:else if status === "finishing"}
        Finishing the video
      {:else}
        Recording {recorded}{totalSeconds == null ? "" : ` of ${formatDuration(totalSeconds)}`}
      {/if}
      {#if !preparing}
        <Button
          variant="ghost"
          iconOnly
          aria-label="Stop making the video"
          title="Stop making the video"
          onclick={() => showVideoState.cancel()}
        >
          <X class="h-4.5 w-4.5" />
        </Button>
      {/if}
    </span>
  {:else if status === "ready"}
    <Button variant="outline" size="lg" onclick={() => showVideoState.save(videoFileName(title))}>
      <Download class="h-4.5 w-4.5" />
      Save the video
    </Button>
  {:else if !hiddenWhenIdle || status === "failed"}
    <Button
      variant="outline"
      size="lg"
      disabled={disabled || showVideoState.busy}
      title={status === "failed" ? current.error : "Takes as long as the setlist does"}
      onclick={() => showVideoState.prepareAndMake(setlistId, videoFileName(title), youtubeIds)}
    >
      <Clapperboard class="h-4.5 w-4.5" />
      {status === "failed" ? "Video failed, try again" : "Download video"}
    </Button>
  {/if}
{/if}
