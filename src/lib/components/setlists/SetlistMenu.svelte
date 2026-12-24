<script lang="ts">
  import { Clapperboard, Ellipsis, ListX, Trash2 } from "lucide-svelte";
  import { Button } from "$lib/components/ui/button";
  import * as Popover from "$lib/components/ui/popover";
  import ConfirmDeleteDialog from "$lib/components/shared/ConfirmDeleteDialog.svelte";
  import { showVideoState } from "$lib/stores/showVideo.svelte";
  import { cn } from "$lib/utils";
  import { PRESS_FLAT } from "$lib/utils/press";
  import { videoFileName } from "$lib/utils/video-file-name";

  // What the mix editor's one-row header leaves out.
  type Props = {
    setlistId: string;
    title: string;
    videoIds: readonly string[];
    onDelete: () => Promise<void>;
    onDeleteMix: () => Promise<void>;
  };
  let { setlistId, title, videoIds, onDelete, onDeleteMix }: Props = $props();

  let open = $state(false);
  let deletingMix = $state(false);
  let deletingSetlist = $state(false);

  const ITEM = cn(
    "flex h-11 w-full cursor-pointer items-center gap-3 rounded-lg border-none bg-transparent px-3 text-left font-sans text-base text-ink hover:bg-ink/[0.06] disabled:cursor-default disabled:opacity-40",
    PRESS_FLAT
  );

  function pick(action: () => void) {
    open = false;
    action();
  }
</script>

<Popover.Root bind:open>
  <Popover.Trigger>
    {#snippet child({ props })}
      <Button {...props} variant="ghost" iconOnly aria-label="More" title="More">
        <Ellipsis class="h-5 w-5" />
      </Button>
    {/snippet}
  </Popover.Trigger>
  <Popover.Content
    align="end"
    animateScale={false}
    class="flex w-64 flex-col rounded-2xl bg-card p-2 font-sans"
  >
    {#if showVideoState.available}
      <button
        type="button"
        class={ITEM}
        disabled={showVideoState.busy || showVideoState.preparing != null}
        title="Takes as long as the setlist does"
        onclick={() =>
          pick(() => showVideoState.prepareAndMake(setlistId, videoFileName(title), videoIds))}
      >
        <Clapperboard class="size-4" /> Download video
      </button>
    {/if}
    <button type="button" class={ITEM} onclick={() => pick(() => (deletingMix = true))}>
      <ListX class="size-4" /> Delete mix
    </button>
    <button
      type="button"
      class={cn(ITEM, "text-red-600 dark:text-red-400")}
      onclick={() => pick(() => (deletingSetlist = true))}
    >
      <Trash2 class="size-4" /> Delete setlist
    </button>
  </Popover.Content>
</Popover.Root>

<ConfirmDeleteDialog
  bind:open={deletingMix}
  hasTrigger={false}
  thing="mix"
  title="this mix"
  description="The setlist goes back to its transitions and to the parts it played before. Songs you split or removed here stay that way."
  ondelete={onDeleteMix}
/>
<ConfirmDeleteDialog
  bind:open={deletingSetlist}
  hasTrigger={false}
  thing="setlist"
  {title}
  description="Only the setlist goes. Its songs stay in your library."
  ondelete={onDelete}
/>
