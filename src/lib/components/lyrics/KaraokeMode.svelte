<script lang="ts">
  // Fullscreen karaoke: the stage with its controls on top. A pure view over the
  // sing-along state; the host owns the player and forwards play/pause.
  import { onMount, type Snippet } from "svelte";
  import { fade } from "svelte/transition";
  import { ALargeSmall, ChevronsRight, Pause, Play, SkipForward, X } from "lucide-svelte";
  import type { KaraokeFontChoice } from "$lib/data/karaoke-font";
  import type { KaraokePalette } from "$lib/data/karaoke-look";
  import { xmasState } from "$lib/stores/xmas.svelte";
  import { cn } from "$lib/utils";
  import { PRESS } from "$lib/utils/press";
  import type { UpcomingLine } from "$lib/utils/karaoke-slots";
  import type { SingAlong } from "$lib/stores/singAlong.svelte";
  import KaraokeFontPicker from "./KaraokeFontPicker.svelte";
  import KaraokePlayhead from "./KaraokePlayhead.svelte";
  import KaraokeStage from "./KaraokeStage.svelte";

  type Props = {
    singAlong: SingAlong;
    /** Tells one song's lines from the next one's. */
    songKey: string;
    /** The next song's first line, to wait in its slot once this song leaves that free. */
    upcoming?: UpcomingLine | null;
    playing: boolean;
    title: string;
    subtitle: string;
    /** A setlist is between songs: only the background and `effects` show. */
    handingOver?: boolean;
    /** Offers a Skip to singing button during long gaps. */
    offerSkipToSinging?: boolean;
    onExit: () => void;
    onSelectLine: (lineIndex: number) => void;
    onTogglePlay: () => void;
    /** Where the video is, and the stretch of it that plays. */
    playhead: { currentTime: number; start: number; end: number };
    onSeek: (seconds: number) => void;
    songFont: KaraokeFontChoice;
    onSongFontChange: (font: KaraokeFontChoice) => void;
    /** Offers a Next song button when given. */
    onNext?: () => void;
    /** The song's background in Christmas mode. Outside it, karaoke stays purple. */
    palette?: KaraokePalette;
    /** The host's player is showing through, so there is no background of our own. */
    video?: boolean;
    /** Drawn over everything on the screen, e.g. a handover. */
    effects?: Snippet;
    /** Bounces these over the outro instead of the quiet music bars. */
    cues?: string[];
  };
  let {
    singAlong,
    songKey,
    upcoming = null,
    playing,
    title,
    subtitle,
    handingOver = false,
    offerSkipToSinging = true,
    onExit,
    onSelectLine,
    onTogglePlay,
    playhead,
    onSeek,
    songFont,
    onSongFontChange,
    onNext,
    palette = "midnight",
    video = false,
    effects,
    cues,
  }: Props = $props();

  const festive = $derived(xmasState.on);
  let seeks = $state(0);
  function seek(seconds: number) {
    onSeek(seconds);
    seeks += 1;
  }

  const countdown = $derived(singAlong.countdown);

  // A skip that would save a second or two is just noise on screen.
  const SKIP_MIN_SECONDS = 3;
  const canSkipToSinging = $derived(
    offerSkipToSinging &&
      countdown?.toLine != null &&
      playing &&
      countdown.secsLeft > SKIP_MIN_SECONDS
  );

  let pickingFont = $state(false);
  let fontMenu = $state<HTMLElement | null>(null);

  function closeFontMenuOutside(event: PointerEvent) {
    if (!fontMenu?.contains(event.target as Node)) pickingFont = false;
  }

  let recentlyMoved = $state(true);
  // The buttons stay put while the font menu hanging off them is open.
  const controlsVisible = $derived(recentlyMoved || pickingFont);
  let hideTimer: ReturnType<typeof setTimeout> | undefined;
  function bumpControls() {
    recentlyMoved = true;
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => (recentlyMoved = false), 2600);
  }

  function exit() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    onExit();
  }

  onMount(() => {
    bumpControls();
    document.body.style.overflow = "hidden";
    document.documentElement.requestFullscreen?.().catch(() => {});
    const onFullscreenChange = () => {
      if (!document.fullscreenElement) onExit();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        if (pickingFont) pickingFont = false;
        else exit();
      } else if (event.target instanceof Node && fontMenu?.contains(event.target)) {
        // Space and the arrows belong to the font menu while it has focus.
        return;
      } else if (event.key === " " || event.key.toLowerCase() === "k") {
        event.preventDefault();
        onTogglePlay();
        bumpControls();
      } else if (!singAlong.isSynced && (event.key === "ArrowDown" || event.key === "ArrowRight")) {
        event.preventDefault();
        singAlong.step(1);
      } else if (!singAlong.isSynced && (event.key === "ArrowUp" || event.key === "ArrowLeft")) {
        event.preventDefault();
        singAlong.step(-1);
      }
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      window.removeEventListener("keydown", onKey);
      clearTimeout(hideTimer);
      document.body.style.overflow = "";
    };
  });

  const ROUND_BUTTON =
    "flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-none bg-white/10 text-white transition hover:bg-white/20 active:scale-90 motion-reduce:active:scale-100";
  const PILL_BUTTON = cn(
    "flex h-11 cursor-pointer items-center gap-2 rounded-lg border-none bg-white/10 px-4 font-sans text-base text-white/80 hover:bg-white/20 hover:text-white",
    PRESS
  );
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  class="fixed inset-0 z-[100] overflow-hidden font-sans select-none"
  onpointermove={bumpControls}
  onpointerdown={(event) => {
    bumpControls();
    closeFontMenuOutside(event);
  }}
>
  <KaraokeStage
    {singAlong}
    {songKey}
    {upcoming}
    {playing}
    {title}
    {subtitle}
    {handingOver}
    {songFont}
    {palette}
    {video}
    {effects}
    {cues}
    {seeks}
    onSelectLine={(lineIndex) => {
      onSelectLine(lineIndex);
      bumpControls();
    }}
  />

  <!-- Up here, out of the way of lyrics and burned-in subtitles. -->
  <div
    data-show-controls
    class={cn(
      "absolute top-0 right-0 z-20",
      festive ? "px-10 pt-10 md:px-14" : "px-6 pt-6 md:px-10"
    )}
  >
    <div
      class={cn(
        "flex shrink-0 items-center gap-2 transition-opacity duration-300",
        controlsVisible ? "opacity-100" : "pointer-events-none opacity-0"
      )}
    >
      <div class="relative" bind:this={fontMenu}>
        <button
          type="button"
          onclick={() => (pickingFont = !pickingFont)}
          title="Lyrics font"
          aria-label="Lyrics font"
          aria-expanded={pickingFont}
          class={ROUND_BUTTON}
        >
          <ALargeSmall class="h-5 w-5" />
        </button>
        {#if pickingFont}
          <div class="absolute top-full right-0 mt-2" transition:fade={{ duration: 150 }}>
            <KaraokeFontPicker {songFont} {onSongFontChange} />
          </div>
        {/if}
      </div>
      <button
        onclick={() => {
          onTogglePlay();
          bumpControls();
        }}
        title={playing ? "Pause (Space)" : "Play (Space)"}
        aria-label={playing ? "Pause" : "Play"}
        class={ROUND_BUTTON}
      >
        {#if playing}
          <Pause class="h-5 w-5" fill="currentColor" />
        {:else}
          <Play class="ml-0.5 h-5 w-5" fill="currentColor" />
        {/if}
      </button>
      <button
        onclick={exit}
        title="Exit karaoke (Esc)"
        aria-label="Exit karaoke"
        class={ROUND_BUTTON}
      >
        <X class="h-5 w-5" />
      </button>
    </div>
  </div>

  {#if canSkipToSinging}
    <div
      data-show-controls
      class="absolute inset-x-0 bottom-32 z-20 flex justify-center"
      transition:fade
    >
      <button
        type="button"
        onclick={() => {
          if (countdown?.toLine != null) onSelectLine(countdown.toLine);
          bumpControls();
        }}
        class={PILL_BUTTON}
      >
        <SkipForward class="h-4 w-4" />
        Skip to singing
      </button>
    </div>
  {/if}

  <!-- Next song waits on the right edge and shows when the pointer gets near it.
       Touch has no hover, so there it shows along with the other buttons. -->
  {#if onNext}
    <div
      data-show-controls
      class="group absolute inset-y-0 right-0 z-30 flex w-28 items-center justify-end pr-6"
    >
      <button
        type="button"
        onclick={() => {
          onNext();
          bumpControls();
        }}
        title="Next song"
        aria-label="Next song"
        class={cn(
          ROUND_BUTTON,
          "h-14 w-14 opacity-0 transition-opacity duration-300 group-hover:opacity-100 focus-visible:opacity-100",
          controlsVisible
            ? "[@media(hover:none)]:opacity-100"
            : "[@media(hover:none)]:pointer-events-none"
        )}
      >
        <ChevronsRight class="h-6 w-6" />
      </button>
    </div>
  {/if}

  <div
    data-show-controls
    class={cn(
      "absolute inset-x-0 bottom-0 z-20 transition-opacity duration-300",
      festive ? "px-10 pb-10 md:px-14" : "px-6 pb-6 md:px-10",
      controlsVisible ? "opacity-100" : "pointer-events-none opacity-0"
    )}
  >
    {#if !singAlong.isSynced && !video}
      <p class="m-0 text-center text-sm text-white/50">
        Not synced. Use the arrow keys or tap a line.
      </p>
    {/if}
    {#if playhead.end > playhead.start}
      <KaraokePlayhead {...playhead} onSeek={seek} />
    {/if}
  </div>
</div>
