<script lang="ts">
  import { onMount } from "svelte";
  import SetlistShow from "$lib/components/setlists/SetlistShow.svelte";
  import { DEFAULT_FINALE } from "$lib/data/finale";
  import { DEFAULT_PARTY_CUES } from "$lib/data/party-cues";
  import { DEFAULT_START_SCREEN } from "$lib/data/start-screen";
  import { provideKaraokeTextSize } from "$lib/stores/karaokeTextSize.svelte";
  import { provideFestive } from "$lib/stores/festive.svelte";
  import { xmasState } from "$lib/stores/xmas.svelte";
  import { offlineVideos } from "$lib/stores/offlineVideos.svelte";
  import { songAudioState } from "$lib/stores/songAudio.svelte";
  import { creditsFor, finaleVideoSeconds, knownFinale } from "$lib/utils/finale";
  import { timelineFrom } from "$lib/utils/mix-timeline";
  import { setlistEntries } from "$lib/utils/setlist";
  import { createShowRecorder } from "$lib/utils/show-recorder";
  import { knownStartScreen } from "$lib/utils/start-screen";
  import type { PageData } from "./$types";

  // The show on its own with no buttons, for the hidden Chrome that records it.
  type Props = { data: PageData };
  let { data }: Props = $props();

  const setlist = $derived(data.setlist);
  const entries = $derived(setlistEntries(setlist.songIds, data.songs, setlist.ranges));
  provideKaraokeTextSize({
    key: () => setlist.id,
    songs: () => entries.map((entry) => entry.song),
    isSetlist: true,
  });
  provideFestive(() => setlist.christmas ?? xmasState.on);
  const finale = $derived(knownFinale(setlist.finale ?? DEFAULT_FINALE));
  const mix = $derived(
    setlist.mix ? timelineFrom(entries, setlist.mix, songAudioState.lengths) : null
  );

  let playing = $state(false);
  let finishShow = () => {};

  function finishAfterEnding(shownSeconds: number) {
    const songs = creditsFor(entries).length;
    setTimeout(finishShow, finaleVideoSeconds(finale.style, songs, shownSeconds) * 1000);
  }

  function playShow(): Promise<void> {
    return new Promise((resolve) => {
      finishShow = resolve;
      playing = true;
    });
  }

  onMount(() => {
    Promise.all([songAudioState.check(), offlineVideos.check(), document.fonts.ready]).then(() => {
      window.songbookRecorder = createShowRecorder(playShow);
    });
  });
</script>

<div class="fixed inset-0 z-[98] bg-black [&_[data-show-controls]]:hidden!">
  {#if playing}
    <SetlistShow
      title={setlist.title}
      {entries}
      transitions={setlist}
      startIndex={0}
      {mix}
      withLobby={false}
      lobby={setlist.lobby}
      ending={setlist.ending}
      startScreen={knownStartScreen(setlist.startScreen ?? DEFAULT_START_SCREEN)}
      partyCues={setlist.partyCues ?? DEFAULT_PARTY_CUES}
      {finale}
      onEnding={finishAfterEnding}
      onExit={() => finishShow()}
    />
  {/if}
</div>
