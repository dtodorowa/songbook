<script lang="ts">
  import { Trash2 } from "lucide-svelte";
  import * as Dialog from "$lib/components/ui/dialog";
  import { Button } from "$lib/components/ui/button";

  // A trash button that asks first. `thing` names what goes, e.g. "song".
  type Props = {
    thing: string;
    title: string;
    description: string;
    ondelete: () => Promise<void>;
    open?: boolean;
    /** Off when something else, such as a menu, opens it. */
    hasTrigger?: boolean;
  };
  let {
    thing,
    title,
    description,
    ondelete,
    open = $bindable(false),
    hasTrigger = true,
  }: Props = $props();

  let deleting = $state(false);

  async function confirm() {
    deleting = true;
    try {
      await ondelete();
      open = false;
    } finally {
      deleting = false;
    }
  }
</script>

<Dialog.Root bind:open>
  {#if hasTrigger}
    <Dialog.Trigger>
      {#snippet child({ props })}
        <Button
          {...props}
          variant="ghost"
          iconOnly
          aria-label="Delete {thing}"
          title="Delete {thing}"
        >
          <Trash2 class="h-4.5 w-4.5" />
        </Button>
      {/snippet}
    </Dialog.Trigger>
  {/if}
  <Dialog.Content class="bg-card">
    <Dialog.Header>
      <Dialog.Title>Delete {title}?</Dialog.Title>
      <Dialog.Description>{description}</Dialog.Description>
    </Dialog.Header>
    <Dialog.Footer>
      <Button variant="ghost" onclick={() => (open = false)}>Cancel</Button>
      <Button
        onclick={confirm}
        loading={deleting}
        class="border-red-600 bg-red-600 hover:bg-red-700"
      >
        Delete {thing}
      </Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
