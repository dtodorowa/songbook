<script lang="ts">
  import type { MixEditor } from "$lib/stores/mixEditor.svelte";
  import { formatClock } from "$lib/utils/setlist";
  import { rulerTicks } from "$lib/utils/mix-view";

  // The time along the top. Press or drag anywhere on it to move the playhead.
  type Props = { editor: MixEditor; zoom: number; view: { from: number; to: number } };
  let { editor, zoom, view }: Props = $props();

  const ticks = $derived(rulerTicks(view.from, Math.min(view.to, editor.length), zoom));

  function seekTo(event: PointerEvent & { currentTarget: HTMLElement }) {
    const { left } = event.currentTarget.getBoundingClientRect();
    editor.seek((event.clientX - left) / zoom);
  }
</script>

<div
  class="relative h-8 cursor-pointer touch-none border-b border-ink/10 select-none"
  role="slider"
  tabindex="0"
  aria-label="Playhead"
  aria-valuemin={0}
  aria-valuemax={editor.length}
  aria-valuenow={editor.time}
  aria-valuetext={formatClock(editor.time)}
  onpointerdown={(event) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    seekTo(event);
  }}
  onpointermove={(event) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) seekTo(event);
  }}
  onkeydown={(event) => {
    if (event.key === "ArrowLeft") editor.seek(editor.time - 1);
    else if (event.key === "ArrowRight") editor.seek(editor.time + 1);
    else return;
    event.preventDefault();
  }}
>
  {#each ticks as tick (tick)}
    <span
      class="absolute bottom-0 h-full border-l border-ink/15 pl-1 text-sm text-ink-muted tabular-nums"
      style="left: {tick * zoom}px;"
    >
      {formatClock(tick)}
    </span>
  {/each}
</div>
