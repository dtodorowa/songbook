<script lang="ts">
  import { onMount } from "svelte";
  import { Download } from "lucide-svelte";
  import { Button } from "$lib/components/ui/button";
  import EmptyState from "$lib/components/shared/EmptyState.svelte";
  import MixEditorPanel from "$lib/components/mix/MixEditorPanel.svelte";
  import type { Setlist } from "$lib/data/setlist";
  import { songAudioState } from "$lib/stores/songAudio.svelte";
  import {
    rangesOf,
    savedTimeline,
    seedTimeline,
    timelineFrom,
    type SavedTimeline,
  } from "$lib/utils/mix-timeline";
  import type { SetlistScreens, SetlistTransitionChoices } from "$lib/db/setlists";
  import type { ShowScreens } from "$lib/utils/mix-screens";
  import { cn } from "$lib/utils";
  import type { SetlistEntry } from "$lib/utils/setlist";

  // The setlist as one audio timeline. It needs the songs on this computer, so it
  // offers to download them first, then starts from what the transitions already do.
  type Props = {
    setlist: Setlist;
    entries: SetlistEntry[];
    transitions: SetlistTransitionChoices;
    screens: ShowScreens;
    quiet: boolean;
    onSave: (saved: SavedTimeline) => Promise<void>;
    onChangeTransitions: (choices: SetlistTransitionChoices) => void;
    onChangeScreens: (screens: Partial<SetlistScreens>) => void;
  };
  let {
    setlist,
    entries,
    transitions,
    screens,
    quiet,
    onSave,
    onChangeTransitions,
    onChangeScreens,
  }: Props = $props();

  onMount(() => {
    songAudioState.check();
  });

  const mix = $derived(setlist.mix ?? null);
  const songs = $derived(entries.map((entry) => entry.song));
  const missing = $derived(songAudioState.missing(songs.map((song) => song.youtubeId)));
  const missingSongs = $derived(
    missing.flatMap((youtubeId) => songs.find((song) => song.youtubeId === youtubeId) ?? [])
  );
  const downloading = $derived(
    missing.some((youtubeId) => {
      const status = songAudioState.downloads[youtubeId]?.status;
      return status === "waiting" || status === "downloading";
    })
  );
  const timeline = $derived(mix && timelineFrom(entries, mix, songAudioState.lengths));

  const STATUS_LABELS = { waiting: "Waiting", downloading: "Downloading" } as const;

  function statusOf(youtubeId: string): string {
    const download = songAudioState.downloads[youtubeId];
    if (!download) return "";
    return download.status === "failed" ? download.reason : STATUS_LABELS[download.status];
  }

  async function startMix() {
    const seeded = seedTimeline(entries, setlist, songAudioState.lengths);
    if (seeded) await onSave(savedTimeline(seeded, entries, rangesOf(entries)));
  }
</script>

<section aria-labelledby="mix" class="flex flex-1 flex-col">
  <h2 id="mix" class={cn("m-0 font-serif text-2xl text-ink", mix && "sr-only")}>Mix</h2>
  {#if !mix}
    <p class="mt-2 mb-6 text-base text-ink-muted">
      Arrange the whole setlist by hand: drag songs into each other, trim them and draw the fades.
    </p>
  {/if}

  <div class="flex flex-1 flex-col items-start">
    {#if songAudioState.available === "checking"}
      <p class="text-base text-ink-muted">Looking for the songs on this computer.</p>
    {:else if songAudioState.available === "no"}
      <EmptyState
        title="Open this on your computer"
        hint="The mix plays downloaded songs, which only the app started with npm run dev can reach. Here, Sing uses the transitions."
      />
    {:else if missing.length}
      <ul class="m-0 w-full list-none p-0">
        {#each missingSongs as song (song.youtubeId)}
          <li class="flex flex-wrap justify-between gap-x-4 py-1.5 text-base">
            <span class="text-ink">{song.title}</span>
            <span class="text-ink-muted">{statusOf(song.youtubeId)}</span>
          </li>
        {/each}
      </ul>
      <Button class="mt-4" loading={downloading} onclick={() => songAudioState.download(missing)}>
        <Download class="h-4 w-4" />
        Download {missing.length === 1 ? "this song" : `these ${missing.length} songs`}
      </Button>
    {:else if !mix}
      <Button onclick={startMix}>Start the mix</Button>
      <p class="mt-3 text-base text-ink-muted">
        It starts out sounding like your transitions do now, with the same parts and fades.
      </p>
    {:else if timeline}
      <MixEditorPanel
        initial={timeline}
        {entries}
        {mix}
        {transitions}
        {screens}
        {quiet}
        {onSave}
        {onChangeTransitions}
        {onChangeScreens}
      />
    {/if}
  </div>
</section>
