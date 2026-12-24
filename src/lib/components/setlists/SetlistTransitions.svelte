<script lang="ts">
  import { onMount } from "svelte";
  import { Play, RotateCcw } from "lucide-svelte";
  import { Button } from "$lib/components/ui/button";
  import TransitionOverlay from "$lib/components/transitions/TransitionOverlay.svelte";
  import { playTransitionSound, preloadTransitionSounds } from "$lib/audio/transition-sounds";
  import { primeWhoosh } from "$lib/audio/whoosh";
  import {
    LOOK_EMOJI,
    SILENT_OPENING,
    type Transition,
    type TransitionLook,
  } from "$lib/data/transition";
  import SetlistRun from "./SetlistRun.svelte";
  import TransitionEditor from "./TransitionEditor.svelte";
  import type { SetlistTransitionChoices } from "$lib/db/setlists";
  import { videoLengthsState } from "$lib/stores/videoLengths.svelte";
  import { cn } from "$lib/utils";
  import { FILTER_PILL, FILTER_PILL_OFF, FILTER_PILL_ON } from "$lib/utils/filter-pill";
  import { PRESS } from "$lib/utils/press";
  import {
    PAGE_ROW_INSET,
    PAGE_ROWS_BLEED,
    ROW_HOVER,
    ROW_SELECTED,
    rowStripe,
  } from "$lib/utils/row-stripe";
  import { joinPreview } from "$lib/utils/karaoke-mix";
  import { entryTitle, type SetlistEntry } from "$lib/utils/setlist";
  import {
    describeTransition,
    knownTransition,
    mixSecondsOf,
    openingOf,
    resolveTransition,
    withTransition,
  } from "$lib/utils/transitions";

  // How a setlist opens and hands over between its songs. Nothing is open until a row
  // is picked, and the default for the rest is set apart from the songs.
  type Props = {
    entries: SetlistEntry[];
    choices: SetlistTransitionChoices;
    /** A mix takes over the fades and sounds, which is worth saying here. */
    hasMix: boolean;
    onChange: (choices: SetlistTransitionChoices) => void;
  };
  let { entries, choices, hasMix, onChange }: Props = $props();

  /** What can be edited: the opening, the way into one song, or the default. */
  type Target = { kind: "opening" } | { kind: "default" } | { kind: "song"; entry: SetlistEntry };

  /** "opening", "default", an entry's key, or null while nothing is open. */
  let editingId = $state<string | null>(null);
  let preview = $state<{ look: TransitionLook; count: number } | null>(null);
  let previews = 0;

  /** The two song ends a fade is being previewed on, played for real. */
  let mixPreview = $state<{ join: SetlistEntry[]; transition: Transition } | null>(null);

  /** Wide enough for the editor to sit beside the list; under it, it opens in the list. */
  const SIDE_BY_SIDE_WIDTH = 720;
  let width = $state(0);
  const sideBySide = $derived(width >= SIDE_BY_SIDE_WIDTH);

  /** Every song but the first has a way in. */
  const incoming = $derived(entries.slice(1));
  const rows = $derived<Target[]>([
    { kind: "opening" },
    ...incoming.map((entry) => ({ kind: "song" as const, entry })),
  ]);
  const editing = $derived.by<Target | null>(() => {
    if (editingId === "default") return { kind: "default" };
    return rows.find((row) => targetId(row) === editingId) ?? null;
  });
  const defaultTransition = $derived(knownTransition(choices.transition));

  onMount(preloadTransitionSounds);

  function targetId(target: Target): string {
    return target.kind === "song" ? target.entry.key : target.kind;
  }

  function toggle(target: Target) {
    const id = targetId(target);
    editingId = editingId === id ? null : id;
  }

  function hasOwn(target: Target): boolean {
    return target.kind !== "song" || Boolean(choices.transitions[target.entry.key]);
  }

  function transitionOf(target: Target): Transition {
    if (target.kind === "opening") return openingOf(choices);
    if (target.kind === "song")
      return knownTransition(choices.transitions[target.entry.key] ?? choices.transition);
    return defaultTransition;
  }

  function nameOf(target: Target): string {
    if (target.kind === "opening") return "At the start";
    if (target.kind === "song") return entryTitle(target.entry, entries);
    return "Default transition";
  }

  function headingOf(target: Target): string {
    return target.kind === "song" ? `Into ${nameOf(target)}` : nameOf(target);
  }

  /** The join a target stands for: into its song, or the first one that can be heard. */
  function joinOf(target: Target, chosen: Transition): SetlistEntry[] | null {
    for (const [index, entry] of incoming.entries()) {
      if (target.kind === "song" && target.entry.key !== entry.key) continue;
      const join = joinPreview(
        entries[index],
        entry,
        videoLengthsState.byId,
        mixSecondsOf(chosen) ?? 0
      );
      if (join) return join;
    }
    return null;
  }

  function play(chosen: Transition, target: Target) {
    primeWhoosh();
    const join =
      target.kind !== "opening" && mixSecondsOf(chosen) != null ? joinOf(target, chosen) : null;
    if (join) {
      // The choice itself, since the save behind it may not have landed yet.
      mixPreview = { join, transition: chosen };
      return;
    }
    if (chosen.look === "mix") return;
    const { look, sound } = resolveTransition(knownTransition(chosen));
    playTransitionSound(sound);
    preview = { look, count: ++previews };
  }

  function playSound(chosen: Transition) {
    primeWhoosh();
    playTransitionSound(resolveTransition(chosen).sound);
  }

  function save(target: Target, next: Transition) {
    if (target.kind === "opening") onChange({ ...choices, opening: next });
    else if (target.kind === "song") {
      const transitions = withTransition(choices.transitions, target.entry.key, next);
      onChange({ ...choices, transitions });
    } else onChange({ ...choices, transition: next });
  }

  function resetSong(entryKey: string) {
    onChange({ ...choices, transitions: withTransition(choices.transitions, entryKey, null) });
  }

  function useEverywhere(transition: Transition) {
    onChange({ ...choices, transition, transitions: {} });
  }
</script>

<section aria-labelledby="transitions" bind:clientWidth={width}>
  <h2 id="transitions" class="sr-only">Transitions</h2>
  <div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
    <p class="m-0 text-base text-ink-muted">
      {hasMix
        ? "Fades and sounds come from the Mix tab. The looks you pick here still play."
        : "Pick a song to change how it starts. Everything plays as you pick it."}
    </p>
    {#if incoming.length}
      <button
        type="button"
        onclick={() => toggle({ kind: "default" })}
        aria-pressed={editing?.kind === "default"}
        class={cn(
          FILTER_PILL,
          PRESS,
          editing?.kind === "default" ? FILTER_PILL_ON : FILTER_PILL_OFF
        )}
      >
        Default:
        <span aria-hidden="true">{LOOK_EMOJI[defaultTransition.look]}</span>
        {describeTransition(defaultTransition)}
      </button>
    {/if}
  </div>

  {#if !sideBySide && editing?.kind === "default"}
    <div class="mt-4">{@render editor(editing)}</div>
  {/if}

  <div class={cn("mt-4", sideBySide && "grid grid-cols-2 items-start gap-8")}>
    <ol
      class={cn(
        "m-0 min-w-0 list-none p-0",
        PAGE_ROWS_BLEED,
        sideBySide && "[--page-gutter:0.75rem]"
      )}
    >
      {#each rows as target, index (targetId(target))}
        <li>
          {@render row(target, index)}
          {#if !sideBySide && editing && targetId(editing) === targetId(target)}
            <div class={cn("py-3", PAGE_ROW_INSET)}>{@render editor(editing)}</div>
          {/if}
        </li>
      {/each}
    </ol>

    {#if sideBySide}
      <div class="sticky top-4 min-w-0">
        {#if editing}
          {@render editor(editing)}
        {:else}
          <p
            class="m-0 rounded-2xl border border-dashed border-border px-4 py-12 text-center text-base text-ink-muted"
          >
            Pick a song to choose its look and sound.
          </p>
        {/if}
      </div>
    {/if}
  </div>
</section>

{#snippet editor(target: Target)}
  {@const transition = transitionOf(target)}
  {#key targetId(target)}
    <TransitionEditor
      heading={headingOf(target)}
      hint={target.kind === "default" ? "For songs without their own." : undefined}
      {transition}
      isOpening={target.kind === "opening"}
      onChange={(next) => save(target, next)}
      onPlay={(next) => play(next, target)}
      onPlaySound={playSound}
      actions={target.kind === "song" ? songActions : undefined}
    />
  {/key}
  {#snippet songActions()}
    {#if target.kind === "song"}
      {#if hasOwn(target)}
        <Button variant="outline" size="sm" onclick={() => resetSong(target.entry.key)}>
          <RotateCcw class="h-4 w-4" />
          Use the default
        </Button>
      {/if}
      <Button variant="outline" size="sm" onclick={() => useEverywhere(transition)}>
        Use for every song
      </Button>
    {/if}
  {/snippet}
{/snippet}

{#snippet row(target: Target, index: number)}
  {@const selected = editing != null && targetId(editing) === targetId(target)}
  {@const shown = transitionOf(target)}
  {@const own = hasOwn(target)}
  <div
    class={cn(
      "flex items-center gap-2 py-0.5",
      PAGE_ROW_INSET,
      selected ? ROW_SELECTED : rowStripe(index)
    )}
  >
    <button
      type="button"
      onclick={() => toggle(target)}
      aria-pressed={selected}
      class={cn(
        "flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-lg border-none bg-transparent py-1 text-left font-sans",
        ROW_HOVER
      )}
    >
      <span class="w-8 shrink-0 text-center text-2xl leading-none" aria-hidden="true">
        {LOOK_EMOJI[shown.look]}
      </span>
      <span class="min-w-0 flex-1">
        <span class="block truncate text-base leading-snug font-semibold text-ink">
          {nameOf(target)}
        </span>
        <span
          class={cn(
            "block truncate text-base leading-snug",
            own ? "text-ink-muted" : "text-ink-faint"
          )}
        >
          {own ? describeTransition(shown) : `Default: ${describeTransition(shown)}`}
        </span>
      </span>
    </button>
    <Button
      variant="ghost"
      size="sm"
      iconOnly
      onclick={() => play(shown, target)}
      aria-label="Preview {headingOf(target)}"
      title="Preview"
    >
      <Play class="h-4 w-4" />
    </Button>
  </div>
{/snippet}

{#if mixPreview}
  <SetlistRun
    entries={mixPreview.join}
    transitions={{ transition: mixPreview.transition, opening: SILENT_OPENING }}
    onExit={() => (mixPreview = null)}
  />
{/if}

{#if preview}
  <!-- A stand-in for the karaoke screen, so the handover reads the way it will on the night. -->
  <button
    type="button"
    class="fixed inset-0 z-[105] cursor-pointer border-none bg-[radial-gradient(circle_at_50%_40%,#1e1b4b,#020617_70%)]"
    onclick={() => (preview = null)}
    aria-label="Close the preview"
  ></button>
  {#key preview.count}
    <TransitionOverlay look={preview.look} onDone={() => (preview = null)} />
  {/key}
{/if}
