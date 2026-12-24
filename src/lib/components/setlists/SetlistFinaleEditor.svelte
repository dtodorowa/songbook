<script lang="ts">
  import { Play } from "lucide-svelte";
  import { Button } from "$lib/components/ui/button";
  import Field from "$lib/components/shared/Field.svelte";
  import SegmentedToggle from "$lib/components/shared/SegmentedToggle.svelte";
  import { playTransitionSound, preloadTransitionSounds } from "$lib/audio/transition-sounds";
  import { primeWhoosh } from "$lib/audio/whoosh";
  import {
    FINALE_INTENSITIES,
    FINALE_PARTS,
    FINALE_STYLE_LABELS,
    FINALE_STYLES,
    INTENSITY_LABELS,
    PART_LABELS,
    type FinaleSettings,
  } from "$lib/data/finale";
  import type { SetlistBackdrop } from "$lib/data/setlist";
  import { SOUND_LABELS, TRANSITION_SOUNDS } from "$lib/data/transition";
  import { cn } from "$lib/utils";
  import { FILTER_PILL, FILTER_PILL_OFF, FILTER_PILL_ON } from "$lib/utils/filter-pill";
  import { INPUT } from "$lib/utils/form-field";
  import type { Credit } from "$lib/utils/finale";
  import { PRESS } from "$lib/utils/press";
  import Finale from "$lib/components/finale/Finale.svelte";
  import FinaleMiniature from "$lib/components/finale/FinaleMiniature.svelte";
  import PictureChoice from "./PictureChoice.svelte";
  import SetlistBackdropScreen from "./SetlistBackdropScreen.svelte";

  // The setlist's end screen: which one, a few words if wanted, and the sound it opens
  // with. Preview shows it full screen over the video the night ends on.
  type Props = {
    settings: FinaleSettings;
    credits: Credit[];
    backdrop: SetlistBackdrop | null;
    onChange: (settings: FinaleSettings) => void;
  };
  let { settings, credits, backdrop, onChange }: Props = $props();

  const MESSAGE_IDEAS = ["Merry Christmas!", "That's a wrap!", "Ho ho home time", "Encore?!"];
  const NOTE_IDEAS = ["Thanks for singing with us", "Same time next year?", "Get home safe"];
  const INTENSITY_OPTIONS = FINALE_INTENSITIES.map((value) => ({
    value,
    label: INTENSITY_LABELS[value],
  }));

  let previewing = $state(false);

  function startPreview() {
    primeWhoosh();
    preloadTransitionSounds();
    previewing = true;
  }

  function toggle(part: (typeof FINALE_PARTS)[number]) {
    onChange({ ...settings, parts: { ...settings.parts, [part]: !settings.parts[part] } });
  }

  function chooseSound(sound: (typeof TRANSITION_SOUNDS)[number]) {
    primeWhoosh();
    onChange({ ...settings, sound });
    playTransitionSound(sound);
  }
</script>

<svelte:window
  onkeydown={(event) => previewing && event.key === "Escape" && (previewing = false)}
/>

<section aria-labelledby="end-screen">
  <div class="flex flex-wrap items-end justify-between gap-3">
    <h2 id="end-screen" class="m-0 font-serif text-2xl text-ink">End screen</h2>
    <Button variant="outline" onclick={startPreview}>
      <Play class="h-4 w-4" />
      Preview
    </Button>
  </div>
  <p class="mt-2 text-base text-ink-muted">What fills the screen once the last song is sung.</p>

  <div class="mt-4 grid gap-4 sm:grid-cols-2" role="group" aria-label="End screen">
    {#each FINALE_STYLES as style (style)}
      <PictureChoice
        label={FINALE_STYLE_LABELS[style].label}
        hint={FINALE_STYLE_LABELS[style].hint}
        on={settings.style === style}
        videoId={backdrop?.youtubeId}
        onChoose={() => onChange({ ...settings, style })}
      >
        <FinaleMiniature settings={{ ...settings, style }} {credits} />
      </PictureChoice>
    {/each}
  </div>

  {#if settings.style === "party"}
    <p class="mt-6 mb-2 text-sm font-medium text-ink-muted">How much</p>
    <SegmentedToggle
      label="How much is going on"
      options={INTENSITY_OPTIONS}
      value={settings.intensity}
      onchange={(intensity) => onChange({ ...settings, intensity })}
    />

    <p class="mt-6 mb-2 text-sm font-medium text-ink-muted">What's on it</p>
    <div class="flex flex-wrap gap-2">
      {#each FINALE_PARTS as part (part)}
        {@const on = settings.parts[part]}
        <button
          type="button"
          onclick={() => toggle(part)}
          aria-pressed={on}
          class={cn(FILTER_PILL, PRESS, on ? FILTER_PILL_ON : FILTER_PILL_OFF)}
        >
          {PART_LABELS[part]}
        </button>
      {/each}
    </div>
  {/if}

  <Field label="Big words" for="finale-message" hint="Leave it empty for no words." class="mt-6">
    <input
      id="finale-message"
      class={cn(INPUT, "sm:max-w-md")}
      value={settings.message}
      placeholder="Merry Christmas!"
      maxlength="40"
      onchange={(event) => onChange({ ...settings, message: event.currentTarget.value })}
    />
  </Field>
  <div class="mt-2 flex flex-wrap gap-2">
    {#each MESSAGE_IDEAS as idea (idea)}
      {@const on = settings.message === idea}
      <button
        type="button"
        onclick={() => onChange({ ...settings, message: on ? "" : idea })}
        aria-pressed={on}
        class={cn(FILTER_PILL, PRESS, on ? FILTER_PILL_ON : FILTER_PILL_OFF)}
      >
        {idea}
      </button>
    {/each}
  </div>

  <Field label="Small words" for="finale-note" hint="Also optional." class="mt-6">
    <input
      id="finale-note"
      class={cn(INPUT, "sm:max-w-md")}
      value={settings.note}
      placeholder={NOTE_IDEAS[0]}
      maxlength="60"
      onchange={(event) => onChange({ ...settings, note: event.currentTarget.value })}
    />
  </Field>
  <div class="mt-2 flex flex-wrap gap-2">
    {#each NOTE_IDEAS as idea (idea)}
      {@const on = settings.note === idea}
      <button
        type="button"
        onclick={() => onChange({ ...settings, note: on ? "" : idea })}
        aria-pressed={on}
        class={cn(FILTER_PILL, PRESS, on ? FILTER_PILL_ON : FILTER_PILL_OFF)}
      >
        {idea}
      </button>
    {/each}
  </div>

  <p class="mt-6 mb-2 text-sm font-medium text-ink-muted">Sound as it opens</p>
  <div class="flex flex-wrap gap-2">
    {#each TRANSITION_SOUNDS as sound (sound)}
      {@const on = settings.sound === sound}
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
</section>

{#if previewing}
  <div class="fixed inset-0 z-[105]">
    <SetlistBackdropScreen {backdrop} onClose={() => (previewing = false)}>
      <Finale {settings} {credits} />
    </SetlistBackdropScreen>
  </div>
{/if}
