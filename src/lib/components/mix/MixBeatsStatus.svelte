<script lang="ts">
  import { Button } from "$lib/components/ui/button";
  import { songAudioState } from "$lib/stores/songAudio.svelte";

  // Says how finding the beats is going. Shows nothing once every song has them.
  type Props = { youtubeIds: readonly string[] };
  let { youtubeIds }: Props = $props();

  const missing = $derived(songAudioState.missingBeats(youtubeIds));
  const failure = $derived(
    missing.map((youtubeId) => songAudioState.beatFailures[youtubeId]).find(Boolean)
  );
</script>

{#if songAudioState.findingBeats}
  <p class="m-0 text-base text-ink-muted" role="status">
    Finding the beats, {missing.length}
    {missing.length === 1 ? "song" : "songs"} to go.
  </p>
{:else if failure}
  <div class="flex flex-wrap items-center gap-3">
    <p class="m-0 text-base text-ink-muted" role="status">Couldn't find the beats. {failure}</p>
    <Button variant="outline" onclick={() => songAudioState.findBeats(youtubeIds)}>
      Try again
    </Button>
  </div>
{/if}
