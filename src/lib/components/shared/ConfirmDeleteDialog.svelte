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
  };
  let { thing, title, description, ondelete }: Props = $props();

  let open = $state(false);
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
