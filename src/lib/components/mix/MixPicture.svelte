<script lang="ts">
  import { untrack } from "svelte";
  import YouTubePlayer from "$lib/components/player/YouTubePlayer.svelte";
  import { steer } from "$lib/utils/karaoke-mix";

  // A song's video behind the lyrics while the mix plays its sound. The video is silent
  // and keeps itself in step with the audio.
  type Props = {
    youtubeId: string;
    /** Where the audio is in the song. */
    playhead: number;
    playing: boolean;
    /** Ready but not shown yet, while the song before it finishes. */
    hidden: boolean;
  };
  let { youtubeId, playhead, playing, hidden }: Props = $props();

  const CHECK_MS = 100;
  /** A jump stalls the video for a moment, so it gets time to settle before another. */
  const CHECKS_BETWEEN_JUMPS = 30;

  const startsAt = untrack(() => Math.max(0, playhead));
  let videoPlaying = $state(false);
  let play = $state(() => {});
  let pause = $state(() => {});
  let scrub = $state<(seconds: number) => void>(() => {});
  let setRate = $state<(rate: number) => void>(() => {});
  let readTime = $state(() => 0);

  let rate = 1;
  let checksToWait = 0;

  function changeRate(next: number) {
    if (next === rate) return;
    rate = next;
    setRate(next);
  }

  /** Paused, the video shows the frame the playhead is dragged to. */
  let restingAt = startsAt;
  function rest() {
    if (videoPlaying) pause();
    else if (playhead >= 0 && playhead !== restingAt) {
      restingAt = playhead;
      scrub(playhead);
    }
  }

  function keepInStep() {
    if (!playing || playhead < 0) {
      rest();
      return;
    }
    if (!videoPlaying) {
      play();
      return;
    }
    checksToWait = Math.max(0, checksToWait - 1);
    const correction = steer(playhead - readTime());
    if (correction !== "jump") changeRate(correction.rate);
    else if (checksToWait === 0) {
      checksToWait = CHECKS_BETWEEN_JUMPS;
      scrub(playhead);
    }
  }

  $effect(() => {
    const interval = setInterval(keepInStep, CHECK_MS);
    return () => clearInterval(interval);
  });
</script>

<div class="relative transition-opacity duration-500" style="opacity: {hidden ? 0 : 1};">
  <YouTubePlayer
    {youtubeId}
    start={startsAt}
    volume={0}
    autoplay
    cover
    hideCaptions
    bind:playing={videoPlaying}
    bind:play
    bind:pause
    bind:scrub
    bind:setRate
    bind:readTime
  />
</div>
