<script lang="ts">
  import { onMount } from "svelte";
  import { edgeBulbs, wirePath } from "$lib/utils/string-lights";

  // Christmas mode's string of lights round the karaoke screen. Every other bulb is
  // lit, and every few seconds the two halves trade places with a slow fade. The
  // end-of-night screen blows them up and makes them chase.
  type Props = {
    /** 1 is the karaoke string; everything (bulbs, gaps, sag) grows with it. */
    size?: number;
    /** How often the lit and dark bulbs trade places. */
    swapMs?: number;
  };
  let { size = 1, swapMs = 6000 }: Props = $props();

  const COLORS = ["#ff3b3b", "#38e05a", "#ffd23b", "#3bb4ff", "#ff4fd8"];
  const filterId = $props.id();

  let width = $state(0);
  let height = $state(0);
  let phase = $state(0);

  const bulbs = $derived(width && height ? edgeBulbs(width, height, 10 * size, 58 * size) : []);
  const wire = $derived(wirePath(bulbs, 10 * size));
  const fadeMs = $derived(Math.min(1600, swapMs / 2));

  function isLit(index: number): boolean {
    return (index + phase) % 2 === 0;
  }

  onMount(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => (phase = 1 - phase), swapMs);
    return () => clearInterval(timer);
  });
</script>

<svelte:window bind:innerWidth={width} bind:innerHeight={height} />

<svg
  aria-hidden="true"
  class="pointer-events-none absolute inset-0 z-[5] h-full w-full"
  viewBox="0 0 {width} {height}"
>
  <defs>
    <filter id={filterId} x="-200%" y="-200%" width="500%" height="500%">
      <feGaussianBlur stdDeviation="6" />
    </filter>
  </defs>
  <path d={wire} fill="none" stroke="#173a22" stroke-width={2.5 * size} />
  {#each bulbs as bulb, index (index)}
    {@const color = COLORS[index % COLORS.length]}
    <g transform="translate({bulb.x} {bulb.y}) rotate({bulb.angle}) scale({size})">
      <rect x="-3.5" y="-2" width="7" height="7" rx="1.5" fill="#16301c" />
      <ellipse
        cx="0"
        cy="13"
        rx="9"
        ry="13"
        fill={color}
        filter="url(#{filterId})"
        class="transition-opacity"
        style="opacity: {isLit(index) ? 0.55 : 0}; transition-duration: {fadeMs}ms"
      />
      <g
        class="transition-opacity"
        style="opacity: {isLit(index) ? 1 : 0.32}; transition-duration: {fadeMs}ms"
      >
        <ellipse cx="0" cy="12" rx="5" ry="8.5" fill={color} />
        <ellipse cx="-1.6" cy="9" rx="1.4" ry="2.6" fill="#fff" opacity="0.6" />
      </g>
    </g>
  {/each}
</svg>
