<script lang="ts">
  import type { Waveform } from "$lib/stores/songAudio.svelte";
  import { loudestBetween } from "$lib/utils/audio-peaks";
  import { fadeInLevel, fadeOutLevel } from "$lib/utils/mix-levels";
  import type { PlacedClip } from "$lib/utils/mix-timeline";

  // A clip's waveform, shaped by its fades and volume so you see what you'll hear. Only
  // the stretch on screen is drawn: zoomed in, a whole song is wider than a canvas can be.
  type Props = {
    clip: PlacedClip;
    waveform: Waveform;
    zoom: number;
    /** The stretch of the clip on screen, in pixels from its left edge. */
    visible: { from: number; to: number };
    height: number;
    hue: number;
  };
  let { clip, waveform, zoom, visible, height, hue }: Props = $props();

  const BAR_PX = 2;
  const BAR_STEP_PX = 3;

  let canvas = $state<HTMLCanvasElement | null>(null);
  // On the bar grid, so the bars hold still while the timeline scrolls.
  const from = $derived(Math.floor(visible.from / BAR_STEP_PX) * BAR_STEP_PX);
  const width = $derived(Math.max(0, Math.ceil(visible.to - from)));

  $effect(() => {
    const context = canvas?.getContext("2d");
    if (!canvas || !context || width === 0) return;
    const density = window.devicePixelRatio || 1;
    canvas.width = width * density;
    canvas.height = height * density;
    context.scale(density, density);
    context.fillStyle = `oklch(0.68 0.13 ${hue})`;

    for (let x = 0; x < width; x += BAR_STEP_PX) {
      const into = (from + x) / zoom;
      const moment = clip.start + into;
      const loudest = loudestBetween(
        waveform.peaks,
        waveform.peaksPerSecond,
        moment,
        moment + BAR_STEP_PX / zoom
      );
      const level = clip.volume * fadeInLevel(clip, into) * fadeOutLevel(clip, into);
      const bar = Math.max(1, Math.min(1, loudest * level) * height);
      context.fillRect(x, (height - bar) / 2, BAR_PX, bar);
    }
  });
</script>

<canvas
  bind:this={canvas}
  class="pointer-events-none absolute top-0"
  style="left: {from}px; width: {width}px; height: {height}px;"
  aria-hidden="true"
></canvas>
