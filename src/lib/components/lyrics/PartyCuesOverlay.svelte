<script lang="ts">
  import { onMount } from "svelte";
  import { fade, fly } from "svelte/transition";
  import { KARAOKE_FONT_FACES } from "$lib/data/karaoke-font";

  // Big words bouncing over the music left after a song's last line, one at a time.
  // Fills its positioned parent and scales with it.
  type Props = { words: string[]; playing: boolean };
  let { words, playing }: Props = $props();

  const CUE_MS = 4000;
  // Outros are short, so starting at random is what gets the later cues seen.
  let turn = $state(Math.floor(Math.random() * 100));
  const cue = $derived(words[turn % words.length] ?? "");
  const size = $derived(Math.min(12, 86 / (Math.max(1, cue.length) * 0.46)));

  onMount(() => {
    const timer = setInterval(() => {
      if (playing) turn += 1;
    }, CUE_MS);
    return () => clearInterval(timer);
  });
</script>

<div
  class="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 to-transparent stage-light:from-transparent to-50% [container-type:size]"
>
  {#key turn}
    <p
      class="absolute inset-x-0 bottom-[13cqh] m-0 text-center leading-none whitespace-nowrap text-stage-ink [text-shadow:0_0.04em_0_#b91c1c,0_0.08em_0.3em_rgba(0,0,0,0.8)] stage-light:text-red-700 stage-light:[text-shadow:none]"
      style="font-family: {KARAOKE_FONT_FACES.retro.family}; font-size: {size}cqw;"
      in:fly={{ y: 60, duration: 450, delay: 150 }}
      out:fade={{ duration: 200 }}
    >
      <span class="sr-only">{cue}</span>
      {#each cue as letter, index (index)}
        <span
          aria-hidden="true"
          class="inline-block animate-bob whitespace-pre motion-reduce:animate-none"
          style="animation-delay: {-index * 0.09}s; animation-play-state: {playing
            ? 'running'
            : 'paused'};"
        >
          {letter}
        </span>
      {/each}
    </p>
  {/key}
</div>
