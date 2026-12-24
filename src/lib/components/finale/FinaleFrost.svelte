<script lang="ts">
  import { prefersReducedMotion } from "svelte/motion";
  import { KARAOKE_FONT_FACES } from "$lib/data/karaoke-font";
  import { animateCanvas } from "$lib/utils/canvas-stage";
  import { frostWindow } from "$lib/utils/frost-window";

  // The screen frosts over and the words are written in it by finger. Dragging over
  // the frost draws in it too.
  type Props = { message: string; note: string };
  let { message, note }: Props = $props();

  const { family } = KARAOKE_FONT_FACES.handwritten;

  function frost(canvas: HTMLCanvasElement) {
    const words = { message, note, family };
    const still = prefersReducedMotion.current;
    let stop = () => {};
    let gone = false;
    // A canvas draws a font that isn't loaded yet in a fallback and never corrects it.
    document.fonts.load(`700 20px ${family}`, message + note).finally(() => {
      if (!gone) stop = animateCanvas(canvas, (surface) => frostWindow(surface, words, still));
    });
    return () => {
      gone = true;
      stop();
    };
  }
</script>

<canvas
  class="pointer-events-auto absolute inset-0 h-full w-full cursor-crosshair touch-none"
  {@attach frost}
></canvas>
