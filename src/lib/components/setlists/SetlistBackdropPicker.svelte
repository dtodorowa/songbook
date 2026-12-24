<script lang="ts">
  import { Link, Play, Square, Volume2, X } from "lucide-svelte";
  import { Button } from "$lib/components/ui/button";
  import SearchBar from "$lib/components/shared/SearchBar.svelte";
  import YouTubePlayer from "$lib/components/player/YouTubePlayer.svelte";
  import SongArt from "$lib/components/songs/SongArt.svelte";
  import type { SetlistBackdrop } from "$lib/data/setlist";
  import type { Song } from "$lib/data/song";
  import { cn } from "$lib/utils";
  import { INPUT } from "$lib/utils/form-field";
  import { ROW_HOVER, rowStripe } from "$lib/utils/row-stripe";
  import {
    backdropFromLink,
    backdropFromSong,
    backdropStretch,
    backdropVolume,
    withStretch,
    withVolume,
  } from "$lib/utils/setlist-backdrop";
  import { formatDuration } from "$lib/utils/setlist";
  import { filterSongs } from "$lib/utils/song-library";
  import { parseYouTubeId } from "$lib/utils/youtube-id";
  import { fetchVideoTitle } from "$lib/utils/youtube-oembed";

  // Picks the video that loops quietly before or after a setlist, how loud, and which
  // stretch of it: a song from the library, browsed or searched, or any YouTube link.
  type Props = {
    label: string;
    hint: string;
    backdrop: SetlistBackdrop | null;
    songs: Song[];
    onChange: (backdrop: SetlistBackdrop | null) => void;
  };
  let { label, hint, backdrop, songs, onChange }: Props = $props();

  let query = $state("");
  /** The song list shows while anything in the picker has focus. */
  let browsing = $state(false);
  const linkId = $derived(parseYouTubeId(query));
  const matches = $derived(
    linkId ? [] : filterSongs(songs, { query, category: null, sort: "title" })
  );
  let volume = $derived(backdropVolume(backdrop));
  // The fields start from the saved stretch and start over when the video changes.
  let startText = $derived(backdrop ? formatDuration(backdropStretch(backdrop).start) : "");
  let endText = $derived.by(() => {
    const end = backdrop ? backdropStretch(backdrop).end : null;
    return end == null ? "" : formatDuration(end);
  });
  let stretchError = $state("");

  // A small player under the card for fine-tuning: it loops the saved stretch at the
  // chosen volume, and its playhead can be copied into Start or End.
  let previewing = $state(false);
  let previewTime = $state(0);
  let setPreviewVolume = $state<(volume: number) => void>(() => {});
  const stretch = $derived(backdrop ? backdropStretch(backdrop) : null);
  const previewKey = $derived(
    backdrop && stretch ? `${backdrop.youtubeId}:${stretch.start}:${stretch.end}` : ""
  );

  function useCurrentTime(field: "start" | "end") {
    const now = formatDuration(previewTime);
    if (field === "start") startText = now;
    else endText = now;
    saveStretch();
  }

  function saveStretch() {
    if (!backdrop) return;
    const result = withStretch(backdrop, startText, endText);
    if (!result.ok) {
      stretchError = result.error;
      return;
    }
    stretchError = "";
    const saved = backdropStretch(backdrop);
    const next = backdropStretch(result.backdrop);
    if (next.start !== saved.start || next.end !== saved.end) onChange(result.backdrop);
  }

  function saveStretchOnEnter(event: KeyboardEvent) {
    if (event.key === "Enter") saveStretch();
  }

  function choose(next: SetlistBackdrop) {
    query = "";
    browsing = false;
    stretchError = "";
    previewing = false;
    onChange(backdrop?.volume == null ? next : withVolume(next, backdrop.volume));
  }

  function stopBrowsingWhenFocusLeaves(event: FocusEvent) {
    const container = event.currentTarget as HTMLElement;
    if (!container.contains(event.relatedTarget as Node | null)) browsing = false;
  }

  async function chooseLink() {
    if (!linkId) return;
    const pasted = query;
    const title = await fetchVideoTitle(linkId);
    const next = backdropFromLink(pasted, title);
    if (next) choose(next);
  }
</script>

<div class="flex flex-col gap-3">
  <div>
    <h3 class="m-0 text-lg font-semibold text-ink">{label}</h3>
    <p class="m-0 text-base text-ink-muted">{hint}</p>
  </div>

  {#if backdrop}
    <div class="flex flex-col gap-3 rounded-2xl bg-ink/[0.04] p-2">
      <div class="flex items-center gap-3">
        <SongArt youtubeId={backdrop.youtubeId} class="w-24" />
        <div class="min-w-0 flex-1">
          <span class="block truncate text-base font-semibold text-ink">{backdrop.label}</span>
          <label class="mt-1 flex items-center gap-2 text-ink-muted">
            <Volume2 class="h-4 w-4 shrink-0" aria-hidden="true" />
            <span class="sr-only">{label} volume</span>
            <input
              type="range"
              min="0"
              max="100"
              step="5"
              bind:value={volume}
              oninput={() => setPreviewVolume(volume)}
              onchange={() => onChange(withVolume(backdrop, volume))}
              class="w-full max-w-48 cursor-pointer accent-accent-purple"
            />
            <span class="w-10 text-sm tabular-nums">{volume}%</span>
          </label>
        </div>
        <Button
          variant="ghost"
          size="sm"
          iconOnly
          onclick={() => onChange(null)}
          aria-label="Remove {label.toLowerCase()} video"
          title="Remove"
        >
          <X class="h-4 w-4" />
        </Button>
      </div>
      <div class="flex flex-wrap items-end gap-3 px-1 pb-1">
        <label class="flex flex-col gap-1">
          <span class="text-sm font-medium text-ink-muted">Start</span>
          <input
            bind:value={startText}
            onblur={saveStretch}
            onkeydown={saveStretchOnEnter}
            inputmode="decimal"
            placeholder="0:00"
            aria-invalid={stretchError.startsWith("Start")}
            class={cn(INPUT, "w-28 tabular-nums")}
          />
        </label>
        <label class="flex flex-col gap-1">
          <span class="text-sm font-medium text-ink-muted">End</span>
          <input
            bind:value={endText}
            onblur={saveStretch}
            onkeydown={saveStretchOnEnter}
            inputmode="decimal"
            placeholder="End of video"
            aria-invalid={stretchError.startsWith("End")}
            class={cn(INPUT, "w-36 tabular-nums")}
          />
        </label>
        <Button variant="outline" onclick={() => (previewing = !previewing)} class="ml-auto">
          {#if previewing}
            <Square class="h-4 w-4" fill="currentColor" />
            Stop preview
          {:else}
            <Play class="h-4 w-4" fill="currentColor" />
            Preview
          {/if}
        </Button>
      </div>
      {#if previewing}
        <div class="flex flex-col gap-2 px-1 pb-1">
          {#key previewKey}
            <YouTubePlayer
              youtubeId={backdrop.youtubeId}
              start={stretch?.start ?? 0}
              loopEnd={stretch?.end ?? null}
              {volume}
              autoplay
              loop
              hideCaptions
              class="rounded-lg"
              bind:currentTime={previewTime}
              bind:setVolume={setPreviewVolume}
            />
          {/key}
          <div class="flex flex-wrap items-center gap-2">
            <span class="text-base text-ink-muted tabular-nums">
              At {formatDuration(previewTime)}
            </span>
            <Button variant="ghost" size="sm" onclick={() => useCurrentTime("start")}>
              Set as start
            </Button>
            <Button variant="ghost" size="sm" onclick={() => useCurrentTime("end")}>
              Set as end
            </Button>
          </div>
        </div>
      {/if}
      {#if stretchError}
        <p class="m-0 px-1 pb-1 text-base text-red-500" role="alert">{stretchError}</p>
      {/if}
    </div>
  {/if}

  <div
    class="flex flex-col gap-3"
    onfocusin={() => (browsing = true)}
    onfocusout={stopBrowsingWhenFocusLeaves}
  >
    <SearchBar
      bind:value={query}
      placeholder={backdrop
        ? "Swap for one of your songs or a YouTube link"
        : "Pick one of your songs or paste a YouTube link"}
      ariaLabel="{label} video"
    />

    {#if linkId}
      <Button variant="outline" onclick={chooseLink} class="self-start">
        <Link class="h-4 w-4" />
        Use this video
      </Button>
    {:else if (browsing || query.trim()) && matches.length}
      <ul class="m-0 max-h-80 list-none overflow-y-auto rounded-2xl p-0">
        {#each matches as song, index (song.id)}
          <li>
            <button
              type="button"
              onclick={() => choose(backdropFromSong(song))}
              class={cn(
                "flex w-full cursor-pointer items-center gap-3 border-none bg-transparent px-2 py-2 text-left text-ink",
                rowStripe(index),
                ROW_HOVER
              )}
            >
              <SongArt youtubeId={song.youtubeId} class="w-16" />
              <span class="min-w-0 flex-1">
                <span class="block truncate text-base font-semibold">{song.title}</span>
                {#if song.artist}
                  <span class="block truncate text-base text-ink-muted">{song.artist}</span>
                {/if}
              </span>
            </button>
          </li>
        {/each}
      </ul>
    {:else if query.trim()}
      <p class="m-0 text-base text-ink-muted">No songs match. Paste a YouTube link instead.</p>
    {/if}
  </div>
</div>
