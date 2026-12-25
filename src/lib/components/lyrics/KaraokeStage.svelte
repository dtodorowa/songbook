<script lang="ts">
  // What karaoke looks like without its controls, ported from tandabase. Two fixed
  // lyric slots, the way karaoke machines lay it out: the sung line lights in place and a
  // finished slot crossfades to the line after next. A line only moves when it has to
  // change slots to keep the reading order top to bottom. Fills its positioned parent.
  import { untrack, type Snippet } from "svelte";
  import { prefersReducedMotion } from "svelte/motion";
  import { crossfade, fade } from "svelte/transition";
  import type { KaraokeFontChoice } from "$lib/data/karaoke-font";
  import type { KaraokePalette } from "$lib/data/karaoke-look";
  import { karaokeFontState } from "$lib/stores/karaokeFont.svelte";
  import { karaokeLightState } from "$lib/stores/karaokeLight.svelte";
  import { useKaraokeTextSize } from "$lib/stores/karaokeTextSize.svelte";
  import type { SingAlong } from "$lib/stores/singAlong.svelte";
  import { useFestive } from "$lib/stores/festive.svelte";
  import { cn } from "$lib/utils";
  import { karaokeFontStyle, resolveKaraokeFont } from "$lib/utils/karaoke-font";
  import type { UpcomingLine } from "$lib/utils/karaoke-slots";
  import KaraokeLights from "./KaraokeLights.svelte";
  import MusicBars from "./MusicBars.svelte";
  import PartyCuesOverlay from "./PartyCuesOverlay.svelte";
  import { CLASSIC_SCENE, PALETTE_SCENES } from "./karaoke-scenes";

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
    songFont: KaraokeFontChoice;
    /** The song's background in Christmas mode. Outside it, karaoke stays purple. */
    palette?: KaraokePalette;
    /** The host's player is showing through, so there is no background of our own. */
    video?: boolean;
    /** Drawn over everything on the screen, e.g. a handover. */
    effects?: Snippet;
    /** Bounces these over the outro instead of the quiet music bars. */
    cues?: string[];
    /** Goes up each time the playhead jumps, which starts the countdown bar over. */
    seeks: number;
    onSelectLine: (lineIndex: number) => void;
  };
  let {
    singAlong,
    songKey,
    upcoming = null,
    playing,
    title,
    subtitle,
    handingOver = false,
    songFont,
    palette = "midnight",
    video = false,
    effects,
    cues = [],
    seeks,
    onSelectLine,
  }: Props = $props();

  const christmas = useFestive();
  const festive = $derived(christmas.on);
  const scene = $derived(festive ? PALETTE_SCENES[palette] : CLASSIC_SCENE);

  const font = $derived(resolveKaraokeFont(songFont, karaokeFontState.everySong));
  const fontStyle = $derived(karaokeFontStyle(font));
  const textSize = useKaraokeTextSize();

  // Over a video the coloured glow alone can't carry the words, so a tight dark
  // shadow sits under it, and the waiting line is brighter than over a plain backdrop.
  const LIT_LINE =
    "text-stage-ink [text-shadow:0_0_50px_var(--karaoke-glow)] stage-light:[text-shadow:none]";
  const LIT_LINE_OVER_VIDEO =
    "text-stage-ink [text-shadow:0_2px_8px_rgba(0,0,0,0.85),0_0_40px_var(--karaoke-glow)] stage-light:[text-shadow:0_0_12px_white]";
  // Faded with opacity, not a see-through colour, which shows where joined letters overlap.
  const WAITING_LINE = "text-stage-ink opacity-15 stage-light:opacity-35";
  const WAITING_LINE_OVER_VIDEO =
    "text-stage-ink opacity-45 [text-shadow:0_2px_8px_black] stage-light:[text-shadow:0_0_12px_white]";

  function lineClass(lit: boolean): string {
    if (lit) return video ? LIT_LINE_OVER_VIDEO : LIT_LINE;
    return video ? WAITING_LINE_OVER_VIDEO : WAITING_LINE;
  }

  const countdown = $derived(singAlong.countdown);
  const slotPair = $derived(singAlong.slotPair);

  type ScreenLine = { key: string; text: string; lineIndex: number | null };
  const screenLines = $derived(
    slotPair.slots.map((lineIndex, slot): ScreenLine | null => {
      if (lineIndex != null) {
        return { key: `${songKey}:${lineIndex}`, text: singAlong.lines[lineIndex], lineIndex };
      }
      if (upcoming?.slot !== slot) return null;
      const key = `${upcoming.songKey}:${upcoming.lineIndex}`;
      return { key, text: upcoming.text, lineIndex: null };
    })
  );

  // In a breath the finished line clears, so the only one on screen is the next.
  function isDone(lineIndex: number | null): boolean {
    return (
      lineIndex != null &&
      !countdown &&
      lineIndex === singAlong.activeLine &&
      singAlong.litLines.length === 0
    );
  }

  // A line changing slots slides there. Every other line fades in place.
  const [leaveSlot, enterSlot] = crossfade({
    duration: () => (prefersReducedMotion.current ? 0 : 350),
    fallback: (node, _params, entering) =>
      fade(node, entering ? { duration: 350, delay: 150 } : { duration: 200 }),
  });

  function isLit(lineIndex: number | null, slot: number): boolean {
    if (countdown || lineIndex == null) return false;
    // Unsynced and nothing stepped to yet: the opening line stands ready.
    if (singAlong.activeLine == null) return slot === slotPair.current;
    return singAlong.litLines.includes(lineIndex);
  }

  // One continuous CSS transition to 100% over the time left, restarted only when the
  // target line or play/pause changes, or the playhead is moved. Stepping the width every frame reads as laggy.
  let bar = $state<HTMLElement | null>(null);
  const countdownTarget = $derived(countdown?.toLine ?? null);
  $effect(() => {
    const target = countdownTarget;
    const isPlaying = playing;
    const element = bar;
    void seeks;
    // Paused, it follows the playhead being dragged.
    const current = isPlaying ? untrack(() => singAlong.countdown) : singAlong.countdown;
    if (!element || target == null || !current) return;
    element.style.transition = "none";
    element.style.width = `${Math.min(100, Math.max(0, current.progress * 100))}%`;
    void element.offsetWidth;
    if (isPlaying && current.secsLeft > 0.05) {
      element.style.transition = `width ${current.secsLeft}s linear`;
      element.style.width = "100%";
    }
  });
</script>

<div
  data-stage-light={karaokeLightState.on || undefined}
  class="absolute inset-0 overflow-hidden"
  style="--karaoke-glow: {scene.glow}"
>
  {#if video}
    <!-- The video stays clear at the top and bottom and fades out behind the lyrics. -->
    <div
      class="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0.35)_0%,rgba(0,0,0,0.15)_22%,rgba(0,0,0,0.7)_38%,rgba(0,0,0,0.7)_66%,rgba(0,0,0,0.15)_80%,rgba(0,0,0,0.45)_100%)] stage-light:bg-[linear-gradient(180deg,rgba(255,255,255,0.35)_0%,rgba(255,255,255,0.3)_10%,rgba(255,255,255,0.85)_25%,rgba(255,255,255,0.85)_75%,rgba(255,255,255,0.3)_90%,rgba(255,255,255,0.6)_100%)]"
    ></div>
  {:else}
    <!-- Two slow, counter-spinning conic gradients, heavily blurred, over near-black.
         Arbitrary gradients have no utility, hence the inline styles. -->
    <div class="absolute inset-0" style="background: {scene.base}"></div>
    <div
      class="absolute -inset-[30%] animate-[spin_26s_linear_infinite] opacity-50 blur-[120px] motion-reduce:animate-none"
      style="background: conic-gradient(from 0deg, {scene.front});"
    ></div>
    <div
      class="absolute -inset-[25%] animate-[spin_40s_linear_infinite_reverse] opacity-30 blur-[130px] motion-reduce:animate-none"
      style="background: conic-gradient(from 120deg, {scene.back});"
    ></div>
    <!-- On the light screen a hint of the colours is left, so it stays as bright as it can. -->
    <div class="absolute inset-0 bg-black/40 stage-light:bg-white/90"></div>
  {/if}
  {#if festive}<KaraokeLights />{/if}
  {#if effects}
    <div class="pointer-events-none absolute inset-0 z-[25]">{@render effects()}</div>
  {/if}

  <!-- The song stays named while it plays, except over a video, which usually names
       itself. The name stays hidden while the next song loads, so it gives nothing away. -->
  <div
    class={cn(
      "absolute inset-x-0 top-0 z-20 pr-64 [text-shadow:0_2px_10px_rgba(0,0,0,0.5)] md:pr-72 stage-light:[text-shadow:none]",
      festive ? "pt-10 pl-10 md:pl-14" : "pt-6 pl-6 md:pl-10"
    )}
  >
    <div
      class={cn(
        "transition-opacity duration-500",
        handingOver ? "opacity-0 duration-0" : "opacity-100"
      )}
    >
      {#if !video}
        {#key title}
          <div in:fade={{ duration: 500 }}>
            <p class="m-0 truncate font-serif text-xl text-stage-ink md:text-2xl" style={fontStyle}>
              {title}
            </p>
            {#if subtitle}<p
                class="m-0 truncate text-base text-stage-ink/60 stage-light:text-stage-ink/75"
              >
                {subtitle}
              </p>{/if}
          </div>
        {/key}
      {/if}
    </div>
  </div>

  {#if !handingOver && countdown && countdown.toLine == null && cues.length}
    <div class="absolute inset-0 z-10" in:fade={{ duration: 500 }} out:fade={{ duration: 200 }}>
      <PartyCuesOverlay words={cues} {playing} />
    </div>
  {:else if !handingOver && countdown && countdown.toLine == null}
    <!-- The outro after the last line: nothing left to count toward, just an
         ambient "music playing" screen until the track ends. -->
    <div class="absolute inset-0 z-10 flex items-center justify-center" in:fade={{ duration: 500 }}>
      <MusicBars class="h-7 gap-1.5" />
    </div>
  {:else if !handingOver}
    <!-- Each slot holds two rows of text so a wrap never shifts the other. Before a
         line is sung it waits unlit with a bar filling above it. No fade in: it is put
         here behind a transition, and a late fade would clear onto an empty screen. -->
    <div
      class="absolute inset-0 z-10 flex flex-col items-center justify-center gap-6 px-6 md:gap-8 md:px-16"
    >
      {#each screenLines as line, slot (slot)}
        <div
          class={cn(
            "grid min-h-[2.5em] w-full font-serif leading-tight font-bold",
            slot === 0 ? "items-end" : "items-start"
          )}
          style="{fontStyle} font-size: {textSize.pixels}px;"
        >
          <!-- An each, so a line on its way out keeps its own key for the crossfade
               instead of picking up the key of the line replacing it. -->
          {#each line ? [line] : [] as shown (shown.key)}
            <button
              type="button"
              disabled={shown.lineIndex == null}
              onclick={() => {
                if (shown.lineIndex != null) onSelectLine(shown.lineIndex);
              }}
              in:enterSlot={{ key: shown.key }}
              out:leaveSlot={{ key: shown.key }}
              class="relative col-start-1 row-start-1 w-full cursor-pointer border-none bg-transparent px-2 text-center font-[inherit] active:opacity-70 disabled:cursor-default"
            >
              {#if countdown && countdown.toLine === shown.lineIndex}
                <span
                  class="absolute -top-8 left-1/2 h-2 w-56 -translate-x-1/2 overflow-hidden rounded-full bg-stage-ink/15 md:-top-10 md:w-80"
                  out:fade={{ duration: 300 }}
                >
                  <span
                    bind:this={bar}
                    class={cn(
                      "block h-full w-0 rounded-full",
                      festive
                        ? "bg-[repeating-linear-gradient(45deg,#ef4444_0_10px,#fff_10px_20px)]"
                        : "bg-gradient-to-r from-fuchsia-400 to-violet-400 shadow-[0_0_20px_rgba(192,132,252,0.7)] stage-light:from-fuchsia-700 stage-light:to-violet-700 stage-light:shadow-none"
                    )}
                  ></span>
                </span>
              {/if}
              <span
                class={cn(
                  "block transition-[opacity,text-shadow] duration-300 ease-out",
                  lineClass(isLit(shown.lineIndex, slot)),
                  isDone(shown.lineIndex) && "opacity-0"
                )}
              >
                {shown.text}
              </span>
            </button>
          {/each}
        </div>
      {/each}
    </div>
  {/if}
</div>
