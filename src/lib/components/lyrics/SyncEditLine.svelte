<script lang="ts">
  import { untrack } from "svelte";
  import { Check, ListPlus, Trash2, Users } from "lucide-svelte";
  import { Button } from "$lib/components/ui/button";
  import { cn } from "$lib/utils";
  import { INPUT } from "$lib/utils/form-field";

  type Props = {
    text: string;
    onSave: (text: string) => void;
    onRemove: () => void;
    onCancel: () => void;
    /** Save, then start a new line below. Only offered on phones, where the row has no room. */
    onInsertBelow?: (text: string) => void;
    /** Whether it's sung over the line above. Like inserting, only offered here on phones. */
    together?: boolean;
    onToggleTogether?: () => void;
    placeholder?: string;
  };
  let {
    text,
    onSave,
    onRemove,
    onCancel,
    onInsertBelow,
    together = false,
    onToggleTogether,
    placeholder,
  }: Props = $props();

  let draft = $state(untrack(() => text));

  // Closing the field can blur it too, and that blur must not save a second time.
  let closed = false;
  function close(action: () => void) {
    if (closed) return;
    closed = true;
    action();
  }

  const save = () => close(() => onSave(draft));

  function onKey(event: KeyboardEvent) {
    if (event.isComposing) return;
    if (event.key === "Enter") save();
    else if (event.key === "Escape") close(onCancel);
  }

  // Holds the focus in the field, so a button can act before the blur saves the draft.
  const keepFocus = (event: Event) => event.preventDefault();

  function focusAtEnd(input: HTMLInputElement) {
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
  }
</script>

<div class="flex min-w-0 flex-1 items-center gap-1">
  <input
    bind:value={draft}
    onblur={save}
    onkeydown={onKey}
    {@attach focusAtEnd}
    aria-label="Lyric line"
    {placeholder}
    class={cn(INPUT, "min-w-0 flex-1 px-2 py-1.5")}
  />
  {#if onToggleTogether}
    <Button
      variant="ghost"
      size="sm"
      iconOnly
      onpointerdown={keepFocus}
      onmousedown={keepFocus}
      onclick={onToggleTogether}
      aria-pressed={together}
      aria-label="Sung with the line above"
      title="Sung with the line above"
      class={cn("shrink-0 sm:hidden", together && "text-sky-600 dark:text-sky-400")}
    >
      <Users class="size-4" />
    </Button>
  {/if}
  {#if onInsertBelow}
    <Button
      variant="ghost"
      size="sm"
      iconOnly
      onpointerdown={keepFocus}
      onmousedown={keepFocus}
      onclick={() => close(() => onInsertBelow(draft))}
      aria-label="Insert a line below"
      title="Insert line below"
      class="shrink-0 sm:hidden"
    >
      <ListPlus class="size-4" />
    </Button>
  {/if}
  <Button
    variant="ghost"
    size="sm"
    iconOnly
    onpointerdown={keepFocus}
    onmousedown={keepFocus}
    onclick={() => close(onRemove)}
    aria-label="Remove this line"
    title="Remove line"
    class="shrink-0 hover:text-red-500"
  >
    <Trash2 class="size-4" />
  </Button>
  <Button
    variant="ghost"
    size="sm"
    iconOnly
    onclick={save}
    aria-label="Save this line"
    title="Save"
    class="shrink-0"
  >
    <Check class="size-4" />
  </Button>
</div>
