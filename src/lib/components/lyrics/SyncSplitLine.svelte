<script lang="ts">
  import { X } from "lucide-svelte";
  import { cn } from "$lib/utils";
  import { PRESS } from "$lib/utils/press";
  import { lineWords } from "$lib/utils/split-line";

  type Props = {
    text: string;
    onSplit: (wordIndex: number) => void;
    onCancel: () => void;
  };
  let { text, onSplit, onCancel }: Props = $props();

  const words = $derived(lineWords(text));
</script>

<div class="flex min-w-0 flex-1 flex-col gap-1.5 py-1.5 font-sans">
  <span class="text-sm text-ink-muted">Tap the word that starts the new line</span>
  <div class="flex flex-wrap items-center gap-1.5 text-base text-ink">
    {#each words as word, index (index)}
      {#if index === 0}
        <span class="py-1 pr-1 font-medium">{word}</span>
      {:else}
        <button
          onclick={() => onSplit(index)}
          aria-label="Start the new line at {word}"
          class={cn(
            "cursor-pointer rounded-lg border border-ink/15 bg-transparent px-2.5 py-1 font-sans text-base font-medium text-ink hover:bg-ink/[0.06]",
            PRESS
          )}
        >
          {word}
        </button>
      {/if}
    {/each}
    <button
      onclick={onCancel}
      aria-label="Cancel split"
      class={cn(
        "flex size-8 cursor-pointer items-center justify-center rounded-lg border-none bg-transparent text-ink-muted hover:bg-ink/10 hover:text-ink",
        PRESS
      )}
    >
      <X class="size-4" />
    </button>
  </div>
</div>
