<script lang="ts">
  import { SOUND_LABELS } from "$lib/data/transition";
  import { cn } from "$lib/utils";
  import type { PlacedSound } from "$lib/utils/mix-timeline";
  import { soundBox } from "$lib/utils/mix-view";

  // The sound the end screen opens with. It comes and goes with that screen, so unlike
  // the mix's own sounds it can't be dragged.
  type Props = {
    sound: PlacedSound;
    selected: boolean;
    zoom: number;
    top: number;
    onSelect: () => void;
  };
  let { sound, selected, zoom, top, onSelect }: Props = $props();

  const label = $derived(SOUND_LABELS[sound.sound]);
  const { width, nameInside } = $derived(soundBox(sound.length, zoom));
</script>

<button
  type="button"
  onclick={onSelect}
  aria-pressed={selected}
  aria-label="{label}, as the end screen opens"
  title="Plays as the end screen opens. Click to change it."
  class="absolute flex h-7 cursor-pointer items-center border-none bg-transparent p-0 font-sans text-sm whitespace-nowrap text-ink"
  style="left: {sound.at * zoom}px; top: {top}px;"
>
  <span
    class={cn(
      "flex h-full items-center rounded-r-lg border border-l-4 border-dashed bg-card",
      selected ? "border-accent-purple ring-2 ring-accent-purple/40" : "border-ink/40"
    )}
    style="width: {width}px;"
  >
    {#if nameInside}<span class="px-2">{label}</span>{/if}
  </span>
  {#if !nameInside}<span class="pl-1.5">{label}</span>{/if}
</button>
