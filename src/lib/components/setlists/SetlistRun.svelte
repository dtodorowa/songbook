<script lang="ts">
  import { untrack } from "svelte";
  import YouTubePlayer from "$lib/components/player/YouTubePlayer.svelte";
  import KaraokeMode from "$lib/components/lyrics/KaraokeMode.svelte";
  import type { KaraokeCard } from "$lib/components/lyrics/KaraokeSongCard.svelte";
  import { createKaraokeRun } from "$lib/stores/karaokeRun.svelte";
  import { createSingAlong } from "$lib/stores/singAlong.svelte";
  import type { SetlistEntry } from "$lib/utils/setlist";

  // A setlist sung start to finish in fullscreen karaoke. Mounted for the length of
  // one run; the player sits under the karaoke screen and only ever swaps videos.
  type Props = {
    entries: SetlistEntry[];
    startIndex?: number;
    onExit: () => void;
  };
  let { entries, startIndex = 0, onExit }: Props = $props();

  let currentTime = $state(0);
  let playing = $state(false);
  let play = $state<() => void>(() => {});
  let pause = $state<() => void>(() => {});
  let seekTo = $state<(seconds: number) => void>(() => {});
  let load = $state<(youtubeId: string, startSeconds: number) => void>(() => {});
  let setVolume = $state<(volume: number) => void>(() => {});

  const run = createKaraokeRun({
    entries: untrack(() => entries),
    startIndex: untrack(() => startIndex),
    currentTime: () => currentTime,
    playing: () => playing,
    player: () => ({ load, setVolume }),
    onFinish: exit,
  });

  const singAlong = createSingAlong({
    song: () => run.entry.song,
    currentTime: () => currentTime,
    karaoke: () => true,
  });

  const firstEntry = untrack(() => run.entry);
  const firstStart = untrack(() => run.segment.start);

  const card = $derived<KaraokeCard | null>(
    run.titleShowing
      ? {
          title: run.entry.song.title,
          artist: run.entry.song.artist,
          eyebrow: entries.length > 1 ? `${run.position} of ${entries.length}` : undefined,
        }
      : null
  );

  function togglePlay() {
    if (playing) pause();
    else play();
  }

  function selectLine(lineIndex: number) {
    const stamp = singAlong.stampOf(lineIndex);
    if (stamp != null) seekTo(stamp);
    else singAlong.selectLine(lineIndex);
  }

  function exit() {
    pause();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    onExit();
  }
</script>

<!-- Covered by the karaoke screen; YouTube won't play a video that isn't laid out. -->
<div class="fixed right-0 bottom-0 w-80" aria-hidden="true">
  <YouTubePlayer
    youtubeId={firstEntry.song.youtubeId}
    start={firstStart}
    autoplay
    bind:currentTime
    bind:playing
    bind:play
    bind:pause
    bind:seekTo
    bind:load
    bind:setVolume
    onEnd={run.videoEnded}
  />
</div>

<KaraokeMode
  {singAlong}
  {playing}
  title={run.entry.song.title}
  subtitle={run.entry.song.artist}
  {card}
  onExit={exit}
  onSelectLine={selectLine}
  onTogglePlay={togglePlay}
  onNext={run.isLast ? undefined : run.skip}
/>
