<script lang="ts">
  import { KARAOKE_FONT_FACES } from "$lib/data/karaoke-font";
  import { cn } from "$lib/utils";
  import type { StartContent } from "$lib/utils/start-screen";

  // The whole screen tied up as a present, with the Start button for a gift tag.
  // Starting pulls the bow undone and the ribbon slides off all four sides.
  type Props = { content: StartContent; leaving: boolean; onStart: () => void };
  let { content, leaving, onStart }: Props = $props();

  const satin = $props.id();
  const words = $derived(content.words);
  const buttonSize = $derived(Math.min(13, 32 / (words.button.length * 0.42)));

  const SATIN =
    "#f3cf74 0 5%,#7d0d18 5%,#d3202f 30%,#f0505a 48%,#c41a29 66%,#7d0d18 95%,#f3cf74 95%";
  const BANDS = [
    {
      angle: 90,
      place: "top-0 left-1/2 h-[46%] w-[13cqmin] -ml-[6.5cqmin]",
      away: "-translate-y-[110%]",
    },
    {
      angle: 90,
      place: "bottom-0 left-1/2 h-[54%] w-[13cqmin] -ml-[6.5cqmin]",
      away: "translate-y-[110%]",
    },
    {
      angle: 0,
      place: "top-[46%] left-0 h-[13cqmin] w-1/2 -mt-[6.5cqmin]",
      away: "-translate-x-[110%]",
    },
    {
      angle: 0,
      place: "top-[46%] right-0 h-[13cqmin] w-1/2 -mt-[6.5cqmin]",
      away: "translate-x-[110%]",
    },
  ];
  const BOW_PULL = "[transition:transform_0.45s_cubic-bezier(0.5,0,0.8,0.4),opacity_0.15s_0.3s]";
</script>

<button
  type="button"
  onclick={onStart}
  title="Start (Space)"
  class={cn(
    "group absolute inset-0 h-full w-full cursor-pointer overflow-hidden border-none bg-black/30 p-0",
    leaving && "pointer-events-none"
  )}
>
  {#each BANDS as band (band.place)}
    <span
      class={cn(
        "absolute [transition:translate_0.9s_cubic-bezier(0.7,0,0.6,1)_0.28s]",
        band.place,
        leaving && band.away
      )}
      style="background: linear-gradient({band.angle}deg, {SATIN});"
    ></span>
  {/each}

  <svg
    viewBox="-200 -130 400 310"
    aria-hidden="true"
    class="absolute top-[46%] left-1/2 w-[78cqmin] -translate-x-1/2 -translate-y-[44%] overflow-visible drop-shadow-xl transition-[scale] duration-300 group-hover:scale-[1.04]"
  >
    <defs>
      <linearGradient id={satin} x1="0" y1="0" x2="0" y2="1">
        <stop stop-color="#f4545f" />
        <stop offset=".5" stop-color="#d3202f" />
        <stop offset="1" stop-color="#8d0f1c" />
      </linearGradient>
    </defs>
    <g class={cn("transition-opacity", leaving && "opacity-0")}>
      {#each [1, -1] as side (side)}
        <g transform="scale({side} 1)">
          <path d="M-4 4C-34 58-84 86-128 146L-92 146-78 172C-42 116-4 74 12 8Z" fill="#b51626" />
          <path d="M-4 4C-34 58-84 86-128 146" fill="none" stroke="#f3cf74" stroke-width="4" />
        </g>
      {/each}
    </g>
    {#each [1, -1] as side (side)}
      <g transform="scale({side} 1)">
        <g class={cn(BOW_PULL, leaving && "[transform:scale(0.1,0.4)] opacity-0")}>
          <path d="M0 0C-40-95-172-125-187-52-197 14-92 44 0 0Z" fill="url(#{satin})" />
          <path d="M-22-6C-60-50-132-76-147-42-153-6-84 14-22-6Z" fill="#74091a" />
          <path
            d="M-30-22C-70-76-140-92-166-62"
            fill="none"
            stroke="#ff8a90"
            stroke-width="5"
            stroke-linecap="round"
            opacity=".7"
          />
        </g>
      </g>
    {/each}
    <g class={cn("transition-opacity delay-200", leaving && "opacity-0")}>
      <rect x="-30" y="-29" width="60" height="58" rx="19" fill="url(#{satin})" />
      <path
        d="M-12-20Q-17 0-12 20M10-20Q15 0 10 20"
        fill="none"
        stroke="#8d0f1c"
        stroke-width="4"
        stroke-linecap="round"
      />
    </g>
  </svg>

  <span
    class={cn(
      "absolute top-[46%] left-1/2 mt-[13cqmin] -ml-[19cqmin] block w-[38cqmin] [transition:translate_0.9s_cubic-bezier(0.5,0,0.8,0.4),rotate_0.9s]",
      leaving && "translate-y-[110cqh] rotate-[30deg]"
    )}
  >
    <span
      class="relative block origin-[50%_2.6cqmin] animate-sway rounded-[6cqmin_6cqmin_1.2cqmin_1.2cqmin] bg-white px-[3cqmin] pt-[7cqmin] pb-[3.4cqmin] text-[#8d0f1c] shadow-2xl [text-shadow:none] motion-reduce:animate-none"
    >
      <span
        class="absolute top-[2cqmin] left-1/2 h-[2.6cqmin] w-[2.6cqmin] -translate-x-1/2 rounded-full bg-[#5c0912] shadow-[0_0_0_0.5cqmin_#e7bd5b]"
      ></span>
      <span
        class="block leading-none whitespace-nowrap"
        style="font-family: {KARAOKE_FONT_FACES.retro.family}; font-size: {buttonSize}cqmin;"
      >
        {words.button}
      </span>
      <span
        class="mt-[1.4cqmin] block text-[4.6cqmin] leading-[1.05] font-bold text-balance text-neutral-800"
        style="font-family: {KARAOKE_FONT_FACES.handwritten.family};"
      >
        {words.note}
      </span>
    </span>
  </span>
</button>
