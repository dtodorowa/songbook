<script lang="ts">
  import Field from "$lib/components/shared/Field.svelte";
  import MusicBars from "$lib/components/lyrics/MusicBars.svelte";
  import PartyCuesOverlay from "$lib/components/lyrics/PartyCuesOverlay.svelte";
  import { SUGGESTED_CUES, type PartyCues } from "$lib/data/party-cues";
  import { TEXTAREA } from "$lib/utils/form-field";
  import { cueWords, parseCues } from "$lib/utils/party-cues";
  import PictureChoice from "./PictureChoice.svelte";

  // What fills the music after a song's last line: the quiet bars, or party cues with
  // words of your own.
  type Props = {
    cues: PartyCues;
    /** The song video behind the pictures. */
    videoId?: string;
    onChange: (cues: PartyCues) => void;
  };
  let { cues, videoId, onChange }: Props = $props();

  let typed = $derived(cues.words.join("\n"));
  const words = $derived(cueWords({ on: true, words: parseCues(typed) }));
</script>

<section aria-labelledby="after-singing">
  <h2 id="after-singing" class="m-0 font-serif text-2xl text-ink">After the last line</h2>
  <p class="mt-2 text-base text-ink-muted">
    What shows while a song plays out its last bit of music. The last song can do its own thing
    below.
  </p>
  <div class="mt-4 grid gap-4 sm:grid-cols-2" role="group" aria-label="After the last line">
    <PictureChoice
      label="Music bars"
      hint="Small and quiet."
      on={!cues.on}
      {videoId}
      onChoose={() => onChange({ ...cues, on: false })}
    >
      <div class="absolute inset-0 grid place-items-center"><MusicBars class="h-5 gap-1" /></div>
    </PictureChoice>
    <PictureChoice
      label="Party cues"
      hint="Big words telling everyone what to do."
      on={cues.on}
      {videoId}
      onChoose={() => onChange({ ...cues, on: true })}
    >
      <PartyCuesOverlay {words} playing />
    </PictureChoice>
  </div>

  {#if cues.on}
    <Field
      label="Cues"
      for="party-cues"
      hint="One per line. Leave it empty to use the suggested ones."
      class="mt-6"
    >
      <textarea
        id="party-cues"
        class={TEXTAREA}
        rows="6"
        placeholder={SUGGESTED_CUES.join("\n")}
        bind:value={typed}
        onchange={() => onChange({ ...cues, words: parseCues(typed) })}></textarea>
    </Field>
  {/if}
</section>
