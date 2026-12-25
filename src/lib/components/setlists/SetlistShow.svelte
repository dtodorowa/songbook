<script lang="ts">
  import { onMount, tick, untrack } from "svelte";
  import { cubicIn } from "svelte/easing";
  import { fade } from "svelte/transition";
  import Finale from "$lib/components/finale/Finale.svelte";
  import StartScreen from "$lib/components/start/StartScreen.svelte";
  import { primeWhoosh } from "$lib/audio/whoosh";
  import type { FinaleSettings } from "$lib/data/finale";
  import type { KaraokeFontChoice } from "$lib/data/karaoke-font";
  import type { PartyCues } from "$lib/data/party-cues";
  import type { SetlistBackdrop } from "$lib/data/setlist";
  import { keepsVideoBright, type StartScreenSettings } from "$lib/data/start-screen";
  import { creditsFor } from "$lib/utils/finale";
  import type { Timeline } from "$lib/utils/mix-timeline";
  import { cueWords } from "$lib/utils/party-cues";
  import type { SetlistEntry } from "$lib/utils/setlist";
  import { cn } from "$lib/utils";
  import type { TransitionSettings } from "$lib/utils/transitions";
  import { backdropVolume, fadedVolume, LOBBY_FADE_SECONDS } from "$lib/utils/setlist-backdrop";
  import SetlistBackdropScreen from "./SetlistBackdropScreen.svelte";
  import SetlistRun from "./SetlistRun.svelte";

  // A whole setlist night in fullscreen: the lobby with its Start button, the singing
  // (which opens on the setlist's opening transition), and the ending, which keeps
  // playing until it's closed.
  type Props = {
    title: string;
    entries: SetlistEntry[];
    transitions: TransitionSettings;
    startIndex: number;
    /** The setlist's mix, when it has one that can play here. */
    mix: Timeline | null;
    /** Open on the lobby. A run started from one song skips straight to singing. */
    withLobby: boolean;
    lobby: SetlistBackdrop | null;
    ending: SetlistBackdrop | null;
    startScreen: StartScreenSettings;
    partyCues: PartyCues;
    /** How the end screen looks. */
    finale: FinaleSettings;
    /** Called when the last song is over, with how long the end screen has been up already. */
    onEnding?: (shownSeconds: number) => void;
    onExit: () => void;
    /** Takes a font picked mid-run. Without it the song in the library is changed. */
    onSongFontChange?: (songId: string, font: KaraokeFontChoice) => void;
  };
  let {
    title,
    entries,
    transitions,
    startIndex,
    mix,
    withLobby,
    lobby,
    ending,
    startScreen,
    partyCues,
    finale,
    onEnding,
    onExit,
    onSongFontChange,
  }: Props = $props();

  const facts = $derived({ title, songs: creditsFor(entries).map((credit) => credit.title) });

  type Phase = "lobby" | "singing" | "ending";
  let phase = $state<Phase>(untrack(() => (withLobby ? "lobby" : "singing")));
  let setLobbyVolume = $state<(volume: number) => void>(() => {});
  /** The first song waits for the lobby's to fade to silence. */
  let musicHeld = $state(false);
  /** Start was pressed, and the start screen is on its way out. */
  let leaving = $state(false);
  /** The last song has only music left. */
  let sungOut = $state(false);
  let endingSince = 0;
  const endingOverSong = $derived(phase === "singing" && finale.overLastSong && sungOut);
  let closed = false;
  /** A timer rather than animation frames, so a busy screen can't make the fade jump. */
  const FADE_TICK_MS = 50;
  let fadeTimer: ReturnType<typeof setInterval> | undefined;

  // With no ending video of its own, the night ends on the lobby's.
  const endingBackdrop = $derived(ending ?? lobby);

  // The first song loads underneath while the lobby fades out, so it can start right
  // after the lobby goes silent. The two are never heard together.
  async function start() {
    if (phase !== "lobby" || leaving) return;
    primeWhoosh();
    leaving = true;
    // Once the lobby is fading out its props are frozen, so it has to hear this first.
    await tick();
    phase = "singing";
    const fromVolume = lobby ? backdropVolume(lobby) : 0;
    if (fromVolume === 0) return;
    musicHeld = true;
    const startedAt = performance.now();
    fadeTimer = setInterval(() => {
      const elapsed = (performance.now() - startedAt) / 1000;
      setLobbyVolume(fadedVolume(elapsed, fromVolume));
      if (elapsed < LOBBY_FADE_SECONDS) return;
      clearInterval(fadeTimer);
      musicHeld = false;
    }, FADE_TICK_MS);
  }

  function followSinging(isOver: boolean) {
    if (isOver && !sungOut) endingSince = performance.now();
    sungOut = isOver;
  }

  function finishSinging() {
    const shownSeconds = endingOverSong ? (performance.now() - endingSince) / 1000 : 0;
    phase = "ending";
    onEnding?.(shownSeconds);
  }

  function close() {
    if (closed) return;
    closed = true;
    clearInterval(fadeTimer);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    onExit();
  }

  onMount(() => {
    document.body.style.overflow = "hidden";
    document.documentElement.requestFullscreen?.().catch(() => {});
    const onFullscreenChange = () => {
      if (!document.fullscreenElement) close();
    };
    // While singing, the karaoke screen owns the keyboard.
    const onKey = (event: KeyboardEvent) => {
      if (phase === "singing") return;
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      } else if (phase === "lobby" && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
        start();
      }
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      window.removeEventListener("keydown", onKey);
      clearInterval(fadeTimer);
      document.body.style.overflow = "";
    };
  });
</script>

<!-- The run comes first so the fading lobby stays on top of it. -->
{#if phase === "singing"}
  <div class={cn(endingOverSong && "[&_[data-show-controls]]:hidden!")}>
    <SetlistRun
      {entries}
      {transitions}
      {startIndex}
      {mix}
      {musicHeld}
      cues={cueWords(partyCues)}
      covered={endingOverSong}
      onSungOut={followSinging}
      onExit={close}
      onFinish={finishSinging}
      {onSongFontChange}
    />
  </div>
{/if}

{#if phase === "lobby"}
  <!-- Its own layer, above the karaoke screen and under the opening transition, so the
       whole lobby fades as one instead of its video dropping behind the run. It fades late,
       so the start screen is seen leaving. -->
  <div
    class="fixed inset-0 z-[105]"
    out:fade={{ duration: LOBBY_FADE_SECONDS * 1000, easing: cubicIn }}
  >
    <SetlistBackdropScreen
      backdrop={lobby}
      bright={keepsVideoBright(startScreen.style)}
      onClose={close}
      bind:setVolume={setLobbyVolume}
    >
      <StartScreen settings={startScreen} {facts} {leaving} onStart={start} />
    </SetlistBackdropScreen>
  </div>
{:else if phase === "ending" || endingOverSong}
  <!-- One screen from the last line to the close, so the credits never start over when
       the song under them ends. -->
  <div
    class={cn("fixed inset-0 z-[101]", phase === "ending" && "bg-black")}
    transition:fade={{ duration: 1200 }}
  >
    <SetlistBackdropScreen backdrop={endingBackdrop} overSong={endingOverSong} onClose={close}>
      <Finale settings={finale} credits={creditsFor(entries)} />
    </SetlistBackdropScreen>
  </div>
{/if}
