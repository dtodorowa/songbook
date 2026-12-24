<script lang="ts">
  import { Play } from "lucide-svelte";
  import { Button } from "$lib/components/ui/button";
  import Field from "$lib/components/shared/Field.svelte";
  import SegmentedToggle from "$lib/components/shared/SegmentedToggle.svelte";
  import StartScreen from "$lib/components/start/StartScreen.svelte";
  import type { SetlistBackdrop } from "$lib/data/setlist";
  import {
    keepsVideoBright,
    START_FIELDS,
    START_STYLE_LABELS,
    START_STYLES,
    type StartScreenSettings,
    type StartText,
  } from "$lib/data/start-screen";
  import { INPUT } from "$lib/utils/form-field";
  import { suggestedStartWords, type StartFacts } from "$lib/utils/start-screen";
  import PictureChoice from "./PictureChoice.svelte";
  import SetlistBackdropScreen from "./SetlistBackdropScreen.svelte";

  // The setlist's start screen: which one, and its words. The choices are the real
  // screens drawn small, and keep up with the typing.
  type Props = {
    settings: StartScreenSettings;
    facts: StartFacts;
    lobby: SetlistBackdrop | null;
    onChange: (settings: StartScreenSettings) => void;
  };
  let { settings, facts, lobby, onChange }: Props = $props();

  /** What's typed shows at once and saves when the field is left. */
  let draft = $derived(settings);
  const fields = $derived(START_FIELDS[draft.style]);
  const suggested = $derived(suggestedStartWords(draft.style, facts));

  /** Long enough to see the start screen leave. */
  const LEAVING_MS = 1600;
  let previewing = $state(false);
  let leaving = $state(false);

  function type(text: StartText, value: string) {
    const typed = { ...draft.texts[draft.style], [text]: value };
    draft = { ...draft, texts: { ...draft.texts, [draft.style]: typed } };
  }

  function openPreview() {
    leaving = false;
    previewing = true;
  }

  function leavePreview() {
    leaving = true;
    setTimeout(() => {
      if (leaving) previewing = false;
    }, LEAVING_MS);
  }
</script>

<svelte:window
  onkeydown={(event) => previewing && event.key === "Escape" && (previewing = false)}
/>

<section aria-labelledby="start-screen">
  <div class="flex flex-wrap items-end justify-between gap-3">
    <h2 id="start-screen" class="m-0 font-serif text-2xl text-ink">Start screen</h2>
    <Button variant="outline" onclick={openPreview}>
      <Play class="h-4 w-4" />
      Preview
    </Button>
  </div>
  <p class="mt-2 text-base text-ink-muted">What everyone sees until you press Start.</p>

  <div class="mt-4 grid gap-4 sm:grid-cols-2" role="group" aria-label="Start screen">
    {#each START_STYLES as style (style)}
      <PictureChoice
        label={START_STYLE_LABELS[style]}
        hint={keepsVideoBright(style) ? "Leaves your lobby video in full view." : undefined}
        on={draft.style === style}
        videoId={lobby?.youtubeId}
        bright={keepsVideoBright(style)}
        onChoose={() => onChange({ ...draft, style })}
      >
        <StartScreen settings={{ ...draft, style }} {facts} />
      </PictureChoice>
    {/each}
  </div>

  <div class="mt-6 grid gap-4 sm:grid-cols-2">
    {#each fields as { text, label } (`${draft.style}-${text}`)}
      <Field {label} for="start-{text}">
        <input
          id="start-{text}"
          class={INPUT}
          value={draft.texts[draft.style][text] ?? ""}
          placeholder={suggested[text]}
          maxlength="60"
          oninput={(event) => type(text, event.currentTarget.value)}
          onchange={() => onChange(draft)}
        />
      </Field>
    {/each}
  </div>
  <p class="mt-2 text-sm text-ink-muted">
    Leave a box empty to use the suggested words shown in it.
  </p>

  {#if draft.style === "ticket"}
    <div class="mt-6 flex flex-wrap items-center gap-3">
      <p class="m-0 text-sm font-medium text-ink-muted">Songs on the ticket</p>
      <SegmentedToggle
        label="Songs on the ticket"
        options={[
          { value: "listed", label: "Listed" },
          { value: "secret", label: "Kept secret" },
        ]}
        value={draft.showSongs ? "listed" : "secret"}
        onchange={(value) => onChange({ ...draft, showSongs: value === "listed" })}
      />
    </div>
  {/if}
</section>

{#if previewing}
  <div class="fixed inset-0 z-[105]">
    <SetlistBackdropScreen
      backdrop={lobby}
      bright={keepsVideoBright(draft.style)}
      onClose={() => (previewing = false)}
    >
      <StartScreen settings={draft} {facts} {leaving} onStart={leavePreview} />
    </SetlistBackdropScreen>
  </div>
{/if}
