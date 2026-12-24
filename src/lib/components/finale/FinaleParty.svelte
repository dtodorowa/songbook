<script lang="ts">
  import { untrack } from "svelte";
  import { prefersReducedMotion } from "svelte/motion";
  import KaraokeLights from "$lib/components/lyrics/KaraokeLights.svelte";
  import Sprites from "$lib/components/transitions/Sprites.svelte";
  import { playTransitionSound } from "$lib/audio/transition-sounds";
  import type { FinaleSettings } from "$lib/data/finale";
  import { karaokeFontState } from "$lib/stores/karaokeFont.svelte";
  import { karaokeFontStyle } from "$lib/utils/karaoke-font";
  import { finaleLevels, snowdriftPath, snowflakes } from "$lib/utils/finale";
  import { fireworkSprites, sleighPass, type Sprite } from "$lib/utils/transitions";

  // The end of the night, as much Christmas as the setlist asks for: giant chasing
  // lights, a blizzard that piles up into drifts, fireworks, Santa flying past, and
  // optionally a few words.
  type Props = { settings: FinaleSettings; message: string; note: string; silent?: boolean };
  let { settings, message, note, silent = false }: Props = $props();

  const levels = $derived(finaleLevels(settings.intensity));
  const parts = $derived(settings.parts);
  const flakes = $derived(snowflakes(levels.flakes));
  const drift = snowdriftPath(9);

  /** Each show gets its own key so a new firework never restarts the last one. */
  let shows = $state<{ id: number; sprites: Sprite[] }[]>([]);
  let shown = 0;

  function launch(sprites: Sprite[], lifeMs: number) {
    const id = ++shown;
    shows = [...shows, { id, sprites }];
    setTimeout(() => (shows = shows.filter((show) => show.id !== id)), lifeMs);
  }

  /** The drift starts as a dusting and builds while the screen stays up. */
  function pileUp(seconds: number) {
    return (node: SVGElement) => {
      if (prefersReducedMotion.current) return;
      const growth = node.animate([{ transform: "scaleY(0.12)" }, { transform: "scaleY(1)" }], {
        duration: seconds * 1000,
        easing: "ease-out",
        fill: "forwards",
      });
      return () => growth.cancel();
    };
  }

  // Timers, not state: they restart whenever the intensity or a part changes.
  $effect(() => {
    if (prefersReducedMotion.current) return;
    const timers: ReturnType<typeof setInterval>[] = [];
    if (parts.fireworks) {
      timers.push(setInterval(() => launch(fireworkSprites(), 2000), levels.fireworkMs));
    }
    if (parts.sleigh) {
      untrack(() => launch(sleighPass(), 2600));
      timers.push(
        setInterval(() => {
          launch(sleighPass(), 2600);
          if (!silent) playTransitionSound("sleigh-bells");
        }, levels.sleighMs)
      );
    }
    return () => timers.forEach(clearInterval);
  });
</script>

<div class="absolute inset-0">
  <div
    class="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_110%,rgba(250,204,21,0.25),transparent_60%)]"
  ></div>

  {#each shows as show (show.id)}
    <Sprites sprites={show.sprites} />
  {/each}

  {#if parts.snow}
    {#each flakes as flake, index (index)}
      {@const fall = `left: ${flake.left}vw; opacity: ${flake.opacity}; filter: blur(${flake.blur}px); animation-duration: ${flake.duration}s; animation-delay: ${flake.delay}s; --drift: ${flake.drift}vw;`}
      {#if flake.crystal}
        <span
          class="absolute -top-16 animate-snowfall leading-none text-white [text-shadow:0_0_12px_white] motion-reduce:hidden"
          style="{fall} font-size: {flake.size * 1.6}px;"
        >
          ❄
        </span>
      {:else}
        <span
          class="absolute -top-10 animate-snowfall rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.8)] motion-reduce:hidden"
          style="{fall} width: {flake.size}px; height: {flake.size}px;"
        ></span>
      {/if}
    {/each}
  {/if}

  {#if parts.snowdrift}
    {#key levels.driftSeconds}
      <svg
        class="absolute right-0 bottom-0 left-0 h-[22vh] w-full origin-bottom"
        {@attach pileUp(levels.driftSeconds)}
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
      >
        <path d={drift} fill="#f8fafc" />
      </svg>
    {/key}
  {/if}

  {#if message || note}
    <div
      class="absolute inset-0 flex flex-col items-center justify-center gap-[4vh] px-[8vw] text-center"
    >
      {#if message}<p
          class="m-0 font-serif text-[clamp(3rem,11vw,10rem)] leading-none font-black text-white [text-shadow:0_0_30px_#facc15,0_0_60px_#ef4444,0_6px_0_#b91c1c]"
          style={karaokeFontStyle(karaokeFontState.everySong)}
        >
          {message}
        </p>{/if}
      {#if note}
        <p class="m-0 font-sans text-[clamp(1.25rem,4vmin,3rem)] leading-snug font-bold text-white">
          {note}
        </p>
      {/if}
    </div>
  {/if}

  {#if parts.lights}
    {#key levels.blinkMs}
      <KaraokeLights size={levels.bulbSize} swapMs={levels.blinkMs} />
    {/key}
  {/if}
</div>
