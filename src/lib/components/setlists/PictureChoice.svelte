<script lang="ts">
  import type { Snippet } from "svelte";
  import { offlineVideos } from "$lib/stores/offlineVideos.svelte";
  import { cn } from "$lib/utils";
  import { PRESS_CARD } from "$lib/utils/press";

  // One of a few screens to pick from, shown as a small live picture of itself over a
  // still of the video it will play on.
  type Props = {
    label: string;
    hint?: string;
    on: boolean;
    videoId?: string;
    /** Leave the still undimmed, like the screen does. */
    bright?: boolean;
    onChoose: () => void;
    children: Snippet;
  };
  let { label, hint, on, videoId, bright = false, onChoose, children }: Props = $props();
</script>

<button
  type="button"
  onclick={onChoose}
  aria-pressed={on}
  class={cn(
    "cursor-pointer rounded-2xl border-none bg-transparent p-0 text-left font-sans",
    PRESS_CARD
  )}
>
  <span
    class={cn(
      "relative block aspect-video overflow-hidden rounded-2xl bg-[radial-gradient(circle_at_70%_40%,#6b4720,#1f1509_75%)] ring-offset-2 ring-offset-surface",
      on && "ring-2 ring-accent-purple"
    )}
    inert
  >
    {#if videoId}
      <img
        src={offlineVideos.thumbnail(videoId)}
        alt=""
        loading="lazy"
        class={cn("absolute inset-0 h-full w-full object-cover", !bright && "brightness-55")}
      />
    {/if}
    {@render children()}
  </span>
  <span class={cn("mt-2 block text-base text-ink", on && "font-semibold")}>{label}</span>
  {#if hint}<span class="block text-base text-ink-muted">{hint}</span>{/if}
</button>
