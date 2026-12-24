<script lang="ts">
  import { Play } from "lucide-svelte";
  import { KARAOKE_FONT_FACES } from "$lib/data/karaoke-font";
  import { cn } from "$lib/utils";
  import type { StartContent } from "$lib/utils/start-screen";
  import { edgeBulbs } from "$lib/utils/string-lights";
  import { longestLine, oneOrTwoLines } from "$lib/utils/text-fit";

  // A theatre sign with bulbs chasing round it. Starting flies through the sign.
  // Sizes are in cqi, hundredths of the sign's width, so it scales as one piece.
  type Props = { content: StartContent; leaving: boolean; onStart: () => void };
  let { content, leaving, onStart }: Props = $props();

  const ROW_HEIGHT = 12.3;
  const FRAME = 4.4;
  const words = $derived(content.words);
  const titleRows = $derived(oneOrTwoLines(words.title, 14));
  const rows = $derived([...titleRows, words.note]);
  const letterSize = $derived(Math.min(9.4, 86 / (longestLine(rows) * 0.52)));
  const crestSize = $derived(Math.min(8.5, 44 / (words.top.length * 0.48)));
  const bulbs = $derived(edgeBulbs(100, rows.length * ROW_HEIGHT + 2 * FRAME, FRAME / 2, 4.6));
</script>

<div class="absolute inset-0 grid place-items-center bg-black/45">
  <button
    type="button"
    onclick={onStart}
    title="Start (Space)"
    class={cn(
      "w-[min(74cqw,118cqh)] cursor-pointer border-none bg-transparent p-0 [transition:scale_0.3s_cubic-bezier(0.16,1,0.3,1)] hover:scale-[1.02] active:scale-[0.98]",
      leaving &&
        "pointer-events-none scale-[3.4] opacity-0 [transition:scale_1.1s_cubic-bezier(0.7,0,0.84,0),opacity_0.35s_0.75s] hover:scale-[3.4] motion-reduce:scale-100"
    )}
  >
    <span class="[container-type:inline-size] block drop-shadow-2xl">
      <span
        class="relative z-[1] mx-auto mb-[-4.2cqi] block w-[56cqi] rounded-[50%_50%_0_0/90%_90%_0_0] border-[0.8cqi] border-[#ffd77a] bg-[#a3121f] px-[2cqi] pt-[3.4cqi] pb-[4.6cqi] leading-none text-[#fff3cf] [text-shadow:0_0_2cqi_#ffb52e,0_0.35cqi_0_#6b0710]"
        style="font-family: {KARAOKE_FONT_FACES.retro.family}; font-size: {crestSize}cqi;"
      >
        {words.top}
      </span>
      <span
        class="relative z-[2] block rounded-[2cqi] bg-[#a3121f] shadow-[inset_0_0_0_0.45cqi_#ffd77a]"
        style="padding: {FRAME}cqi;"
      >
        {#each bulbs as bulb, index (index)}
          <span
            class="absolute h-[1.7cqi] w-[1.7cqi] -translate-1/2 rounded-full bg-[#7a5a22]"
            style="left: {bulb.x}cqi; top: {bulb.y}cqi;"
          >
            <span
              class={cn(
                "absolute inset-0 rounded-full bg-[#fff6d0] shadow-[0_0_1.6cqi_0.4cqi_#ffc64d] motion-reduce:animate-none",
                !leaving && "animate-chase"
              )}
              style="animation-delay: {-(index % 3) * 0.25}s;"
            ></span>
          </span>
        {/each}
        <span
          class="block overflow-hidden rounded-[0.7cqi] bg-[radial-gradient(#fffdf2,#ffeebb_75%,#f4d98f)] font-semibold text-[#17100c] uppercase shadow-[0_0_6cqi_rgba(255,215,122,0.4)] [text-shadow:none]"
          style="font-family: {KARAOKE_FONT_FACES.poster.family}; font-size: {letterSize}cqi;"
        >
          {#each rows as row, index (index)}
            <span
              class={cn(
                "grid place-items-center leading-none whitespace-nowrap",
                index > 0 && "border-t-[0.25cqi] border-[#b9a679]",
                index === 0 && "text-[#b5121f]"
              )}
              style="height: {ROW_HEIGHT}cqi;"
            >
              {row}
            </span>
          {/each}
        </span>
      </span>
      <span
        class="relative z-[1] inline-flex items-center gap-[0.4em] rounded-b-[2cqi] bg-[#ffd77a] px-[1em] pt-[0.5em] pb-[0.45em] text-[6cqi] leading-none font-semibold text-[#57060d] uppercase [text-shadow:none]"
        style="font-family: {KARAOKE_FONT_FACES.poster.family};"
      >
        <Play class="h-[0.75em] w-[0.75em]" fill="currentColor" />
        {words.button}
      </span>
    </span>
  </button>
</div>
