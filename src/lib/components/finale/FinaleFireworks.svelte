<script lang="ts">
  import { fade } from "svelte/transition";
  import { prefersReducedMotion } from "svelte/motion";
  import { KARAOKE_FONT_FACES } from "$lib/data/karaoke-font";
  import { animateCanvas } from "$lib/utils/canvas-stage";
  import { fireworkWords } from "$lib/utils/firework-words";

  // A rocket bursts and its sparks settle into the message. Without one, fireworks
  // fill the sky.
  type Props = { message: string; note: string };
  let { message, note }: Props = $props();

  /** The small line comes in once the big words have formed. */
  const NOTE_DELAY_MS = 4000;
  const { family } = KARAOKE_FONT_FACES.retro;

  function launch(canvas: HTMLCanvasElement) {
    const words = { message, family };
    const still = prefersReducedMotion.current;
    let stop = () => {};
    let gone = false;
    // A canvas draws a font that isn't loaded yet in a fallback and never corrects it.
    document.fonts.load(`400 20px ${family}`, message).finally(() => {
      if (!gone) stop = animateCanvas(canvas, (surface) => fireworkWords(surface, words, still));
    });
    return () => {
      gone = true;
      stop();
    };
  }
</script>

<div class="absolute inset-0 bg-[#050818]/80"></div>
<canvas class="absolute inset-0 h-full w-full" {@attach launch}></canvas>
{#if note}
  <p
    class="absolute inset-x-[6cqw] bottom-[13cqh] m-0 text-center font-sans text-[4.4cqmin] leading-snug font-medium text-white"
    in:fade|global={{ delay: message ? NOTE_DELAY_MS : 600, duration: 1400 }}
  >
    {note}
  </p>
{/if}
