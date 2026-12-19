<script lang="ts">
  import { goto, invalidate } from "$app/navigation";
  import { ListMusic, Plus } from "lucide-svelte";
  import { Button } from "$lib/components/ui/button";
  import EmptyState from "$lib/components/shared/EmptyState.svelte";
  import PageColumn from "$lib/components/shared/PageColumn.svelte";
  import PageHeader from "$lib/components/shared/PageHeader.svelte";
  import SetlistRow from "$lib/components/setlists/SetlistRow.svelte";
  import { createSetlist, SETLISTS_DEPENDENCY } from "$lib/db/setlists";
  import { cn } from "$lib/utils";
  import { PAGE_ROWS_BLEED } from "$lib/utils/row-stripe";
  import { sortSetlists } from "$lib/utils/setlist";
  import type { PageData } from "./$types";

  type Props = { data: PageData };
  let { data }: Props = $props();

  const setlists = $derived(sortSetlists(data.setlists));

  async function create() {
    const id = await createSetlist("New setlist");
    await invalidate(SETLISTS_DEPENDENCY);
    await goto(`/setlists/${id}`);
  }
</script>

<svelte:head><title>Setlists · songbook</title></svelte:head>

<PageColumn>
  <PageHeader
    title="Setlists"
    description="Songs in the order you want to sing them. A setlist plays only the sung part of each song, one straight after the other."
  >
    {#snippet actions()}
      <Button size="lg" onclick={create}>
        <Plus class="h-4.5 w-4.5" />
        New setlist
      </Button>
    {/snippet}
  </PageHeader>

  {#if setlists.length}
    <ul class={cn("mt-8 list-none p-0", PAGE_ROWS_BLEED)}>
      {#each setlists as setlist, index (setlist.id)}
        <SetlistRow {setlist} songs={data.songs} {index} />
      {/each}
    </ul>
  {:else}
    <EmptyState
      title="No setlists yet"
      hint="Put a few songs in order, like a Christmas night, and sing them straight through."
    >
      {#snippet icon()}<ListMusic class="h-10 w-10 text-ink-faint" />{/snippet}
      <Button onclick={create}>
        <Plus class="h-4 w-4" />
        New setlist
      </Button>
    </EmptyState>
  {/if}
</PageColumn>
