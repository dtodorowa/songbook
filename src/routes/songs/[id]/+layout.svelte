<script lang="ts">
  import type { Snippet } from "svelte";
  import { provideSongPlace } from "$lib/utils/song-place";

  type Props = { children: Snippet };
  let { children }: Props = $props();

  // Lives as long as you stay on this song's pages, so another visit starts fresh.
  provideSongPlace();
</script>

{@render children()}
