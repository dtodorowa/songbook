<script lang="ts">
  import { page } from "$app/state";
  import EmptyState from "$lib/components/shared/EmptyState.svelte";
</script>

<svelte:head><title>songbook</title></svelte:head>

<EmptyState
  class="min-h-dvh px-6"
  title={page.error?.message ?? "This karaoke didn't load."}
  hint="Ask whoever sent you the link for a new one."
/>
