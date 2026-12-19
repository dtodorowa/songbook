<script lang="ts">
  import ConfirmDeleteDialog from "$lib/components/shared/ConfirmDeleteDialog.svelte";

  type Props = { title: string; ondelete: () => Promise<void> };
  let { title, ondelete }: Props = $props();
</script>

<ConfirmDeleteDialog
  thing="song"
  {title}
  description="Its lyrics, sync and playing notes go with it. This can't be undone, unless you have a backup."
  {ondelete}
/>
