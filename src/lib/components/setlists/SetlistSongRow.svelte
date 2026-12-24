<script lang="ts">
  import {
    ALargeSmall,
    ArrowDown,
    ArrowUp,
    Copy,
    Pencil,
    Play,
    Video,
    VideoOff,
    X,
  } from "lucide-svelte";
  import KaraokeFontPicker from "$lib/components/lyrics/KaraokeFontPicker.svelte";
  import { Button, buttonVariants } from "$lib/components/ui/button";
  import { Popover, PopoverContent, PopoverTrigger } from "$lib/components/ui/popover";
  import { KARAOKE_FONT_FACES, type KaraokeFontChoice } from "$lib/data/karaoke-font";
  import { PALETTE_LABELS, PALETTE_SWATCHES, type KaraokePalette } from "$lib/data/karaoke-look";
  import { cn } from "$lib/utils";
  import { PAGE_ROW_INSET, rowStripe } from "$lib/utils/row-stripe";
  import { songHref } from "$lib/utils/song-links";
  import type { PlayRange } from "$lib/data/setlist";
  import { PRESS } from "$lib/utils/press";
  import { rangeNote, type OtherPart, type SetlistEntry } from "$lib/utils/setlist";
  import SetlistJoinButton from "./SetlistJoinButton.svelte";
  import SetlistPartDialog from "./SetlistPartDialog.svelte";
  import SetlistVibePreview from "./SetlistVibePreview.svelte";

  type Props = {
    entry: SetlistEntry;
    /** What the setlist plays of this song elsewhere. */
    others: OtherPart[];
    index: number;
    count: number;
    /** The colour this song gets in this setlist, after auto has had its turn. */
    palette: KaraokePalette;
    /** The song after this one, to hear them join. Undefined on the last row, and in a mix. */
    nextTitle?: string;
    onPlay: () => void;
    /** Hear this song hand over to the next. Undefined when its end isn't known. */
    onPreviewJoin?: () => void;
    onMove: (direction: -1 | 1) => void;
    onDuplicate: () => void;
    onRemove: () => void;
    /** Open with the part dialog showing, for an entry that was just repeated. */
    startWithPartOpen?: boolean;
    onCycleLook: () => void;
    onToggleVideo: () => void;
    onFontChange: (font: KaraokeFontChoice) => void;
    onRangeChange: (range: PlayRange) => void;
  };
  let {
    entry,
    others,
    index,
    count,
    palette,
    nextTitle,
    onPlay,
    onPreviewJoin,
    onMove,
    onDuplicate,
    onRemove,
    startWithPartOpen = false,
    onCycleLook,
    onToggleVideo,
    onFontChange,
    onRangeChange,
  }: Props = $props();

  // svelte-ignore state_referenced_locally
  let choosingPart = $state(startWithPartOpen);

  const auto = $derived(entry.song.karaokeLook === "auto");
  const lookTitle = $derived(
    auto
      ? `Christmas colour: auto, ${PALETTE_LABELS[palette]} here. Click to choose.`
      : `Christmas colour: ${PALETTE_LABELS[palette]}. Click to change.`
  );

  const font = $derived(entry.song.karaokeFont);
  const fontTitle = $derived(
    font === "default"
      ? "Lyrics font: same as every song"
      : `Lyrics font: ${KARAOKE_FONT_FACES[font].label}`
  );

  const note = $derived(rangeNote(entry));
  // Faint only while the default can't do its job: a sung part with nothing synced.
  const noteFaint = $derived(entry.range.kind === "sung" && !entry.window);
</script>

<li class={cn("relative py-2.5", PAGE_ROW_INSET, rowStripe(index))}>
  <div class="flex flex-wrap items-center gap-x-3 gap-y-1 sm:flex-nowrap md:gap-x-4">
    <span class="w-6 shrink-0 text-right text-base text-ink-faint tabular-nums">{index + 1}</span>
    <SetlistVibePreview {entry} class="w-16 sm:w-20 md:w-24" />
    <div class="min-w-0 flex-1">
      <a
        href={songHref(entry.song.id)}
        class="block truncate text-base font-semibold text-ink no-underline hover:underline"
      >
        {entry.song.title}
      </a>
      <p class="m-0 flex min-w-0 items-center text-base text-ink-muted">
        {#if entry.song.artist}<span class="shrink truncate">{`${entry.song.artist} ·`}</span>{/if}
        <button
          type="button"
          onclick={() => (choosingPart = true)}
          aria-haspopup="dialog"
          title="Choose which part plays"
          class={cn(
            "-my-0.5 ml-1 flex min-w-0 shrink-0 cursor-pointer items-center gap-1 rounded-lg border-none bg-transparent px-1 py-0.5 font-sans text-base hover:bg-black/5 hover:text-ink dark:hover:bg-white/5",
            PRESS,
            noteFaint ? "text-ink-faint" : "text-ink-muted"
          )}
        >
          <span class="truncate">{note}</span>
          <Pencil class="h-3.5 w-3.5 shrink-0" />
        </button>
      </p>
    </div>
    <div class="flex w-full shrink-0 items-center justify-end gap-0.5 sm:w-auto">
      <Button variant="ghost" size="sm" iconOnly onclick={onCycleLook} title={lookTitle}>
        <span
          class={cn(
            "h-4 w-4 rounded-full",
            auto && "opacity-50 outline-2 outline-offset-2 outline-ink-faint outline-dashed"
          )}
          style="background: {PALETTE_SWATCHES[palette]}"
        ></span>
        <span class="sr-only">{lookTitle}</span>
      </Button>
      <Popover>
        <PopoverTrigger
          title={fontTitle}
          aria-label={fontTitle}
          class={buttonVariants({
            variant: "ghost",
            size: "sm",
            iconOnly: true,
            class: font === "default" ? "text-ink-faint" : "text-accent-purple",
          })}
        >
          <ALargeSmall class="h-4 w-4" />
        </PopoverTrigger>
        <PopoverContent align="end" class="rounded-2xl p-0">
          <KaraokeFontPicker
            songFont={font}
            onSongFontChange={onFontChange}
            class="max-h-(--bits-popover-content-available-height) shadow-none"
          />
        </PopoverContent>
      </Popover>
      <Button
        variant="ghost"
        size="sm"
        iconOnly
        onclick={onToggleVideo}
        aria-pressed={entry.song.karaokeVideo}
        aria-label="Show the video behind the lyrics"
        title={entry.song.karaokeVideo ? "Video shows behind the lyrics" : "Video hidden"}
        class={entry.song.karaokeVideo ? "text-accent-purple" : "text-ink-faint"}
      >
        {#if entry.song.karaokeVideo}
          <Video class="h-4 w-4" />
        {:else}
          <VideoOff class="h-4 w-4" />
        {/if}
      </Button>
      <Button
        variant="ghost"
        size="sm"
        iconOnly
        onclick={onPlay}
        aria-label="Sing from {entry.song.title}"
        title="Sing from here"
      >
        <Play class="h-4 w-4" />
      </Button>
      <Button
        variant="ghost"
        size="sm"
        iconOnly
        onclick={() => onMove(-1)}
        disabled={index === 0}
        aria-label="Move {entry.song.title} up"
        title="Move up"
      >
        <ArrowUp class="h-4 w-4" />
      </Button>
      <Button
        variant="ghost"
        size="sm"
        iconOnly
        onclick={() => onMove(1)}
        disabled={index === count - 1}
        aria-label="Move {entry.song.title} down"
        title="Move down"
      >
        <ArrowDown class="h-4 w-4" />
      </Button>
      <Button
        variant="ghost"
        size="sm"
        iconOnly
        onclick={onDuplicate}
        aria-label="Repeat {entry.song.title}"
        title="Repeat with another part"
      >
        <Copy class="h-4 w-4" />
      </Button>
      <Button
        variant="ghost"
        size="sm"
        iconOnly
        onclick={onRemove}
        aria-label="Remove {entry.song.title}"
        title="Remove from setlist"
      >
        <X class="h-4 w-4" />
      </Button>
    </div>
  </div>
  {#if nextTitle != null}
    <SetlistJoinButton title={entry.song.title} {nextTitle} onPreview={onPreviewJoin} />
  {/if}
  <SetlistPartDialog bind:open={choosingPart} {entry} {others} onSave={onRangeChange} />
</li>
