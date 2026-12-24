<script lang="ts">
  import { longestSeconds } from "$lib/audio/sound-clips";
  import { SOUND_LABELS } from "$lib/data/transition";
  import type { MixEditor } from "$lib/stores/mixEditor.svelte";
  import { cn } from "$lib/utils";
  import { dragHandle } from "$lib/utils/drag-handle";
  import type { PlacedSound } from "$lib/utils/mix-timeline";
  import { soundBox } from "$lib/utils/mix-view";

  // A sound effect on the timeline, as wide as it is long. Drag it to move it, or its end
  // to make it longer. A line marks each time it starts over.
  type Props = { editor: MixEditor; sound: PlacedSound; zoom: number; top: number };
  let { editor, sound, zoom, top }: Props = $props();

  const SNAP_PX = 8;
  const MIN_REPEAT_PX = 6;

  const label = $derived(SOUND_LABELS[sound.sound]);
  const selected = $derived(editor.selectedSound?.id === sound.id);
  const { width, nameInside } = $derived(soundBox(sound.length, zoom));
  const repeatPx = $derived(longestSeconds(sound.sound) * zoom);
  const repeats = $derived.by(() => {
    if (repeatPx < MIN_REPEAT_PX) return [];
    const count = Math.ceil(sound.length / longestSeconds(sound.sound) - 0.001) - 1;
    return Array.from({ length: Math.max(0, count) }, (_, index) => (index + 1) * repeatPx);
  });

  const snapReach = (free: boolean) => (free ? 0 : SNAP_PX / zoom);
  const select = () => editor.select({ kind: "sound", id: sound.id });
  const landing = { onDrop: () => editor.drop(), onCancel: () => editor.cancelDrag() };

  const move = dragHandle({
    onPress: select,
    onDrag: (pixels, free) => editor.dragSound(sound.id, pixels / zoom, snapReach(free)),
    ...landing,
  });
  const stretch = dragHandle({
    onPress: select,
    onDrag: (pixels, free) => editor.dragSoundEnd(sound.id, pixels / zoom, snapReach(free)),
    ...landing,
  });
</script>

<div
  class={cn("absolute h-7", selected && "z-10")}
  style="left: {sound.at * zoom}px; top: {top}px;"
>
  <button
    type="button"
    class="flex h-full cursor-grab touch-none items-center border-none bg-transparent p-0 font-sans text-sm whitespace-nowrap text-ink active:cursor-grabbing"
    aria-label="Move {label}"
    aria-pressed={selected}
    {@attach move}
  >
    <span
      class={cn(
        "relative flex h-full items-center overflow-hidden rounded-r-lg border border-l-4 bg-card",
        selected
          ? "border-accent-purple ring-2 ring-accent-purple/40"
          : "border-ink/20 border-l-ink/60"
      )}
      style="width: {width}px;"
    >
      {#each repeats as left (left)}
        <span class="absolute inset-y-0 border-l border-ink/30" style="left: {left}px;"></span>
      {/each}
      {#if nameInside}
        <span class="relative px-2">{label}</span>
      {/if}
    </span>
    {#if !nameInside}
      <span class="pl-1.5">{label}</span>
    {/if}
  </button>
  <button
    type="button"
    class="absolute inset-y-0 w-2.5 cursor-ew-resize touch-none rounded-r-lg border-none bg-ink/20 p-0 hover:bg-ink/50"
    style="left: {width - 10}px;"
    aria-label="Length of {label}, {sound.length.toFixed(1)} seconds"
    title="Drag to make it longer or shorter"
    {@attach stretch}
  ></button>
</div>
