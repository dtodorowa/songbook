<script lang="ts">
  import { AudioLines, Ellipsis, Eye, EyeOff, SkipForward, Undo2 } from "lucide-svelte";
  import * as Popover from "$lib/components/ui/popover";
  import { cn } from "$lib/utils";
  import { PRESS, PRESS_FLAT } from "$lib/utils/press";

  // Everything the one-row sync bar leaves out. Each action shows its key, so the
  // menu is also where the shortcuts are learned.
  type Props = {
    speed: number;
    speeds: number[];
    onSpeed: (speed: number) => void;
    onSkip: () => void;
    onGap: () => void;
    onUndo: () => void;
    canUndo: boolean;
    showVideo: boolean;
    onToggleVideo: () => void;
  };
  let { speed, speeds, onSpeed, onSkip, onGap, onUndo, canUndo, showVideo, onToggleVideo }: Props =
    $props();

  const NORMAL_SPEED = 1;

  const ITEM = cn(
    "flex h-11 w-full cursor-pointer items-center gap-3 rounded-lg border-none bg-transparent px-3 text-left font-sans text-base text-ink hover:bg-ink/[0.06] disabled:cursor-default disabled:opacity-40",
    PRESS_FLAT
  );
  const KEY = "ml-auto rounded-lg bg-ink/[0.08] px-1.5 font-sans text-sm text-ink-muted";
</script>

<Popover.Root>
  <Popover.Trigger
    aria-label="More sync controls"
    title="More"
    class={cn(
      "flex h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-lg border-none bg-transparent px-2 font-sans text-base text-ink-muted tabular-nums hover:bg-ink/[0.06] hover:text-ink",
      PRESS
    )}
  >
    {#if speed !== NORMAL_SPEED}{speed}×{/if}
    <Ellipsis class="size-5" />
  </Popover.Trigger>
  <Popover.Content
    align="end"
    animateScale={false}
    class="flex w-[min(20rem,calc(100vw-2rem))] flex-col rounded-2xl bg-card p-2 font-sans text-base text-ink"
  >
    <div class="flex items-center justify-between gap-3 px-3 py-1.5">
      Speed
      <div role="group" aria-label="Playback speed" class="flex rounded-lg bg-ink/[0.06] p-0.5">
        {#each speeds as option (option)}
          <button
            onclick={() => onSpeed(option)}
            aria-pressed={speed === option}
            class={cn(
              "cursor-pointer rounded-lg border-none px-2.5 py-1.5 font-sans text-sm font-medium tabular-nums",
              PRESS,
              speed === option
                ? "bg-accent-purple text-surface"
                : "bg-transparent text-ink-muted hover:text-ink"
            )}
          >
            {option}×
          </button>
        {/each}
      </div>
    </div>
    <button onclick={onSkip} class={ITEM}>
      <SkipForward class="size-4" /> Skip this line <kbd class={KEY}>↓</kbd>
    </button>
    <button onclick={onGap} class={ITEM}>
      <AudioLines class="size-4" /> Instrumental gap <kbd class={KEY}>S</kbd>
    </button>
    <button onclick={onUndo} disabled={!canUndo} class={ITEM}>
      <Undo2 class="size-4" /> Undo <kbd class={KEY}>⌫</kbd>
    </button>
    <button onclick={onToggleVideo} class={ITEM}>
      {#if showVideo}
        <EyeOff class="size-4" /> Hide video
      {:else}
        <Eye class="size-4" /> Show video
      {/if}
    </button>
    <p class="m-0 px-3 pt-2 pb-1.5 text-sm text-ink-muted">
      Press Enter as each line starts, and ↑ to go back a line. Click a line to aim at it again when
      the singer repeats it. The scissors split a line in two, and the first half keeps its timing.
      If the video is showing, click outside it so the keys reach the editor.
    </p>
  </Popover.Content>
</Popover.Root>
