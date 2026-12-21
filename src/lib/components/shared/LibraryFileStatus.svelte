<script lang="ts">
  import { invalidate } from "$app/navigation";
  import { CircleAlert, CircleCheck, HardDrive, LoaderCircle } from "lucide-svelte";
  import { Button } from "$lib/components/ui/button";
  import Card from "$lib/components/shared/Card.svelte";
  import Field from "$lib/components/shared/Field.svelte";
  import { SETLISTS_DEPENDENCY } from "$lib/db/setlists";
  import { SONGS_DEPENDENCY } from "$lib/db/songs";
  import { libraryFile } from "$lib/stores/libraryFile.svelte";
  import { INPUT } from "$lib/utils/form-field";

  let passphrase = $state("");

  async function unlock(event: SubmitEvent) {
    event.preventDefault();
    await libraryFile.unlock(passphrase.trim());
    passphrase = "";
    await Promise.all([invalidate(SONGS_DEPENDENCY), invalidate(SETLISTS_DEPENDENCY)]);
  }

  const savedTime = $derived(
    libraryFile.savedAt
      ? new Date(libraryFile.savedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      : null
  );
</script>

<Card class="flex items-start gap-4 p-5">
  <HardDrive class="mt-0.5 h-5 w-5 shrink-0 text-ink-muted" />
  <div class="flex min-w-0 flex-1 flex-col gap-1">
    <h2 class="m-0 font-serif text-xl text-ink">Library</h2>
    {#if libraryFile.status === "unavailable"}
      <p class="m-0 text-base text-ink-muted">
        Not connected, so your songs are only in this browser. Run the app with
        <code class="font-mono">npm run dev</code> to keep them in a file on disk.
      </p>
    {:else if libraryFile.status === "locked"}
      <p class="m-0 text-base text-ink-muted">
        Your songs are only in this browser for now. Enter the passphrase to share them with your
        other devices.
      </p>
      <form onsubmit={unlock} class="mt-2 flex flex-wrap items-end gap-3">
        <Field
          label="Passphrase"
          for="passphrase"
          error={libraryFile.error}
          class="min-w-48 flex-1"
        >
          <input
            id="passphrase"
            type="password"
            bind:value={passphrase}
            autocomplete="current-password"
            class={INPUT}
          />
        </Field>
        <Button type="submit" disabled={!passphrase.trim()}>Unlock</Button>
      </form>
    {:else if libraryFile.status === "error"}
      <p class="m-0 flex items-center gap-2 text-base text-red-500" role="alert">
        <CircleAlert class="h-4 w-4 shrink-0" />
        {libraryFile.error}
      </p>
      <p class="m-0 text-base text-ink-muted">
        Your changes are safe in this browser and go to the file the next time the app opens.
      </p>
    {:else}
      <p class="m-0 text-base break-all text-ink-muted">
        Every change is saved to <code class="font-mono text-ink">{libraryFile.path}</code>, so your
        songs don't depend on this browser.
        {#if libraryFile.live}
          Changes from your other devices show up here within a few seconds.
        {/if}
      </p>
      <p class="m-0 flex items-center gap-2 text-sm text-ink-muted" role="status">
        {#if libraryFile.status === "saved"}
          <CircleCheck class="h-4 w-4 text-emerald-500" />
          {savedTime ? `Saved at ${savedTime}` : "Up to date"}
        {:else}
          <LoaderCircle class="h-4 w-4 animate-spin motion-reduce:animate-none" />
          Saving
        {/if}
      </p>
    {/if}
  </div>
</Card>
