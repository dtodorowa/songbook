<script lang="ts">
  import { cn } from "$lib/utils";

  // The setlist's name, edited in place where a page title would be. Saves on
  // Enter or when focus leaves; an emptied name goes back to what it was.
  type Props = { title: string; onRename: (title: string) => void; class?: string };
  let { title, onRename, class: className }: Props = $props();

  let draft = $derived(title);

  function commit() {
    const next = draft.trim();
    if (!next) {
      draft = title;
      return;
    }
    if (next !== title) onRename(next);
  }
</script>

<input
  bind:value={draft}
  onblur={commit}
  onkeydown={(event) => {
    if (event.key === "Enter") event.currentTarget.blur();
    if (event.key === "Escape") {
      draft = title;
      event.currentTarget.blur();
    }
  }}
  aria-label="Setlist name"
  class={cn(
    "-mx-2 w-full min-w-0 rounded-lg border border-transparent bg-transparent px-2 font-serif text-4xl leading-tight font-bold tracking-tight text-ink outline-none md:text-5xl",
    "hover:border-ink/10 focus:border-accent-purple/60",
    className
  )}
/>
