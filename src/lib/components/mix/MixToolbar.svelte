<script lang="ts">
  import {
    Magnet,
    Maximize2,
    Music,
    Pause,
    Play,
    Redo2,
    Scissors,
    Trash2,
    Undo2,
  } from "lucide-svelte";
  import { Button } from "$lib/components/ui/button";
  import * as Popover from "$lib/components/ui/popover";
  import { playTransitionSound } from "$lib/audio/transition-sounds";
  import { MIX_SOUNDS, type MixSoundName } from "$lib/data/mix";
  import { SOUND_LABELS } from "$lib/data/transition";
  import type { MixEditor } from "$lib/stores/mixEditor.svelte";
  import { cn } from "$lib/utils";
  import { zoomAt, zoomPosition } from "$lib/utils/mix-view";
  import { formatClock } from "$lib/utils/setlist";

  type Props = {
    editor: MixEditor;
    zoom: number;
    /** The zoom that shows everything, which is as far out as it goes. */
    lowestZoom: number;
    onZoom: (zoom: number) => void;
    onShowAll: () => void;
  };
  let { editor, zoom, lowestZoom, onZoom, onShowAll }: Props = $props();

  let choosingSound = $state(false);

  function addSound(sound: MixSoundName) {
    choosingSound = false;
    editor.addSound(sound);
    if (!editor.playing) playTransitionSound(sound);
  }

  const GROUP = "flex items-center gap-1";
</script>

<div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
  <div class={cn(GROUP, "lg:flex-1")}>
    <Button
      variant="ghost"
      iconOnly
      onclick={editor.undo}
      disabled={!editor.canUndo}
      aria-label="Undo"
      title="Undo (⌘Z)"
    >
      <Undo2 class="h-4.5 w-4.5" />
    </Button>
    <Button
      variant="ghost"
      iconOnly
      onclick={editor.redo}
      disabled={!editor.canRedo}
      aria-label="Redo"
      title="Redo (⇧⌘Z)"
    >
      <Redo2 class="h-4.5 w-4.5" />
    </Button>
    <span class="mx-1 h-5 w-px bg-ink/15" aria-hidden="true"></span>
    <Button
      variant="ghost"
      iconOnly
      onclick={editor.split}
      aria-label="Split"
      title={editor.snapsToBeats
        ? "Split on the beat nearest the playhead (S)"
        : "Split at the playhead (S)"}
    >
      <Scissors class="h-4.5 w-4.5" />
    </Button>
    <Button
      variant="ghost"
      iconOnly
      onclick={editor.removeSelected}
      disabled={!editor.canRemove}
      aria-label="Remove what's selected"
      title="Remove what's selected (Delete)"
    >
      <Trash2 class="h-4.5 w-4.5" />
    </Button>
    <Popover.Root bind:open={choosingSound}>
      <Popover.Trigger>
        {#snippet child({ props })}
          <Button {...props} variant="ghost" class="px-3" title="Add a sound at the playhead">
            <Music class="h-4.5 w-4.5" />
            Add sound
          </Button>
        {/snippet}
      </Popover.Trigger>
      <Popover.Content class="flex w-52 flex-col p-1.5" align="start">
        {#each MIX_SOUNDS as sound (sound)}
          <Button variant="ghost" class="justify-start text-base" onclick={() => addSound(sound)}>
            {SOUND_LABELS[sound]}
          </Button>
        {/each}
      </Popover.Content>
    </Popover.Root>
  </div>

  <div class={cn(GROUP, "gap-3")}>
    <Button
      iconOnly
      onclick={editor.togglePlay}
      aria-label={editor.playing ? "Pause" : "Play"}
      title={editor.playing ? "Pause (Space)" : "Play (Space)"}
    >
      {#if editor.playing}
        <Pause class="h-4.5 w-4.5" fill="currentColor" />
      {:else}
        <Play class="ml-0.5 h-4.5 w-4.5" fill="currentColor" />
      {/if}
    </Button>
    <span class="text-base whitespace-nowrap text-ink tabular-nums">
      {formatClock(Math.floor(editor.time))}
      <span class="text-ink-muted">/ {formatClock(Math.round(editor.length))}</span>
    </span>
  </div>

  <div class={cn(GROUP, "lg:flex-1 lg:justify-end")}>
    <Button
      variant={editor.snapsToBeats ? "soft" : "ghost"}
      iconOnly
      onclick={editor.toggleSnapsToBeats}
      aria-pressed={editor.snapsToBeats}
      aria-label="Snap to beats"
      title="Snap to beats: {editor.snapsToBeats
        ? 'on. Hold Option while dragging to ignore them.'
        : 'off'}"
    >
      <Magnet class="h-4.5 w-4.5" />
    </Button>
    <Button
      variant="ghost"
      iconOnly
      onclick={onShowAll}
      disabled={zoom <= lowestZoom}
      aria-label="Show the whole mix"
      title="Show the whole mix"
    >
      <Maximize2 class="h-4.5 w-4.5" />
    </Button>
    <input
      type="range"
      min="0"
      max="1"
      step="0.01"
      value={zoomPosition(zoom, lowestZoom)}
      oninput={(event) => onZoom(zoomAt(event.currentTarget.valueAsNumber, lowestZoom))}
      aria-label="Zoom"
      title="Zoom"
      class="ml-1 h-6 w-28 cursor-pointer accent-accent-purple"
    />
  </div>
</div>
