<script lang="ts">
  import { Music, Play, RotateCcw } from "lucide-svelte";
  import { Button } from "$lib/components/ui/button";
  import {
    LOOK_EMOJI,
    LOOK_LABELS,
    LOOK_SOUNDS,
    SOUND_LABELS,
    TRANSITION_LOOKS,
    type Transition,
  } from "$lib/data/transition";
  import { cn } from "$lib/utils";
  import { FILTER_PILL, FILTER_PILL_OFF, FILTER_PILL_ON } from "$lib/utils/filter-pill";
  import type { MixSoundName } from "$lib/data/mix";
  import { PRESS } from "$lib/utils/press";

  // What fills the screen on the way into a song. Its sound is a clip of its own on the
  // timeline, so here it can only be added.
  type Props = {
    /** The song it leads into, or null for the opening. */
    into: string | null;
    transition: Transition;
    onChooseLook: (look: Transition["look"]) => void;
    onPlay: () => void;
    onAddSound: (sound: MixSoundName) => void;
    /** Missing when it already follows the default. */
    onReset?: () => void;
  };
  let { into, transition, onChooseLook, onPlay, onAddSound, onReset }: Props = $props();

  const looks = $derived(
    [...TRANSITION_LOOKS, "surprise" as const].filter((look) => look !== "mix" || into != null)
  );
  const matchingSound = $derived.by(() => {
    const { look } = transition;
    if (look === "surprise" || look === "none") return null;
    const sound = LOOK_SOUNDS[look];
    return sound === "none" ? null : sound;
  });
</script>

<h3 class="m-0 truncate text-lg text-ink">
  {into == null ? "As the first song starts" : `Into ${into}`}
</h3>
<div class="flex flex-wrap items-center gap-2">
  <Button variant="outline" onclick={onPlay}>
    <Play class="h-4 w-4" />
    Play it
  </Button>
  {#if matchingSound}
    <Button variant="ghost" class="px-3" onclick={() => onAddSound(matchingSound)}>
      <Music class="h-4 w-4" />
      Add {SOUND_LABELS[matchingSound].toLowerCase()}
    </Button>
  {/if}
</div>
<div role="group" aria-label="Transition" class="flex flex-wrap gap-2">
  {#each looks as look (look)}
    {@const on = transition.look === look}
    <button
      type="button"
      onclick={() => onChooseLook(look)}
      aria-pressed={on}
      class={cn(FILTER_PILL, PRESS, on ? FILTER_PILL_ON : FILTER_PILL_OFF)}
    >
      <span class="text-lg leading-none" aria-hidden="true">{LOOK_EMOJI[look]}</span>
      {LOOK_LABELS[look]}
    </button>
  {/each}
</div>
{#if onReset}
  <Button variant="ghost" class="self-start px-3" onclick={onReset}>
    <RotateCcw class="h-4 w-4" />
    Use the default
  </Button>
{/if}
