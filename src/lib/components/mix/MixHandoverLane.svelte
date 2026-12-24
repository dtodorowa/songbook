<script lang="ts">
  import { Clapperboard } from "lucide-svelte";
  import { LOOK_EMOJI, LOOK_LABELS } from "$lib/data/transition";
  import type { Transition } from "$lib/data/transition";
  import type { MixEditor } from "$lib/stores/mixEditor.svelte";
  import { cn } from "$lib/utils";
  import { handoverMoments } from "$lib/utils/mix-run";
  import { handoverBoxes } from "$lib/utils/mix-view";
  import { PRESS } from "$lib/utils/press";

  // What covers the screen and when: the transition into each song, and the end screen
  // from the moment it comes up.
  type Props = {
    editor: MixEditor;
    transitions: readonly Transition[];
    titleOf: (youtubeId: string) => string;
    zoom: number;
    onSelectEnd: () => void;
  };
  let { editor, transitions, titleOf, zoom, onSelectEnd }: Props = $props();

  const END_LABEL_MIN_PX = 100;

  const handovers = $derived(handoverMoments(editor.clips, transitions));
  const boxes = $derived(handoverBoxes(handovers, zoom));
  const endWidth = $derived((editor.length - editor.endScreen.at) * zoom);
  const endSelected = $derived(editor.selection?.kind === "end-screen");

  const BAR =
    "absolute top-1 flex h-7 cursor-pointer items-center justify-center gap-1.5 overflow-hidden rounded-lg border bg-ink/[0.06] p-0 font-sans text-sm whitespace-nowrap text-ink";
  const SELECTED = "z-10 border-accent-purple ring-2 ring-accent-purple/40";

  function select(key: string, at: number) {
    editor.select({ kind: "handover", key });
    editor.seek(at);
  }
</script>

{#if endWidth > 1}
  <button
    type="button"
    onclick={onSelectEnd}
    aria-pressed={endSelected}
    aria-label="End screen, over the last song"
    title="The end screen comes up here"
    class={cn(BAR, endSelected ? SELECTED : "border-transparent hover:bg-ink/15")}
    style="left: {editor.endScreen.at * zoom}px; width: {endWidth}px;"
  >
    <Clapperboard class="h-4 w-4 shrink-0" aria-hidden="true" />
    {#if endWidth >= END_LABEL_MIN_PX}End screen{/if}
  </button>
{/if}
{#each handovers as handover, index (editor.clips[handover.index].key)}
  {@const clip = editor.clips[handover.index]}
  {@const { look } = transitions[handover.index]}
  {@const box = boxes[index]}
  {@const selected = editor.selectedHandover?.key === clip.key}
  <button
    type="button"
    onclick={() => select(clip.key, handover.at)}
    aria-pressed={selected}
    aria-label="{LOOK_LABELS[look]} into {titleOf(clip.youtubeId)}"
    title="{LOOK_LABELS[look]} into {titleOf(clip.youtubeId)}"
    class={cn(BAR, PRESS, selected ? SELECTED : "border-transparent hover:bg-ink/15")}
    style="left: {box.left}px; width: {box.width}px;"
  >
    <span aria-hidden="true">{LOOK_EMOJI[look]}</span>
    {#if box.showsName}{LOOK_LABELS[look]}{/if}
  </button>
{/each}
