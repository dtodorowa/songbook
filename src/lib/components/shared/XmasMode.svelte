<script lang="ts">
  import { xmasState } from "$lib/stores/xmas.svelte";
  import XmasSanta from "./XmasSanta.svelte";
  import { cn } from "$lib/utils";
  import { LIGHT_COLORS, makeBurst, makeFlakes, type Spark } from "$lib/utils/xmas-decorations";

  type Burst = { id: number; x: number; y: number; sparks: Spark[] };

  const FLAKE_COUNT = 45;
  const LIGHT_COUNT = 40;
  const BURST_LIFETIME_MS = 900;
  const BANNER =
    "🎄 HO HO HOLD THE MIC 🎤 KARAOKE CHRISTMAS IS NOW IN SESSION 🎅 LYRICS IN SYNC, HEARTS IN SYNC 🎁 TOO MUCH TINSEL IS NOT A THING ✨ THE REINDEER HAVE REQUESTED A BALLAD 🦌 ";

  const flakes = makeFlakes(FLAKE_COUNT, Math.random);
  const lights = Array.from({ length: LIGHT_COUNT }, (_, index) => index);

  let bursts = $state<Burst[]>([]);
  let nextBurstId = 0;

  const show = $derived(xmasState.decorations);

  function burst(event: PointerEvent) {
    if (!show.bursts) return;
    const id = nextBurstId++;
    bursts.push({ id, x: event.clientX, y: event.clientY, sparks: makeBurst(10, Math.random) });
    setTimeout(() => {
      bursts = bursts.filter((item) => item.id !== id);
    }, BURST_LIFETIME_MS);
  }

  const CANDY_CANE =
    "border: 6px solid transparent; border-image: repeating-linear-gradient(45deg, #e11d2e 0 14px, #ffffff 14px 28px) 6;";
</script>

<svelte:window onpointerdown={burst} />

<div
  aria-hidden="true"
  class="pointer-events-none fixed inset-0 z-[60] overflow-hidden select-none print:hidden"
>
  {#if show.border}<div class="absolute inset-0" style={CANDY_CANE}></div>{/if}

  {#if show.falling}
    {#each flakes as flake, index (index)}
      <span
        class="absolute -top-12 animate-snowfall motion-reduce:hidden"
        style="left: {flake.left}%; font-size: {flake.size}rem; animation-duration: {flake.duration}s; animation-delay: {flake.delay}s; --drift: {flake.drift}px"
      >
        {flake.emoji}
      </span>
    {/each}
  {/if}

  {#if show.lights}
    <div
      class="absolute inset-x-0 top-0 flex h-9 items-start justify-between border-t-2 border-[#1f3d1f] px-2"
    >
      {#each lights as light (light)}
        <span
          class="mt-1 block h-4 w-2.5 animate-twinkle rounded-full motion-reduce:animate-none"
          style="background: {LIGHT_COLORS[light % LIGHT_COLORS.length]}; color: {LIGHT_COLORS[
            light % LIGHT_COLORS.length
          ]}; animation-delay: {(light % 3) * 0.4}s"
        ></span>
      {/each}
    </div>
  {/if}

  {#if show.banner}
    <div
      class={cn(
        "absolute inset-x-0 flex h-9 items-center overflow-hidden bg-[#c1121f] text-base font-bold whitespace-nowrap text-[#fff7b0] shadow-lg",
        show.lights ? "top-9" : "top-0"
      )}
    >
      <div class="flex animate-marquee motion-reduce:animate-none">
        <span class="pr-8">{BANNER}</span>
        <span class="pr-8">{BANNER}</span>
      </div>
    </div>
  {/if}

  {#each bursts as item (item.id)}
    {#each item.sparks as spark, index (index)}
      <span
        class="absolute animate-burst text-2xl motion-reduce:hidden"
        style="left: {item.x}px; top: {item.y}px; --dx: {spark.dx}px; --dy: {spark.dy}px"
      >
        {spark.emoji}
      </span>
    {/each}
  {/each}
</div>

<XmasSanta />
