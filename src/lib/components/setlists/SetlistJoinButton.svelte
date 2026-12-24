<script lang="ts">
  import { ChevronsDown } from "lucide-svelte";
  import { cn } from "$lib/utils";
  import { PRESS } from "$lib/utils/press";

  // Sits on the line between two rows, under the song numbers, and plays the end of the
  // song above into the start of the one below.
  type Props = {
    title: string;
    nextTitle: string;
    /** Undefined when the song above has no known end to play. */
    onPreview?: () => void;
  };
  let { title, nextTitle, onPreview }: Props = $props();

  const hint = $derived(
    onPreview
      ? `Hear ${title} go into ${nextTitle}`
      : `Give ${title} an end time to hear it go into ${nextTitle}`
  );
</script>

<div
  class="absolute bottom-0 left-[var(--page-gutter,0.75rem)] z-10 w-6 translate-x-2 translate-y-1/2"
>
  <button
    type="button"
    onclick={onPreview}
    disabled={!onPreview}
    aria-label={hint}
    title={hint}
    class={cn(
      "ml-auto grid h-6 w-6 place-items-center rounded-full border border-border bg-card p-0 text-ink-muted enabled:cursor-pointer enabled:hover:border-ink/30 enabled:hover:text-ink disabled:opacity-40",
      PRESS
    )}
  >
    <ChevronsDown class="h-3.5 w-3.5" />
  </button>
</div>
