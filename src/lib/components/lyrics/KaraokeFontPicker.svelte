<script lang="ts">
  import { Check } from "lucide-svelte";
  import LabeledSlider from "$lib/components/shared/LabeledSlider.svelte";
  import SegmentedToggle from "$lib/components/shared/SegmentedToggle.svelte";
  import {
    KARAOKE_FONT_FACES,
    KARAOKE_FONTS,
    type KaraokeFont,
    type KaraokeFontChoice,
  } from "$lib/data/karaoke-font";
  import { karaokeFontState } from "$lib/stores/karaokeFont.svelte";
  import { useKaraokeTextSize } from "$lib/stores/karaokeTextSize.svelte";
  import { cn } from "$lib/utils";
  import { karaokeFontStyle } from "$lib/utils/karaoke-font";
  import {
    MAX_TEXT_SCALE,
    MIN_TEXT_SCALE,
    RECOMMENDED_TEXT_SCALE,
  } from "$lib/utils/karaoke-text-size";
  import { PRESS_FLAT } from "$lib/utils/press";

  // Picks the lyric font and size from inside karaoke, so each choice shows on the real lyrics.
  type Props = {
    songFont: KaraokeFontChoice;
    onSongFontChange: (font: KaraokeFontChoice) => void;
    class?: string;
  };
  let { songFont, onSongFontChange, class: className = "" }: Props = $props();

  const textSize = useKaraokeTextSize();
  const isRecommendedSize = $derived(textSize.scale === RECOMMENDED_TEXT_SCALE);
  const sizeShown = $derived(
    isRecommendedSize ? "Recommended" : `${Math.round(textSize.scale * 100)}%`
  );

  type Scope = "song" | "every";
  const SCOPES: { value: Scope; label: string }[] = [
    { value: "song", label: "This song" },
    { value: "every", label: "Every song" },
  ];

  let scope = $state<Scope>("song");

  const selected = $derived(scope === "song" ? songFont : karaokeFontState.everySong);
  const songHasOwnFont = $derived(songFont !== "default");

  function choose(font: KaraokeFont) {
    if (scope === "song") onSongFontChange(font);
    else karaokeFontState.choose(font);
  }
</script>

{#snippet row(label: string, font: KaraokeFont, chosen: boolean, onPick: () => void)}
  <button
    type="button"
    onclick={onPick}
    aria-pressed={chosen}
    class={cn(
      "flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg border-none bg-transparent px-3 py-2 text-left text-xl hover:bg-ink/[0.06]",
      PRESS_FLAT,
      chosen ? "text-accent-purple" : "text-ink"
    )}
  >
    <span class="truncate" style={karaokeFontStyle(font)}>{label}</span>
    {#if chosen}<Check class="h-4 w-4 shrink-0" />{/if}
  </button>
{/snippet}

<div
  role="group"
  aria-label="Lyrics font and size"
  class={cn(
    "flex max-h-[70vh] w-80 flex-col gap-2 overflow-y-auto rounded-2xl bg-card p-3 font-sans text-ink shadow-xl [text-shadow:none]",
    className
  )}
>
  <div class="flex flex-col gap-1 px-3 pt-1 pb-2">
    <LabeledSlider
      label={textSize.isSetlist ? "Setlist text size" : "Text size"}
      shown={sizeShown}
      min={MIN_TEXT_SCALE}
      max={MAX_TEXT_SCALE}
      step={0.05}
      value={textSize.scale}
      onSlide={(scale) => textSize.choose(scale)}
    />
    <button
      type="button"
      disabled={isRecommendedSize}
      onclick={() => textSize.choose(RECOMMENDED_TEXT_SCALE)}
      class={cn(
        "cursor-pointer self-start border-none bg-transparent p-0 text-base text-ink-muted hover:text-ink disabled:invisible",
        PRESS_FLAT
      )}
    >
      Use recommended
    </button>
  </div>
  <div class="flex">
    <SegmentedToggle
      label="Which songs the font is for"
      options={SCOPES}
      value={scope}
      onchange={(next) => (scope = next)}
    />
  </div>
  <div class="flex flex-col">
    {#if scope === "song"}
      {@render row("Same as every song", karaokeFontState.everySong, !songHasOwnFont, () =>
        onSongFontChange("default")
      )}
    {/if}
    {#each KARAOKE_FONTS as font (font)}
      {@render row(KARAOKE_FONT_FACES[font].label, font, selected === font, () => choose(font))}
    {/each}
  </div>
  {#if scope === "every" && songHasOwnFont}
    <p class="m-0 px-3 pb-1 text-sm text-ink-muted">This song keeps its own font.</p>
  {/if}
</div>
