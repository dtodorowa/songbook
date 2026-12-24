<script lang="ts">
  import KaraokeStage from "$lib/components/lyrics/KaraokeStage.svelte";
  import TransitionOverlay from "$lib/components/transitions/TransitionOverlay.svelte";
  import type { MixEditor } from "$lib/stores/mixEditor.svelte";
  import { createMixPreview } from "$lib/stores/mixPreview.svelte";
  import { cn } from "$lib/utils";
  import type { SetlistEntry } from "$lib/utils/setlist";
  import type { ShowScreens } from "$lib/utils/mix-screens";
  import type { TransitionSettings } from "$lib/utils/transitions";
  import MixPicture from "./MixPicture.svelte";
  import MixScreenPicture from "./MixScreenPicture.svelte";

  // The karaoke screen at the playhead. It's the real one at the size of the window,
  // shrunk to fit, so lines wrap here exactly where they will when singing. On a desktop it
  // grows to fill the size container around it.
  type Props = {
    editor: MixEditor;
    entries: readonly SetlistEntry[];
    transitions: TransitionSettings;
    screens: ShowScreens;
  };
  let { editor, entries, transitions, screens }: Props = $props();

  let windowWidth = $state(0);
  let windowHeight = $state(0);
  let width = $state(0);

  const preview = createMixPreview({
    clips: () => editor.clips,
    time: () => editor.time,
    entries: () => entries,
    transitions: () => transitions,
  });
  const lyrics = preview.lyrics;
  const song = $derived(preview.entry.song);
  const shownSong = $derived(lyrics.shownEntry.song);

  // It waits for Start, so it has no time of its own: it's up while it's picked.
  const showsStart = $derived(
    editor.selection?.kind === "start-screen" && !editor.playing && editor.time === 0
  );
  const showsEnd = $derived(editor.time >= editor.endScreen.at);
</script>

<svelte:window bind:innerWidth={windowWidth} bind:innerHeight={windowHeight} />

<div
  bind:clientWidth={width}
  role="img"
  aria-label="The karaoke screen at the playhead"
  class="relative w-[min(100%,calc(40dvh*var(--screen-shape)))] overflow-hidden rounded-2xl bg-black tall-desktop:w-[min(100cqw,calc(100cqh*var(--screen-shape)))]"
  style="aspect-ratio: var(--screen-shape); --screen-shape: {(windowWidth || 16) /
    (windowHeight || 9)};"
>
  <!-- The transform also keeps the video's fixed box inside the preview. -->
  <div
    inert
    class={cn(
      "absolute top-0 left-0 origin-top-left font-sans select-none",
      !editor.playing && "[&_*]:[animation-play-state:paused]"
    )}
    style="width: {windowWidth}px; height: {windowHeight}px; transform: scale({windowWidth
      ? width / windowWidth
      : 0});"
  >
    {#if song.karaokeVideo}
      <div class="absolute inset-0 isolate">
        {#key preview.entry.key}
          <MixPicture
            youtubeId={song.youtubeId}
            playhead={preview.playhead}
            playing={editor.playing}
            hidden={false}
          />
        {/key}
      </div>
    {/if}
    <KaraokeStage
      singAlong={lyrics.singAlong}
      songKey={lyrics.shownEntry.key}
      upcoming={lyrics.upcoming}
      playing={editor.playing}
      title={shownSong.title}
      subtitle={shownSong.artist}
      handingOver={preview.handingOver || showsEnd}
      songFont={shownSong.karaokeFont}
      palette={preview.palette}
      video={song.karaokeVideo}
      seeks={editor.jumps}
      onSelectLine={() => {}}
    >
      {#snippet effects()}
        {#if editor.playing && preview.handoverLook}
          {#key preview.handoverIndex}
            <TransitionOverlay look={preview.handoverLook} class="absolute inset-0" />
          {/key}
        {/if}
      {/snippet}
    </KaraokeStage>
    {#if showsStart}
      <div class="absolute inset-0 z-30"><MixScreenPicture screen="start" {screens} /></div>
    {:else if showsEnd}
      <div class="absolute inset-0 z-30">
        <MixScreenPicture screen="end" {screens} overSong={editor.time < editor.length} />
      </div>
    {/if}
  </div>
</div>
