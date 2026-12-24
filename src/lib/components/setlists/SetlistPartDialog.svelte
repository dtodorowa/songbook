<script lang="ts">
  import * as Dialog from "$lib/components/ui/dialog";
  import type { PlayRange } from "$lib/data/setlist";
  import type { OtherPart, SetlistEntry } from "$lib/utils/setlist";
  import SetlistPartPicker from "./SetlistPartPicker.svelte";

  // Which part of a song a setlist plays, picked from its whole lyrics. The picker
  // mounts with the dialog, so closing without saving drops whatever was picked.
  type Props = {
    open: boolean;
    entry: SetlistEntry;
    others: OtherPart[];
    onSave: (range: PlayRange) => void;
  };
  let { open = $bindable(), entry, others, onSave }: Props = $props();

  let content = $state<HTMLElement | null>(null);

  // Opens on the part that plays now, instead of at the top of the song.
  function focusFirstPicked(event: Event) {
    const line = content?.querySelector<HTMLElement>('ol [aria-pressed="true"]');
    if (!line) return;
    event.preventDefault();
    line.focus({ preventScroll: true });
    line.scrollIntoView({ block: "center" });
  }

  function save(range: PlayRange) {
    onSave(range);
    open = false;
  }
</script>

<Dialog.Root bind:open>
  <Dialog.Content
    bind:ref={content}
    onOpenAutoFocus={focusFirstPicked}
    class="flex h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-none flex-col gap-4 overflow-hidden bg-card sm:max-w-none"
  >
    <Dialog.Header>
      <Dialog.Title>{entry.song.title}</Dialog.Title>
      <Dialog.Description class="sr-only">Choose which part of the song plays.</Dialog.Description>
    </Dialog.Header>
    <SetlistPartPicker {entry} {others} onSave={save} onCancel={() => (open = false)} />
  </Dialog.Content>
</Dialog.Root>
