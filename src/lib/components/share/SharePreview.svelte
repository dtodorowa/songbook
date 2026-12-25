<script lang="ts">
  import { onMount } from "svelte";
  import { prefersReducedMotion } from "svelte/motion";
  import { fade } from "svelte/transition";
  import { Play } from "lucide-svelte";
  import { CLASSIC_SCENE, PALETTE_SCENES } from "$lib/components/lyrics/karaoke-scenes";
  import { karaokeFontState } from "$lib/stores/karaokeFont.svelte";
  import { useFestive } from "$lib/stores/festive.svelte";
  import { cn } from "$lib/utils";
  import { CARD_HOVER } from "$lib/utils/card-hover";
  import { karaokeFontStyle, resolveKaraokeFont } from "$lib/utils/karaoke-font";
  import type { PreviewMoment } from "$lib/utils/show-preview";

  // A small silent picture of the karaoke, taking turns between its songs. Click to sing.
  type Props = {
    moments: PreviewMoment[];
    /** Off when the songs are meant to be a surprise. */
    showTitles: boolean;
    onSing: () => void;
  };
  let { moments, showTitles, onSing }: Props = $props();

  const christmas = useFestive();
  const MOMENT_MS = 4000;
  let turn = $state(0);
  const moment = $derived(moments[turn % moments.length]);
  const scene = $derived(christmas.on ? PALETTE_SCENES[moment.palette] : CLASSIC_SCENE);
  const fontStyle = $derived(
    karaokeFontStyle(resolveKaraokeFont(moment.font, karaokeFontState.everySong))
  );

  onMount(() => {
    const timer = setInterval(() => {
      if (!prefersReducedMotion.current) turn += 1;
    }, MOMENT_MS);
    return () => clearInterval(timer);
  });
</script>

<button
  type="button"
  onclick={onSing}
  aria-label="Start the karaoke"
  class={cn(
    "group relative block aspect-video w-full cursor-pointer overflow-hidden rounded-2xl border-none p-0 text-white [container-type:inline-size]",
    CARD_HOVER
  )}
  style="background: {scene.base}"
>
  {#key moment.songId}
    <span
      class="absolute inset-0"
      in:fade={{ duration: 500, delay: 350 }}
      out:fade={{ duration: 350 }}
    >
      <span
        class="absolute -inset-[30%] opacity-50 blur-[60px]"
        style="background: conic-gradient(from 0deg, {scene.front})"
      ></span>
      <span class="absolute inset-0 bg-black/40"></span>
      {#if showTitles}
        <span class="absolute top-[5%] left-[5%] text-base font-semibold" style={fontStyle}>
          {moment.title}
        </span>
      {/if}
      <span
        class="absolute inset-0 flex flex-col items-center justify-center gap-[3cqw] px-[8%] text-center text-[6cqw] leading-tight font-bold text-balance"
        style={fontStyle}
      >
        {#each moment.lines as line, index (index)}
          <span
            class={cn(index > 0 && "opacity-35")}
            style={index === 0 ? `text-shadow: 0 0 30px ${scene.glow}` : undefined}
          >
            {line}
          </span>
        {/each}
      </span>
    </span>
  {/key}
  <span
    class="absolute right-4 bottom-4 grid h-11 w-11 place-items-center rounded-full bg-white/15 group-hover:bg-white/25"
  >
    <Play class="ml-0.5 h-5 w-5" fill="currentColor" />
  </span>
</button>
