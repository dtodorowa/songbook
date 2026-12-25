<script lang="ts">
  import { onMount, untrack } from "svelte";
  import { invalidate } from "$app/navigation";
  import YouTubePlayer from "$lib/components/player/YouTubePlayer.svelte";
  import MixPicture from "$lib/components/mix/MixPicture.svelte";
  import KaraokeMode from "$lib/components/lyrics/KaraokeMode.svelte";
  import TransitionOverlay from "$lib/components/transitions/TransitionOverlay.svelte";
  import { playTransitionSound, type PlayingSound } from "$lib/audio/transition-sounds";
  import type { KaraokeFontChoice } from "$lib/data/karaoke-font";
  import type { Transition, TransitionLook } from "$lib/data/transition";
  import { setKaraokeFont, SONGS_DEPENDENCY } from "$lib/db/songs";
  import { createKaraokeRun, type Deck } from "$lib/stores/karaokeRun.svelte";
  import { createLyricHandover } from "$lib/stores/lyricHandover.svelte";
  import { createMixRun } from "$lib/stores/mixRun.svelte";
  import {
    HANDOVER_SOUND_FADE_SECONDS,
    KARAOKE_LEAD_SECONDS,
    TRANSITION_LEAD_SECONDS,
  } from "$lib/utils/karaoke-handover";
  import type { Timeline } from "$lib/utils/mix-timeline";
  import { canMixVideos } from "$lib/utils/youtube-iframe";
  import { setlistPalettes } from "$lib/utils/karaoke-look";
  import type { OpeningLine } from "$lib/utils/karaoke-slots";
  import type { SetlistEntry } from "$lib/utils/setlist";
  import {
    canFadeUnder,
    coverSecondsOf,
    mixSecondsOf,
    openingOf,
    resolveTransition,
    transitionInto,
    UNDRAWN_LOOKS,
    type TransitionSettings,
  } from "$lib/utils/transitions";

  // A setlist sung start to finish in fullscreen karaoke. Mounted for the length of
  // one run; the players sit under the karaoke screen. One swaps
  // videos at every cut; the second is only there for mixes, to overlap two songs.
  type Props = {
    entries: SetlistEntry[];
    /** The setlist's chosen handovers between songs. Without them every cut whooshes. */
    transitions?: TransitionSettings;
    startIndex?: number;
    /** The setlist's mix. It plays its own audio in place of the YouTube players. */
    mix?: Timeline | null;
    /** Load the first song but keep it from starting, while something else fades out. */
    musicHeld?: boolean;
    /** Words over the music after a last line. */
    cues?: string[];
    /** The end screen is up over the last song's music, so there is only a picture to show. */
    covered?: boolean;
    /** Hears when the last song has only music left, and when a seek undoes that. */
    onSungOut?: (sungOut: boolean) => void;
    onExit: () => void;
    /** Called instead of exiting when the last song ends, to stay fullscreen for what's next. */
    onFinish?: () => void;
    /** Takes a font picked mid-run. Without it the song in the library is changed. */
    onSongFontChange?: (songId: string, font: KaraokeFontChoice) => void;
  };
  let {
    entries,
    transitions = {},
    startIndex = 0,
    mix = null,
    musicHeld = false,
    cues,
    covered = false,
    onSungOut,
    onExit,
    onFinish,
    onSongFontChange,
  }: Props = $props();

  /** The most music a sung part has left after its last line. */
  const SHORT_OUTRO_SECONDS = 2.5;

  /** The handover on screen, numbered so two cuts in a row each get a fresh one. */
  let handover = $state<{ look: TransitionLook; count: number; covered: boolean } | null>(null);
  let handovers = 0;
  let handoverSound: PlayingSound | null = null;

  function playTransition(transition: Transition) {
    const { look, sound } = resolveTransition(transition);
    // A mix has its sounds on the timeline.
    if (!mix) handoverSound = playTransitionSound(sound);
    if (!UNDRAWN_LOOKS.includes(look)) handover = { look, count: ++handovers, covered: false };
  }

  // The sound fills the gap while the next video loads, then gets out of the song's way.
  function quietHandover() {
    handoverSound?.fadeOut(HANDOVER_SOUND_FADE_SECONDS);
    handoverSound = null;
  }

  const openingEntry = untrack(() => entries[startIndex]);

  function transitionFor(entry: SetlistEntry): Transition {
    return entry === openingEntry ? openingOf(transitions) : transitionInto(transitions, entry.key);
  }

  function leadInto(entry: SetlistEntry): number {
    const { look } = transitionFor(entry);
    // Extra music would keep a mix from landing on the exact moment that was picked.
    if (look === "mix") return 0;
    // One that fades in starts its look before the cut, so there is less to outlast.
    return look === "none" || mixSecondsInto(entry) != null
      ? KARAOKE_LEAD_SECONDS
      : TRANSITION_LEAD_SECONDS;
  }

  function mixSecondsInto(entry: SetlistEntry): number | null {
    if (mix) {
      const gap = mix.clips.find((clip) => clip.key === entry.key)?.gap ?? 0;
      return gap < 0 ? -gap : null;
    }
    return canMixVideos() ? mixSecondsOf(transitionFor(entry)) : null;
  }

  onMount(() => playTransition(transitionFor(openingEntry)));

  function idleDeck(): Deck & { seekTo: (seconds: number) => void } {
    return {
      currentTime: 0,
      readTime: () => 0,
      duration: 0,
      playing: false,
      play: () => {},
      pause: () => {},
      seekTo: () => {},
      scrub: () => {},
      setRate: () => {},
      load: () => {},
      setVolume: () => {},
    };
  }
  const mainDeck = $state(idleDeck());
  const mixDeck = $state(idleDeck());
  const decks = [mainDeck, mixDeck] as const;

  const runInput = {
    entries: untrack(() => entries),
    startIndex: untrack(() => startIndex),
    coverSecondsInto: (entry: SetlistEntry) => coverSecondsOf(transitionFor(entry)),
    onFinish: finish,
    onHandover: (next: SetlistEntry) => playTransition(transitionFor(next)),
    beforeSongChange: () => (opening = upcoming || showingNext ? lyrics.nextOpening : null),
  };
  const timeline = untrack(() => mix);
  const run = timeline
    ? createMixRun({ ...runInput, timeline })
    : createKaraokeRun({
        ...runInput,
        leadInto,
        mixSecondsInto,
        decks,
        onSongStart: quietHandover,
      });

  $effect(() => {
    if (!musicHeld) untrack(() => run.play());
  });

  /** Where the current song's first line was waiting when the song took over. */
  let opening = $state.raw<OpeningLine | null>(null);

  // A mix timeline has nothing over the screen on a plain cut either.
  const mixesNext = $derived.by(() => {
    if (!run.next) return false;
    const { look } = transitionFor(run.next);
    return look === "mix" || (mix != null && look === "none");
  });

  const lyrics = createLyricHandover({
    run,
    mixesNext: () => mixesNext,
    opening: () => opening,
  });
  const { showingNext, upcoming, singAlong, shownEntry } = $derived(lyrics);
  const shownPosition = $derived(showingNext ? run.position + 1 : run.position);

  const palettes = $derived(setlistPalettes(entries, transitions));
  const video = $derived(run.entry.song.karaokeVideo);

  // The run keeps the songs it started with, so a font picked mid-run is read from the
  // live entries instead.
  const songFont = $derived(
    entries.find((entry) => entry.song.id === shownEntry.song.id)?.song.karaokeFont ?? "default"
  );

  async function changeFont(font: KaraokeFontChoice) {
    if (onSongFontChange) return onSongFontChange(shownEntry.song.id, font);
    await setKaraokeFont(shownEntry.song.id, font);
    await invalidate(SONGS_DEPENDENCY);
  }

  const firstEntry = untrack(() => run.entry);
  const firstStart = untrack(() => run.segment.start);
  const firstMixed = untrack(() =>
    entries.slice(startIndex + 1).find((entry) => mixSecondsInto(entry) != null)
  );

  /** A mix's next video gets going this long before it's needed. */
  const PICTURE_LEAD_SECONDS = 10;

  /** The videos a mix has up: the current song's, and the next one's as it draws near. */
  const pictures = $derived.by(() => {
    if (!mix) return [];
    const { entry, next, playhead, nextPlayhead, secondsToCut } = run;
    const nextIsNear = next != null && (secondsToCut ?? Infinity) < PICTURE_LEAD_SECONDS;
    return [
      { entry, playhead, hidden: false },
      ...(nextIsNear ? [{ entry: next, playhead: nextPlayhead, hidden: true }] : []),
    ].filter((picture) => picture.entry.song.karaokeVideo);
  });

  /** A deck fills the screen while it's the one singing, and through its half of a mix. */
  function covers(deck: 0 | 1): boolean {
    return video && (deck === run.activeDeck || run.fadingIn != null);
  }

  // The incoming picture fades in on top of the outgoing one.
  function deckStyle(deck: 0 | 1): string {
    const { fadingIn } = run;
    if (fadingIn?.deck === deck) return `z-index: 1; opacity: ${fadingIn.progress}`;
    return `z-index: ${!fadingIn && deck === run.activeDeck ? 1 : 0}`;
  }

  // The lyrics wait until the transition hides them going in, unless a short intro
  // means the singing starts first.
  const singing = $derived(
    run.rolling && lyrics.current.isSynced && lyrics.current.activeLine != null
  );
  // The moment left before a look comes in is too short for the outro screen.
  const aboutToHandOver = $derived(
    lyrics.doneSinging &&
      run.next != null &&
      mixSecondsInto(run.next) != null &&
      canFadeUnder(transitionFor(run.next).look) &&
      (run.secondsToCut ?? Infinity) <= SHORT_OUTRO_SECONDS
  );
  const handingOver = $derived(
    covered || aboutToHandOver || (handover != null && !handover.covered && !singing)
  );

  const sungOut = $derived(run.next == null && lyrics.doneSinging);
  $effect(() => onSungOut?.(sungOut));

  // A part can be set to end after its video does.
  const segmentEnd = $derived.by(() => {
    const { duration } = run;
    return Math.min(run.segment.end ?? duration, duration || Infinity);
  });

  function togglePlay() {
    if (run.playing) run.pause();
    else run.play();
  }

  function selectLine(lineIndex: number) {
    if (showingNext) return run.skip();
    const stamp = singAlong.stampOf(lineIndex);
    if (stamp != null) run.jumpTo(stamp);
    else singAlong.selectLine(lineIndex);
  }

  function finish() {
    if (!onFinish) return exit();
    run.pause();
    onFinish();
  }

  function exit() {
    run.pause();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    onExit();
  }
</script>

<!-- Covered by the karaoke screen; YouTube won't play a video that isn't laid out.
     The z-index matters: a fixed box traps its children's, so without it the cover
     video would sink under the sidebar and the Christmas decorations. -->
<div class="fixed right-0 bottom-0 z-[99] w-80" aria-hidden="true">
  {#if mix}
    {#each pictures as { entry, playhead, hidden } (entry.key)}
      <MixPicture youtubeId={entry.song.youtubeId} {playhead} playing={run.rolling} {hidden} />
    {/each}
  {:else}
    <div class="relative" style={deckStyle(0)}>
      <YouTubePlayer
        youtubeId={firstEntry.song.youtubeId}
        start={firstStart}
        cover={covers(0)}
        bind:currentTime={mainDeck.currentTime}
        bind:duration={mainDeck.duration}
        bind:playing={mainDeck.playing}
        bind:play={mainDeck.play}
        bind:pause={mainDeck.pause}
        bind:seekTo={mainDeck.seekTo}
        bind:scrub={mainDeck.scrub}
        bind:setRate={mainDeck.setRate}
        bind:readTime={mainDeck.readTime}
        bind:load={mainDeck.load}
        bind:setVolume={mainDeck.setVolume}
        onEnd={() => run.videoEnded(0)}
      />
    </div>
    {#if firstMixed}
      <div class="relative" style={deckStyle(1)}>
        <YouTubePlayer
          youtubeId={firstMixed.song.youtubeId}
          volume={0}
          cover={covers(1)}
          bind:currentTime={mixDeck.currentTime}
          bind:duration={mixDeck.duration}
          bind:playing={mixDeck.playing}
          bind:play={mixDeck.play}
          bind:pause={mixDeck.pause}
          bind:seekTo={mixDeck.seekTo}
          bind:scrub={mixDeck.scrub}
          bind:setRate={mixDeck.setRate}
          bind:readTime={mixDeck.readTime}
          bind:load={mixDeck.load}
          bind:setVolume={mixDeck.setVolume}
          onEnd={() => run.videoEnded(1)}
        />
      </div>
    {/if}
  {/if}
</div>

<KaraokeMode
  {singAlong}
  songKey={shownEntry.key}
  {upcoming}
  playing={run.rolling}
  title={shownEntry.song.title}
  subtitle={shownEntry.song.artist}
  {handingOver}
  offerSkipToSinging={false}
  palette={palettes[shownPosition - 1]}
  {video}
  onExit={exit}
  onSelectLine={selectLine}
  onTogglePlay={togglePlay}
  playhead={{ currentTime: run.playhead, start: run.segment.start, end: segmentEnd }}
  onSeek={run.seek}
  {songFont}
  onSongFontChange={changeFont}
  onNext={run.isLast ? undefined : run.skip}
  {cues}
>
  {#snippet effects()}
    {#if handover}
      {#key handover.count}
        <TransitionOverlay
          look={handover.look}
          class="absolute inset-0"
          onCovered={() => {
            if (handover) handover.covered = true;
          }}
          onDone={() => (handover = null)}
        />
      {/key}
    {/if}
  {/snippet}
</KaraokeMode>
