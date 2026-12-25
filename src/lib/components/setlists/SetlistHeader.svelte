<script lang="ts">
  import { Mic } from "lucide-svelte";
  import { Button } from "$lib/components/ui/button";
  import BackLink from "$lib/components/shared/BackLink.svelte";
  import ConfirmDeleteDialog from "$lib/components/shared/ConfirmDeleteDialog.svelte";
  import SaveOfflineButton from "$lib/components/shared/SaveOfflineButton.svelte";
  import type { SharedLook } from "$lib/data/setlist";
  import DownloadShowButton from "./DownloadShowButton.svelte";
  import SetlistShareButton from "./SetlistShareButton.svelte";
  import SetlistMenu from "./SetlistMenu.svelte";
  import SetlistTitle from "./SetlistTitle.svelte";

  // The setlist's name and what you can do with all of it. The mix editor needs the room,
  // so there it shrinks to one row and the rarer actions move into a menu.
  type Props = {
    setlistId: string;
    title: string;
    summary: string;
    note: string | null;
    totalSeconds: number | null;
    videoIds: readonly string[];
    isEmpty: boolean;
    compact: boolean;
    shared: SharedLook | null;
    onShare: (shared: SharedLook | null) => Promise<void>;
    onSing: () => void;
    onRename: (title: string) => void;
    onDelete: () => Promise<void>;
    onDeleteMix: () => Promise<void>;
  };
  let {
    setlistId,
    title,
    summary,
    note,
    totalSeconds,
    videoIds,
    isEmpty,
    compact,
    shared,
    onShare,
    onSing,
    onRename,
    onDelete,
    onDeleteMix,
  }: Props = $props();
</script>

{#if compact}
  <header class="flex flex-wrap items-center gap-x-3 gap-y-2">
    <BackLink href="/setlists" label="Setlists" />
    <div class="min-w-48 flex-1">
      <SetlistTitle {title} {onRename} class="text-2xl md:text-2xl" />
    </div>
    <div class="flex items-center gap-2">
      <SaveOfflineButton youtubeIds={videoIds} />
      <DownloadShowButton {setlistId} {title} {totalSeconds} youtubeIds={videoIds} hiddenWhenIdle />
      <Button onclick={onSing}>
        <Mic class="h-4.5 w-4.5" />
        Sing
      </Button>
      <SetlistMenu {setlistId} {title} {videoIds} {onDelete} {onDeleteMix} />
    </div>
  </header>
{:else}
  <BackLink href="/setlists" label="Setlists" />
  <header class="@container mt-4">
    <div class="flex flex-col gap-4 @3xl:flex-row @3xl:items-end @3xl:justify-between">
      <div class="min-w-0 flex-1">
        <SetlistTitle {title} {onRename} />
        {#if !isEmpty}
          <p class="mt-2 text-lg leading-relaxed text-ink-muted">{summary}</p>
          {#if note}<p class="mt-1 text-base text-ink-muted">{note}</p>{/if}
        {/if}
      </div>
      <div class="flex shrink-0 flex-wrap items-center gap-2">
        <Button size="lg" onclick={onSing} disabled={isEmpty}>
          <Mic class="h-4.5 w-4.5" />
          Sing
        </Button>
        {#if !isEmpty}<SetlistShareButton {setlistId} {shared} {onShare} />{/if}
        <SaveOfflineButton youtubeIds={videoIds} />
        <DownloadShowButton
          {setlistId}
          {title}
          {totalSeconds}
          youtubeIds={videoIds}
          disabled={isEmpty}
        />
        <ConfirmDeleteDialog
          thing="setlist"
          {title}
          description="Only the setlist goes. Its songs stay in your library."
          ondelete={onDelete}
        />
      </div>
    </div>
  </header>
{/if}
