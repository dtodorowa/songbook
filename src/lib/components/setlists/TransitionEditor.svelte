<script lang="ts">
  import type { Snippet } from "svelte";
  import { Play } from "lucide-svelte";
  import { Button } from "$lib/components/ui/button";
  import {
    LOOK_EMOJI,
    LOOK_LABELS,
    MAX_MIX_SECONDS,
    MIN_MIX_SECONDS,
    OPENING_SOUNDS,
    SOUND_LABELS,
    TRANSITION_LOOKS,
    TRANSITION_SOUNDS,
    type Transition,
    type TransitionSound,
  } from "$lib/data/transition";
  import { cn } from "$lib/utils";
  import { FILTER_PILL, FILTER_PILL_OFF, FILTER_PILL_ON } from "$lib/utils/filter-pill";
  import { PRESS } from "$lib/utils/press";
  import { canFadeUnder, mixSecondsOf } from "$lib/utils/transitions";

  type Props = {
    heading: string;
    hint?: string;
    transition: Transition;
    /** The opening has no song before it, so it can't mix or fade. */
    isOpening: boolean;
    onChange: (transition: Transition) => void;
    onPlay: (transition: Transition) => void;
    onPlaySound: (transition: Transition) => void;
    actions?: Snippet;
  };
  let { heading, hint, transition, isOpening, onChange, onPlay, onPlaySound, actions }: Props =
    $props();

  const lookChoices = $derived(
    [...TRANSITION_LOOKS, "surprise" as const].filter((look) => look !== "mix" || !isOpening)
  );
  const soundChoices = $derived<(TransitionSound | "match")[]>(
    isOpening
      ? [
          ...OPENING_SOUNDS,
          "match",
          ...TRANSITION_SOUNDS.filter((sound) => !OPENING_SOUNDS.includes(sound)),
        ]
      : ["match", ...TRANSITION_SOUNDS]
  );

  /** The fade length while the slider is being dragged; it saves on release. */
  let draggedFade = $state<number | null>(null);
  const fadeSeconds = $derived(isOpening ? null : mixSecondsOf(transition));

  function chooseLook(look: Transition["look"]) {
    const next = { ...transition, look };
    // A mix is about the two songs, so it starts out with no sound over them.
    if (look === "mix") next.sound = "match";
    onChange(next);
    onPlay(next);
  }

  function chooseSound(sound: Transition["sound"]) {
    const next = { ...transition, sound };
    onChange(next);
    onPlaySound(next);
  }

  function chooseFadeSongs(fadeSongs: boolean) {
    const next = { ...transition, fadeSongs };
    onChange(next);
    onPlay(next);
  }

  function chooseFade(mixSeconds: number) {
    onChange({ ...transition, mixSeconds });
    draggedFade = null;
  }
</script>

<section aria-label={heading} class="rounded-2xl border border-border bg-card p-4">
  <h3 class="m-0 text-lg font-semibold text-ink">{heading}</h3>
  {#if hint}<p class="mt-1 text-base text-ink-muted">{hint}</p>{/if}

  <p class="mt-3 mb-2 text-sm font-medium text-ink-muted">Look</p>
  <div class="flex flex-wrap gap-2">
    {#each lookChoices as look (look)}
      {@const on = transition.look === look}
      <button
        type="button"
        onclick={() => chooseLook(look)}
        aria-pressed={on}
        class={cn(FILTER_PILL, PRESS, on ? FILTER_PILL_ON : FILTER_PILL_OFF)}
      >
        <span class="text-lg leading-none" aria-hidden="true">{LOOK_EMOJI[look]}</span>
        {LOOK_LABELS[look]}
      </button>
    {/each}
  </div>

  {#if !isOpening && canFadeUnder(transition.look)}
    <label class="mt-4 flex w-fit cursor-pointer items-center gap-3 text-base text-ink">
      <input
        type="checkbox"
        checked={transition.fadeSongs ?? false}
        onchange={(event) => chooseFadeSongs(event.currentTarget.checked)}
        class="h-4 w-4 cursor-pointer accent-accent-purple"
      />
      Fade the songs into each other underneath
    </label>
  {/if}

  {#if fadeSeconds != null}
    {@const shownFade = draggedFade ?? fadeSeconds}
    <div class="mt-4 flex items-center gap-3">
      <label for="fade-length" class="shrink-0 text-sm font-medium text-ink-muted">Fade</label>
      <input
        id="fade-length"
        type="range"
        min={MIN_MIX_SECONDS}
        max={MAX_MIX_SECONDS}
        step={0.1}
        value={shownFade}
        oninput={(event) => (draggedFade = event.currentTarget.valueAsNumber)}
        onchange={(event) => chooseFade(event.currentTarget.valueAsNumber)}
        aria-valuetext="{shownFade.toFixed(1)} seconds"
        class="h-6 min-w-0 flex-1 cursor-pointer accent-accent-purple"
      />
      <span class="w-10 shrink-0 text-base text-ink tabular-nums">{shownFade.toFixed(1)}s</span>
      <Button variant="outline" size="sm" onclick={() => onPlay(transition)}>
        <Play class="h-4 w-4" />
        Hear it
      </Button>
    </div>
  {/if}

  <p class="mt-4 mb-2 text-sm font-medium text-ink-muted">
    {isOpening ? "Sound: the first two make the best entrance" : "Sound"}
  </p>
  <div class="flex flex-wrap gap-2">
    {#each soundChoices as sound (sound)}
      {@const on = transition.sound === sound}
      <button
        type="button"
        onclick={() => chooseSound(sound)}
        aria-pressed={on}
        class={cn(FILTER_PILL, PRESS, on ? FILTER_PILL_ON : FILTER_PILL_OFF)}
      >
        {SOUND_LABELS[sound]}
      </button>
    {/each}
  </div>

  {#if actions}
    <div class="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">{@render actions()}</div>
  {/if}
</section>
