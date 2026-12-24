<script lang="ts">
  import { tick, type Snippet } from "svelte";
  import type { Song } from "$lib/data/song";
  import type { MixEditor } from "$lib/stores/mixEditor.svelte";
  import type { Waveform } from "$lib/stores/songAudio.svelte";
  import type { SongBeats } from "$lib/utils/mix-beats";
  import { mixShortcut } from "$lib/utils/mix-shortcuts";
  import { MAX_ZOOM, songHues, soundRows, zoomToFit } from "$lib/utils/mix-view";
  import { FINALE_STYLE_LABELS } from "$lib/data/finale";
  import { START_STYLE_LABELS } from "$lib/data/start-screen";
  import type { Transition } from "$lib/data/transition";
  import type { ShowScreens } from "$lib/utils/mix-screens";
  import MixClipBlock from "./MixClipBlock.svelte";
  import MixEndSound from "./MixEndSound.svelte";
  import MixHandoverLane from "./MixHandoverLane.svelte";
  import MixInspector from "./MixInspector.svelte";
  import MixRuler from "./MixRuler.svelte";
  import MixScreenCard from "./MixScreenCard.svelte";
  import MixSoundPin from "./MixSoundPin.svelte";
  import MixToolbar from "./MixToolbar.svelte";

  // The editor: the preview and the settings of what's selected, over a toolbar, over the
  // whole night as audio clips. The clips alternate between two lanes, so an overlap
  // shows as one clip sitting over the next, with the sound effects in a lane below and the
  // transitions in one above. The start and end screens stand at either end.
  type Props = {
    editor: MixEditor;
    songs: readonly Song[];
    waveforms: Readonly<Record<string, Waveform>>;
    beats: Readonly<Record<string, SongBeats>>;
    /** The karaoke screen, filling the space it gets on a desktop. */
    preview: Snippet;
    /** The handover into each clip. */
    transitions: readonly Transition[];
    screens: ShowScreens;
    showInspector: Snippet | null;
    /** Something else has the page, and its keys. */
    quiet: boolean;
  };
  let {
    editor,
    songs,
    waveforms,
    beats,
    preview,
    transitions,
    screens,
    showInspector,
    quiet,
  }: Props = $props();

  const LANE_PX = 108;
  const SOUND_ROW_PX = 32;
  const RULER_PX = 32;
  const HANDOVER_LANE_PX = 36;
  const CLIPS_TOP_PX = RULER_PX + HANDOVER_LANE_PX + 8;
  /** The column at each end that a screen stands in. */
  const SCREEN_PX = 88;
  const JOIN_VIEW_SECONDS = 16;
  const WHEEL_ZOOM_SPEED = 0.01;

  let scroller = $state<HTMLElement | null>(null);
  let scrollLeft = $state(0);
  let viewWidth = $state(0);
  /** Null shows the whole mix, however wide the window is. */
  let chosenZoom = $state<number | null>(null);

  // On a phone the two screens would leave the clips no room, so there they scroll.
  const fitWidth = $derived(Math.max(viewWidth / 2, viewWidth - SCREEN_PX * 2 - 2));
  const lowestZoom = $derived(zoomToFit(editor.settledLength, fitWidth));
  const zoom = $derived(Math.max(lowestZoom, chosenZoom ?? lowestZoom));

  const songsById = $derived(new Map(songs.map((song) => [song.youtubeId, song])));
  const hues = $derived(songHues(editor.clips));
  const endSound = $derived(editor.endScreen.sound);
  const allSounds = $derived(endSound ? [...editor.sounds, endSound] : editor.sounds);
  const rowsOfSounds = $derived(soundRows(allSounds, zoom));
  const soundLanePx = $derived((Math.max(0, ...rowsOfSounds) + 1) * SOUND_ROW_PX + 4);
  const view = $derived({
    from: Math.max(0, (scrollLeft - SCREEN_PX) / zoom),
    to: (scrollLeft + viewWidth - SCREEN_PX) / zoom,
  });
  // Always drawn in the same order: moving an element in the page while it's being
  // dragged would make it let go of the pointer.
  const drawnClips = $derived(
    editor.clips
      .map((clip, index) => ({ clip, lane: index % 2 }))
      .sort((a, b) => a.clip.key.localeCompare(b.clip.key))
  );

  const titleOf = (youtubeId: string) => songsById.get(youtubeId)?.title ?? "Song";

  const eventsOf = (youtubeId: string) => songsById.get(youtubeId)?.syncEvents ?? [];

  /** Zoom while keeping one moment where it is on screen. */
  async function zoomAround(next: number, moment: number) {
    const fromLeft = moment * zoom - scrollLeft;
    chosenZoom = next <= lowestZoom ? null : Math.min(MAX_ZOOM, next);
    await tick();
    if (scroller) scroller.scrollLeft = moment * zoom - fromLeft;
  }

  function zoomFromSlider(next: number) {
    const onScreen = editor.time >= view.from && editor.time <= view.to;
    zoomAround(next, onScreen ? editor.time : (view.from + view.to) / 2);
  }

  async function zoomToJoin(at: number) {
    chosenZoom = Math.min(MAX_ZOOM, viewWidth / JOIN_VIEW_SECONDS);
    await tick();
    if (scroller) scroller.scrollLeft = SCREEN_PX + at * zoom - viewWidth / 2;
  }

  function selectStart() {
    editor.pause();
    editor.seek(0);
    editor.select({ kind: "start-screen" });
  }

  function selectEnd() {
    editor.seek(editor.endScreen.at);
    editor.select({ kind: "end-screen" });
  }

  function onWheel(event: WheelEvent) {
    // A pinch on a trackpad arrives as a wheel with Control held.
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    const left = scroller?.getBoundingClientRect().left ?? 0;
    const moment = (scrollLeft + event.clientX - left - SCREEN_PX) / zoom;
    zoomAround(zoom * Math.exp(-event.deltaY * WHEEL_ZOOM_SPEED), moment);
  }

  const SHORTCUTS = {
    "toggle-play": () => editor.togglePlay(),
    split: () => editor.split(),
    remove: () => editor.removeSelected(),
    undo: () => editor.undo(),
    redo: () => editor.redo(),
  };

  /** Keys typed into a field or a dialog, and Space on a button reached with Tab, aren't for the editor. */
  function ownsKey(target: Element, key: string): boolean {
    if (target.closest("input:not([type='range']), textarea, select, [role='dialog']")) return true;
    if (key !== " " || target.closest("[data-mix-tracks]")) return false;
    return target.closest("button, a")?.matches(":focus-visible") ?? false;
  }

  function onKeyDown(event: KeyboardEvent) {
    if (quiet || event.defaultPrevented) return;
    if (event.target instanceof Element && ownsKey(event.target, event.key)) return;
    const shortcut = mixShortcut(event);
    if (!shortcut) return;
    event.preventDefault();
    SHORTCUTS[shortcut]();
  }

  // Turns the page when the playhead runs off it.
  $effect(() => {
    if (!editor.playing || !scroller) return;
    const playhead = SCREEN_PX + editor.time * zoom;
    if (playhead < scroller.scrollLeft || playhead > scroller.scrollLeft + viewWidth * 0.95) {
      scroller.scrollLeft = playhead - viewWidth * 0.1;
    }
  });
</script>

<svelte:window onkeydown={onKeyDown} />

<div
  role="group"
  aria-label="Mix timeline"
  class="flex flex-col gap-3 tall-desktop:grid tall-desktop:flex-1 tall-desktop:grid-cols-[minmax(0,1fr)_18rem] tall-desktop:grid-rows-[minmax(11rem,1fr)_auto_auto] tall-desktop:lg:grid-cols-[minmax(0,1fr)_22rem]"
>
  <div class="flex items-center justify-center tall-desktop:[container-type:size]">
    {@render preview()}
  </div>
  <div class="relative order-last rounded-2xl bg-ink/[0.04] tall-desktop:order-none">
    <div class="tall-desktop:absolute tall-desktop:inset-0 tall-desktop:overflow-y-auto">
      <MixInspector {editor} {titleOf} {eventsOf} onZoomToJoin={zoomToJoin} {showInspector} />
    </div>
  </div>
  <div class="col-span-full">
    <MixToolbar
      {editor}
      {zoom}
      {lowestZoom}
      onZoom={zoomFromSlider}
      onShowAll={() => (chosenZoom = null)}
    />
  </div>
  <div
    bind:this={scroller}
    bind:clientWidth={viewWidth}
    onscroll={(event) => (scrollLeft = event.currentTarget.scrollLeft)}
    onwheel={onWheel}
    data-mix-tracks
    class="col-span-full overflow-x-auto overscroll-x-contain rounded-2xl bg-ink/[0.04]"
  >
    <div class="flex w-max">
      <div class="shrink-0 px-2.5" style="width: {SCREEN_PX}px; padding-top: {CLIPS_TOP_PX}px;">
        <MixScreenCard
          screen="start"
          {screens}
          styleName={START_STYLE_LABELS[screens.startScreen.style]}
          selected={editor.selection?.kind === "start-screen"}
          onSelect={selectStart}
        />
      </div>
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div
        class="relative shrink-0"
        style="width: {editor.length * zoom}px;"
        onpointerdown={(event) => {
          if (event.target === event.currentTarget) editor.select(null);
        }}
      >
        <MixRuler {editor} {zoom} {view} />
        <div class="relative" style="height: {HANDOVER_LANE_PX}px;">
          <MixHandoverLane {editor} {transitions} {titleOf} {zoom} onSelectEnd={selectEnd} />
        </div>
        {#each drawnClips as { clip, lane } (clip.key)}
          <div class="absolute left-0" style="top: {CLIPS_TOP_PX + lane * LANE_PX}px;">
            <MixClipBlock
              {editor}
              {clip}
              title={titleOf(clip.youtubeId)}
              events={eventsOf(clip.youtubeId)}
              waveform={waveforms[clip.youtubeId]}
              beats={beats[clip.youtubeId]}
              {zoom}
              {view}
              hue={hues[clip.youtubeId]}
            />
          </div>
        {/each}
        <div class="pointer-events-none" style="height: {LANE_PX * 2 + 8}px;"></div>
        <div class="relative border-t border-ink/10" style="height: {soundLanePx}px;">
          {#each editor.sounds as sound, index (sound.id)}
            <MixSoundPin {editor} {sound} {zoom} top={rowsOfSounds[index] * SOUND_ROW_PX + 4} />
          {/each}
          {#if endSound}
            <MixEndSound
              sound={endSound}
              selected={editor.selection?.kind === "end-screen"}
              {zoom}
              top={rowsOfSounds[editor.sounds.length] * SOUND_ROW_PX + 4}
              onSelect={selectEnd}
            />
          {/if}
        </div>
        <div
          class="pointer-events-none absolute inset-y-0 z-20 w-0.5 -translate-x-1/2 bg-red-500"
          style="left: {editor.time * zoom}px;"
        ></div>
      </div>
      <div class="shrink-0 px-2.5" style="width: {SCREEN_PX}px; padding-top: {CLIPS_TOP_PX}px;">
        <MixScreenCard
          screen="end"
          {screens}
          styleName={FINALE_STYLE_LABELS[screens.finale.style].label}
          selected={editor.selection?.kind === "end-screen"}
          onSelect={selectEnd}
        />
      </div>
    </div>
  </div>
</div>
