<script lang="ts">
  // Fullscreen karaoke, ported from tandabase. Two fixed lyric slots, the way
  // karaoke machines lay it out: the sung line lights in place and a finished slot
  // crossfades to the line after next, so nothing slides around. A pure view over
  // the sing-along state; the host owns the player and forwards play/pause.
  import { onMount, untrack } from "svelte";
  import { fade } from "svelte/transition";
  import { ChevronsRight, Pause, Play, SkipForward, X } from "lucide-svelte";
  import { cn } from "$lib/utils";
  import { PRESS } from "$lib/utils/press";
  import { karaokeSlots } from "$lib/utils/karaoke-slots";
  import { swoosh } from "$lib/utils/swoosh";
  import type { SingAlong } from "$lib/stores/singAlong.svelte";
  import KaraokeSongCard, { type KaraokeCard } from "./KaraokeSongCard.svelte";

  type Props = {
    singAlong: SingAlong;
    playing: boolean;
    title: string;
    subtitle: string;
    /** A title card that covers the lyrics while a setlist hands over between songs. */
    card?: KaraokeCard | null;
    onExit: () => void;
    onSelectLine: (lineIndex: number) => void;
    onTogglePlay: () => void;
    /** Offers a Next song button when given. */
    onNext?: () => void;
  };
  let {
    singAlong,
    playing,
    title,
    subtitle,
    card = null,
    onExit,
    onSelectLine,
    onTogglePlay,
    onNext,
  }: Props = $props();

  // Lines this recording actually sings, in order (all of them without a sync).
  const sungOrder = $derived(
    singAlong.lines
      .map((_, index) => index)
      .filter((index) => !singAlong.isSynced || singAlong.stampedLines.has(index))
  );
  // While a countdown runs toward a line, that line already waits where it will be
  // sung, just unlit, so lighting it up moves nothing.
  const countdown = $derived(singAlong.countdown);
  const anchorLine = $derived(countdown?.toLine ?? singAlong.activeLine);
  const slotPair = $derived(karaokeSlots(sungOrder, anchorLine));

  // One continuous CSS transition to 100% over the time left, restarted only when the
  // target line or play/pause changes. Stepping the width every frame reads as laggy.
  let bar = $state<HTMLElement | null>(null);
  const countdownTarget = $derived(countdown?.toLine ?? null);
  $effect(() => {
    const target = countdownTarget;
    const isPlaying = playing;
    const element = bar;
    const current = untrack(() => singAlong.countdown);
    if (!element || target == null || !current) return;
    element.style.transition = "none";
    element.style.width = `${Math.min(100, Math.max(0, current.progress * 100))}%`;
    void element.offsetWidth;
    if (isPlaying && current.secsLeft > 0.05) {
      element.style.transition = `width ${current.secsLeft}s linear`;
      element.style.width = "100%";
    }
  });

  // A skip that would save a second or two is just noise on screen.
  const SKIP_MIN_SECONDS = 3;
  const canSkipToSinging = $derived(
    countdown?.toLine != null && playing && countdown.secsLeft > SKIP_MIN_SECONDS
  );

  let controlsVisible = $state(true);
  let hideTimer: ReturnType<typeof setTimeout> | undefined;
  function bumpControls() {
    controlsVisible = true;
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => (controlsVisible = false), 2600);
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
        exit();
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
  class="fixed inset-0 z-[100] overflow-hidden select-none"
  onpointermove={bumpControls}
  onpointerdown={bumpControls}
>
  <!-- Two slow, counter-spinning conic gradients, heavily blurred, over near-black.
       Arbitrary gradients have no utility, hence the inline styles. -->
  <div class="absolute inset-0 bg-[#08070d]"></div>
  <div
    class="absolute -inset-[30%] animate-[spin_26s_linear_infinite] opacity-50 blur-[120px] motion-reduce:animate-none"
    style="background: conic-gradient(from 0deg, #7c3aed, #db2777, #2563eb, #7c3aed);"
  ></div>
  <div
    class="absolute -inset-[25%] animate-[spin_40s_linear_infinite_reverse] opacity-30 blur-[130px] motion-reduce:animate-none"
    style="background: conic-gradient(from 120deg, #22d3ee, #a855f7, #f472b6, #22d3ee);"
  ></div>
  <div class="absolute inset-0 bg-black/40"></div>

  <!-- The song stays named while it plays; only the buttons auto-hide. The name
       steps aside while a title card says the same thing bigger. -->
  <div
    class="absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-3 px-6 pt-6 md:px-10"
  >
    <div
      class={cn(
        "min-w-0 flex-1 transition-opacity duration-500",
        card ? "opacity-0" : "opacity-100"
      )}
    >
      {#key title}
        <div in:fade={{ duration: 500 }}>
          <p class="m-0 truncate font-serif text-xl text-white md:text-2xl">{title}</p>
          {#if subtitle}<p class="m-0 truncate text-base text-white/60">{subtitle}</p>{/if}
        </div>
      {/key}
    </div>
    <button
      onclick={exit}
      title="Exit karaoke (Esc)"
      aria-label="Exit karaoke"
      class={cn(
        ROUND_BUTTON,
        "shrink-0 transition-opacity duration-300",
        controlsVisible ? "opacity-100" : "pointer-events-none opacity-0"
      )}
    >
      <X class="h-5 w-5" />
    </button>
  </div>

  {#if card}
    <KaraokeSongCard {card} />
  {:else if countdown && countdown.toLine == null}
    <!-- The outro after the last line: nothing left to count toward, just an
         ambient "music playing" screen until the track ends. -->
    <div class="absolute inset-0 z-10 flex items-center justify-center" in:fade={{ duration: 500 }}>
      <div class="flex h-7 items-end gap-1.5">
        {#each [55, 90, 70, 100, 65, 85] as height, barIndex (barIndex)}
          <span
            class="w-1.5 animate-pulse rounded-full bg-white/70 motion-reduce:animate-none"
            style="height: {height}%; animation-delay: {barIndex * 0.12}s"
          ></span>
        {/each}
      </div>
    </div>
  {:else}
    <!-- Each slot holds two rows of text so a wrap never shifts the other. Before a
         line is sung it waits unlit with a bar filling above it. -->
    <div
      class="absolute inset-0 z-10 flex flex-col items-center justify-center gap-6 px-6 md:gap-8 md:px-16"
      in:swoosh={{ y: 40, duration: 450, delay: 100 }}
    >
      {#each slotPair.slots as lineIndex, slot (slot)}
        {@const lit = slot === slotPair.current && !countdown}
        <div
          class={cn(
            "grid min-h-[2.5em] w-full max-w-5xl font-serif text-5xl leading-tight font-bold md:text-7xl",
            slot === 0 ? "items-end" : "items-start"
          )}
        >
          {#if lineIndex != null}
            {#key lineIndex}
              <button
                type="button"
                onclick={() => {
                  onSelectLine(lineIndex);
                  bumpControls();
                }}
                in:fade={{ duration: 350, delay: 150 }}
                out:fade={{ duration: 200 }}
                class={cn(
                  "relative col-start-1 row-start-1 w-full cursor-pointer border-none bg-transparent px-2 text-center font-[inherit] transition-[color,text-shadow] duration-300 ease-out active:opacity-70",
                  lit ? "text-white [text-shadow:0_0_50px_rgba(192,132,252,0.8)]" : "text-white/15"
                )}
              >
                {#if countdown?.toLine === lineIndex}
                  <span
                    class="absolute -top-8 left-1/2 h-2 w-56 -translate-x-1/2 overflow-hidden rounded-full bg-white/15 md:-top-10 md:w-80"
                    out:fade={{ duration: 300 }}
                  >
                    <span
                      bind:this={bar}
                      class="block h-full w-0 rounded-full bg-gradient-to-r from-fuchsia-400 to-violet-400 shadow-[0_0_20px_rgba(192,132,252,0.7)]"
                    ></span>
                  </span>
                {/if}
                {singAlong.lines[lineIndex]}
              </button>
            {/key}
          {/if}
        </div>
      {/each}
    </div>
    {#if canSkipToSinging}
      <div class="absolute inset-x-0 bottom-32 z-20 flex justify-center" transition:fade>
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
  {/if}

  <div
    class={cn(
      "absolute inset-x-0 bottom-0 z-20 flex flex-col items-center gap-3 pb-8 transition-opacity duration-300",
      controlsVisible ? "opacity-100" : "pointer-events-none opacity-0"
    )}
  >
    <div class="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-4 px-6">
      <span></span>
      <button
        onclick={() => {
          onTogglePlay();
          bumpControls();
        }}
        aria-label={playing ? "Pause" : "Play"}
        class="flex h-16 w-16 cursor-pointer items-center justify-center rounded-full border-none bg-white text-neutral-900 shadow-[0_8px_40px_rgba(192,132,252,0.5)] transition hover:scale-105 active:scale-95 motion-reduce:hover:scale-100 motion-reduce:active:scale-100"
      >
        {#if playing}
          <Pause class="h-7 w-7" fill="currentColor" />
        {:else}
          <Play class="ml-0.5 h-7 w-7" fill="currentColor" />
        {/if}
      </button>
      {#if onNext}
        <button
          type="button"
          onclick={() => {
            onNext();
            bumpControls();
          }}
          title="Next song"
          class={cn(PILL_BUTTON, "justify-self-start")}
        >
          <ChevronsRight class="h-5 w-5" />
          <span class="max-md:sr-only">Next song</span>
        </button>
      {:else}
        <span></span>
      {/if}
    </div>
    {#if !singAlong.isSynced}
      <p class="m-0 text-sm text-white/50">Not synced. Use the arrow keys or tap a line.</p>
    {/if}
  </div>
</div>
