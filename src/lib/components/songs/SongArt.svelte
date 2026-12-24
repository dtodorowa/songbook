<script lang="ts">
  import { offlineVideos } from "$lib/stores/offlineVideos.svelte";
  import { cn } from "$lib/utils";

  type Props = { youtubeId: string; class?: string };
  let { youtubeId, class: className = "" }: Props = $props();
</script>

<img
  src={offlineVideos.thumbnail(youtubeId)}
  alt=""
  loading="lazy"
  class={cn("aspect-video shrink-0 rounded-lg bg-ink/[0.06] object-cover", className)}
/>
