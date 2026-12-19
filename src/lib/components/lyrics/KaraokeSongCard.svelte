<script lang="ts" module>
  export type KaraokeCard = {
    title: string;
    artist: string;
    /** A small line above the title, e.g. "3 of 8". */
    eyebrow?: string;
  };
</script>

<script lang="ts">
  import { swoosh } from "$lib/utils/swoosh";

  // Covers the lyrics while a setlist hands over to its next song.
  type Props = { card: KaraokeCard };
  let { card }: Props = $props();
</script>

<div
  class="absolute inset-0 z-10 flex flex-col items-center justify-center px-6 text-center md:px-16"
  out:swoosh={{ y: -70, duration: 350, direction: "out" }}
>
  {#key card.title}
    <div class="flex flex-col items-center gap-3" in:swoosh={{ y: 50, duration: 450 }}>
      {#if card.eyebrow}
        <p class="m-0 text-sm font-semibold tracking-widest text-white/60 uppercase">
          {card.eyebrow}
        </p>
      {/if}
      <h2
        class="m-0 max-w-5xl font-serif text-5xl leading-tight font-bold text-white [text-shadow:0_0_50px_rgba(192,132,252,0.6)] md:text-7xl"
      >
        {card.title}
      </h2>
      {#if card.artist}
        <p class="m-0 font-serif text-2xl text-white/80 md:text-3xl">{card.artist}</p>
      {/if}
    </div>
  {/key}
</div>
