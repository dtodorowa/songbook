<script lang="ts">
  import FinaleMiniature from "$lib/components/finale/FinaleMiniature.svelte";
  import MusicBars from "$lib/components/lyrics/MusicBars.svelte";
  import PartyCuesOverlay from "$lib/components/lyrics/PartyCuesOverlay.svelte";
  import type { FinaleSettings } from "$lib/data/finale";
  import type { PartyCues } from "$lib/data/party-cues";
  import type { Credit } from "$lib/utils/finale";
  import { cueWords } from "$lib/utils/party-cues";
  import PictureChoice from "./PictureChoice.svelte";

  // What happens once the night's last line is sung: the end screen over the rest of
  // the music, or the song played out first.
  type Props = {
    finale: FinaleSettings;
    partyCues: PartyCues;
    credits: Credit[];
    /** The last song's video, behind the pictures. */
    videoId?: string;
    onChange: (finale: FinaleSettings) => void;
  };
  let { finale, partyCues, credits, videoId, onChange }: Props = $props();
</script>

<section aria-labelledby="last-song">
  <h2 id="last-song" class="m-0 font-serif text-2xl text-ink">After the last song's last line</h2>
  <p class="mt-2 text-base text-ink-muted">
    When the singing is over for the night but the music is still going.
  </p>
  <div
    class="mt-4 grid gap-4 sm:grid-cols-2"
    role="group"
    aria-label="After the last song's last line"
  >
    <PictureChoice
      label="End screen right away"
      hint="It comes in on top while the song plays on."
      on={finale.overLastSong}
      {videoId}
      onChoose={() => onChange({ ...finale, overLastSong: true })}
    >
      <FinaleMiniature settings={finale} {credits} />
    </PictureChoice>
    <PictureChoice
      label="Let the song finish"
      hint="{partyCues.on ? 'Party cues' : 'Music bars'} until it ends, then the end screen."
      on={!finale.overLastSong}
      {videoId}
      onChoose={() => onChange({ ...finale, overLastSong: false })}
    >
      {#if partyCues.on}
        <PartyCuesOverlay words={cueWords(partyCues)} playing />
      {:else}
        <div class="absolute inset-0 grid place-items-center"><MusicBars class="h-5 gap-1" /></div>
      {/if}
    </PictureChoice>
  </div>
</section>
