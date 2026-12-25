<script lang="ts">
  import { page } from "$app/state";
  import { Check, Copy, Share2 } from "lucide-svelte";
  import { Button } from "$lib/components/ui/button";
  import * as Popover from "$lib/components/ui/popover";
  import type { SharedLook } from "$lib/data/setlist";
  import { karaokeFontState } from "$lib/stores/karaokeFont.svelte";
  import { libraryFile } from "$lib/stores/libraryFile.svelte";
  import { sharePath } from "$lib/utils/shared-show";

  // Opens and closes the setlist's public link. The rest of the library stays locked.
  type Props = {
    setlistId: string;
    shared: SharedLook | null;
    onShare: (shared: SharedLook | null) => Promise<void>;
  };
  let { setlistId, shared, onShare }: Props = $props();

  const link = $derived(`${page.url.origin}${sharePath(setlistId)}`);
  const COPIED_MS = 2000;
  let copied = $state(false);

  function share() {
    return onShare({ font: karaokeFontState.everySong });
  }

  async function copy() {
    await navigator.clipboard.writeText(link);
    copied = true;
    setTimeout(() => (copied = false), COPIED_MS);
  }
</script>

<Popover.Root>
  <Popover.Trigger>
    {#snippet child({ props })}
      <Button {...props} variant="outline" size="lg">
        <Share2 class="h-4.5 w-4.5" />
        {shared ? "Shared" : "Share"}
      </Button>
    {/snippet}
  </Popover.Trigger>
  <Popover.Content
    align="end"
    animateScale={false}
    class="flex w-88 max-w-[calc(100vw-2rem)] flex-col gap-4 rounded-2xl bg-card p-5 font-sans text-base text-ink"
  >
    {#if shared}
      <p class="m-0">Anyone with this link can sing it. Changes you make show up there too.</p>
      <a href={link} target="_blank" rel="noreferrer" class="break-all text-ink-muted underline">
        {link}
      </a>
      <div class="flex flex-wrap gap-2">
        <Button onclick={copy}>
          {#if copied}<Check class="h-4.5 w-4.5" /> Copied{:else}<Copy class="h-4.5 w-4.5" /> Copy link{/if}
        </Button>
        <Button variant="outline" onclick={() => onShare(null)}>Stop sharing</Button>
      </div>
    {:else}
      <p class="m-0">
        Make a link that opens just this karaoke. Your other songs and your notes stay private.
      </p>
      <Button class="self-start" onclick={share}>Create link</Button>
    {/if}
    {#if !libraryFile.live}
      <p class="m-0 text-ink-muted">
        This library is only on this computer, so the link only works here. Share from your live
        site to send it to people.
      </p>
    {/if}
  </Popover.Content>
</Popover.Root>
