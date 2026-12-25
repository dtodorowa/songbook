<script lang="ts">
  import type { Snippet } from "svelte";
  import { fade } from "svelte/transition";
  import { X } from "lucide-svelte";
  import KaraokeLights from "$lib/components/lyrics/KaraokeLights.svelte";
  import { CLASSIC_SCENE, PALETTE_SCENES } from "$lib/components/lyrics/karaoke-scenes";
  import YouTubePlayer from "$lib/components/player/YouTubePlayer.svelte";
  import type { SetlistBackdrop } from "$lib/data/setlist";
  import { useFestive } from "$lib/stores/festive.svelte";
  import { cn } from "$lib/utils";
  import { PRESS } from "$lib/utils/press";
  import { backdropStretch, backdropVolume } from "$lib/utils/setlist-backdrop";

  // The fullscreen screen around a setlist's singing: a quiet looping video with no
  // lyrics or subtitles, or the karaoke backdrop when there's no video, and whatever
  // the host puts on top.
  type Props = {
    backdrop: SetlistBackdrop | null;
    /** Leave the video undimmed. */
    bright?: boolean;
    /** See-through for now: a song is still playing underneath. */
    overSong?: boolean;
    onClose: () => void;
    /** 0 to 100, for fading the video out. */
    setVolume?: (volume: number) => void;
    children: Snippet;
  };
  // The control is published by the player, so the fallback here is only a placeholder.
  // eslint-disable-next-line no-useless-assignment
  let {
    backdrop,
    bright = false,
    overSong = false,
    onClose,
    setVolume = $bindable(() => {}),
    children,
  }: Props = $props();

  const AFTER_SONG_FADE = { duration: 1200 };

  const christmas = useFestive();
  const festive = $derived(christmas.on);
  const scene = $derived(festive ? PALETTE_SCENES.midnight : CLASSIC_SCENE);
</script>

{#if backdrop && !overSong}
  <div in:fade={AFTER_SONG_FADE}>
    <YouTubePlayer
      youtubeId={backdrop.youtubeId}
      start={backdropStretch(backdrop).start}
      loopEnd={backdropStretch(backdrop).end}
      autoplay
      cover
      loop
      hideCaptions
      volume={backdropVolume(backdrop)}
      bind:setVolume
    />
  </div>
{/if}

<div
  class="fixed inset-0 z-[100] overflow-hidden text-white select-none"
  style="--karaoke-glow: {scene.glow}"
>
  {#if backdrop && !overSong && !bright}
    <div class="absolute inset-0 bg-black/45" in:fade={AFTER_SONG_FADE}></div>
  {:else if !backdrop && !overSong}
    <div class="absolute inset-0" style="background: {scene.base}"></div>
    <div
      class="absolute -inset-[30%] animate-[spin_26s_linear_infinite] opacity-50 blur-[120px] motion-reduce:animate-none"
      style="background: conic-gradient(from 0deg, {scene.front});"
    ></div>
    <div
      class="absolute -inset-[25%] animate-[spin_40s_linear_infinite_reverse] opacity-30 blur-[130px] motion-reduce:animate-none"
      style="background: conic-gradient(from 120deg, {scene.back});"
    ></div>
    <div class="absolute inset-0 bg-black/40"></div>
  {/if}
  {#if festive}<KaraokeLights />{/if}

  <div
    data-show-controls
    class={cn(
      "absolute top-0 right-0 z-20",
      festive ? "pt-10 pr-10 md:pr-14" : "pt-6 pr-6 md:pr-10"
    )}
  >
    <button
      type="button"
      onclick={onClose}
      title="Close (Esc)"
      aria-label="Close"
      class={cn(
        "flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-none bg-black/40 text-white hover:bg-black/60",
        PRESS
      )}
    >
      <X class="h-5 w-5" />
    </button>
  </div>

  <div
    class="absolute inset-0 z-10 flex flex-col items-center justify-center px-6 text-center [text-shadow:0_2px_12px_rgba(0,0,0,0.6)]"
  >
    {@render children()}
  </div>
</div>
