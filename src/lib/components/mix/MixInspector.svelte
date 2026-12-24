<script lang="ts">
  import type { Snippet } from "svelte";
  import type { SyncEvent } from "$lib/data/lyrics-sync";
  import type { MixEditor } from "$lib/stores/mixEditor.svelte";
  import MixClipInspector from "./MixClipInspector.svelte";
  import MixSoundInspector from "./MixSoundInspector.svelte";

  // The settings of whatever is selected. It keeps its place beside the preview, so
  // selecting something never moves the timeline.
  type Props = {
    editor: MixEditor;
    titleOf: (youtubeId: string) => string;
    eventsOf: (youtubeId: string) => readonly SyncEvent[];
    /** Zoom in on the moment a clip comes in. */
    onZoomToJoin: (at: number) => void;
    /** What to show for a transition or a screen, which aren't part of the mix itself. */
    showInspector: Snippet | null;
  };
  let { editor, titleOf, eventsOf, onZoomToJoin, showInspector }: Props = $props();

  const clip = $derived(editor.selectedClip);
  const sound = $derived(editor.selectedSound);
</script>

<div class="flex flex-col gap-3 p-4">
  {#if clip}
    <MixClipInspector
      {editor}
      {clip}
      title={titleOf(clip.youtubeId)}
      events={eventsOf(clip.youtubeId)}
      onZoomToJoin={() => onZoomToJoin(clip.at)}
    />
  {:else if sound}
    <MixSoundInspector {editor} {sound} />
  {:else if showInspector}
    {@render showInspector()}
  {:else}
    <h3 class="m-0 text-lg text-ink">Pick something to change it</h3>
    <ul class="m-0 flex list-none flex-col gap-2 p-0 text-base text-ink-muted">
      <li>Click a song, transition, sound or screen on the timeline.</li>
      <li>Drag a song over the one before it to crossfade them.</li>
      <li>Drag a song's edges to trim it.</li>
    </ul>
  {/if}
</div>
