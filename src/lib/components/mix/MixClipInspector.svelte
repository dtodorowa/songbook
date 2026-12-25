<script lang="ts">
  import { Headphones, ZoomIn } from "lucide-svelte";
  import { Button } from "$lib/components/ui/button";
  import type { SyncEvent } from "$lib/data/lyrics-sync";
  import { MAX_CLIP_VOLUME } from "$lib/data/mix";
  import type { MixEditor } from "$lib/stores/mixEditor.svelte";
  import { cn } from "$lib/utils";
  import { INPUT } from "$lib/utils/form-field";
  import type { PlacedClip } from "$lib/utils/mix-timeline";
  import { chosenFirstLine, linesOfClip } from "$lib/utils/mix-view";
  import LabeledSlider from "$lib/components/shared/LabeledSlider.svelte";

  type Props = {
    editor: MixEditor;
    clip: PlacedClip;
    title: string;
    events: readonly SyncEvent[];
    /** Zoom in on the moment the clip comes in. */
    onZoomToJoin: () => void;
  };
  let { editor, clip, title, events, onZoomToJoin }: Props = $props();

  /** Longer fades can still be dragged on the clip itself. */
  const LONGEST_FADE_SECONDS = 20;

  const isFirst = $derived(editor.clips[0]?.key === clip.key);
  const lines = $derived(linesOfClip(events, clip));
  const firstLine = $derived(chosenFirstLine(lines, clip.firstLineAt));
  const longestFade = (other: number) =>
    Math.max(0, Math.min(LONGEST_FADE_SECONDS, clip.length - other));

  function chooseFirstLine(index: number) {
    editor.setFirstLine(clip.key, index === 0 ? undefined : lines[index].t);
  }
</script>

<h3 class="m-0 truncate text-lg text-ink" {title}>{title}</h3>
<LabeledSlider
  label="Volume"
  shown="{Math.round(clip.volume * 100)}%"
  value={clip.volume}
  min={0}
  max={MAX_CLIP_VOLUME}
  step={0.05}
  onSlide={editor.previewVolume}
  onDrop={editor.drop}
/>
<div class="grid grid-cols-2 gap-4">
  <LabeledSlider
    label="Fade in"
    shown="{clip.fadeIn.toFixed(1)}s"
    value={clip.fadeIn}
    min={0}
    max={longestFade(clip.fadeOut)}
    step={0.1}
    onSlide={(seconds) => editor.previewFade("fadeIn", seconds)}
    onDrop={editor.drop}
  />
  <LabeledSlider
    label="Fade out"
    shown="{clip.fadeOut.toFixed(1)}s"
    value={clip.fadeOut}
    min={0}
    max={longestFade(clip.fadeIn)}
    step={0.1}
    onSlide={(seconds) => editor.previewFade("fadeOut", seconds)}
    onDrop={editor.drop}
  />
</div>
{#if firstLine && lines.length > 1}
  <label class="block text-sm font-medium text-ink-muted">
    Lyrics start at
    <select
      value={lines.indexOf(firstLine)}
      onchange={(event) => chooseFirstLine(Number(event.currentTarget.value))}
      class={cn(INPUT, "mt-1 cursor-pointer truncate py-2")}
    >
      {#each lines as line, index (index)}
        <option value={index}>{line.text}</option>
      {/each}
    </select>
  </label>
{/if}
{#if !isFirst}
  <div class="flex items-center gap-2">
    <Button variant="outline" class="flex-1" onclick={() => editor.hearJoin(clip.key)}>
      <Headphones class="h-4 w-4" />
      Hear the join
    </Button>
    <Button
      variant="ghost"
      iconOnly
      aria-label="Zoom to the join"
      title="Zoom to the join"
      onclick={onZoomToJoin}
    >
      <ZoomIn class="h-4.5 w-4.5" />
    </Button>
  </div>
{/if}
