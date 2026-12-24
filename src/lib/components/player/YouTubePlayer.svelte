<script lang="ts">
  // Owns one player and hands its clock and controls back through bindings, the same
  // shape as tandabase's AnnotatedPlayer so the sync editor ports as is. It plays the
  // copy saved on this computer when there is one, and YouTube otherwise.
  import { onDestroy, onMount, untrack } from "svelte";
  import { fade } from "svelte/transition";
  import { offlineVideos, savedVideoUrl } from "$lib/stores/offlineVideos.svelte";
  import { cn } from "$lib/utils";
  import {
    openSavedPlayer,
    openYouTubePlayer,
    PLAYER_STATE,
    type VideoPlayer,
  } from "$lib/utils/video-player";

  type Props = {
    youtubeId: string;
    class?: string;
    /** Seconds to open the first video at. */
    start?: number;
    /** Play as soon as the player is ready, for a run the user already started. */
    autoplay?: boolean;
    /** Fill the screen, cropped like a background, just under the karaoke screen. */
    cover?: boolean;
    /** 0 to 100, set once the player is ready. */
    volume?: number;
    /** Start over from `start` at the end instead of stopping, for a backdrop left running. */
    loop?: boolean;
    /** With `loop`, the second it goes back from. Unset is the end of the video. */
    loopEnd?: number | null;
    /** Hide YouTube's own subtitles, for a backdrop that should just be the picture. */
    hideCaptions?: boolean;
    currentTime?: number;
    duration?: number;
    playing?: boolean;
    pause?: () => void;
    play?: () => void;
    /** Jump and play from there. */
    seekTo?: (seconds: number) => void;
    /** Jump without changing play/pause, for dragging a scrubber. */
    scrub?: (seconds: number) => void;
    setRate?: (rate: number) => void;
    /** The time right now. `currentTime` only moves when the page paints, which can lag. */
    readTime?: () => number;
    /** 0 to 100. */
    setVolume?: (volume: number) => void;
    /** Swap to another video in the same place and play it from `startSeconds`. */
    load?: (youtubeId: string, startSeconds: number) => void;
    onPlay?: () => void;
    onEnd?: () => void;
  };

  // The controls are published in onMount: a $bindable fallback only reaches a
  // parent that left the prop undefined, and parents seed them with no-ops.
  /* eslint-disable no-useless-assignment */
  let {
    youtubeId,
    class: className = "",
    start = 0,
    autoplay = false,
    cover = false,
    volume,
    loop = false,
    loopEnd = null,
    hideCaptions = false,
    currentTime = $bindable(0),
    duration = $bindable(0),
    playing = $bindable(false),
    pause = $bindable(() => {}),
    play = $bindable(() => {}),
    seekTo = $bindable(() => {}),
    scrub = $bindable(() => {}),
    setRate = $bindable(() => {}),
    readTime = $bindable(() => 0),
    setVolume = $bindable(() => {}),
    load = $bindable(() => {}),
    onPlay,
    onEnd,
  }: Props = $props();
  /* eslint-enable no-useless-assignment */

  let holder: HTMLElement;
  let player: VideoPlayer | null = null;
  let playsSaved = false;
  /** Counts the players opened, so one that was replaced while loading knows to stop. */
  let openings = 0;
  let playWhenReady = false;
  let shownId = $state(untrack(() => youtubeId));
  let openedAt = untrack(() => start);
  let level = untrack(() => volume);
  let frame: number | null = null;

  /** Whether anything has played yet. Until then a cover player shows the video's still. */
  let started = $state(false);

  // YouTube sometimes ignores the first play while it is still settling in.
  const AUTOPLAY_RETRY_MS = 2000;
  const AUTOPLAY_TRIES = 5;
  let autoplayTimer: ReturnType<typeof setTimeout> | undefined;

  function tryAutoplay(triesLeft = AUTOPLAY_TRIES) {
    clearTimeout(autoplayTimer);
    if (started || triesLeft === 0) return;
    safely(() => player?.playVideo?.());
    autoplayTimer = setTimeout(() => tryAutoplay(triesLeft - 1), AUTOPLAY_RETRY_MS);
  }

  function tick() {
    if (player) {
      duration = player.getDuration?.() || duration;
      currentTime = player.getCurrentTime?.() ?? currentTime;
      if (loop && loopEnd != null && currentTime >= loopEnd) {
        safely(() => player?.seekTo?.(start, true));
        currentTime = start;
      }
    }
    frame = requestAnimationFrame(tick);
  }

  function startTick() {
    stopTick();
    frame = requestAnimationFrame(tick);
  }

  function stopTick() {
    if (frame != null) cancelAnimationFrame(frame);
    frame = null;
  }

  function handleStateChange(state: number) {
    if (state === PLAYER_STATE.playing) {
      playing = true;
      // The embed only opens on whole seconds, so a finer start is a jump on first play.
      if (!started && !playsSaved && !Number.isInteger(openedAt)) {
        safely(() => player?.seekTo?.(openedAt, true));
      }
      started = true;
      clearTimeout(autoplayTimer);
      duration = player?.getDuration?.() || duration;
      onPlay?.();
      startTick();
    } else if (state === PLAYER_STATE.paused || state === PLAYER_STATE.ended) {
      playing = false;
      stopTick();
      currentTime = player?.getCurrentTime?.() ?? currentTime;
      if (state === PLAYER_STATE.ended && loop) {
        safely(() => {
          player?.seekTo?.(start, true);
          player?.playVideo?.();
        });
      } else if (state === PLAYER_STATE.ended) {
        onEnd?.();
      }
    }
  }

  // The iframe API throws if called before the player is ready; a dropped call is fine.
  function safely(action: () => void) {
    try {
      action();
    } catch {
      /* not ready yet */
    }
  }

  // Not in the typed API, but the iframe player has it, and it's the only way to
  // turn off captions a viewer's YouTube settings switch on by default.
  function unloadCaptions(target: VideoPlayer | null) {
    const withModules = target as (VideoPlayer & { unloadModule?: (name: string) => void }) | null;
    withModules?.unloadModule?.("captions");
  }

  function closePlayer() {
    openings += 1;
    stopTick();
    clearTimeout(autoplayTimer);
    safely(() => player?.destroy?.());
    player = null;
  }

  async function openPlayer(nextId: string, startSeconds: number) {
    closePlayer();
    playing = false;
    const opening = openings;
    shownId = nextId;
    openedAt = startSeconds;
    started = false;
    duration = 0;

    await offlineVideos.check();
    if (opening !== openings) return;
    playsSaved = offlineVideos.has(nextId);

    const mount = document.createElement("div");
    mount.className = "h-full w-full";
    holder.replaceChildren(mount);
    const options = {
      youtubeId: nextId,
      start: startSeconds,
      hideCaptions,
      onReady: () => {
        if (opening !== openings) return;
        duration = player?.getDuration?.() || 0;
        if (level != null) safely(() => player?.setVolume?.(level ?? 100));
        if (hideCaptions) safely(() => unloadCaptions(player));
        if (playWhenReady) tryAutoplay();
      },
      onStateChange: (state: number) => {
        if (opening === openings) handleStateChange(state);
      },
    };
    if (playsSaved) {
      player = openSavedPlayer(mount, savedVideoUrl, { ...options, onError: leaveSavedCopy });
      return;
    }
    const opened = await openYouTubePlayer(mount, options);
    if (opening === openings) player = opened;
    else safely(() => opened?.destroy?.());
  }

  function leaveSavedCopy() {
    offlineVideos.giveUpOn(shownId);
    playWhenReady ||= playing;
    openPlayer(shownId, currentTime || openedAt);
  }

  onMount(() => {
    pause = () => {
      playWhenReady = false;
      clearTimeout(autoplayTimer);
      safely(() => player?.pauseVideo?.());
    };
    play = () => {
      playWhenReady = true;
      if (started) safely(() => player?.playVideo?.());
      else tryAutoplay();
    };
    seekTo = (seconds) =>
      safely(() => {
        player?.seekTo?.(seconds, true);
        player?.playVideo?.();
        currentTime = seconds;
      });
    scrub = (seconds) =>
      safely(() => {
        player?.seekTo?.(seconds, true);
        currentTime = seconds;
      });
    readTime = () => player?.getCurrentTime?.() ?? currentTime;
    setRate = (rate) => safely(() => player?.setPlaybackRate?.(rate));
    setVolume = (volume) => {
      level = volume;
      safely(() => player?.setVolume?.(volume));
    };
    load = (nextId, startSeconds) => {
      playWhenReady = true;
      if (player && playsSaved === offlineVideos.has(nextId)) {
        shownId = nextId;
        safely(() => player?.loadVideoById?.({ videoId: nextId, startSeconds }));
      } else {
        openPlayer(nextId, startSeconds);
      }
      currentTime = startSeconds;
    };

    playWhenReady = autoplay;
    openPlayer(youtubeId, start);
  });

  onDestroy(closePlayer);
</script>

<!-- Cover mode restyles the same elements rather than moving them, so the video
     keeps playing. The inner box is sized to crop a 16:9 video to any screen. -->
<div
  class={cn(
    "overflow-hidden bg-black",
    cover ? "fixed inset-0 z-[99]" : "aspect-video w-full",
    className
  )}
>
  <div
    class={cover
      ? "absolute top-1/2 left-1/2 h-[max(100dvh,56.25vw)] w-[max(100vw,177.78dvh)] -translate-1/2"
      : "h-full w-full"}
  >
    <div
      bind:this={holder}
      class={cn(
        "h-full w-full",
        cover && "[&_video]:object-cover [&_video::-webkit-media-controls]:hidden!"
      )}
    ></div>
    {#if cover && !started}
      <img
        src={offlineVideos.thumbnail(shownId)}
        alt=""
        class="pointer-events-none absolute inset-0 h-full w-full object-cover"
        out:fade={{ duration: 400 }}
      />
    {/if}
  </div>
</div>
