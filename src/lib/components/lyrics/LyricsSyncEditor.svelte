<script lang="ts">
  // Karaoke sync capture, ported from tandabase. Play the video and tap down the
  // lyrics: each tap stamps the current time onto the aimed line.
  import { onMount } from "svelte";
  import { beforeNavigate } from "$app/navigation";
  import {
    AudioLines,
    Check,
    ListPlus,
    Loader2,
    Minus,
    Pencil,
    Play,
    Plus,
    Scissors,
    Trash2,
    Users,
  } from "lucide-svelte";
  import YouTubePlayer from "$lib/components/player/YouTubePlayer.svelte";
  import { Button } from "$lib/components/ui/button";
  import { createLyricsSyncCapture } from "$lib/stores/lyricsSyncCapture.svelte";
  import { lyricLines, type SyncEvent } from "$lib/data/lyrics-sync";
  import { formatOffset } from "$lib/utils/lyrics-sync-timeline";
  import { lineAtPlace, resumeSeconds, useSongPlace } from "$lib/utils/song-place";
  import { lineWords } from "$lib/utils/split-line";
  import { cn } from "$lib/utils";
  import { PRESS } from "$lib/utils/press";
  import { ROW_HOVER, ROW_SELECTED, rowStripe } from "$lib/utils/row-stripe";
  import SyncTransport from "./SyncTransport.svelte";
  import SyncStamp from "./SyncStamp.svelte";
  import SyncEditLine from "./SyncEditLine.svelte";
  import SyncSplitLine from "./SyncSplitLine.svelte";
  import SyncMenu from "./SyncMenu.svelte";

  type Props = {
    videoId: string;
    lyrics: string;
    initialEvents?: SyncEvent[];
    hasExisting?: boolean;
    onSave: (events: SyncEvent[], lyrics: string) => Promise<void>;
    onDelete: () => Promise<void>;
    onDone: () => void;
  };

  let {
    videoId,
    lyrics,
    initialEvents = [],
    hasExisting = false,
    onSave,
    onDelete,
    onDone,
  }: Props = $props();

  const songPlace = useSongPlace();
  // svelte-ignore state_referenced_locally
  const openingPlace = songPlace.recall(videoId);

  // AnnotatedPlayer owns the YouTube instance and hands these back.
  let currentTime = $state(openingPlace.seconds);
  let duration = $state(0);
  let playing = $state(false);
  let pause = $state<() => void>(() => {});
  let play = $state<() => void>(() => {});
  let seekTo = $state<(seconds: number) => void>(() => {});
  let scrub = $state<(seconds: number) => void>(() => {});
  let setRate = $state<(rate: number) => void>(() => {});

  const SPEEDS = [0.5, 0.75, 1];
  let speed = $state(1);
  function applySpeed(next: number) {
    speed = next;
    setRate(next);
  }

  // Tapping is by ear, so the video stays hidden unless asked for. It is parked
  // offscreen rather than unmounted so the audio keeps playing.
  let showVideo = $state(false);
  let pendingSaves = $state(0);
  let saved = $state(false);
  let saveQueue: Promise<void> = Promise.resolve();
  let deleting = $state(false);
  let error = $state("");

  // svelte-ignore state_referenced_locally
  const capture = createLyricsSyncCapture({
    lyrics,
    initialEvents,
    openingLine: lineAtPlace(openingPlace, lyricLines(lyrics), initialEvents),
    currentTime: () => currentTime,
    onChange: autosave,
  });

  function scrollAimedLineIntoView() {
    requestAnimationFrame(() => {
      document
        .querySelector(`[data-cursor-line="${capture.cursor}"]`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  onMount(() => {
    if (capture.cursor > 0) scrollAimedLineIntoView();
  });

  beforeNavigate(() => {
    const text = capture.lines[capture.cursor];
    songPlace.remember(videoId, {
      seconds: resumeSeconds(currentTime, duration),
      aimedLine: text === undefined ? undefined : { index: capture.cursor, text },
    });
  });

  function tapLine() {
    capture.tapLine();
    scrollAimedLineIntoView();
  }

  let splittingLine = $state<number | null>(null);
  let editingLine = $state<number | null>(null);
  /** The line a new one is being typed under. */
  let insertingAfter = $state<number | null>(null);

  function startInserting(lineIndex: number) {
    splittingLine = null;
    editingLine = null;
    insertingAfter = lineIndex;
  }

  function insertLine(lineIndex: number, text: string) {
    insertingAfter = null;
    if (!text.trim()) return;
    capture.insertLineAfter(lineIndex, text);
    scrollAimedLineIntoView();
  }

  function rewordThenInsert(lineIndex: number, text: string) {
    rewordLine(lineIndex, text);
    // Clearing a line removes it, so the new one takes its place instead.
    if (text.trim()) startInserting(lineIndex);
    else if (lineIndex > 0) startInserting(lineIndex - 1);
  }

  function startEditing(lineIndex: number) {
    splittingLine = null;
    insertingAfter = null;
    editingLine = lineIndex;
  }

  function rewordLine(lineIndex: number, text: string) {
    editingLine = null;
    capture.rewordLine(lineIndex, text);
  }

  function removeLine(lineIndex: number) {
    editingLine = null;
    splittingLine = null;
    insertingAfter = null;
    capture.removeLine(lineIndex);
  }

  function splitLine(lineIndex: number, wordIndex: number) {
    capture.splitLine(lineIndex, wordIndex);
    splittingLine = null;
    scrollAimedLineIntoView();
  }

  function skip() {
    capture.skip();
    scrollAimedLineIntoView();
  }

  function back() {
    capture.back();
    scrollAimedLineIntoView();
  }

  // Saves run one after another, so an older one can never land on top of a newer one.
  function autosave() {
    if (deleting) return;
    const events = capture.finalEvents();
    const savedLyrics = capture.lyrics;
    pendingSaves++;
    saveQueue = saveQueue
      .then(() => onSave(events, savedLyrics))
      .then(() => {
        saved = true;
        error = "";
      })
      .catch(() => {
        saved = false;
        error = "Couldn't save your last change.";
      })
      .finally(() => pendingSaves--);
  }

  async function finish() {
    await saveQueue;
    if (!error) onDone();
  }

  async function removeSync() {
    if (deleting) return;
    if (!confirm("Delete this sync? The lyrics will stop following along.")) return;
    deleting = true;
    error = "";
    try {
      await saveQueue;
      await onDelete();
    } catch (caught) {
      error = caught instanceof Error ? caught.message : "Couldn't delete the sync. Try again.";
    } finally {
      deleting = false;
    }
  }

  function onKey(event: KeyboardEvent) {
    const target = event.target as HTMLElement | null;
    if (target && (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable))
      return;
    // While picking a word, Enter belongs to the focused word, not to the tap.
    if (splittingLine != null) {
      if (event.key === "Escape") splittingLine = null;
      return;
    }
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === "Enter") {
      event.preventDefault();
      tapLine();
    } else if (event.key === "ArrowDown" || event.key === "ArrowRight") {
      event.preventDefault();
      skip();
    } else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
      event.preventDefault();
      back();
    } else if (event.key.toLowerCase() === "s") {
      event.preventDefault();
      capture.markSilence();
    } else if (event.key === "Backspace") {
      event.preventDefault();
      capture.undo();
    }
  }

  function warnBeforeLeaving(event: BeforeUnloadEvent) {
    if (pendingSaves > 0 || error) event.preventDefault();
  }

  // Blue means sung together: the accent is taken by selected, and is white in the dark.
  const TOGETHER_ROW = "bg-sky-500/10";
  const TOGETHER_TEXT = "text-sky-600 dark:text-sky-400";

  const lineAction = cn(
    "flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border-none bg-transparent text-ink-muted hover:bg-ink/10 hover:text-ink",
    PRESS
  );
  const secondaryAction = cn(
    "flex h-11 cursor-pointer items-center gap-1.5 rounded-lg border border-ink/15 bg-transparent px-3 font-sans text-base text-ink hover:bg-ink/[0.04] disabled:cursor-default disabled:opacity-40",
    PRESS
  );
</script>

<svelte:window onkeydown={onKey} onbeforeunload={warnBeforeLeaving} />

<div class="flex w-full flex-col text-left">
  <!-- One slim row stays pinned while the lyrics scroll under it. -->
  <div
    class="sticky top-(--sticky-top) z-20 -mx-3 flex items-center gap-2 border-b border-ink/10 bg-card px-3 py-2 sm:gap-3"
  >
    <SyncTransport
      {currentTime}
      {duration}
      {playing}
      onTogglePlay={() => (playing ? pause() : play())}
      onScrub={scrub}
    />
    <span
      class="hidden shrink-0 font-sans text-sm text-ink-muted tabular-nums sm:block"
      aria-label="{capture.tappedCount} of {capture.lines.length} lines tapped"
    >
      {capture.tappedCount}/{capture.lines.length}
    </span>
    <Button
      onclick={tapLine}
      disabled={capture.cursor >= capture.lines.length}
      class="h-11 shrink-0 gap-2 px-4 text-base"
    >
      Tap line
      <kbd class="hidden rounded-lg bg-surface/20 px-1.5 font-sans text-sm sm:inline">Enter</kbd>
    </Button>
    <SyncMenu
      {speed}
      speeds={SPEEDS}
      onSpeed={applySpeed}
      onSkip={skip}
      onGap={capture.markSilence}
      onUndo={capture.undo}
      canUndo={capture.canUndo}
      {showVideo}
      onToggleVideo={() => (showVideo = !showVideo)}
    />
  </div>

  <div
    class={showVideo
      ? "mt-4 overflow-hidden rounded-2xl"
      : "pointer-events-none fixed top-0 -left-[9999px] aspect-video w-80 opacity-0"}
  >
    <YouTubePlayer
      youtubeId={videoId}
      start={Math.floor(openingPlace.seconds)}
      bind:currentTime
      bind:duration
      bind:playing
      bind:pause
      bind:play
      bind:seekTo
      bind:scrub
      bind:setRate
    />
  </div>

  {#if capture.gapCount}
    <div class="mt-4 mb-2 flex flex-wrap items-center justify-between gap-3">
      <p class="m-0 font-sans text-base text-ink">
        {capture.gapCount}
        {capture.gapCount === 1 ? "line has" : "lines have"} no timing yet. The rest keep theirs.
      </p>
      <button onclick={() => seekTo(capture.leadIn)} class={secondaryAction}>
        <Play class="size-4" fill="currentColor" /> Play from the line before
      </button>
    </div>
  {:else}
    <p class="mt-4 mb-2 font-sans text-base text-ink-muted">
      Press Enter the moment each line starts. Tap a line to aim at it again.
    </p>
  {/if}

  <ol class="-mx-3 m-0 list-none p-0">
    {#each capture.timeline as row, index (row.kind === "line" ? `line-${row.lineIndex}` : `gap-${row.stamp.eventIndex}`)}
      {#if row.kind === "line"}
        {@const aimed = row.lineIndex === capture.cursor}
        {@const together = capture.isTogether(row.lineIndex)}
        {@const spot = capture.groupSpot(row.lineIndex)}
        {@const canBeTogether = row.lineIndex > 0 && row.stamps.length > 0}
        <li
          data-cursor-line={row.lineIndex}
          class={cn(
            "relative flex items-center gap-2 px-3 py-1",
            spot ? TOGETHER_ROW : rowStripe(index),
            aimed && ROW_SELECTED
          )}
        >
          {#if spot}
            <!-- One bar down the whole group, broken between two groups in a row. -->
            <span
              aria-hidden="true"
              class={cn(
                "absolute inset-y-0 left-0 w-1 bg-sky-500",
                spot === "first" && "top-1 rounded-t-full",
                spot === "last" && "bottom-1 rounded-b-full"
              )}
            ></span>
          {/if}
          {#if splittingLine === row.lineIndex}
            <SyncSplitLine
              text={row.text}
              onSplit={(wordIndex) => splitLine(row.lineIndex, wordIndex)}
              onCancel={() => (splittingLine = null)}
            />
          {:else if editingLine === row.lineIndex}
            <SyncEditLine
              text={row.text}
              onSave={(text) => rewordLine(row.lineIndex, text)}
              onRemove={() => removeLine(row.lineIndex)}
              onCancel={() => (editingLine = null)}
              onInsertBelow={(text) => rewordThenInsert(row.lineIndex, text)}
              {together}
              onToggleTogether={canBeTogether
                ? () => capture.toggleTogether(row.lineIndex)
                : undefined}
            />
          {:else}
            <button
              onclick={() => capture.aimAt(row.lineIndex)}
              aria-current={aimed ? "step" : undefined}
              class={cn(
                "min-w-0 flex-1 cursor-pointer border-none bg-transparent py-1.5 text-left font-sans text-base leading-snug",
                ROW_HOVER,
                aimed ? "font-semibold text-ink" : "font-medium",
                !aimed && (row.stamps.length ? "text-ink" : "text-ink-muted")
              )}
            >
              {row.text}
              {#if together}
                <span class={cn("block text-sm font-normal", TOGETHER_TEXT)}>
                  with the line above
                </span>
              {/if}
            </button>
            <div class="flex shrink-0 items-center">
              {#if canBeTogether}
                <button
                  onclick={() => capture.toggleTogether(row.lineIndex)}
                  aria-pressed={together}
                  aria-label="Sung with the line above"
                  title="Sung with the line above"
                  class={cn(lineAction, "max-sm:hidden", together && TOGETHER_TEXT)}
                >
                  <Users class="size-4" />
                </button>
              {/if}
              {#if lineWords(row.text).length > 1}
                <button
                  onclick={() => (splittingLine = row.lineIndex)}
                  aria-label="Split this line in two"
                  title="Split line"
                  class={lineAction}
                >
                  <Scissors class="size-4" />
                </button>
              {/if}
              <button
                onclick={() => startInserting(row.lineIndex)}
                aria-label="Insert a line below"
                title="Insert line below"
                class={cn(lineAction, "max-sm:hidden")}
              >
                <ListPlus class="size-4" />
              </button>
              <button
                onclick={() => startEditing(row.lineIndex)}
                aria-label="Edit this line"
                title="Edit line"
                class={lineAction}
              >
                <Pencil class="size-4" />
              </button>
              {#if !row.stamps.length}
                <button
                  onclick={() => removeLine(row.lineIndex)}
                  aria-label="Remove this line"
                  title="Remove line"
                  class={cn(lineAction, "hover:text-red-500")}
                >
                  <Trash2 class="size-4" />
                </button>
              {/if}
            </div>
          {/if}
          <!-- A phone has no room for the times next to a field being typed in. -->
          <div
            class={cn(
              "flex flex-col items-end gap-1",
              editingLine === row.lineIndex && "max-sm:hidden"
            )}
          >
            {#each row.stamps as stamp (stamp.eventIndex)}
              <SyncStamp
                t={stamp.t}
                stale={capture.isStale(row.lineIndex)}
                onNudge={(delta) => capture.nudge(stamp.eventIndex, delta)}
                onPlay={() => seekTo(stamp.t)}
                onRemove={() => capture.remove(stamp.eventIndex)}
              />
            {/each}
          </div>
        </li>
        {#if insertingAfter === row.lineIndex}
          <li class={cn("flex items-center px-3 py-1", rowStripe(index + 1))}>
            <SyncEditLine
              text=""
              placeholder="New line"
              onSave={(text) => insertLine(row.lineIndex, text)}
              onRemove={() => (insertingAfter = null)}
              onCancel={() => (insertingAfter = null)}
            />
          </li>
        {/if}
      {:else}
        <li class={cn("flex items-center gap-2 px-3 py-1", rowStripe(index))}>
          <span
            class="flex min-w-0 flex-1 items-center gap-2 py-1.5 font-sans text-base text-ink-muted"
          >
            <AudioLines class="size-4 shrink-0" />
            Instrumental
          </span>
          <SyncStamp
            t={row.stamp.t}
            onNudge={(delta) => capture.nudge(row.stamp.eventIndex, delta)}
            onPlay={() => seekTo(row.stamp.t)}
            onRemove={() => capture.remove(row.stamp.eventIndex)}
          />
        </li>
      {/if}
    {/each}
  </ol>

  {#if hasExisting}
    <div class="mt-10">
      <button
        onclick={removeSync}
        disabled={deleting}
        class={cn(
          "flex h-11 cursor-pointer items-center gap-1.5 rounded-lg border-none bg-transparent px-3 font-sans text-base text-red-500 hover:bg-red-500/10 disabled:opacity-40",
          PRESS
        )}
      >
        {#if deleting}<Loader2 class="size-4 animate-spin" />{:else}<Trash2 class="size-4" />{/if}
        Delete this sync
      </button>
    </div>
  {/if}

  <div
    data-save-bar
    class="sticky bottom-(--sticky-bottom) z-20 -mx-3 mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-ink/10 bg-card px-3 py-3"
  >
    <div class="flex items-center gap-2 font-sans text-sm text-ink-muted">
      Shift all
      <div class="flex items-center rounded-lg border border-ink/15">
        <button
          onclick={() => capture.shiftAll(-0.1)}
          aria-label="Shift every stamp 0.1 seconds earlier"
          class={cn(
            "flex size-9 cursor-pointer items-center justify-center border-none bg-transparent text-ink-muted hover:text-ink",
            PRESS
          )}
        >
          <Minus class="size-4" />
        </button>
        <span class="min-w-14 text-center text-ink tabular-nums">
          {formatOffset(capture.offset)}
        </span>
        <button
          onclick={() => capture.shiftAll(0.1)}
          aria-label="Shift every stamp 0.1 seconds later"
          class={cn(
            "flex size-9 cursor-pointer items-center justify-center border-none bg-transparent text-ink-muted hover:text-ink",
            PRESS
          )}
        >
          <Plus class="size-4" />
        </button>
      </div>
      <button
        onclick={capture.toggleTappedLate}
        aria-pressed={capture.tappedLate}
        class={cn(
          "flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3 font-sans text-sm",
          PRESS,
          capture.tappedLate
            ? "border-accent-purple/40 bg-accent-purple/10 font-semibold text-ink"
            : "border-ink/15 bg-transparent text-ink-muted hover:text-ink"
        )}
      >
        {#if capture.tappedLate}<Check class="size-4" />{/if}
        I tapped late
      </button>
    </div>

    <div class="ml-auto flex items-center gap-2">
      {#if error}
        <p class="m-0 font-sans text-sm text-red-500" role="alert">{error}</p>
        <Button variant="outline" onclick={autosave} class="h-11 text-base">Try again</Button>
      {:else if pendingSaves > 0}
        <span class="font-sans text-sm text-ink-muted">Saving</span>
      {:else if saved}
        <span class="flex items-center gap-1 font-sans text-sm text-ink-muted">
          <Check class="size-4" /> Saved
        </span>
      {/if}
      <Button onclick={finish} disabled={deleting} class="h-11 text-base">Done</Button>
    </div>
  </div>
</div>
